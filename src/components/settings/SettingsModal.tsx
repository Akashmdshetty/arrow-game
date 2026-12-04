import React from 'react';
import { X, Volume2, Music, Sparkles, Camera } from 'lucide-react';
import { GameSettings, QualityPreset } from '../../config/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const QUALITIES: QualityPreset[] = ['low', 'medium', 'high', 'ultra'];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 40,
        background: 'rgba(4, 6, 12, 0.84)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="glass-card"
        style={{
          width: '100%',
          maxHeight: '92%',
          borderRadius: 16,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <h3 className="font-display" style={{ margin: 0, fontSize: 16 }}>
            SYSTEM SETTINGS
          </h3>
          <button
            className="neon-btn"
            onClick={onClose}
            style={{ padding: 6, borderRadius: 8 }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Graphics Quality */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 700,
              color: '#b4c2e6',
              marginBottom: 8,
            }}
          >
            <Sparkles size={14} color="#00e5ff" /> RENDER QUALITY
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 6,
            }}
          >
            {QUALITIES.map((q) => {
              const active = settings.quality === q;
              return (
                <button
                  key={q}
                  className="neon-btn"
                  onClick={() => onChange({ ...settings, quality: q })}
                  style={{
                    padding: '8px 6px',
                    borderRadius: 8,
                    fontSize: 11,
                    textTransform: 'uppercase',
                    borderColor: active ? '#00e5ff' : undefined,
                    color: active ? '#00e5ff' : undefined,
                    background: active ? 'rgba(0, 229, 255, 0.16)' : undefined,
                  }}
                >
                  {q}
                </button>
              );
            })}
          </div>
        </div>

        {/* Audio Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <Volume2 size={15} color="#ff2a55" /> Sound Effects
            </span>
            <button
              className="neon-btn"
              onClick={() =>
                onChange({ ...settings, sfxEnabled: !settings.sfxEnabled })
              }
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                fontSize: 10,
                borderColor: settings.sfxEnabled ? '#00f59b' : undefined,
                color: settings.sfxEnabled ? '#00f59b' : '#8b97b8',
              }}
            >
              {settings.sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.sfxVolume}
            onChange={(e) =>
              onChange({ ...settings, sfxVolume: parseFloat(e.target.value) })
            }
            style={{ width: '100%', accentColor: '#ff2a55' }}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
              <Music size={15} color="#c83bff" /> Synth Ambience
            </span>
            <button
              className="neon-btn"
              onClick={() =>
                onChange({ ...settings, musicEnabled: !settings.musicEnabled })
              }
              style={{
                padding: '4px 10px',
                borderRadius: 6,
                fontSize: 10,
                borderColor: settings.musicEnabled ? '#00f59b' : undefined,
                color: settings.musicEnabled ? '#00f59b' : '#8b97b8',
              }}
            >
              {settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) =>
              onChange({ ...settings, musicVolume: parseFloat(e.target.value) })
            }
            style={{ width: '100%', accentColor: '#c83bff' }}
          />
        </div>

        {/* Visual & Camera Toggles */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <ToggleRow
            icon={<Camera size={14} color="#00e5ff" />}
            label="Cinematic Ultimate Camera"
            checked={settings.cinematicCamera}
            onToggle={() =>
              onChange({
                ...settings,
                cinematicCamera: !settings.cinematicCamera,
              })
            }
          />
          <ToggleRow
            label="Glowing Territory Borders"
            checked={settings.showTerritoryBorders}
            onToggle={() =>
              onChange({
                ...settings,
                showTerritoryBorders: !settings.showTerritoryBorders,
              })
            }
          />
          <ToggleRow
            label="Floating Damage Telemetry"
            checked={settings.showDamageNumbers}
            onToggle={() =>
              onChange({
                ...settings,
                showDamageNumbers: !settings.showDamageNumbers,
              })
            }
          />
        </div>

        <button
          className="neon-btn neon-btn-primary"
          onClick={onClose}
          style={{ padding: '10px 14px', borderRadius: 10, fontSize: 12 }}
        >
          APPLY & RETURN
        </button>
      </div>
    </div>
  );
};

const ToggleRow: React.FC<{
  icon?: React.ReactNode;
  label: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ icon, label, checked, onToggle }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '6px 8px',
      borderRadius: 8,
      background: 'rgba(12, 16, 32, 0.7)',
    }}
  >
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
      {icon}
      {label}
    </span>
    <button
      className="neon-btn"
      onClick={onToggle}
      style={{
        padding: '4px 10px',
        borderRadius: 6,
        fontSize: 10,
        borderColor: checked ? '#00e5ff' : undefined,
        color: checked ? '#00e5ff' : '#8b97b8',
      }}
    >
      {checked ? 'ENABLED' : 'OFF'}
    </button>
  </div>
);
