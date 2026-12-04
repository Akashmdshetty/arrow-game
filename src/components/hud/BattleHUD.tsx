import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Settings,
  Video,
  VideoOff,
  Home,
  Zap,
  Flame,
  Sparkle,
} from 'lucide-react';
import {
  ALL_ARROW_TYPES,
  ARROW_DEFINITIONS,
  COMBO_DEFINITIONS,
} from '../../config/arrows';
import { GameSettings, SimulationSnapshot } from '../../config/types';

interface BattleHUDProps {
  snapshot: SimulationSnapshot | null;
  settings: GameSettings;
  onTogglePause: () => void;
  onChangeSpeed: (speed: number) => void;
  onToggleCinematic: () => void;
  onOpenSettings: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 2, 4];

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export const BattleHUD: React.FC<BattleHUDProps> = ({
  snapshot,
  settings,
  onTogglePause,
  onChangeSpeed,
  onToggleCinematic,
  onOpenSettings,
  onRestart,
  onExitToMenu,
}) => {
  if (!snapshot) return null;

  const isTwoTeam = snapshot.teams.length === 2;
  const sortedTeams = [...snapshot.teams].sort(
    (a, b) => b.territoryPercent - a.territoryPercent
  );
  const latestNotif = snapshot.notifications[0];

  // Track arrows fired in the last 1.2s for live glowing indicator in bottom HUD
  const firingArrows = new Set(
    snapshot.recentArrows
      .filter((r) => snapshot.elapsedTime - r.timestamp < 1.3)
      .map((r) => r.type)
  );

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '8px 10px',
        zIndex: 10,
      }}
    >
      {/* TOP HUD */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {isTwoTeam ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              gap: 6,
              alignItems: 'stretch',
            }}
          >
            <TeamMiniCard team={snapshot.teams[0]} align="left" />

            {/* Center Timer & Active Arrows */}
            <div
              className="glass-card"
              style={{
                borderRadius: 10,
                padding: '4px 8px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minWidth: 74,
              }}
            >
              <div
                className="font-display"
                style={{
                  fontSize: 14,
                  fontWeight: 900,
                  color: '#ffffff',
                  letterSpacing: '0.04em',
                }}
              >
                {snapshot.remainingTime !== null
                  ? formatClock(snapshot.remainingTime)
                  : formatClock(snapshot.elapsedTime)}
              </div>
              <div
                style={{
                  fontSize: 9,
                  color: 'var(--text-muted)',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                }}
              >
                {snapshot.remainingTime !== null ? 'TIME LEFT' : 'ELAPSED'}
              </div>
              <div
                style={{
                  fontSize: 10,
                  color: '#00ccff',
                  marginTop: 1,
                  fontWeight: 700,
                }}
              >
                {snapshot.activeProjectiles} ACTIVE
              </div>
            </div>

            <TeamMiniCard team={snapshot.teams[1]} align="right" />
          </div>
        ) : (
          <div
            className="glass-card"
            style={{
              borderRadius: 10,
              padding: '5px 8px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              <span className="font-display" style={{ color: '#00ccff' }}>
                {sortedTeams.filter((t) => !t.eliminated).length} KINGDOMS ACTIVE
              </span>
              <span className="font-display" style={{ color: '#fff' }}>
                {snapshot.remainingTime !== null
                  ? formatClock(snapshot.remainingTime)
                  : formatClock(snapshot.elapsedTime)}
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                {snapshot.activeProjectiles} ARROWS
              </span>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${Math.min(4, sortedTeams.length)}, 1fr)`,
                gap: 4,
              }}
            >
              {sortedTeams.slice(0, 8).map((t) => (
                <div
                  key={t.id}
                  style={{
                    background: 'rgba(8, 12, 24, 0.78)',
                    border: `1px solid ${t.eliminated ? 'rgba(255,255,255,0.08)' : t.colorHex + '66'}`,
                    borderRadius: 6,
                    padding: '3px 5px',
                    opacity: t.eliminated ? 0.4 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 11,
                  }}
                >
                  <span style={{ color: t.colorHex, fontWeight: 700 }}>
                    {t.symbol} {t.name.split(' ')[0]}
                  </span>
                  <span className="font-display" style={{ fontSize: 10, color: '#fff' }}>
                    {t.territoryPercent.toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Territory Proportion Bar */}
        <div
          style={{
            height: 7,
            borderRadius: 99,
            overflow: 'hidden',
            display: 'flex',
            background: 'rgba(16, 20, 35, 0.9)',
            border: '1px solid rgba(140, 165, 255, 0.25)',
            boxShadow: '0 0 12px rgba(0,0,0,0.6)',
          }}
        >
          {snapshot.teams.map((t) => (
            <div
              key={t.id}
              style={{
                width: `${t.territoryPercent}%`,
                background: `linear-gradient(90deg, ${t.colorHex}, ${t.glowHex})`,
                boxShadow: `0 0 10px ${t.colorHex}`,
                transition: 'width 120ms linear',
              }}
            />
          ))}
        </div>

        {/* Upgrade / Combo / Oblivion Notification Toast */}
        {latestNotif && (
          <div
            key={latestNotif.id}
            className="toast-enter"
            style={{
              alignSelf: 'center',
              background: 'rgba(9, 13, 28, 0.9)',
              border: `1px solid ${latestNotif.teamColor}`,
              boxShadow: `0 0 18px ${latestNotif.teamColor}44`,
              borderRadius: 99,
              padding: '3px 13px',
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <Zap size={12} color={latestNotif.teamColor} />
            <span
              className="font-display"
              style={{ fontSize: 10, fontWeight: 700, color: latestNotif.teamColor }}
            >
              {latestNotif.title}
            </span>
            <span style={{ fontSize: 11, color: '#dce4ff' }}>
              {latestNotif.subtitle}
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM HUD */}
      <div
        className="glass-card"
        style={{
          borderRadius: 12,
          padding: '7px 10px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          pointerEvents: 'auto',
        }}
      >
        {/* All 8 Arrow Types Status Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 4,
          }}
        >
          {ALL_ARROW_TYPES.map((type) => {
            const def = ARROW_DEFINITIONS[type];
            const isFiring = firingArrows.has(type);
            return (
              <div
                key={type}
                title={`${def.name}: ${def.description}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 3,
                  padding: '3px 4px',
                  borderRadius: 6,
                  background: isFiring ? `${def.colorHex}2e` : 'rgba(10, 14, 26, 0.72)',
                  border: `1px solid ${isFiring ? def.colorHex : def.colorHex + '44'}`,
                  boxShadow: isFiring ? `0 0 10px ${def.colorHex}55` : 'none',
                  transition: 'all 140ms ease',
                }}
              >
                <span style={{ fontSize: 10, lineHeight: 1 }}>{def.symbol}</span>
                <span
                  className="font-display"
                  style={{
                    fontSize: 8.5,
                    fontWeight: 700,
                    color: isFiring ? '#ffffff' : def.colorHex,
                    letterSpacing: '0.02em',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {def.shortName}
                </span>
              </div>
            );
          })}
        </div>

        {/* Status + Battle Timeline Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 115 }}>
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: snapshot.paused ? '#ff9f1c' : '#00f59b',
                boxShadow: snapshot.paused ? '0 0 8px #ff9f1c' : '0 0 8px #00f59b',
                flexShrink: 0,
              }}
            />
            <span
              className="font-display"
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: '0.05em',
                color: '#e3ebff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {snapshot.statusText}
            </span>
          </div>

          <div
            style={{
              flex: 1,
              height: 6,
              borderRadius: 99,
              background: 'rgba(20, 26, 48, 0.9)',
              overflow: 'hidden',
              display: 'flex',
            }}
            title="Territory Dominance Timeline"
          >
            {snapshot.timeline.slice(-28).map((sample, idx) => {
              const topTeam = [...snapshot.teams].sort(
                (a, b) =>
                  (sample.percentages[b.id] ?? 0) - (sample.percentages[a.id] ?? 0)
              )[0];
              return (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    background: topTeam?.colorHex ?? '#00ccff',
                    opacity: 0.9,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Playback & Controls Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              className="neon-btn"
              onClick={onTogglePause}
              title={snapshot.paused ? 'Resume' : 'Pause'}
              style={{ padding: '5px 10px', borderRadius: 7, fontSize: 10 }}
            >
              {snapshot.paused ? <Play size={12} /> : <Pause size={12} />}
              {snapshot.paused ? 'PLAY' : 'PAUSE'}
            </button>

            {SPEED_OPTIONS.map((spd) => {
              const active = snapshot.speed === spd;
              return (
                <button
                  key={spd}
                  className="neon-btn"
                  onClick={() => onChangeSpeed(spd)}
                  style={{
                    padding: '5px 7px',
                    borderRadius: 7,
                    fontSize: 10,
                    background: active ? 'rgba(0, 204, 255, 0.22)' : undefined,
                    borderColor: active ? '#00ccff' : undefined,
                    color: active ? '#00ccff' : undefined,
                  }}
                >
                  {spd}x
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              className="neon-btn"
              onClick={onToggleCinematic}
              title="Toggle Cinematic Camera"
              style={{
                padding: '5px 8px',
                borderRadius: 7,
                borderColor: settings.cinematicCamera ? '#00ccff' : undefined,
                color: settings.cinematicCamera ? '#80f0ff' : undefined,
              }}
            >
              {settings.cinematicCamera ? <Video size={13} /> : <VideoOff size={13} />}
            </button>
            <button
              className="neon-btn"
              onClick={onRestart}
              title="Reset Battle"
              style={{ padding: '5px 8px', borderRadius: 7 }}
            >
              <RotateCcw size={13} />
            </button>
            <button
              className="neon-btn"
              onClick={onOpenSettings}
              title="Settings"
              style={{ padding: '5px 8px', borderRadius: 7 }}
            >
              <Settings size={13} />
            </button>
            <button
              className="neon-btn"
              onClick={onExitToMenu}
              title="Main Menu"
              style={{ padding: '5px 8px', borderRadius: 7 }}
            >
              <Home size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const TeamMiniCard: React.FC<{
  team: SimulationSnapshot['teams'][number];
  align: 'left' | 'right';
}> = ({ team, align }) => {
  const comboLabels = team.activeCombos
    .map((id) => COMBO_DEFINITIONS.find((c) => c.id === id)?.name.split(' ')[0])
    .filter((s): s is string => Boolean(s));

  const isEmber = team.name.includes('EMBER');
  const isNova = team.name.includes('NOVA');
  const primaryArrow =
    team.assignedArrows?.length === 1
      ? ARROW_DEFINITIONS[team.assignedArrows[0]]
      : null;

  return (
    <div
      className="glass-card"
      style={{
        borderRadius: 10,
        padding: '6px 10px',
        borderColor: `${team.colorHex}88`,
        boxShadow: `0 0 18px ${team.colorHex}2a`,
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        textAlign: align,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexDirection: align === 'right' ? 'row-reverse' : 'row',
          gap: 6,
        }}
      >
        <span
          className="font-display"
          style={{
            fontSize: 10.5,
            fontWeight: 900,
            color: team.colorHex,
            letterSpacing: '0.03em',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {isEmber ? (
            <Flame size={11} color={team.glowHex} fill={team.colorHex} />
          ) : isNova ? (
            <Sparkle size={11} color={team.glowHex} fill={team.colorHex} />
          ) : (
            <span>{team.symbol}</span>
          )}
          {team.name}
        </span>
        <span
          className="font-display"
          style={{ fontSize: 14, fontWeight: 900, color: '#ffffff' }}
        >
          {team.territoryPercent.toFixed(1)}%
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexDirection: align === 'right' ? 'row-reverse' : 'row',
          fontSize: 10,
          color: '#b4c2e6',
        }}
      >
        <span>
          {primaryArrow ? (
            <strong style={{ color: team.glowHex }}>
              LV.{team.arrowLevels[primaryArrow.type] ?? 1} • PWR {team.powerMultiplier.toFixed(1)}x
            </strong>
          ) : (
            `PWR ${team.powerMultiplier.toFixed(1)}x • PTS ${team.score}`
          )}
        </span>
        <span style={{ color: team.glowHex, fontWeight: 700 }}>
          {comboLabels.length > 0 ? comboLabels[0].toUpperCase() : team.activeAbilityLabel}
        </span>
      </div>

      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
        <div
          style={{
            flex: 1,
            height: 4,
            borderRadius: 99,
            background: 'rgba(255,255,255,0.1)',
            overflow: 'hidden',
          }}
          title="Energy"
        >
          <div
            style={{
              width: `${Math.min(100, (team.energy / team.maxEnergy) * 100)}%`,
              height: '100%',
              background: team.colorHex,
            }}
          />
        </div>
        <div
          style={{
            width: 44,
            height: 4,
            borderRadius: 99,
            background: 'rgba(255,255,255,0.1)',
            overflow: 'hidden',
          }}
          title="Super Attack Charge"
        >
          <div
            style={{
              width: `${team.superCharge}%`,
              height: '100%',
              background: '#66ffff',
            }}
          />
        </div>
      </div>
    </div>
  );
};
