// Learner-facing lesson completion: which katas *this reader* has finished.
//
// Distinct from `KatasProgress` (build/authoring status): this is per-learner state,
// toggled in the UI, persisted in IndexedDB (its own `lessons` store) so it works
// offline and can later sync to the SkillzEngine LMS. Records are keyed by kata id
// with a { completedAt } timestamp for last-write-wins merges.
//
// Embedded in SkillzEngine, SkillzEngine owns progress instead: the completed set comes
// from the bridge, completing is one-way, and this browser's own store is left alone.
//
// React reads it through `useCompletedLessons()` / `useLessonComplete(id)` (backed by
// useSyncExternalStore); imperative callers use the `Lessons` object, also exposed as
// `window.KatasLessons`.

import * as React from "react";
import { katas } from "./content";
import { createKvStore } from "./kv-store";
import { getCompleted, isEmbedded, reportCompleted, subscribeCompleted } from "./skillzengine-bridge";

interface LessonRecord {
  completedAt: number;
}

const store = isEmbedded ? null : createKvStore("skillz-katas", "lessons");

// Immutable snapshot for useSyncExternalStore: its identity changes only on write.
let completed: ReadonlySet<string> = new Set<string>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

const ready: Promise<void> = (store?.getAll() ?? Promise.resolve({}))
  .then((rows) => {
    completed = new Set(Object.keys(rows));
    emit();
  })
  .catch(() => {
    /* storage unavailable: start empty */
  });

if (isEmbedded) {
  subscribeCompleted(() => {
    completed = getCompleted();
    emit();
  });
}

function setComplete(id: string, done: boolean): void {
  if (done === completed.has(id)) return;
  if (isEmbedded) {
    if (done) reportCompleted(id);
    return;
  }
  const next = new Set(completed);
  if (done) {
    next.add(id);
    void store?.set(id, { completedAt: Date.now() } satisfies LessonRecord);
  } else {
    next.delete(id);
    void store?.remove(id);
  }
  completed = next;
  emit();
}

export const Lessons = {
  /** Resolves once persisted completion has hydrated from IndexedDB. */
  ready,
  /** Total number of lessons (katas). */
  total(): number {
    return katas.length;
  },
  count(): number {
    return completed.size;
  },
  percent(): number {
    return katas.length ? Math.round((completed.size / katas.length) * 100) : 0;
  },
  isComplete(id: string): boolean {
    return completed.has(id);
  },
  completedIds(): string[] {
    return [...completed];
  },
  complete(id: string): void {
    setComplete(id, true);
  },
  uncomplete(id: string): void {
    setComplete(id, false);
  },
  toggle(id: string): void {
    setComplete(id, !completed.has(id));
  },
  /** Clear all completion (this learner starts over). */
  reset(): void {
    if (isEmbedded || completed.size === 0) return;
    completed = new Set();
    void store?.clear();
    emit();
  },
  /** Subscribe to changes; returns an unsubscribe fn. */
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  /** Current snapshot (stable identity between writes), for useSyncExternalStore. */
  snapshot(): ReadonlySet<string> {
    return completed;
  },
};

export type LessonsApi = typeof Lessons;

// ── React bindings ─────────────────────────────────────────────────────────
/** The reactive set of completed lesson ids. */
export function useCompletedLessons(): ReadonlySet<string> {
  return React.useSyncExternalStore(Lessons.subscribe, Lessons.snapshot, Lessons.snapshot);
}

/** Whether a specific lesson is complete (re-renders on change). */
export function useLessonComplete(id: string): boolean {
  return useCompletedLessons().has(id);
}

/** Reactive { count, total, percent } for progress indicators. */
export function useLessonsProgress(): { count: number; total: number; percent: number } {
  const set = useCompletedLessons();
  const total = katas.length;
  return { count: set.size, total, percent: total ? Math.round((set.size / total) * 100) : 0 };
}

// Expose for console / LMS bridge (browser only).
if (typeof window !== "undefined") {
  (window as unknown as { KatasLessons: LessonsApi }).KatasLessons = Lessons;
}
