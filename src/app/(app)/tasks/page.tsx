"use client";

import React, { useMemo, useState } from "react";
import { Filter, Layers, Plus, Search, ArrowUpDown } from "lucide-react";
import { useAurelia } from "@/components/providers/AureliaProvider";
import { TaskCard } from "@/components/tasks/TaskCard";
import { addDays } from "@/lib/date";
import { useHydratedToday } from "@/lib/useHydratedDate";
import { DEFAULT_CATEGORIES, PRIORITY_META } from "@/lib/themes";
import type { TaskPriority } from "@/types/aurelia";

type StatusFilter =
  | "all"
  | "scheduled"
  | "in_progress"
  | "completed"
  | "left_out"
  | "archived";

type DateRangePreset = "all" | "today" | "week" | "month" | "custom";
type SortOption = "date_asc" | "date_desc" | "priority" | "title";

export default function AllTasksPage() {
  const { tasks, openQuickAdd } = useAurelia();
  const { todayKey } = useHydratedToday();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const t of tasks) {
      if (t.category) set.add(t.category);
    }
    return Array.from(set);
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const weekEnd = addDays(todayKey, 7);
    const monthPrefix = todayKey.slice(0, 7);

    const list = tasks.filter((t) => {
      if (q) {
        const hay = `${t.title} ${t.content} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (statusFilter === "left_out") {
        if (
          !(
            t.scheduled_date < todayKey &&
            (t.status === "scheduled" || t.status === "in_progress")
          )
        ) {
          return false;
        }
      } else if (statusFilter !== "all" && t.status !== statusFilter) {
        return false;
      }

      if (categoryFilter !== "all" && t.category !== categoryFilter) {
        return false;
      }

      if (priorityFilter !== "all" && t.priority !== priorityFilter) {
        return false;
      }

      if (dateRange === "today" && t.scheduled_date !== todayKey) {
        return false;
      }
      if (
        dateRange === "week" &&
        (t.scheduled_date < todayKey || t.scheduled_date > weekEnd)
      ) {
        return false;
      }
      if (
        dateRange === "month" &&
        !t.scheduled_date.startsWith(monthPrefix)
      ) {
        return false;
      }
      if (dateRange === "custom") {
        if (customFrom && t.scheduled_date < customFrom) return false;
        if (customTo && t.scheduled_date > customTo) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "date_asc") {
        return `${a.scheduled_date}${a.start_time ?? "99:99"}`.localeCompare(
          `${b.scheduled_date}${b.start_time ?? "99:99"}`
        );
      }
      if (sortBy === "date_desc") {
        return `${b.scheduled_date}${b.start_time ?? "00:00"}`.localeCompare(
          `${a.scheduled_date}${a.start_time ?? "00:00"}`
        );
      }
      if (sortBy === "priority") {
        return (
          (PRIORITY_META[b.priority as TaskPriority]?.rank ?? 0) -
          (PRIORITY_META[a.priority as TaskPriority]?.rank ?? 0)
        );
      }
      return a.title.localeCompare(b.title);
    });
  }, [
    tasks,
    query,
    statusFilter,
    categoryFilter,
    priorityFilter,
    dateRange,
    customFrom,
    customTo,
    sortBy,
    todayKey,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
            Master Archive
          </p>
          <h1 className="font-editorial mt-1 text-4xl text-[var(--text-primary)] sm:text-5xl">
            All Tasks & <span className="italic">Categories</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={() => openQuickAdd()}
          className="inline-flex items-center gap-2 self-start rounded-2xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-ink)] shadow-xs sm:self-auto"
        >
          <Plus className="h-4 w-4" /> New Task
        </button>
      </div>

      {/* Search & Multi-Dimensional Filters */}
      <section className="surface-card space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, full notes, or categories..."
              className="w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
              <Filter className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-transparent font-medium text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] focus:outline-none"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs">
              <ArrowUpDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent font-medium text-[var(--text-primary)] focus:outline-none"
              >
                <option value="date_desc">Date: Newest</option>
                <option value="date_asc">Date: Earliest</option>
                <option value="priority">Highest Priority</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Status & Date Range Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All"],
                ["scheduled", "Scheduled"],
                ["in_progress", "In Progress"],
                ["completed", "Completed"],
                ["left_out", "Left-Out"],
                ["archived", "Archived"],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  statusFilter === key
                    ? "bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                ["all", "Any Date"],
                ["today", "Today"],
                ["week", "Next 7d"],
                ["month", "This Month"],
                ["custom", "Custom"],
              ] as [DateRangePreset, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDateRange(key)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  dateRange === key
                    ? "bg-[var(--text-primary)] text-[var(--bg-canvas)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {dateRange === "custom" && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              From:
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              To:
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="tabular-time rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>
        )}
      </section>

      {/* Results */}
      <div className="flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5" />
          <span className="tabular-time font-semibold text-[var(--text-primary)]">
            {filteredTasks.length}
          </span>{" "}
          matching items
        </span>
      </div>

      {filteredTasks.length === 0 ? (
        <div className="surface-card py-14 text-center">
          <p className="font-editorial text-3xl text-[var(--text-primary)]">
            No matching tasks found
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Try clearing your search or broadening your category and date filters.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => (
            <TaskCard key={task.id} task={task} showDate />
          ))}
        </div>
      )}
    </div>
  );
}
