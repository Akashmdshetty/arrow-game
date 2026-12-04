import React, { useState } from 'react';
import { X, Zap } from 'lucide-react';
import {
  ALL_ARROW_TYPES,
  ARROW_DEFINITIONS,
  COMBO_DEFINITIONS,
  computeArrowStats,
} from '../../config/arrows';
import { ArrowType } from '../../config/types';

interface ArrowCollectionModalProps {
  onClose: () => void;
}

export const ArrowCollectionModal: React.FC<ArrowCollectionModalProps> = ({
  onClose,
}) => {
  const [selected, setSelected] = useState<ArrowType>('blaze');
  const [previewLevel, setPreviewLevel] = useState<number>(1);

  const def = ARROW_DEFINITIONS[selected];
  const stats = computeArrowStats(selected, previewLevel);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 35,
        background: 'rgba(4, 6, 12, 0.92)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        padding: 14,
        gap: 10,
      }}
      className="scroll-y"
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <h3 className="font-display" style={{ margin: 0, fontSize: 16 }}>
          ARROW ARSENAL
        </h3>
        <button
          className="neon-btn"
          onClick={onClose}
          style={{ padding: 6, borderRadius: 8 }}
        >
          <X size={16} />
        </button>
      </div>

      {/* 8 Arrow Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 6,
        }}
      >
        {ALL_ARROW_TYPES.map((type) => {
          const d = ARROW_DEFINITIONS[type];
          const active = selected === type;
          return (
            <button
              key={type}
              className="neon-btn"
              onClick={() => setSelected(type)}
              style={{
                flexDirection: 'column',
                padding: '8px 4px',
                borderRadius: 9,
                fontSize: 10,
                borderColor: active ? d.colorHex : `${d.colorHex}44`,
                background: active ? `${d.colorHex}24` : 'rgba(12, 16, 30, 0.8)',
                color: d.colorHex,
                gap: 4,
              }}
            >
              <svg width="26" height="14" viewBox="0 0 26 14">
                <line
                  x1="2"
                  y1="7"
                  x2="16"
                  y2="7"
                  stroke={d.colorHex}
                  strokeWidth="2.4"
                />
                <polygon points="24,7 14,2 16,7 14,12" fill={d.accentHex} />
              </svg>
              <span>{d.shortName}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Arrow Detail Card */}
      <div
        className="glass-card"
        style={{
          borderRadius: 12,
          padding: 12,
          borderColor: def.colorHex,
          boxShadow: `0 0 22px ${def.colorHex}26`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <div
              className="font-display"
              style={{ fontSize: 15, fontWeight: 800, color: def.colorHex }}
            >
              {def.name}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Energy Cost: {stats.energyCost} | Cooldown: {stats.cooldown.toFixed(2)}s
            </div>
          </div>

          {/* Level selector */}
          <div style={{ display: 'flex', gap: 4 }}>
            {[1, 2, 3, 4, 5].map((lvl) => (
              <button
                key={lvl}
                className="neon-btn"
                onClick={() => setPreviewLevel(lvl)}
                style={{
                  padding: '4px 7px',
                  borderRadius: 6,
                  fontSize: 10,
                  borderColor: previewLevel === lvl ? def.colorHex : undefined,
                  color: previewLevel === lvl ? def.colorHex : undefined,
                }}
              >
                L{lvl}
              </button>
            ))}
          </div>
        </div>

        <p style={{ margin: 0, fontSize: 13, color: '#d7e2ff', lineHeight: 1.35 }}>
          {def.description}
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            fontSize: 12,
          }}
        >
          <StatRow label="Damage" value={Math.round(stats.damage).toString()} color={def.colorHex} />
          <StatRow label="Speed" value={`${Math.round(stats.speed)} px/s`} color={def.colorHex} />
          <StatRow label="Range" value={`${Math.round(stats.range)} px`} color={def.colorHex} />
          <StatRow label="Trail Length" value={`${Math.round(stats.trailLength)}`} color={def.colorHex} />
          {stats.explosionRadius > 0 && (
            <StatRow label="Blast Radius" value={`${Math.round(stats.explosionRadius)} px`} color={def.colorHex} />
          )}
          {stats.splitCount > 0 && (
            <StatRow label="Split Count" value={`${Math.round(stats.splitCount)} bolts`} color={def.colorHex} />
          )}
          {stats.chainCount > 0 && (
            <StatRow label="Chain Targets" value={`${Math.round(stats.chainCount)}`} color={def.colorHex} />
          )}
          {stats.pierceCount > 0 && (
            <StatRow label="Pierce Count" value={`${Math.round(stats.pierceCount)}`} color={def.colorHex} />
          )}
        </div>
      </div>

      {/* Combination Abilities */}
      <div className="glass-card" style={{ borderRadius: 12, padding: 12 }}>
        <div
          className="font-display"
          style={{
            fontSize: 11,
            color: '#ffd166',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 8,
          }}
        >
          <Zap size={13} /> COMBINATION SYNERGIES (LV.2+ UNLOCK)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {COMBO_DEFINITIONS.map((c) => (
            <div
              key={c.id}
              style={{
                padding: '7px 9px',
                borderRadius: 8,
                background: 'rgba(9, 13, 26, 0.78)',
                borderLeft: `3px solid ${c.colorHex}`,
              }}
            >
              <div
                className="font-display"
                style={{ fontSize: 11, color: c.colorHex, fontWeight: 700 }}
              >
                {c.name}
              </div>
              <div style={{ fontSize: 12, color: '#cbd6f5', marginTop: 2 }}>
                {c.description}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const StatRow: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      padding: '4px 8px',
      borderRadius: 6,
      background: 'rgba(10, 14, 28, 0.7)',
    }}
  >
    <span style={{ color: 'var(--text-muted)' }}>{label}</span>
    <span className="font-display" style={{ fontSize: 11, color }}>
      {value}
    </span>
  </div>
);
