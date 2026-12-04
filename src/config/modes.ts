import { ALL_ARROW_TYPES } from './arrows';
import { getArrowPalette, TEAM_PALETTES } from './teams';
import {
  AIPersonality,
  ArrowType,
  CustomSimulationConfig,
  GameModeId,
  MatchConfig,
  TeamConfig,
  ViewportSpec,
} from './types';

export interface GameModeMeta {
  id: GameModeId;
  name: string;
  subtitle: string;
  description: string;
  teamCountLabel: string;
  defaultDuration: number;
}

export const GAME_MODES: GameModeMeta[] = [
  {
    id: '1v1',
    name: '1v1 DUEL',
    subtitle: '2 Chosen Arrows',
    description:
      'Pick any two arrows to fight face-to-face with matching hex territories, escalating Power, and Super Attacks.',
    teamCountLabel: '2 Arrows',
    defaultDuration: 60,
  },
  {
    id: '4team',
    name: '4-TEAM CLASH',
    subtitle: 'Blaze • Thunder • Venom • Phantom',
    description:
      'Four distinct Champion Arrows clash from opposing corners with matching hex territories and Super Attacks.',
    teamCountLabel: '4 Arrows',
    defaultDuration: 90,
  },
  {
    id: '8team',
    name: '8-TEAM APEX',
    subtitle: 'All 8 Arrow Classes',
    description:
      'All eight arrow classes battle simultaneously across the hex arena for total supremacy.',
    teamCountLabel: '8 Arrows',
    defaultDuration: 120,
  },
  {
    id: 'ffa',
    name: 'FREE FOR ALL',
    subtitle: '6-Way Arrow Scramble',
    description:
      'Six distinct arrows spawn in scattered clusters. Constant crossfire and frontier conversions.',
    teamCountLabel: '6 Arrows',
    defaultDuration: 90,
  },
  {
    id: 'survival',
    name: 'SURVIVAL SIEGE',
    subtitle: 'Defender vs Wave Arrows',
    description:
      'Your chosen Defender Arrow holds the bastion against escalating Thunder and Venom siege waves.',
    teamCountLabel: '1 vs Waves',
    defaultDuration: 90,
  },
  {
    id: 'custom',
    name: 'CUSTOM SIM',
    subtitle: 'Full Sandbox Control',
    description:
      'Choose 2–8 arrows, AI personalities, starting territory density, speed, duration (e.g. 1m), and difficulty.',
    teamCountLabel: '2–8 Arrows',
    defaultDuration: 60,
  },
];

export const DEFAULT_CUSTOM_CONFIG: CustomSimulationConfig = {
  teamCount: 2,
  teamPalettes: TEAM_PALETTES.map((p) => p.id),
  teamArrows: [...ALL_ARROW_TYPES],
  teamPersonalities: [
    'aggressive',
    'tactical',
    'defensive',
    'balanced',
    'aggressive',
    'tactical',
    'defensive',
    'balanced',
  ],
  startingTerritoryRatio: 0.8,
  enabledArrows: [...ALL_ARROW_TYPES],
  battleSpeed: 1,
  matchDurationSeconds: 60,
  difficulty: 'standard',
};

const PERSONALITY_CYCLE: AIPersonality[] = [
  'aggressive',
  'tactical',
  'defensive',
  'balanced',
];

function createArrowTeams(
  specs: Array<{
    id: number;
    arrow: ArrowType;
    personality: AIPersonality;
    isSurvivalWave?: boolean;
  }>
): TeamConfig[] {
  const seenCount = new Map<ArrowType, number>();
  return specs.map((spec) => {
    const count = seenCount.get(spec.arrow) ?? 0;
    seenCount.set(spec.arrow, count + 1);
    const pal = getArrowPalette(spec.arrow, count > 0);
    return {
      id: spec.id,
      name: pal.name,
      symbol: pal.symbol,
      palette: pal,
      personality: spec.personality,
      assignedArrows: [spec.arrow],
      isSurvivalWave: spec.isSurvivalWave,
    };
  });
}

export function buildMatchConfig(
  mode: GameModeId,
  custom: CustomSimulationConfig = DEFAULT_CUSTOM_CONFIG,
  overridePair?: {
    p1?: AIPersonality;
    p2?: AIPersonality;
    arrow1?: ArrowType;
    arrow2?: ArrowType;
    durationSeconds?: number;
  },
  viewport?: ViewportSpec
): MatchConfig {
  const durationOverride = overridePair?.durationSeconds;

  if (mode === 'custom') {
    const count = Math.max(2, Math.min(8, custom.teamCount));
    const specs = Array.from({ length: count }, (_, idx) => ({
      id: idx + 1,
      arrow:
        custom.teamArrows[idx] ??
        custom.enabledArrows[idx % custom.enabledArrows.length] ??
        ALL_ARROW_TYPES[idx % ALL_ARROW_TYPES.length],
      personality: custom.teamPersonalities[idx] ?? PERSONALITY_CYCLE[idx % 4],
    }));
    const teams = createArrowTeams(specs);

    return {
      mode,
      teams,
      enabledArrows: Array.from(new Set(specs.map((s) => s.arrow))),
      startingTerritoryRatio: custom.startingTerritoryRatio,
      initialSpeed: custom.battleSpeed,
      maxDurationSeconds: durationOverride ?? custom.matchDurationSeconds,
      difficulty: custom.difficulty,
      viewport,
    };
  }

  if (mode === '1v1') {
    const arrow1 = overridePair?.arrow1 ?? 'blaze';
    const arrow2 = overridePair?.arrow2 ?? 'thunder';
    const teams = createArrowTeams([
      {
        id: 1,
        arrow: arrow1,
        personality: overridePair?.p1 ?? 'aggressive',
      },
      {
        id: 2,
        arrow: arrow2,
        personality: overridePair?.p2 ?? 'tactical',
      },
    ]);
    return {
      mode,
      teams,
      enabledArrows: Array.from(new Set([arrow1, arrow2])),
      startingTerritoryRatio: 0.84,
      initialSpeed: 1,
      maxDurationSeconds: durationOverride ?? 60,
      difficulty: 'standard',
      viewport,
    };
  }

  if (mode === '4team') {
    const quadArrows: ArrowType[] = ['blaze', 'thunder', 'venom', 'phantom'];
    const personalities: AIPersonality[] = [
      'aggressive',
      'tactical',
      'defensive',
      'balanced',
    ];
    const teams = createArrowTeams(
      quadArrows.map((arrow, i) => ({
        id: i + 1,
        arrow,
        personality: personalities[i],
      }))
    );
    return {
      mode,
      teams,
      enabledArrows: [...quadArrows],
      startingTerritoryRatio: 0.78,
      initialSpeed: 1,
      maxDurationSeconds: durationOverride ?? 90,
      difficulty: 'standard',
      viewport,
    };
  }

  if (mode === '8team') {
    const teams = createArrowTeams(
      ALL_ARROW_TYPES.map((arrow, i) => ({
        id: i + 1,
        arrow,
        personality: PERSONALITY_CYCLE[i % 4],
      }))
    );
    return {
      mode,
      teams,
      enabledArrows: [...ALL_ARROW_TYPES],
      startingTerritoryRatio: 0.76,
      initialSpeed: 1,
      maxDurationSeconds: durationOverride ?? 120,
      difficulty: 'standard',
      viewport,
    };
  }

  if (mode === 'ffa') {
    const ffaArrows: ArrowType[] = [
      'blaze',
      'thunder',
      'inferno',
      'venom',
      'multishot',
      'phantom',
    ];
    const teams = createArrowTeams(
      ffaArrows.map((arrow, i) => ({
        id: i + 1,
        arrow,
        personality: i % 2 === 0 ? 'aggressive' : 'tactical',
      }))
    );
    return {
      mode,
      teams,
      enabledArrows: [...ffaArrows],
      startingTerritoryRatio: 0.74,
      initialSpeed: 1,
      maxDurationSeconds: durationOverride ?? 90,
      difficulty: 'intense',
      viewport,
    };
  }

  // survival
  const defenderArrow = overridePair?.arrow1 ?? 'blaze';
  const waveArrow1: ArrowType = defenderArrow === 'thunder' ? 'inferno' : 'thunder';
  const waveArrow2: ArrowType = defenderArrow === 'venom' ? 'phantom' : 'venom';
  const teams = createArrowTeams([
    {
      id: 1,
      arrow: defenderArrow,
      personality: 'defensive',
    },
    {
      id: 2,
      arrow: waveArrow1,
      personality: 'aggressive',
      isSurvivalWave: true,
    },
    {
      id: 3,
      arrow: waveArrow2,
      personality: 'tactical',
      isSurvivalWave: true,
    },
  ]);

  return {
    mode: 'survival',
    teams,
    enabledArrows: [defenderArrow, waveArrow1, waveArrow2],
    startingTerritoryRatio: 0.8,
    initialSpeed: 1,
    maxDurationSeconds: durationOverride ?? 90,
    difficulty: 'intense',
    viewport,
  };
}
