import React, { useEffect, useState } from 'react';
import { ARROW_DEFINITIONS } from '../../config/arrows';
import { ArrowType, MatchConfig } from '../../config/types';

interface PreMatchIntroProps {
  matchConfig: MatchConfig;
  onComplete: () => void;
}

export const PreMatchIntro: React.FC<PreMatchIntroProps> = ({
  matchConfig,
  onComplete,
}) => {
  const [phase, setPhase] = useState<'versus' | 'engage'>('versus');

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('engage'), 2150);
    const t2 = window.setTimeout(() => onComplete(), 2900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onComplete]);

  const teams = matchConfig.teams;
  const isDuel = teams.length === 2;

  const getArrowMeta = (idx: number) => {
    const team = teams[idx];
    const arrowType: ArrowType = team.assignedArrows?.[0] ?? 'blaze';
    const def = ARROW_DEFINITIONS[arrowType];
    return {
      team,
      def,
      colorHex: team.palette.primaryHex,
      glowHex: team.palette.glowHex,
    };
  };

  return (
    <div
      onClick={onComplete}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 25,
        background: isDuel
          ? `radial-gradient(circle at 30% 25%, ${getArrowMeta(0).colorHex}26 0%, transparent 50%), radial-gradient(circle at 70% 75%, ${getArrowMeta(1).colorHex}26 0%, transparent 50%), rgba(4, 6, 13, 0.88)`
          : 'rgba(4, 6, 13, 0.9)',
        backdropFilter: 'blur(9px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '20px 16px',
        cursor: 'pointer',
      }}
    >
      {/* Top Match Mode Header */}
      <div
        className="font-display"
        style={{
          fontSize: 10,
          letterSpacing: '0.18em',
          color: '#9fb0d9',
          marginBottom: 14,
          textTransform: 'uppercase',
        }}
      >
        {matchConfig.mode === '1v1'
          ? 'FACE-TO-FACE SHOWDOWN'
          : `${teams.length}-ARROW ARENA CLASH`}
        {matchConfig.maxDurationSeconds > 0
          ? ` • ${matchConfig.maxDurationSeconds}S`
          : ' • UNLIMITED'}
      </div>

      {isDuel ? (
        /* 2-Fighter Cinematic Versus Layout */
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            alignItems: 'stretch',
          }}
        >
          <DuelFighterCard
            fighter={getArrowMeta(0)}
            slideClass="intro-slide-left"
            align="left"
          />

          {/* Center VS / ENGAGE Divider */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '4px 0',
            }}
          >
            <div
              style={{
                flex: 1,
                height: 2,
                background: `linear-gradient(90deg, transparent, ${getArrowMeta(0).colorHex})`,
              }}
            />
            {phase === 'versus' ? (
              <div
                className="font-display intro-vs-pop"
                style={{
                  fontSize: 24,
                  fontWeight: 900,
                  color: '#ffffff',
                  padding: '6px 14px',
                  borderRadius: 10,
                  background: 'rgba(15, 20, 38, 0.95)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  boxShadow: '0 0 26px rgba(255,255,255,0.22)',
                  letterSpacing: '0.1em',
                }}
              >
                VS
              </div>
            ) : (
              <div
                className="font-display intro-engage-flash"
                style={{
                  fontSize: 20,
                  fontWeight: 900,
                  color: '#00f59b',
                  padding: '6px 16px',
                  borderRadius: 10,
                  background: 'rgba(4, 30, 20, 0.95)',
                  border: '1px solid #00f59b',
                  boxShadow: '0 0 28px rgba(0, 245, 155, 0.45)',
                  letterSpacing: '0.14em',
                }}
              >
                ENGAGE!
              </div>
            )}
            <div
              style={{
                flex: 1,
                height: 2,
                background: `linear-gradient(90deg, ${getArrowMeta(1).colorHex}, transparent)`,
              }}
            />
          </div>

          <DuelFighterCard
            fighter={getArrowMeta(1)}
            slideClass="intro-slide-right"
            align="right"
          />
        </div>
      ) : (
        /* Multi-Arrow Arena Roster Showdown (3-8 Arrows) */
        <div
          style={{
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 8,
            }}
          >
            {teams.map((team, idx) => {
              const f = getArrowMeta(idx);
              return (
                <div
                  key={team.id}
                  className={`glass-card ${idx % 2 === 0 ? 'intro-slide-left' : 'intro-slide-right'}`}
                  style={{
                    borderRadius: 12,
                    padding: '10px 10px',
                    borderColor: `${f.colorHex}aa`,
                    boxShadow: `0 0 18px ${f.colorHex}26`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div
                    className="font-display"
                    style={{
                      fontSize: 13,
                      fontWeight: 900,
                      color: f.colorHex,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <span>{team.symbol}</span>
                    <span>{team.name}</span>
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: '#e3ebff',
                      letterSpacing: '0.03em',
                    }}
                  >
                    {f.def.tagline}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ textAlign: 'center', marginTop: 4 }}>
            <span
              className={`font-display ${phase === 'engage' ? 'intro-engage-flash' : 'intro-vs-pop'}`}
              style={{
                display: 'inline-block',
                fontSize: phase === 'engage' ? 20 : 14,
                fontWeight: 900,
                padding: '7px 18px',
                borderRadius: 99,
                color: phase === 'engage' ? '#00f59b' : '#ffffff',
                background: 'rgba(10, 15, 30, 0.92)',
                border: `1px solid ${phase === 'engage' ? '#00f59b' : 'rgba(255,255,255,0.28)'}`,
                boxShadow:
                  phase === 'engage'
                    ? '0 0 24px rgba(0, 245, 155, 0.45)'
                    : '0 0 16px rgba(0, 204, 255, 0.25)',
                letterSpacing: '0.12em',
              }}
            >
              {phase === 'engage' ? 'ENGAGE!' : 'ALL ARROWS READY'}
            </span>
          </div>
        </div>
      )}

      <div
        style={{
          marginTop: 22,
          fontSize: 11,
          color: 'var(--text-muted)',
          letterSpacing: '0.1em',
          fontWeight: 700,
        }}
      >
        TAP ANYWHERE TO SKIP
      </div>
    </div>
  );
};

const DuelFighterCard: React.FC<{
  fighter: {
    team: MatchConfig['teams'][number];
    def: (typeof ARROW_DEFINITIONS)[ArrowType];
    colorHex: string;
    glowHex: string;
  };
  slideClass: string;
  align: 'left' | 'right';
}> = ({ fighter, slideClass, align }) => {
  const { team, def, colorHex, glowHex } = fighter;
  const pointRight = align === 'left';

  return (
    <div
      className={`glass-card ${slideClass}`}
      style={{
        borderRadius: 14,
        padding: '14px 16px',
        borderColor: colorHex,
        boxShadow: `0 0 28px ${colorHex}38`,
        display: 'flex',
        flexDirection: pointRight ? 'row' : 'row-reverse',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <div style={{ textAlign: align }}>
        <div
          className="font-display"
          style={{
            fontSize: 22,
            fontWeight: 900,
            color: colorHex,
            textShadow: `0 0 16px ${colorHex}88`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: pointRight ? 'flex-start' : 'flex-end',
            gap: 8,
          }}
        >
          <span>{team.symbol}</span>
          <span>{team.name}</span>
        </div>

        <div
          className="font-display"
          style={{
            marginTop: 6,
            display: 'inline-block',
            fontSize: 11,
            fontWeight: 700,
            padding: '3px 10px',
            borderRadius: 99,
            color: '#ffffff',
            background: `${colorHex}2b`,
            border: `1px solid ${glowHex}88`,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          {def.tagline}
        </div>
      </div>

      {/* Large Geometric Arrowhead Graphic */}
      <svg
        width="68"
        height="40"
        viewBox="0 0 68 40"
        style={{
          transform: pointRight ? 'none' : 'scaleX(-1)',
          filter: `drop-shadow(0 0 10px ${colorHex})`,
          flexShrink: 0,
        }}
      >
        <line
          x1="2"
          y1="20"
          x2="42"
          y2="20"
          stroke={colorHex}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <line
          x1="8"
          y1="20"
          x2="42"
          y2="20"
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <polygon
          points="64,20 34,5 42,20 34,35"
          fill={colorHex}
          stroke="#ffffff"
          strokeWidth="2"
        />
        <polygon points="56,20 40,13 43,20 40,27" fill="#ffffff" />
      </svg>
    </div>
  );
};
