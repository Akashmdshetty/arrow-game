import React from 'react';
import { X, Play } from 'lucide-react';
import { AIPersonality, ArrowType, GameModeId } from '../../config/types';
import { getArrowPalette } from '../../config/teams';

interface TeamSelectModalProps {
  selectedMode: GameModeId;
  arrow1: ArrowType;
  arrow2: ArrowType;
  p1Personality: AIPersonality;
  p2Personality: AIPersonality;
  onChangePersonalities: (p1: AIPersonality, p2: AIPersonality) => void;
  onStart: () => void;
  onClose: () => void;
}

const PERSONALITIES: Array<{
  id: AIPersonality;
  title: string;
  desc: string;
}> = [
  {
    id: 'aggressive',
    title: 'AGGRESSIVE',
    desc: 'High-tempo blitz volleys targeting enemy clusters.',
  },
  {
    id: 'defensive',
    title: 'DEFENSIVE',
    desc: 'Fortifies borders with shields and secures neutral frontiers.',
  },
  {
    id: 'tactical',
    title: 'TACTICAL',
    desc: 'Snipes weakened hexes, chains lightning, corrodes fortified cores.',
  },
  {
    id: 'balanced',
    title: 'BALANCED',
    desc: 'Adaptive mixed-arms doctrine responding to territory shifts.',
  },
];

export const TeamSelectModal: React.FC<TeamSelectModalProps> = ({
  selectedMode,
  arrow1,
  arrow2,
  p1Personality,
  p2Personality,
  onChangePersonalities,
  onStart,
  onClose,
}) => {
  const red = getArrowPalette(arrow1, false);
  const purple = getArrowPalette(arrow2, arrow1 === arrow2);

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
          TEAM AI DOCTRINE
        </h3>
        <button
          className="neon-btn"
          onClick={onClose}
          style={{ padding: 6, borderRadius: 8 }}
        >
          <X size={16} />
        </button>
      </div>

      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        Configure the strategic AI personalities for 1v1 Duel (current mode:{' '}
        <strong style={{ color: '#00e5ff' }}>{selectedMode.toUpperCase()}</strong>).
      </div>

      {/* Team 1 */}
      <PersonalityPicker
        teamName={`${red.symbol} ${red.name}`}
        colorHex={red.primaryHex}
        selected={p1Personality}
        onSelect={(p) => onChangePersonalities(p, p2Personality)}
      />

      {/* Team 2 */}
      <PersonalityPicker
        teamName={`${purple.symbol} ${purple.name}`}
        colorHex={purple.primaryHex}
        selected={p2Personality}
        onSelect={(p) => onChangePersonalities(p1Personality, p)}
      />

      <button
        className="neon-btn neon-btn-primary"
        onClick={onStart}
        style={{
          marginTop: 'auto',
          padding: '12px 16px',
          borderRadius: 10,
          fontSize: 13,
        }}
      >
        <Play size={15} /> START DUEL WITH SELECTED AI
      </button>
    </div>
  );
};

const PersonalityPicker: React.FC<{
  teamName: string;
  colorHex: string;
  selected: AIPersonality;
  onSelect: (p: AIPersonality) => void;
}> = ({ teamName, colorHex, selected, onSelect }) => (
  <div
    className="glass-card"
    style={{
      borderRadius: 12,
      padding: 12,
      borderColor: `${colorHex}66`,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
    }}
  >
    <div
      className="font-display"
      style={{ fontSize: 13, fontWeight: 800, color: colorHex }}
    >
      {teamName}
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
      {PERSONALITIES.map((p) => {
        const active = selected === p.id;
        return (
          <button
            key={p.id}
            className="neon-btn"
            onClick={() => onSelect(p.id)}
            style={{
              flexDirection: 'column',
              alignItems: 'flex-start',
              padding: '8px 9px',
              borderRadius: 8,
              textAlign: 'left',
              gap: 2,
              borderColor: active ? colorHex : undefined,
              background: active ? `${colorHex}22` : undefined,
            }}
          >
            <span
              className="font-display"
              style={{ fontSize: 10, color: active ? colorHex : '#fff' }}
            >
              {p.title}
            </span>
            <span
              style={{
                fontFamily: 'Rajdhani, sans-serif',
                fontWeight: 500,
                fontSize: 11,
                color: '#b4c2e6',
                lineHeight: 1.2,
              }}
            >
              {p.desc}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);
