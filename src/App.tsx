// Corne Companion — always-on-top layer overlay for the W-Corne split keyboard

import { useCallback, useEffect, useMemo, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useKeyboardState } from './hooks/useKeyboardState';
import { DEFAULT_LAYOUT } from './data/defaultLayout';
import { parseVialConfig } from './data/vialParser';
import { detectLayoutMismatch } from './data/layoutMismatch';
import { KeyboardView } from './components/KeyboardView';
import { SettingsPanel } from './components/SettingsPanel';
import { TypingTutor } from './components/TypingTutor';
import type { Layout, OverlayConfig } from './types';
import './App.css';

const CONFIG_STORAGE_KEY = 'corne-companion:config';

const DEFAULT_CONFIG: OverlayConfig = {
  screen: 0,
  position: { x: 100, y: 100 },
  size: { width: 480, height: 320 },
  opacity: 0.95,
  showAllLayers: false,
  highlightPressedKeys: true,
  clickThrough: true,
};

function loadConfig(): OverlayConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    return { ...DEFAULT_CONFIG, ...(JSON.parse(raw) as Partial<OverlayConfig>) };
  } catch {
    return DEFAULT_CONFIG;
  }
}

interface VialJson {
  layout?: unknown;
  settings?: Record<string, unknown>;
}

function isVialJson(value: unknown): value is VialJson {
  return typeof value === 'object' && value !== null && Array.isArray((value as VialJson).layout);
}

function App() {
  const [layout, setLayout] = useState<Layout>(DEFAULT_LAYOUT);
  const [config, setConfig] = useState<OverlayConfig>(loadConfig);
  const [showSettings, setShowSettings] = useState(false);
  const [osLayoutName, setOsLayoutName] = useState('unknown');
  const [importError, setImportError] = useState<string | null>(null);
  const [warningDismissed, setWarningDismissed] = useState(false);

  const { currentLayerIndex, setLayerIndex, activeKeys } = useKeyboardState(layout);
  const pressedKeys = useMemo(
    () => (config.highlightPressedKeys ? new Set(activeKeys) : new Set<string>()),
    [config.highlightPressedKeys, activeKeys],
  );

  // Persist + apply config changes (opacity, click-through)
  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // storage unavailable — settings just won't persist
    }
    void invoke('set_opacity', { opacity: config.opacity }).catch(() => {
      // running outside Tauri (e.g. plain browser dev) — ignore
    });
    void invoke('set_click_through', { enabled: config.clickThrough }).catch(() => {
      // running outside Tauri — ignore
    });
  }, [config]);

  // Apply click-through on first mount (default config is clickThrough: true)
  useEffect(() => {
    void invoke('set_click_through', { enabled: config.clickThrough }).catch(() => {
      // running outside Tauri — ignore
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    void invoke<string>('get_os_keyboard_layout')
      .then((name) => setOsLayoutName(name ?? 'unknown'))
      .catch(() => setOsLayoutName('unknown'));
  }, []);

  const mismatch = useMemo(
    () => detectLayoutMismatch(osLayoutName, layout.layers),
    [osLayoutName, layout],
  );

  const patchConfig = useCallback((patch: Partial<OverlayConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleImportVial = useCallback(
    (json: unknown, fileName: string) => {
      try {
        if (!isVialJson(json)) {
          setImportError(`${fileName} is not a Vial keymap (no "layout" array found)`);
          return;
        }
        const imported = parseVialConfig({
          layout: json.layout as (string | number)[][][],
          settings: json.settings as Record<string, number | string> | undefined,
        });
        if (imported.layers.length === 0) {
          setImportError(`${fileName} contains no layers`);
          return;
        }
        setLayout(imported);
        setLayerIndex(0);
        setImportError(null);
        setWarningDismissed(false);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        setImportError(`Could not parse ${fileName}: ${message}`);
      }
    },
    [setLayerIndex],
  );

  const showWarning = mismatch.mismatch && !warningDismissed && osLayoutName !== 'unknown';

  return (
    <div className="app">
      {showWarning && (
        <div className="warning-banner" role="alert">
          <h3>⚠️ Keyboard Layout Mismatch</h3>
          <p>{mismatch.reason}</p>
          <button onClick={() => setWarningDismissed(true)}>Continue anyway</button>
        </div>
      )}

      {importError && (
        <div className="import-error" role="alert">
          {importError}
          <button onClick={() => setImportError(null)}>✕</button>
        </div>
      )}

      <div className="toolbar" data-tauri-drag-region>
        <div className="layer-tabs">
          {layout.layers.map((layer, idx) => (
            <button
              key={layer.id}
              className={idx === currentLayerIndex ? 'active' : ''}
              onClick={() => setLayerIndex(idx)}
            >
              {layer.name}
            </button>
          ))}
        </div>
        <button
          className="settings-toggle"
          aria-label="Settings"
          onClick={() => setShowSettings((v) => !v)}
        >
          ⚙️
        </button>
      </div>

      {showSettings && (
        <SettingsPanel
          config={config}
          onChange={patchConfig}
          onImportVial={handleImportVial}
          layoutName={layout.name}
          osLayoutName={osLayoutName}
        />
      )}

      {config.showAllLayers ? (
        <div className="all-layers">
          {layout.layers.map((layer, idx) => (
            <section
              key={layer.id}
              className={idx === currentLayerIndex ? 'layer-section active' : 'layer-section'}
            >
              <h5>{layer.name}</h5>
              <KeyboardView
                layout={layout}
                layerIndex={idx}
                pressedKeys={idx === currentLayerIndex ? pressedKeys : new Set<string>()}
                highlight={idx !== currentLayerIndex}
                scale={0.42}
              />
            </section>
          ))}
        </div>
      ) : (
        <KeyboardView
          layout={layout}
          layerIndex={currentLayerIndex}
          pressedKeys={pressedKeys}
          scale={Math.min(config.size.width / 580, 1)}
        />
      )}

      <TypingTutor layout={layout} currentLayerIndex={currentLayerIndex} />
    </div>
  );
}

export default App;
