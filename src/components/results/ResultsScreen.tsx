import React from 'react';
import { Trophy, RotateCcw, Home, Sliders } from 'lucide-react';
import { ALL_ARROW_TYPES, ARROW_DEFINITIONS } from '../../config/arrows';
import { SimulationSnapshot } from '../../config/types';

interface ResultsScreenProps {
  snapshot: SimulationSnapshot;
  onRematch: () => void;
  onChangeMode: () => void;
  onMainMenu: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.round(sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m ${r}s`;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  snapshot,
  onRematch,
  onChangeMode,
  onMainMenu,
}) => {
  const sorted = [...snapshot.teams].sort(
    (a, b) => b.territoryPercent - a.territoryPercent
  );
  const winner =
    snapshot.teams.find((t) => t.id === snapshot.winnerTeamId) ?? sorted[0];

  const totalAttacks = snapshot.teams.reduce((s, t) => s + t.attacksLaunched, 0);
  const totalCaptures = snapshot.teams.reduce((s, t) => s + t.captures, 0);
  const totalDamage = snapshot.teams.reduce((s, t) => s + t.damageDealt, 0);

  // Aggregate arrow stats across match
  const arrowTotals = ALL_ARROW_TYPES.map((type) => {
    let launched = 0;
    let damage = 0;
    let captures = 0;
    for (const t of snapshot.teams) {
      launched += t.arrowStats[type]?.launched ?? 0;
      damage += t.arrowStats[type]?.damage ?? 0;
      captures += t.arrowStats[type]?.captures ?? 0;
    }
    return { type, launched, damage: Math.round(damage), captures };
  }).filter((r) => r.launched > 0);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 30,
        background: 'rgba(5, 6, 12, 0.86)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        flexDirection: 'column',
        padding: 16,
        gap: 12,
      }}
      className="scroll-y"
    >
      {/* Winner Hero Banner */}
      <div
        className="glass-card toast-enter"
        style={{
          borderRadius: 14,
          padding: 16,
          textAlign: 'center',
          borderColor: winner.colorHex,
          boxShadow: `0 0 36px ${winner.colorHex}44`,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 12px',
            borderRadius: 99,
            background: `${winner.colorHex}22`,
            color: winner.colorHex,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.1em',
            marginBottom: 8,
          }}
        >
          <Trophy size={14} />
          {snapshot.winReason === 'domination'
            ? 'TOTAL DOMINATION VICTORY'
            : snapshot.winReason === 'survival'
            ? 'CITADEL SURVIVAL VICTORY'
            : 'TERRITORY MAJORITY VICTORY'}
        </div>

        <h2
          className="font-display"
          style={{
            margin: 0,
            fontSize: 22,
            color: '#ffffff',
            textShadow: `0 0 18px ${winner.colorHex}`,
          }}
        >
          {winner.symbol} {winner.name}
        </h2>
        <div
          className="font-display"
          style={{
            fontSize: 28,
            fontWeight: 900,
            color: winner.colorHex,
            marginTop: 4,
          }}
        >
          {winner.territoryPercent.toFixed(1)}% TERRITORY
        </div>
      </div>

      {/* Key Match Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 8,
        }}
      >
        <MetricTile label="DURATION" value={formatDuration(snapshot.elapsedTime)} />
        <MetricTile label="ATTACKS" value={totalAttacks.toLocaleString()} />
        <MetricTile label="CAPTURES" value={totalCaptures.toLocaleString()} />
        <MetricTile label="DAMAGE" value={Math.round(totalDamage).toLocaleString()} />
      </div>

      {/* Territory Over Time Chart */}
      {snapshot.timeline.length > 1 && (
        <div className="glass-card" style={{ borderRadius: 12, padding: 12 }}>
          <div
            className="font-display"
            style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 8 }}
          >
            TERRITORY CONTROL TIMELINE
          </div>
          <svg
            viewBox="0 0 320 96"
            style={{ width: '100%', height: 96, display: 'block' }}
          >
            <line x1="0" y1="48" x2="320" y2="48" stroke="rgba(255,255,255,0.08)" />
            {snapshot.teams.map((t) => {
              const pts = snapshot.timeline
                .map((sample, idx) => {
                  const x =
                    (idx / Math.max(1, snapshot.timeline.length - 1)) * 316 + 2;
                  const pct = sample.percentages[t.id] ?? 0;
                  const y = 92 - (pct / 100) * 86;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <polyline
                  key={t.id}
                  fill="none"
                  stroke={t.colorHex}
                  strokeWidth="2.4"
                  points={pts}
                />
              );
            })}
          </svg>
        </div>
      )}

      {/* Team Standings */}
      <div className="glass-card" style={{ borderRadius: 12, padding: 12 }}>
        <div
          className="font-display"
          style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 8 }}
        >
          KINGDOM PERFORMANCE
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {sorted.map((t) => (
            <div
              key={t.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '1.3fr 0.7fr 0.7fr 0.8fr',
                alignItems: 'center',
                padding: '6px 8px',
                borderRadius: 8,
                background: 'rgba(8, 11, 22, 0.7)',
                borderLeft: `3px solid ${t.colorHex}`,
                fontSize: 12,
              }}
            >
              <span style={{ fontWeight: 700, color: t.colorHex }}>
                {t.symbol} {t.name}
              </span>
              <span className="font-display" style={{ fontSize: 11, color: '#fff' }}>
                {t.territoryPercent.toFixed(1)}%
              </span>
              <span style={{ color: '#b4c2e6' }}>{t.captures} cap</span>
              <span style={{ color: '#dce4ff', textAlign: 'right' }}>
                {t.damageDealt.toLocaleString()} dmg
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Arrow Type Statistics */}
      <div className="glass-card" style={{ borderRadius: 12, padding: 12 }}>
        <div
          className="font-display"
          style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 8 }}
        >
          ARROW ARSENAL TELEMETRY
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {arrowTotals.map((row) => {
            const def = ARROW_DEFINITIONS[row.type];
            return (
              <div
                key={row.type}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.2fr 0.8fr 0.8fr 0.9fr',
                  fontSize: 12,
                  padding: '4px 6px',
                  borderRadius: 6,
                  background: 'rgba(14, 18, 34, 0.65)',
                }}
              >
                <span style={{ color: def.colorHex, fontWeight: 700 }}>
                  {def.name}
                </span>
                <span style={{ color: '#dce4ff' }}>{row.launched} fired</span>
                <span style={{ color: '#9ee8ff' }}>{row.captures} cap</span>
                <span style={{ color: '#ffd166', textAlign: 'right' }}>
                  {row.damage.toLocaleString()} dmg
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Actions */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 8,
          marginTop: 'auto',
          paddingTop: 4,
        }}
      >
        <button
          className="neon-btn neon-btn-primary"
          onClick={onRematch}
          style={{ padding: '11px 10px', borderRadius: 10, fontSize: 12 }}
        >
          <RotateCcw size={14} /> REMATCH
        </button>
        <button
          className="neon-btn"
          onClick={onChangeMode}
          style={{ padding: '11px 10px', borderRadius: 10, fontSize: 12 }}
        >
          <Sliders size={14} /> MODES
        </button>
        <button
          className="neon-btn"
          onClick={onMainMenu}
          style={{ padding: '11px 10px', borderRadius: 10, fontSize: 12 }}
        >
          <Home size={14} /> MENU
        </button>
      </div>
    </div>
  );
};

const MetricTile: React.FC<{ label: string; value: string }> = ({
  label,
  value,
}) => (
  <div
    className="glass-card"
    style={{ borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}
  >
    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>
      {label}
    </div>
    <div
      className="font-display"
      style={{ fontSize: 14, fontWeight: 800, color: '#ffffff', marginTop: 2 }}
    >
      {value}
    </div>
  </div>
);
