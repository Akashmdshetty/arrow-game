import React from 'react';
import {
  Play,
  Swords,
  Sparkles,
  Users,
  Settings,
  BarChart3,
  Sliders,
  Shuffle,
} from 'lucide-react';
import { ALL_ARROW_TYPES, ARROW_DEFINITIONS } from '../../config/arrows';
import { GAME_MODES } from '../../config/modes';
import { ArrowType, GameModeId } from '../../config/types';

interface MainMenuProps {
  selectedMode: GameModeId;
  arrow1: ArrowType;
  arrow2: ArrowType;
  matchDurationSeconds: number;
  onSelectDuration: (seconds: number) => void;
  onSelectArrow1: (arrow: ArrowType) => void;
  onSelectArrow2: (arrow: ArrowType) => void;
  onRandomizeArrows: () => void;
  onSelectMode: (mode: GameModeId) => void;
  onStartBattle: (mode: GameModeId) => void;
  onOpenCustom: () => void;
  onOpenArrows: () => void;
  onOpenTeamSelect: () => void;
  onOpenSettings: () => void;
  onOpenStats: () => void;
}

const DURATION_OPTIONS = [
  { label: '45s', value: 45 },
  { label: '1m', value: 60 },
  { label: '90s', value: 90 },
  { label: '2m', value: 120 },
  { label: '3m', value: 180 },
  { label: '∞', value: 0 },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  selectedMode,
  arrow1,
  arrow2,
  matchDurationSeconds,
  onSelectDuration,
  onSelectArrow1,
  onSelectArrow2,
  onRandomizeArrows,
  onSelectMode,
  onStartBattle,
  onOpenCustom,
  onOpenArrows,
  onOpenTeamSelect,
  onOpenSettings,
  onOpenStats,
}) => {
  const activeModeMeta =
    GAME_MODES.find((m) => m.id === selectedMode) ?? GAME_MODES[0];

  const def1 = ARROW_DEFINITIONS[arrow1];
  const def2 = ARROW_DEFINITIONS[arrow2];

  return (
    <div
      className="hex-bg-grid scroll-y"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        padding: '14px 14px 14px',
        gap: 11,
      }}
    >
      {/* Hero Title */}
      <div style={{ textAlign: 'center', paddingTop: 2 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '3px 11px',
            borderRadius: 99,
            border: '1px solid rgba(0, 204, 255, 0.35)',
            background: 'rgba(0, 204, 255, 0.08)',
            color: '#00ccff',
            fontSize: 9.5,
            fontWeight: 700,
            letterSpacing: '0.14em',
            marginBottom: 5,
          }}
        >
          NEON HEX ARROW BATTLE SIMULATOR
        </div>

        <h1
          className="font-display"
          style={{
            margin: 0,
            fontSize: 30,
            fontWeight: 900,
            letterSpacing: '0.08em',
            background: 'linear-gradient(95deg, #ff4818 0%, #ffffff 48%, #00ccff 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 0 20px rgba(255, 72, 24, 0.35))',
          }}
        >
          ARROW WAR
        </h1>
      </div>

      {/* Face-to-Face Arrow Picker (Featured for 1v1 Duel) */}
      {selectedMode === '1v1' && (
        <div
          className="glass-card"
          style={{
            borderRadius: 14,
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            borderColor: 'rgba(0, 204, 255, 0.3)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span
              className="font-display"
              style={{ fontSize: 10.5, color: '#e3ebff', fontWeight: 700 }}
            >
              CHOOSE TWO ARROWS TO DUEL FACE-TO-FACE
            </span>
            <button
              className="neon-btn"
              onClick={onRandomizeArrows}
              style={{
                padding: '3px 8px',
                borderRadius: 6,
                fontSize: 9.5,
                color: '#00ccff',
                borderColor: 'rgba(0, 204, 255, 0.4)',
              }}
            >
              <Shuffle size={11} /> RANDOM
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              gap: 8,
              alignItems: 'center',
            }}
          >
            {/* Team 1 Arrow Selector */}
            <TeamArrowColumn
              teamName={`ARROW 1 • ${def1.shortName}`}
              teamColor={def1.colorHex}
              icon={<span style={{ fontSize: 11 }}>{def1.symbol}</span>}
              selected={arrow1}
              onSelect={onSelectArrow1}
            />

            <div
              className="font-display"
              style={{
                fontSize: 12,
                fontWeight: 900,
                color: '#ffffff',
                padding: '4px 6px',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.06)',
              }}
            >
              VS
            </div>

            {/* Team 2 Arrow Selector */}
            <TeamArrowColumn
              teamName={`ARROW 2 • ${def2.shortName}`}
              teamColor={def2.colorHex}
              icon={<span style={{ fontSize: 11 }}>{def2.symbol}</span>}
              selected={arrow2}
              onSelect={onSelectArrow2}
            />
          </div>

          {/* Selected Matchup Preview */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '6px 10px',
              borderRadius: 8,
              background: 'rgba(6, 9, 18, 0.82)',
              fontSize: 11.5,
            }}
          >
            <span style={{ color: def1.colorHex, fontWeight: 700 }}>
              {def1.symbol} {def1.name}
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: 10 }}>
              FACE-OFF DUEL
            </span>
            <span style={{ color: def2.colorHex, fontWeight: 700 }}>
              {def2.symbol} {def2.name}
            </span>
          </div>
        </div>
      )}

      {/* Match Duration Selector */}
      <div
        className="glass-card"
        style={{
          borderRadius: 12,
          padding: '8px 10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <span
          className="font-display"
          style={{ fontSize: 10, color: '#b4c2e6', fontWeight: 700, whiteSpace: 'nowrap' }}
        >
          MATCH TIME
        </span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 4, flex: 1 }}>
          {DURATION_OPTIONS.map((opt) => {
            const active = matchDurationSeconds === opt.value;
            return (
              <button
                key={opt.value}
                className="neon-btn"
                onClick={() => onSelectDuration(opt.value)}
                style={{
                  padding: '5px 0',
                  borderRadius: 6,
                  fontSize: 10,
                  borderColor: active ? '#00ccff' : undefined,
                  background: active ? 'rgba(0, 204, 255, 0.2)' : undefined,
                  color: active ? '#00ccff' : '#dce4ff',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Primary Launch Button */}
      <button
        className="neon-btn neon-btn-primary"
        onClick={() =>
          selectedMode === 'custom'
            ? onOpenCustom()
            : onStartBattle(selectedMode)
        }
        style={{
          padding: '13px 16px',
          borderRadius: 12,
          fontSize: 13.5,
          letterSpacing: '0.08em',
        }}
      >
        <Play size={17} fill="#ffffff" />
        {selectedMode === '1v1'
          ? `START DUEL: ${def1.shortName} VS ${def2.shortName}`
          : `START ${activeModeMeta.name}`}
      </button>

      {/* Game Modes Grid */}
      <div className="glass-card" style={{ borderRadius: 14, padding: 10 }}>
        <div
          className="font-display"
          style={{
            fontSize: 10.5,
            color: '#b4c2e6',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 7,
          }}
        >
          <Swords size={13} color="#ff4818" /> GAME MODES
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
          }}
        >
          {GAME_MODES.map((m) => {
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                className="neon-btn"
                onClick={() => {
                  onSelectMode(m.id);
                  if (m.id === 'custom') onOpenCustom();
                }}
                style={{
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  textAlign: 'left',
                  padding: '7px 9px',
                  borderRadius: 9,
                  gap: 2,
                  borderColor: active ? '#00ccff' : undefined,
                  background: active ? 'rgba(0, 204, 255, 0.14)' : undefined,
                  boxShadow: active ? '0 0 16px rgba(0, 204, 255, 0.2)' : undefined,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span
                    className="font-display"
                    style={{ fontSize: 10.5, color: active ? '#00ccff' : '#fff' }}
                  >
                    {m.name}
                  </span>
                  <span
                    style={{
                      fontFamily: 'Rajdhani, sans-serif',
                      fontSize: 10,
                      color: '#ff9d42',
                      fontWeight: 700,
                    }}
                  >
                    {m.teamCountLabel}
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: 'Rajdhani, sans-serif',
                    fontSize: 11.5,
                    fontWeight: 500,
                    color: '#a3b3d9',
                  }}
                >
                  {m.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Secondary Navigation Buttons */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 7,
        }}
      >
        <button
          className="neon-btn"
          onClick={onOpenArrows}
          style={{ padding: '10px 8px', borderRadius: 9, fontSize: 10.5 }}
        >
          <Sparkles size={14} color="#ffd000" /> ARROW COLLECTION
        </button>

        <button
          className="neon-btn"
          onClick={onOpenTeamSelect}
          style={{ padding: '10px 8px', borderRadius: 9, fontSize: 10.5 }}
        >
          <Users size={14} color="#00ccff" /> AI & TEAM SETUP
        </button>

        <button
          className="neon-btn"
          onClick={onOpenCustom}
          style={{ padding: '10px 8px', borderRadius: 9, fontSize: 10.5 }}
        >
          <Sliders size={14} color="#ff7b1a" /> CUSTOM SIM
        </button>

        <button
          className="neon-btn"
          onClick={onOpenStats}
          style={{ padding: '10px 8px', borderRadius: 9, fontSize: 10.5 }}
        >
          <BarChart3 size={14} color="#2bff6e" /> BATTLE STATS
        </button>
      </div>

      <button
        className="neon-btn"
        onClick={onOpenSettings}
        style={{
          padding: '10px 12px',
          borderRadius: 9,
          fontSize: 10.5,
          marginTop: 'auto',
        }}
      >
        <Settings size={14} color="#8b97b8" /> SETTINGS & CAMERA
      </button>
    </div>
  );
};

const TeamArrowColumn: React.FC<{
  teamName: string;
  teamColor: string;
  icon: React.ReactNode;
  selected: ArrowType;
  onSelect: (a: ArrowType) => void;
}> = ({ teamName, teamColor, icon, selected, onSelect }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
    <div
      className="font-display"
      style={{
        fontSize: 9.5,
        fontWeight: 800,
        color: teamColor,
        display: 'flex',
        alignItems: 'center',
        gap: 4,
      }}
    >
      {icon} {teamName}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3.5 }}>
      {ALL_ARROW_TYPES.map((t) => {
        const d = ARROW_DEFINITIONS[t];
        const active = selected === t;
        return (
          <button
            key={t}
            className="neon-btn"
            onClick={() => onSelect(t)}
            style={{
              padding: '4px 3px',
              borderRadius: 6,
              fontSize: 8.5,
              gap: 3,
              borderColor: active ? d.colorHex : `${d.colorHex}33`,
              background: active ? `${d.colorHex}2a` : 'rgba(8, 12, 24, 0.8)',
              color: active ? '#ffffff' : d.colorHex,
              boxShadow: active ? `0 0 10px ${d.colorHex}44` : 'none',
            }}
          >
            <span>{d.symbol}</span>
            <span>{d.shortName}</span>
          </button>
        );
      })}
    </div>
  </div>
);
