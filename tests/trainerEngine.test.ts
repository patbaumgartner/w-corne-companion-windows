import { describe, it, expect } from 'vitest';
import {
  emptyStats,
  recordHit,
  recordMiss,
  accuracy,
  sampleWeight,
  pickWeightedChar,
  generateLesson,
  initProgress,
  lessonReducer,
  lessonAccuracy,
  type TrainerStats,
} from '../src/trainer/engine';

// Deterministic seeded RNG (mulberry32)
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('trainer engine', () => {
  describe('stats tracking', () => {
    it('starts empty', () => {
      const stats = emptyStats();
      expect(stats.keys).toEqual({});
      expect(stats.tick).toBe(0);
      expect(accuracy(undefined)).toBe(1);
    });

    it('records hits and misses', () => {
      let stats = emptyStats();
      stats = recordHit(stats, 'a');
      stats = recordHit(stats, 'a');
      stats = recordMiss(stats, 'a');
      expect(stats.keys.a).toEqual({
        attempts: 3,
        hits: 2,
        consecutiveMisses: 1,
        lastMissAt: 3,
      });
      expect(accuracy(stats.keys.a)).toBeCloseTo(2 / 3);
    });

    it('clears consecutive misses on a hit', () => {
      let stats = emptyStats();
      stats = recordMiss(stats, 'b');
      stats = recordMiss(stats, 'b');
      expect(stats.keys.b.consecutiveMisses).toBe(2);
      stats = recordHit(stats, 'b');
      expect(stats.keys.b.consecutiveMisses).toBe(0);
    });
  });

  describe('adaptive weighting', () => {
    it('weights unpracticed keys higher than mastered keys', () => {
      const stats = emptyStats();
      const fresh = sampleWeight(undefined, 0);
      let mastered = stats;
      for (let i = 0; i < 20; i++) mastered = recordHit(mastered, 'f');
      expect(sampleWeight(mastered.keys.f, stats.tick)).toBeLessThan(fresh);
    });

    it('weights stale keys higher (spaced repetition review)', () => {
      let stats = emptyStats();
      stats = recordMiss(stats, 'j');
      // A key missed long ago (tick 500 vs lastMissAt ~1) is due for review,
      // so it weighs more than one missed recently (tick 10).
      expect(sampleWeight(stats.keys.j, 500)).toBeGreaterThan(sampleWeight(stats.keys.j, 10));
    });

    it('pickWeightedChar always returns from the pool', () => {
      const pool = ['a', 's', 'd'];
      const stats = emptyStats();
      const rng = seeded(42);
      for (let i = 0; i < 50; i++) {
        expect(pool).toContain(pickWeightedChar(pool, stats, rng));
      }
    });

    it('biased sampling favors weak keys over many draws', () => {
      const pool = ['w', 'l'];
      let stats: TrainerStats = emptyStats();
      for (let i = 0; i < 10; i++) stats = recordMiss(stats, 'w');
      for (let i = 0; i < 10; i++) stats = recordHit(stats, 'l');
      const rng = seeded(7);
      let wCount = 0;
      for (let i = 0; i < 200; i++) {
        if (pickWeightedChar(pool, stats, rng) === 'w') wCount++;
      }
      expect(wCount).toBeGreaterThan(100);
    });
  });

  describe('lesson generation', () => {
    it('generates deterministic lessons with a seeded RNG', () => {
      const opts = { pool: ['a', 'b', 'c'], length: 20, random: seeded(1), stats: emptyStats() };
      const l1 = generateLesson(opts);
      const l2 = generateLesson({ ...opts, random: seeded(1) });
      expect(l1).toBe(l2);
    });

    it('produces space-separated words', () => {
      const lesson = generateLesson({
        pool: ['a', 'b', 'c', 'd'],
        length: 30,
        random: seeded(2),
        stats: emptyStats(),
      });
      expect(lesson.length).toBeGreaterThan(0);
      for (const word of lesson.split(' ')) {
        expect(word.length).toBeGreaterThanOrEqual(2);
      }
    });

    it('handles an empty pool', () => {
      const lesson = generateLesson({
        pool: [],
        length: 10,
        random: seeded(3),
        stats: emptyStats(),
      });
      expect(lesson).toBe('');
    });
  });

  describe('lesson progress', () => {
    it('advances on correct keys and skips spaces', () => {
      let state = initProgress('ab cd', emptyStats());
      state = lessonReducer(state, { type: 'key', char: 'a' });
      expect(state.cursor).toBe(1);
      state = lessonReducer(state, { type: 'key', char: 'b' });
      expect(state.cursor).toBe(2);
      // typing 'c' skips the space
      state = lessonReducer(state, { type: 'key', char: 'c' });
      expect(state.cursor).toBe(4);
    });

    it('records hits in stats', () => {
      let state = initProgress('ab', emptyStats());
      state = lessonReducer(state, { type: 'key', char: 'a' });
      expect(state.hits).toBe(1);
      expect(state.stats.keys.a.hits).toBe(1);
    });

    it('resets to word start on a miss and records it', () => {
      let state = initProgress('ab cd', emptyStats());
      state = lessonReducer(state, { type: 'key', char: 'a' });
      state = lessonReducer(state, { type: 'key', char: 'x' }); // miss 'b'
      expect(state.misses).toBe(1);
      expect(state.cursor).toBe(0); // back to word start
      expect(state.stats.keys.b.consecutiveMisses).toBe(1);
    });

    it('marks lesson finished at the end', () => {
      let state = initProgress('ab', emptyStats());
      state = lessonReducer(state, { type: 'key', char: 'a' });
      state = lessonReducer(state, { type: 'key', char: 'b' });
      expect(state.finished).toBe(true);
    });

    it('computes lesson accuracy', () => {
      let state = initProgress('abc', emptyStats());
      state = lessonReducer(state, { type: 'key', char: 'a' });
      state = lessonReducer(state, { type: 'key', char: 'x' });
      expect(lessonAccuracy(state)).toBe(0.5);
    });
  });
});
