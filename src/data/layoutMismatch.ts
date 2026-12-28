// OS keyboard layout mismatch detection
// Compares the OS locale family (QWERTY vs QWERTZ) against where the loaded
// keymap places Y and Z, so e.g. a US QWERTY keymap on a German system warns.

import type { Layer, KeyBinding } from '../types';

export type LayoutFamily = 'qwerty' | 'qwertz' | 'unknown';

/** Physical Corne key ids for the Y and Z positions (matches useKeyboardState fallback map). */
export const Y_POSITION_KEY_ID = 'R_R0_C0';
export const Z_POSITION_KEY_ID = 'L_R2_C1';

/** Locale-name prefixes (normalized, lowercased, dashes stripped). */
const LOCALE_FAMILY: Record<string, LayoutFamily> = {
  en: 'qwerty',
  us: 'qwerty',
  sv: 'qwerty',
  es: 'qwerty',
  pt: 'qwerty',
  no: 'qwerty',
  nl: 'qwerty',
  fi: 'qwerty',
  it: 'qwerty',
  pl: 'qwertz',
  cs: 'qwertz',
  sk: 'qwertz',
  hu: 'qwertz',
  sl: 'qwertz',
  de: 'qwertz',
  at: 'qwertz',
  ch: 'qwertz',
  da: 'qwertz',
  german: 'qwertz',
};

/** Windows LANGID primary language suffixes (last 4 hex digits of the HKL). */
const LANGID_FAMILY: Record<string, LayoutFamily> = {
  '0409': 'qwerty', // en-US
  '0809': 'qwerty', // en-GB
  '040a': 'qwerty', // es
  '1009': 'qwerty', // en-CA
  '0407': 'qwertz', // de-DE
  '0c07': 'qwertz', // de-CH
  '1407': 'qwertz', // de-AT
  '0405': 'qwertz', // cs-CZ
  '040e': 'qwertz', // hu-HU
  '041b': 'qwertz', // sk-SK
  '0424': 'qwertz', // sl-SI
};

/** Map a Windows language identifier (e.g. "00000409", "0409", "de-DE") to a layout family. */
export function classifyLocale(osLayout: string): LayoutFamily {
  const norm = osLayout.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!norm) return 'unknown';

  // LANGID-based check first — Windows layout names end with the primary LANGID
  const langId = /([0-9a-f]{4})$/.exec(norm)?.[1];
  if (langId && LANGID_FAMILY[langId]) return LANGID_FAMILY[langId];

  for (const [prefix, family] of Object.entries(LOCALE_FAMILY)) {
    if (norm.startsWith(prefix)) return family;
  }

  return 'unknown';
}

/** Resolve a binding on a layer, walking down for transparent keys. */
function resolveChar(layers: Layer[], layerIndex: number, keyId: string): string | undefined {
  for (let i = layerIndex; i >= 0; i--) {
    const binding: KeyBinding | undefined = layers[i]?.bindings?.[keyId];
    if (binding && !binding.isTransparent) return binding.char;
  }
  return undefined;
}

export interface MismatchResult {
  mismatch: boolean;
  reason: string;
}

/**
 * Detect a Y/Z placement mismatch between the OS layout and the keymap base layer.
 * QWERTY keymaps expect 'y' at the Y position and 'z' at the Z position;
 * QWERTZ keymaps expect the reverse.
 */
export function detectLayoutMismatch(
  osLayout: string,
  layers: Layer[],
  baseLayer = 0,
): MismatchResult {
  const family = classifyLocale(osLayout);
  if (family === 'unknown' || layers.length === 0) {
    return { mismatch: false, reason: 'OS keyboard layout could not be classified' };
  }

  const charAtY = (resolveChar(layers, baseLayer, Y_POSITION_KEY_ID) ?? '').toLowerCase();
  const charAtZ = (resolveChar(layers, baseLayer, Z_POSITION_KEY_ID) ?? '').toLowerCase();

  const expectedY = family === 'qwertz' ? 'z' : 'y';
  const expectedZ = family === 'qwertz' ? 'y' : 'z';

  if (charAtY !== expectedY || charAtZ !== expectedZ) {
    return {
      mismatch: true,
      reason:
        `Your OS layout (${osLayout}) is ${family.toUpperCase()}, but the keymap has ` +
        `'${charAtY || '?'}' at the Y position and '${charAtZ || '?'}' at the Z position. ` +
        `Expected '${expectedY}' and '${expectedZ}'.`,
    };
  }

  return { mismatch: false, reason: 'OS layout matches keymap Y/Z positions' };
}
