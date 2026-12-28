// Typing tutor — adaptive spaced-repetition practice built on the trainer engine.

import { useCallback, useEffect, useMemo, useReducer } from 'react';
import type { Layout } from '../types';
import { buildCharMap } from '../data/vialParser';
import {
  emptyStats,
  generateLesson,
  initProgress,
  lessonAccuracy,
  lessonReducer,
} from '../trainer/engine';

interface TypingTutorProps {
  layout: Layout;
  currentLayerIndex: number;
}

/** Collect the practice pool: characters reachable from the active layer. */
function buildPool(layout: Layout, layerIndex: number): string[] {
  const pool = new Set<string>();
  for (const [char] of buildCharMap(layout.layers)) {
    if (/^[a-z0-9]$/.test(char)) pool.add(char);
  }
  // Always include the active layer's own characters, even if the char map
  // attributes them elsewhere.
  const layer = layout.layers[layerIndex];
  if (layer) {
    for (const binding of Object.values(layer.bindings)) {
      if (binding.char?.length === 1) pool.add(binding.char.toLowerCase());
    }
  }
  return [...pool].filter((c) => c !== ' ');
}

export function TypingTutor({ layout, currentLayerIndex }: TypingTutorProps) {
  const pool = useMemo(() => buildPool(layout, currentLayerIndex), [layout, currentLayerIndex]);

  const [progress, dispatch] = useReducer(lessonReducer, pool, (initialPool) =>
    initProgress(
      generateLesson({ pool: initialPool, length: 30, random: Math.random, stats: emptyStats() }),
      emptyStats(),
    ),
  );

  const newLesson = useCallback(
    (stats = progress.stats) => generateLesson({ pool, length: 30, random: Math.random, stats }),
    [pool, progress.stats],
  );

  // New lesson (with the accumulated adaptive stats) when the layer changes
  useEffect(() => {
    dispatch({ type: 'start', lesson: newLesson(progress.stats), stats: progress.stats });
    // Only re-run when the practice pool changes (layer/layout switch)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool]);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
    e.preventDefault();
    dispatch({ type: 'key', char: e.key.toLowerCase() });
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const restart = () => dispatch({ type: 'start', lesson: newLesson(), stats: progress.stats });

  const accuracy = Math.round(lessonAccuracy(progress) * 100);
  const chars = progress.lesson.split('');

  return (
    <div className="typing-tutor">
      <div className="tutor-header">
        <h4>🎯 Practice — adaptive to your weak keys</h4>
        <button className="settings-button" onClick={restart}>
          New lesson
        </button>
      </div>
      <div className="lesson-text">
        {chars.map((char, i) => (
          <span
            key={i}
            className={
              progress.finished
                ? 'correct'
                : i === progress.cursor
                  ? 'highlight'
                  : i < progress.cursor
                    ? 'correct'
                    : ''
            }
          >
            {char === ' ' ? '\u00A0' : char}
          </span>
        ))}
      </div>
      <div className="stats">
        {progress.finished
          ? `Done! Accuracy ${accuracy}% — nice work.`
          : `${progress.hits + progress.misses} typed · ${accuracy}% accuracy`}
      </div>
    </div>
  );
}
