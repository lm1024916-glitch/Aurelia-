"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type SetStateAction,
} from "react";

/** How long a saved change stays on top, so that late news about older saves cannot flip it back. */
const SETTLE_MS = 2500;

interface Batch<P, R> {
  patch: P;
  saved: Promise<R | null>;
}

interface Row<P, R> {
  /** At most two: the one being saved, and one that collects what is changed meanwhile. */
  batches: Batch<P, R>[];
  settled: P | null;
  /** All of the above in one, for the screen. */
  shown?: P;
  timer?: ReturnType<typeof setTimeout>;
  turn: number;
  confirmed: { at: number; result: R } | null;
}

/**
 * Shows a change at once and saves it behind the scenes. Each row is saved one
 * request at a time, so a quick "done" and "undo" can never land in the wrong
 * order. If a save fails, the last saved value comes back.
 */
export class InstantEdits<K, P extends object, R extends object> {
  /** What is on screen and may not be saved yet. A new map with every change. */
  all: ReadonlyMap<K, P> = new Map();
  private rows = new Map<K, Row<P, R>>();
  private listeners = new Set<() => void>();

  get(key: K): P | undefined {
    return this.all.get(key);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Goes up with every change to this row, so a caller can tell whether its own was the last. */
  turn(key: K): number {
    return this.rows.get(key)?.turn ?? 0;
  }

  /** Rows saved after this moment. A list that was requested earlier may not know them. */
  confirmedSince(at: number): R[] {
    return [...this.rows.values()].flatMap((row) =>
      row.confirmed && row.confirmed.at >= at ? [row.confirmed.result] : []
    );
  }

  /** `send` saves the patch it is given and gives back null when that failed. */
  save(key: K, patch: P, send: (patch: P) => Promise<R | null>): Promise<R | null> {
    let row = this.rows.get(key);
    if (!row) {
      row = { batches: [], settled: null, turn: 0, confirmed: null };
      this.rows.set(key, row);
    }
    row.turn += 1;
    clearTimeout(row.timer);

    const [sending, waiting] = row.batches;
    if (waiting) {
      waiting.patch = { ...waiting.patch, ...patch };
      this.changed(row);
      return waiting.saved;
    }

    const batch: Batch<P, R> = { patch, saved: Promise.resolve(null) };
    row.batches.push(batch);
    this.changed(row);
    batch.saved = this.run(row, batch, sending?.saved, send);
    return batch.saved;
  }

  private async run(
    row: Row<P, R>,
    batch: Batch<P, R>,
    before: Promise<unknown> | undefined,
    send: (patch: P) => Promise<R | null>
  ): Promise<R | null> {
    if (before) await before;
    let result: R | null = null;
    try {
      result = await send(batch.patch);
    } catch (error) {
      console.error("A change could not be saved:", error);
    }
    row.batches.shift();
    if (result !== null) {
      // In the database's own words, so that nothing is redrawn when the saved row takes over.
      const saved = result as Partial<P>;
      const settled = { ...row.settled, ...batch.patch } as P;
      for (const field of Object.keys(batch.patch) as (keyof P)[]) {
        const value = saved[field];
        if (value !== undefined) settled[field] = value as P[keyof P];
      }
      row.settled = settled;
      row.confirmed = { at: performance.now(), result };
    }
    if (row.batches.length === 0 && row.settled) {
      row.timer = setTimeout(() => {
        row.settled = null;
        this.changed(row);
      }, SETTLE_MS);
    }
    this.changed(row);
    return result;
  }

  private changed(row: Row<P, R>) {
    row.shown =
      row.settled || row.batches.length > 0
        ? (Object.assign({}, row.settled, ...row.batches.map((b) => b.patch)) as P)
        : undefined;
    this.all = new Map(
      [...this.rows].flatMap(([key, { shown }]) => (shown ? [[key, shown] as const] : []))
    );
    this.listeners.forEach((listener) => listener());
  }
}

/**
 * For whoever keeps the lists. These reach the whole app, so they are drawn in
 * small steps in the background. What was tapped itself listens with `useEdit`.
 */
export function useInstantEdits<K, P extends object, R extends object>() {
  const [edits] = useState(() => new InstantEdits<K, P, R>());
  const [shown, setShown] = useState(edits.all);
  useEffect(
    () => edits.subscribe(() => startTransition(() => setShown(edits.all))),
    [edits]
  );
  return [shown, edits] as const;
}

/** State the whole app shows. A change is drawn in small steps, so it never holds up a tap. */
export function useCalmState<T>(initial: T) {
  const [value, setValue] = useState(initial);
  const set = useCallback(
    (next: SetStateAction<T>) => startTransition(() => setValue(next)),
    []
  );
  return [value, set] as const;
}

/** What was just changed on one row, at once. */
export function useEdit<K, P extends object, R extends object>(
  edits: InstantEdits<K, P, R>,
  key: K
): P | undefined {
  const read = () => edits.get(key);
  return useSyncExternalStore(edits.subscribe, read, read);
}

/** The same for all rows together. */
export function useEdits<K, P extends object, R extends object>(
  edits: InstantEdits<K, P, R>
): ReadonlyMap<K, P> {
  const read = () => edits.all;
  return useSyncExternalStore(edits.subscribe, read, read);
}

/** `useEdit` for one row of a longer list. */
export function Edited<K, P extends object, R extends object>({
  edits,
  id,
  children,
}: {
  edits: InstantEdits<K, P, R>;
  id: K;
  children: (edit: P | undefined) => ReactNode;
}) {
  return children(useEdit(edits, id));
}

/** For things that are ticked per day. */
export function dayId(id: number, dateKey: string): string {
  return `${id}:${dateKey}`;
}

function same(a: unknown, b: unknown): boolean {
  return Object.is(a, b) || (typeof a === "object" && JSON.stringify(a) === JSON.stringify(b));
}

/** The old row when the new one says nothing new, so nobody draws it again. */
export function keepRow<T extends object>(old: T, next: T): T {
  const fields = Object.keys(next) as (keyof T)[];
  return fields.every((field) => same(old[field], next[field])) ? old : next;
}

/** The saved rows with the changes of this moment on top. `create` is for rows that do not exist yet. */
export function withEdits<K, T extends object, P extends object>(
  rows: T[],
  edits: ReadonlyMap<K, P>,
  keyOf: (row: T) => K,
  create?: (patch: P, index: number) => T
): T[] {
  if (edits.size === 0) return rows;
  const left = new Map(edits);
  let changed = false;
  const next = rows.map((row) => {
    const key = keyOf(row);
    const patch = left.get(key);
    if (!patch) return row;
    left.delete(key);
    const shown = keepRow(row, { ...row, ...patch });
    if (shown !== row) changed = true;
    return shown;
  });
  if (create && left.size > 0) return [...[...left.values()].map(create), ...next];
  return changed ? next : rows;
}
