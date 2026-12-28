// Adaptive spaced-repetition typing engine (keybr.com-inspired)
// Pure functions only — deterministic given a seeded RNG, fully unit-testable.

// ─── Types ───────────────────────────────────────────────────────────────────

export interface KeyStat {
  /** Total attempts at this character. */
  attempts: number;
  /** Successful attempts. */
  hits: number;
  /** Consecutive misses (used to schedule urgent review). */
  consecutiveMisses: number;
  /** Monotonic counter of the last time this key was missed. */
  lastMissAt: number;
}

export interface TrainerStats {
  /** character -> stats */
  keys: Record<string, KeyStat>;
  /** Monotonic event counter (incremented on every attempt). */
  tick: number;
}

export interface LessonOptions {
  /** Characters to practice with (from the active layer). */
  pool: string[];
  /** Lesson length in characters (excluding spaces). */
  length: number;
  /** Seeded RNG so tests are deterministic. */
  random: () => number;
  /** Current stats — weak keys get more weight. */
  stats: TrainerStats;
  /** Words per lesson line. */
  words?: number;
}

// ─── Stats helpers ───────────────────────────────────────────────────────────

export function emptyStats(): TrainerStats {
  return { keys: {}, tick: 0 };
}

export function accuracy(stat: KeyStat | undefined): number {
  if (!stat || stat.attempts === 0) return 1;
  return stat.hits / stat.attempts;
}

/** Weight for sampling: weak keys (low accuracy) are drawn more often. */
export function sampleWeight(stat: KeyStat | undefined, tick: number): number {
  if (!stat || stat.attempts === 0) return 3; // unpracticed keys get a boost
  const acc = accuracy(stat);
  const urgency = stat.consecutiveMisses > 0 ? 2 + stat.consecutiveMisses : 1;
  const staleness = stat.lastMissAt === 0 ? 1 : 1 + Math.min(tick - stat.lastMissAt, 100) / 100;
  return Math.max(0.1, (1.1 - acc) * urgency * staleness * 3);
}

export function recordHit(stats: TrainerStats, char: string): TrainerStats {
  return record(stats, char, true);
}

export function recordMiss(stats: TrainerStats, char: string): TrainerStats {
  return record(stats, char, false);
}

function record(stats: TrainerStats, char: string, hit: boolean): TrainerStats {
  const prev = stats.keys[char] ?? {
    attempts: 0,
    hits: 0,
    consecutiveMisses: 0,
    lastMissAt: 0,
  };
  const next: KeyStat = {
    attempts: prev.attempts + 1,
    hits: prev.hits + (hit ? 1 : 0),
    consecutiveMisses: hit ? 0 : prev.consecutiveMisses + 1,
    lastMissAt: hit ? prev.lastMissAt : stats.tick + 1,
  };
  return { keys: { ...stats.keys, [char]: next }, tick: stats.tick + 1 };
}

// ─── Lesson generation ───────────────────────────────────────────────────────

/** Weighted character sampling from the pool, biased toward weak keys. */
export function pickWeightedChar(
  pool: string[],
  stats: TrainerStats,
  random: () => number,
): string {
  if (pool.length === 0) return '';
  const weights = pool.map((c) => sampleWeight(stats.keys[c], stats.tick));
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = random() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** Generate a lesson of short "words" built from weighted-sampled characters. */
export function generateLesson(opts: LessonOptions): string {
  const { pool, length, random, stats, words } = opts;
  const chars: string[] = [];
  for (let i = 0; i < length; i++) {
    chars.push(pickWeightedChar(pool, stats, random));
  }
  // Group into words of 2-5 characters separated by spaces
  const chunks: string[] = [];
  let current = '';
  for (const c of chars) {
    current += c;
    if (current.length >= 2 + Math.floor(random() * 4)) {
      chunks.push(current);
      current = '';
    }
  }
  if (current) chunks.push(current);
  const lesson = chunks.slice(0, words ?? 10).join(' ');
  return lesson || chars.join('');
}

// ─── Lesson progress (reducer) ───────────────────────────────────────────────

export interface LessonProgress {
  lesson: string;
  /** Index of the character currently expected (spaces auto-skipped). */
  cursor: number;
  hits: number;
  misses: number;
  finished: boolean;
  stats: TrainerStats;
}

export type LessonAction =
  | { type: 'start'; lesson: string; stats: TrainerStats }
  | { type: 'key'; char: string }
  | { type: 'advance' };

export function initProgress(lesson: string, stats: TrainerStats): LessonProgress {
  return { lesson, cursor: 0, hits: 0, misses: 0, finished: false, stats };
}

export function lessonReducer(state: LessonProgress, action: LessonAction): LessonProgress {
  switch (action.type) {
    case 'start':
      return initProgress(action.lesson, action.stats);
    case 'advance':
      return { ...state, cursor: Math.min(state.cursor + 1, state.lesson.length) };
    case 'key': {
      if (state.finished) return state;
      // Skip over spaces the user "typed" implicitly
      let cursor = state.cursor;
      while (cursor < state.lesson.length && state.lesson[cursor] === ' ' && action.char !== ' ') {
        cursor += 1;
      }
      if (cursor >= state.lesson.length) return state;

      const expected = state.lesson[cursor];
      const hit = action.char === expected;
      if (hit) {
        const stats = recordHit(state.stats, expected);
        const finished = cursor + 1 >= state.lesson.length;
        return {
          ...state,
          cursor: cursor + 1,
          hits: state.hits + 1,
          finished,
          stats,
        };
      }
      const stats = recordMiss(state.stats, expected);
      // On a miss, reset to the start of the word so the user re-practices it
      let wordStart = cursor;
      while (wordStart > 0 && state.lesson[wordStart - 1] !== ' ') wordStart -= 1;
      return { ...state, cursor: wordStart, misses: state.misses + 1, stats };
    }
    default:
      return state;
  }
}

/** Overall accuracy for display. */
export function lessonAccuracy(state: LessonProgress): number {
  const total = state.hits + state.misses;
  return total === 0 ? 1 : state.hits / total;
}
