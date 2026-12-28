import { describe, it, expect } from 'vitest';
import {
  classifyLocale,
  detectLayoutMismatch,
  Y_POSITION_KEY_ID,
  Z_POSITION_KEY_ID,
} from '../src/data/layoutMismatch';
import { DEFAULT_LAYOUT } from '../src/data/defaultLayout';
import type { Layer } from '../src/types';

function makeLayers(yChar: string, zChar: string): Layer[] {
  return [
    {
      id: 'layer-0',
      name: 'Base',
      bindings: {
        [Y_POSITION_KEY_ID]: { label: yChar.toUpperCase(), char: yChar, code: [], rawCode: 'KC_X' },
        [Z_POSITION_KEY_ID]: { label: zChar.toUpperCase(), char: zChar, code: [], rawCode: 'KC_X' },
      },
    },
  ];
}

describe('layoutMismatch', () => {
  describe('classifyLocale', () => {
    it('classifies Windows LANGIDs', () => {
      expect(classifyLocale('00000409')).toBe('qwerty'); // en-US
      expect(classifyLocale('00000407')).toBe('qwertz'); // de-DE
      expect(classifyLocale('00000c07')).toBe('qwertz'); // de-CH
    });

    it('classifies locale names', () => {
      expect(classifyLocale('en-US')).toBe('qwerty');
      expect(classifyLocale('de-DE')).toBe('qwertz');
      expect(classifyLocale('German')).toBe('qwertz');
    });

    it('returns unknown for unrecognized layouts', () => {
      expect(classifyLocale('')).toBe('unknown');
      expect(classifyLocale('xx-XX')).toBe('unknown');
    });
  });

  describe('detectLayoutMismatch', () => {
    it('does not warn when a US keymap is used with a US locale', () => {
      const layers = makeLayers('y', 'z');
      const result = detectLayoutMismatch('00000409', layers);
      expect(result.mismatch).toBe(false);
    });

    it('warns when a US QWERTY keymap (y/z) is used with a German locale', () => {
      const layers = makeLayers('y', 'z');
      const result = detectLayoutMismatch('00000407', layers);
      expect(result.mismatch).toBe(true);
      expect(result.reason).toContain('QWERTZ');
    });

    it('does not warn when a QWERTZ keymap (z/y) is used with a German locale', () => {
      const layers = makeLayers('z', 'y');
      const result = detectLayoutMismatch('de-DE', layers);
      expect(result.mismatch).toBe(false);
    });

    it('does not warn for unknown locales', () => {
      const layers = makeLayers('y', 'z');
      const result = detectLayoutMismatch('unknown', layers);
      expect(result.mismatch).toBe(false);
    });

    it('produces a helpful reason for the shipped default layout on a German locale', () => {
      // The default Miryoku layout is US-based: y at Y position, z at Z position
      const result = detectLayoutMismatch('00000407', DEFAULT_LAYOUT.layers);
      expect(result.reason).toContain('Y position');
      expect(result.reason).toContain('Z position');
    });

    it('handles empty layers', () => {
      const result = detectLayoutMismatch('00000409', []);
      expect(result.mismatch).toBe(false);
    });
  });
});
