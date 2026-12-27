"use client";

import React, { useRef, useState } from "react";
import { ArrowUpToLine, Minus, Plus, RotateCw, Shuffle, Sparkles, Trash2 } from "lucide-react";
import { PICTURES, STICKERS, Sticker, VisionPicture } from "@/components/year/visionPictures";
import { generateSafeId } from "@/lib/date";
import { useSavedDraft } from "@/lib/useSavedDraft";
import { LONGEST_NOTE, MOST_ITEMS, readVision, type VisionItem, type VisionKind } from "@/lib/year";

const TRAYS: { kind: VisionKind; label: string }[] = [
  { kind: "picture", label: "Pictures" },
  { kind: "sticker", label: "Stickers" },
  { kind: "word", label: "Words" },
  { kind: "note", label: "Notes" },
];
const WORDS = ["Calm", "Brave", "Healthy", "Curious", "Free", "Kind", "Strong", "Grateful"];
/** Width of each kind in percent of the board. Words are as wide as they need. */
const WIDTH: Record<VisionKind, number> = { picture: 31, sticker: 13, word: 0, note: 28 };
/** Where new things land, spread out so they do not cover each other. */
const SPOTS = [[24, 24], [70, 22], [47, 50], [22, 70], [76, 66], [48, 82], [50, 18], [84, 42], [14, 46], [66, 88], [36, 38], [62, 40]];
const NOTE_COLOURS = ["#fff1a8", "#ffd3df", "#d3efd9", "#d9e4ff"];

const newId = () => generateSafeId().slice(0, 24);
const nudge = (reach: number) => Math.round((Math.random() - 0.5) * 2 * reach);
const between = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
/** A steady choice that stays the same for one item. */
const pick = (id: string, of: number) => [...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % of;

function nameOf(item: VisionItem) {
  if (item.kind === "picture") return `Picture: ${item.text || PICTURES[item.look]?.label || "a place"}`;
  if (item.kind === "sticker") return `Sticker: ${STICKERS[item.look]?.label ?? "flower"}`;
  return `${item.kind === "word" ? "Word" : "Note"}: ${item.text}`;
}

function Pinned({ item }: { item: VisionItem }) {
  if (item.kind === "picture") {
    return (
      <span className="vision-photo">
        <span aria-hidden className="vision-tape" />
        <VisionPicture look={item.look} />
        <span className="vision-hand block min-h-[4.4cqw] break-words px-[0.5cqw] pt-[1.1cqw] text-center text-[2.8cqw] leading-tight">
          {item.text}
        </span>
      </span>
    );
  }
  if (item.kind === "sticker") return <Sticker look={item.look} />;
  if (item.kind === "word") return <span className="vision-word">{item.text}</span>;
  return (
    <span className="vision-note" style={{ background: NOTE_COLOURS[pick(item.id, NOTE_COLOURS.length)] }}>
      <span aria-hidden className="vision-tape" />
      <span className="vision-hand block break-words text-[3.5cqw] leading-[1.25]">{item.text}</span>
    </span>
  );
}

/** A pinboard for the year: pictures, stickers, words and notes you can move about. */
export function VisionBoard({
  year,
  word,
  items: saved,
  onSave,
}: {
  year: number;
  word: string;
  items: VisionItem[];
  onSave: (items: VisionItem[]) => Promise<unknown>;
}) {
  const [items, setItems] = useSavedDraft(saved, onSave, 900);
  const [tray, setTray] = useState<VisionKind>("picture");
  const [chosen, setChosen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [hold, setHold] = useState<{ id: string; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const current = items.find((item) => item.id === chosen) ?? null;
  const full = items.length >= MOST_ITEMS;

  const change = (next: VisionItem[]) => setItems(readVision(next));
  const edit = (id: string, patch: Partial<VisionItem>) =>
    change(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const pin = (kind: VisionKind, look: string, words: string) => {
    if (full) return;
    const [x, y] = SPOTS[items.length % SPOTS.length];
    const item = { id: newId(), kind, look, text: words, x: x + nudge(4), y: y + nudge(4), turn: nudge(7), size: 1 };
    change([...items, item]);
    setChosen(item.id);
  };

  const shuffle = () => {
    const spots = [...SPOTS].sort(() => Math.random() - 0.5);
    change(
      items.map((item, i) => {
        const [x, y] = spots[i % spots.length];
        return { ...item, x: x + nudge(5), y: y + nudge(5), turn: nudge(9) };
      })
    );
  };

  const startMeOff = () => {
    const pictures = ["sunrise", "home", "books", "travel"].map((look, i) => ({
      id: newId(), kind: "picture" as const, look, text: PICTURES[look].label,
      x: [25, 72, 27, 74][i], y: [26, 24, 74, 72][i], turn: [-6, 5, 4, -5][i], size: 1,
    }));
    const extras = [
      { id: newId(), kind: "word" as const, look: "", text: word || "Bloom", x: 50, y: 49, turn: -3, size: 1.2 },
      { id: newId(), kind: "sticker" as const, look: "butterfly", text: "", x: 50, y: 19, turn: 12, size: 1 },
      { id: newId(), kind: "sticker" as const, look: "flower", text: "", x: 50, y: 82, turn: -8, size: 1 },
    ];
    change([...pictures, ...extras]);
  };

  const place = (e: React.PointerEvent) => {
    const box = board.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 };
  };

  const onKeyDown = (e: React.KeyboardEvent, item: VisionItem) => {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
    if (e.key in steps) {
      e.preventDefault();
      edit(item.id, { x: item.x + steps[e.key][0], y: item.y + steps[e.key][1] });
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      change(items.filter((other) => other.id !== item.id));
    }
  };

  const addText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    pin(tray, "", text.trim());
    setText("");
  };

  const tool = "flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 text-sm font-bold text-[var(--text-primary)] transition hover:brightness-95 active:scale-95 disabled:opacity-45";

  return (
    <section className="surface-card p-4 sm:p-6" aria-labelledby="vision-title">
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div>
          <h2 id="vision-title" className="font-editorial text-2xl text-[var(--text-primary)]">Vision board</h2>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">What you want {year} to look like.</p>
        </div>
        {items.length > 1 && (
          <button type="button" onClick={shuffle} className={tool}>
            <Shuffle className="h-4 w-4" /> Shuffle
          </button>
        )}
      </div>

      <div
        ref={board}
        className="vision-board relative mt-4 aspect-square w-full select-none overflow-hidden rounded-[22px] [container-type:inline-size]"
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) setChosen(null);
        }}
      >
        {items.map((item) => {
          const held = hold?.id === item.id ? hold : null;
          return (
            <button
              key={item.id}
              type="button"
              aria-label={nameOf(item)}
              aria-pressed={chosen === item.id}
              onClick={() => setChosen(item.id)}
              onKeyDown={(e) => onKeyDown(e, item)}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                const at = place(e);
                setHold({ id: item.id, x: item.x, y: item.y, dx: item.x - at.x, dy: item.y - at.y, moved: false });
              }}
              onPointerMove={(e) => {
                if (!held) return;
                const at = place(e);
                const x = between(at.x + held.dx, 4, 96);
                const y = between(at.y + held.dy, 4, 96);
                if (held.moved || Math.hypot(x - item.x, y - item.y) > 1) setHold({ ...held, x, y, moved: true });
              }}
              onPointerUp={() => {
                if (held?.moved) edit(item.id, { x: held.x, y: held.y });
                setHold(null);
              }}
              onPointerCancel={() => setHold(null)}
              className="vision-item"
              data-held={held?.moved || undefined}
              data-chosen={chosen === item.id || undefined}
              style={{
                left: `${held?.x ?? item.x}%`,
                top: `${held?.y ?? item.y}%`,
                width: WIDTH[item.kind] ? `${WIDTH[item.kind] * item.size}%` : undefined,
                fontSize: `${6.4 * item.size}cqw`,
                rotate: `${item.turn}deg`,
              }}
            >
              <Pinned item={item} />
            </button>
          );
        })}
        {items.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="max-w-[16rem] rounded-2xl bg-white/85 px-4 py-3 text-[15px] font-semibold text-[#2b1830]">
              Your board is empty. Tap a picture below to pin it, or let Aurelia start it for you.
            </p>
            <button
              type="button"
              onClick={startMeOff}
              className="btn-bloom inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-primary-ink)]"
            >
              <Sparkles className="h-4 w-4" /> Start it for me
            </button>
          </div>
        )}
      </div>

      {current ? (
        <div className="mt-3 space-y-2" role="group" aria-label={`Change ${nameOf(current)}`}>
          {current.kind !== "sticker" && (
            <input
              aria-label="Words on it"
              value={current.text}
              maxLength={current.kind === "note" ? LONGEST_NOTE : 24}
              placeholder="Words on it"
              onChange={(e) => edit(current.id, { text: e.target.value })}
              className="field w-full"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={tool} aria-label="Smaller" disabled={current.size <= 0.6} onClick={() => edit(current.id, { size: current.size - 0.15 })}><Minus className="h-4 w-4" /></button>
            <button type="button" className={tool} aria-label="Bigger" disabled={current.size >= 1.8} onClick={() => edit(current.id, { size: current.size + 0.15 })}><Plus className="h-4 w-4" /></button>
            <button type="button" className={tool} onClick={() => edit(current.id, { turn: ((current.turn + 188) % 360) - 180 })}><RotateCw className="h-4 w-4" /> Turn</button>
            <button type="button" className={tool} onClick={() => change([...items.filter((i) => i.id !== current.id), current])}><ArrowUpToLine className="h-4 w-4" /> Front</button>
            <button type="button" className={tool} onClick={() => { change(items.filter((i) => i.id !== current.id)); setChosen(null); }}><Trash2 className="h-4 w-4" /> Take off</button>
            <button type="button" className={`${tool} ml-auto`} onClick={() => setChosen(null)}>Done</button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-4 gap-1 rounded-full bg-[var(--bg-subtle)] p-1" role="group" aria-label="What to pin">
            {TRAYS.map(({ kind, label }) => (
              <button
                key={kind}
                type="button"
                aria-pressed={tray === kind}
                onClick={() => setTray(kind)}
                className={`min-h-11 rounded-full text-[13px] font-bold transition ${tray === kind ? "nav-pill text-[var(--text-primary)]" : "border border-transparent text-[var(--text-secondary)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {full ? (
            <p className="mt-3 text-sm text-[var(--text-secondary)]">The board is full. Tap something on it to take it off.</p>
          ) : tray === "picture" || tray === "sticker" ? (
            <ul className={`mt-3 grid gap-2 ${tray === "picture" ? "grid-cols-4 sm:grid-cols-6" : "grid-cols-4 sm:grid-cols-8"}`}>
              {Object.entries(tray === "picture" ? PICTURES : STICKERS).map(([look, { label }]) => (
                <li key={look}>
                  <button
                    type="button"
                    aria-label={`Pin ${label}`}
                    title={label}
                    onClick={() => pin(tray, look, tray === "picture" ? label : "")}
                    className={`block w-full overflow-hidden rounded-xl transition hover:-translate-y-0.5 active:scale-95 ${tray === "sticker" ? "p-1.5" : ""}`}
                  >
                    {tray === "picture" ? <VisionPicture look={look} /> : <Sticker look={look} />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3">
              <form onSubmit={addText} className="flex gap-2">
                <input
                  aria-label={tray === "word" ? "A word" : "A note"}
                  value={text}
                  maxLength={tray === "note" ? LONGEST_NOTE : 24}
                  placeholder={tray === "word" ? "A word you want near you" : "Swim in the sea in June"}
                  onChange={(e) => setText(e.target.value)}
                  className="field min-w-0 flex-1"
                />
                <button type="submit" disabled={!text.trim()} className={tool}>Pin it</button>
              </form>
              {tray === "word" && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {WORDS.map((w) => (
                    <button key={w} type="button" onClick={() => pin("word", "", w)} className="min-h-10 rounded-full border border-[var(--border-strong)] px-3.5 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--bg-hover)] active:scale-95">
                      {w}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
