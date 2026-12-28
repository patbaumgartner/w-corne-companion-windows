// Single-keyboard rendering for one layer
// Pure presentational component — fully driven by props.

import type { KeyPosition, Layout } from '../types';
import { PHYSICAL_LAYOUT } from '../data/physicalLayout';
import { resolveBinding } from '../data/vialParser';

interface KeyboardViewProps {
  layout: Layout;
  layerIndex: number;
  pressedKeys: ReadonlySet<string>;
  /** Highlight only (no press feedback) — used for the all-layers overview. */
  highlight?: boolean;
  scale?: number;
}

const KEY_UNIT = 40;

export function KeyboardView({
  layout,
  layerIndex,
  pressedKeys,
  highlight = false,
  scale = 1,
}: KeyboardViewProps) {
  const width = 14.5 * KEY_UNIT; // 12 cols + gap
  const height = 5 * KEY_UNIT;

  return (
    <div
      className="keyboard"
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'top left',
        width,
        height,
        position: 'relative',
      }}
    >
      {PHYSICAL_LAYOUT.map((key: KeyPosition) => {
        const binding = resolveBinding(layout.layers, layerIndex, key.id);
        const isPressed = !highlight && pressedKeys.has(key.id);
        const isEmpty = binding.label === '';

        return (
          <div
            key={key.id}
            className={`key ${isPressed ? 'pressed' : ''} ${key.hand} ${isEmpty ? 'empty' : ''}`}
            style={{
              position: 'absolute',
              left: key.x * KEY_UNIT,
              top: key.y * KEY_UNIT,
              width: (key.w ?? 1) * KEY_UNIT - 4,
              height: (key.h ?? 1) * KEY_UNIT - 4,
              transform: key.rotation ? `rotate(${key.rotation}deg)` : 'none',
            }}
            title={binding.rawCode}
          >
            <div className="key-label">
              {binding.label === '' ? (key.label ?? key.id) : binding.label}
            </div>
            {binding.subLabel && <div className="key-sublabel">{binding.subLabel}</div>}
          </div>
        );
      })}
    </div>
  );
}
