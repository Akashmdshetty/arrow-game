import React from 'react';
import { X, Play } from 'lucide-react';
import { ALL_ARROW_TYPES, ARROW_DEFINITIONS } from '../../config/arrows';
import { getArrowPalette } from '../../config/teams';
import {
  AIPersonality,
  ArrowType,
  CustomSimulationConfig,
  DifficultyLevel,
} from '../../config/types';

interface CustomSimModalProps {
  config: CustomSimulationConfig;
  onChange: (next: CustomSimulationConfig) => void;
  onStart: () => void;
  onClose: () => void;
}

const PERSONALITIES: AIPersonality[] = [
  'aggressive',
  'defensive',
  'tactical',
  'balanced',
];

const DIFFICULTIES: DifficultyLevel[] = ['casual', 'standard', 'intense', 'omega'];
const DURATIONS = [
  { label: '45s', value: 45 },
  { label: '1m', value: 60 },
  { label: '90s', value: 90 },
  { label: '2m', value: 120 },
  { label: '∞', value: 0 },
];

export const CustomSimModal: React.FC<CustomSimModalProps> = ({
  config,
  onChange,
  onStart,
  onClose,
}) => {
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
          CUSTOM SIMULATION
        </h3>
        <button
          className="neon-btn"
          onClick={onClose}
          style={{ padding: 6, borderRadius: 8 }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Team Count */}
      <div className="glass-card" style={{ borderRadius: 12, padding: 10 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12,
            fontWeight: 700,
            marginBottom: 6,
          }}
        >
          <span>NUMBER OF ARROWS</span>
          <span className="font-display" style={{ color: '#00e5ff' }}>
            {config.teamCount} ARROWS
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
          {[2, 3, 4, 5, 6, 7, 8].map((n) => (
            <button
              key={n}
              className="neon-btn"
              onClick={() => onChange({ ...config, teamCount: n })}
              style={{
                padding: '6px 0',
                borderRadius: 6,
                fontSize: 11,
                borderColor: config.teamCount === n ? '#00e5ff' : undefined,
                color: config.teamCount === n ? '#00e5ff' : undefined,
              }}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {/* Arrow Choice & AI Personalities */}
      <div className="glass-card" style={{ borderRadius: 12, padding: 10 }}>
        <div
          className="font-display"
          style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 8 }}
        >
          CHOOSE EACH ARROW & AI PERSONALITY
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {Array.from({ length: config.teamCount }, (_, idx) => {
            const arrow =
              config.teamArrows[idx] ?? ALL_ARROW_TYPES[idx % ALL_ARROW_TYPES.length];
            const pal = getArrowPalette(arrow);
            const pers = config.teamPersonalities[idx] ?? 'balanced';

            return (
              <div
                key={idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr auto',
                  alignItems: 'center',
                  gap: 8,
                  padding: '5px 8px',
                  borderRadius: 8,
                  background: 'rgba(10, 14, 28, 0.75)',
                }}
              >
                <span
                  className="font-display"
                  style={{ fontSize: 11, color: pal.primaryHex }}
                >
                  A{idx + 1}
                </span>

                <select
                  value={arrow}
                  onChange={(e) => {
                    const next = [...config.teamArrows];
                    next[idx] = e.target.value as ArrowType;
                    onChange({ ...config, teamArrows: next });
                  }}
                  style={{
                    background: '#0a0e1d',
                    color: pal.primaryHex,
                    border: `1px solid ${pal.primaryHex}66`,
                    borderRadius: 6,
                    padding: '4px 6px',
                    fontFamily: 'Rajdhani, sans-serif',
                    fontWeight: 700,
                    fontSize: 12,
                  }}
                >
                  {ALL_ARROW_TYPES.map((t) => {
                    const def = ARROW_DEFINITIONS[t];
                    return (
                      <option key={t} value={t}>
                        {def.symbol} {def.shortName} ({def.name})
                      </option>
                    );
                  })}
                </select>

                <select
                  value={pers}
                  onChange={(e) => {
                    const next = [...config.teamPersonalities];
                    next[idx] = e.target.value as AIPersonality;
                    onChange({ ...config, teamPersonalities: next });
                  }}
                  style={{
                    background: '#0a0e1d',
                    color: '#e3ebff',
                    border: '1px solid rgba(140, 165, 255, 0.3)',
                    borderRadius: 6,
                    padding: '4px 6px',
                    fontFamily: 'Rajdhani, sans-serif',
                    fontWeight: 700,
                    fontSize: 12,
                    textTransform: 'capitalize',
                  }}
                >
                  {PERSONALITIES.map((p) => (
                    <option key={p} value={p}>
                      {p.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>

      {/* Territory, Speed, Duration, Difficulty */}
      <div
        className="glass-card"
        style={{
          borderRadius: 12,
          padding: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            <span>STARTING TERRITORY DENSITY</span>
            <span style={{ color: '#00e5ff' }}>
              {Math.round(config.startingTerritoryRatio * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.45}
            max={0.95}
            step={0.05}
            value={config.startingTerritoryRatio}
            onChange={(e) =>
              onChange({
                ...config,
                startingTerritoryRatio: parseFloat(e.target.value),
              })
            }
            style={{ width: '100%', accentColor: '#00e5ff' }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div>
            <div style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 4 }}>
              BATTLE SPEED
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              {[0.5, 1, 2, 3].map((spd) => (
                <button
                  key={spd}
                  className="neon-btn"
                  onClick={() => onChange({ ...config, battleSpeed: spd })}
                  style={{
                    flex: 1,
                    padding: '5px 0',
                    borderRadius: 6,
                    fontSize: 10,
                    borderColor: config.battleSpeed === spd ? '#00e5ff' : undefined,
                    color: config.battleSpeed === spd ? '#00e5ff' : undefined,
                  }}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 4 }}>
              MATCH DURATION
            </div>
            <div style={{ display: 'flex', gap: 3 }}>
              {DURATIONS.map((d) => (
                <button
                  key={d.value}
                  className="neon-btn"
                  onClick={() =>
                    onChange({ ...config, matchDurationSeconds: d.value })
                  }
                  style={{
                    flex: 1,
                    padding: '5px 2px',
                    borderRadius: 6,
                    fontSize: 9.5,
                    borderColor:
                      config.matchDurationSeconds === d.value
                        ? '#00e5ff'
                        : undefined,
                    color:
                      config.matchDurationSeconds === d.value
                        ? '#00e5ff'
                        : undefined,
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 4 }}>
            AI DIFFICULTY INTENSITY
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
            {DIFFICULTIES.map((diff) => (
              <button
                key={diff}
                className="neon-btn"
                onClick={() => onChange({ ...config, difficulty: diff })}
                style={{
                  padding: '6px 0',
                  borderRadius: 6,
                  fontSize: 10,
                  textTransform: 'uppercase',
                  borderColor: config.difficulty === diff ? '#ff4818' : undefined,
                  color: config.difficulty === diff ? '#ff9d42' : undefined,
                }}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button
        className="neon-btn neon-btn-primary"
        onClick={onStart}
        style={{ padding: '12px 16px', borderRadius: 10, fontSize: 13 }}
      >
        <Play size={15} /> LAUNCH CUSTOM BATTLE
      </button>
    </div>
  );
};
