import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import {
  CareerStats,
  clearCareerStats,
} from '../../systems/scoring/CareerStats';

interface BattleStatsModalProps {
  stats: CareerStats;
  onReset: (fresh: CareerStats) => void;
  onClose: () => void;
}

export const BattleStatsModal: React.FC<BattleStatsModalProps> = ({
  stats,
  onReset,
  onClose,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const topTeams = Object.entries(stats.teamWins).sort((a, b) => b[1] - a[1]);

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
        gap: 12,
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
          BATTLE STATISTICS
        </h3>
        <button
          className="neon-btn"
          onClick={onClose}
          style={{ padding: 6, borderRadius: 8 }}
        >
          <X size={16} />
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
        }}
      >
        <StatBox label="MATCHES SIMULATED" value={stats.matchesPlayed.toString()} color="#00e5ff" />
        <StatBox label="ARROWS LAUNCHED" value={stats.totalAttacks.toLocaleString()} color="#ff2a55" />
        <StatBox label="HEXES CAPTURED" value={stats.totalCaptures.toLocaleString()} color="#c83bff" />
        <StatBox label="TOTAL DAMAGE" value={stats.totalDamage.toLocaleString()} color="#ffd166" />
      </div>

      <div className="glass-card" style={{ borderRadius: 12, padding: 12 }}>
        <div
          className="font-display"
          style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 8 }}
        >
          KINGDOM VICTORIES
        </div>
        {topTeams.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Complete a match to record kingdom victories.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {topTeams.map(([name, wins]) => (
              <div
                key={name}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  padding: '6px 8px',
                  borderRadius: 7,
                  background: 'rgba(10, 14, 26, 0.7)',
                  fontSize: 13,
                }}
              >
                <span style={{ fontWeight: 700 }}>{name}</span>
                <span className="font-display" style={{ color: '#00f59b', fontSize: 12 }}>
                  {wins} {wins === 1 ? 'WIN' : 'WINS'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card" style={{ borderRadius: 12, padding: 12, flex: 1 }}>
        <div
          className="font-display"
          style={{ fontSize: 11, color: '#b4c2e6', marginBottom: 8 }}
        >
          RECENT MATCHES
        </div>
        {stats.history.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            No completed battles logged yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {stats.history.map((h) => (
              <div
                key={h.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: 'rgba(10, 14, 26, 0.7)',
                  borderLeft: `3px solid ${h.winnerColor}`,
                  fontSize: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: h.winnerColor }}>
                    {h.winnerName}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {h.mode.toUpperCase()} • {h.duration}s • {h.totalAttacks} arrows
                  </div>
                </div>
                <span className="font-display" style={{ fontSize: 12 }}>
                  {h.winnerPercent.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <button
        className="neon-btn"
        onClick={() => {
          if (!confirmClear) {
            setConfirmClear(true);
          } else {
            onReset(clearCareerStats());
            setConfirmClear(false);
          }
        }}
        style={{
          padding: '10px 12px',
          borderRadius: 10,
          fontSize: 11,
          borderColor: confirmClear ? '#ff2a55' : undefined,
          color: confirmClear ? '#ff6b8b' : '#b4c2e6',
        }}
      >
        <Trash2 size={14} />
        {confirmClear ? 'CLICK AGAIN TO CONFIRM CLEAR' : 'RESET STATISTICS'}
      </button>
    </div>
  );
};

const StatBox: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div
    className="glass-card"
    style={{ borderRadius: 10, padding: 10, textAlign: 'center' }}
  >
    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>
      {label}
    </div>
    <div
      className="font-display"
      style={{ fontSize: 18, fontWeight: 800, color, marginTop: 3 }}
    >
      {value}
    </div>
  </div>
);
