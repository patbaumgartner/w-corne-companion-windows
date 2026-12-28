// Settings panel — overlay configuration and Vial keymap import

import { useRef } from 'react';
import type { OverlayConfig } from '../types';

interface SettingsPanelProps {
  config: OverlayConfig;
  onChange: (patch: Partial<OverlayConfig>) => void;
  onImportVial: (json: unknown, fileName: string) => void;
  layoutName: string;
  osLayoutName: string;
}

export function SettingsPanel({
  config,
  onChange,
  onImportVial,
  layoutName,
  osLayoutName,
}: SettingsPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    const text = await file.text();
    onImportVial(JSON.parse(text), file.name);
  };

  return (
    <div className="settings-panel">
      <div className="settings-row">
        <label htmlFor="opacity">Opacity</label>
        <input
          id="opacity"
          type="range"
          min={0.3}
          max={1}
          step={0.05}
          value={config.opacity}
          onChange={(e) => onChange({ opacity: Number(e.target.value) })}
        />
        <span className="settings-value">{Math.round(config.opacity * 100)}%</span>
      </div>

      <div className="settings-row">
        <label>
          <input
            type="checkbox"
            checked={config.showAllLayers}
            onChange={(e) => onChange({ showAllLayers: e.target.checked })}
          />
          Show all layers
        </label>
        <label>
          <input
            type="checkbox"
            checked={config.highlightPressedKeys}
            onChange={(e) => onChange({ highlightPressedKeys: e.target.checked })}
          />
          Highlight pressed keys
        </label>
        <label>
          <input
            type="checkbox"
            checked={config.clickThrough}
            onChange={(e) => onChange({ clickThrough: e.target.checked })}
          />
          Click-through
        </label>
      </div>

      <div className="settings-row">
        <button className="settings-button" onClick={() => fileInputRef.current?.click()}>
          📂 Load Vial keymap…
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
        <span className="settings-value">
          {layoutName} · OS: {osLayoutName}
        </span>
      </div>
    </div>
  );
}
