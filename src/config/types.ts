export type ArrowType =
  | 'blaze'
  | 'thunder'
  | 'inferno'
  | 'venom'
  | 'multishot'
  | 'piercer'
  | 'phantom'
  | 'oblivion';

export type ComboId =
  | 'solar_cataclysm'
  | 'tempest_volley'
  | 'void_blight'
  | 'plasma_lance';

export type AIPersonality = 'aggressive' | 'defensive' | 'tactical' | 'balanced';

export type GameModeId =
  | '1v1'
  | '4team'
  | '8team'
  | 'ffa'
  | 'survival'
  | 'custom';

export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra';

export type DifficultyLevel = 'casual' | 'standard' | 'intense' | 'omega';

export interface TeamPalette {
  id: string;
  name: string;
  symbol: string;
  primaryHex: string;
  primaryInt: number;
  glowHex: string;
  glowInt: number;
  darkHex: string;
  darkInt: number;
  borderInt: number;
}

export interface TeamConfig {
  id: number;
  name: string;
  symbol: string;
  palette: TeamPalette;
  personality: AIPersonality;
  assignedArrows?: ArrowType[];
  isSurvivalWave?: boolean;
}

export interface ArrowStats {
  damage: number;
  speed: number;
  range: number;
  trailLength: number;
  explosionRadius: number;
  specialStrength: number;
  splitCount: number;
  chainCount: number;
  cooldown: number;
  energyCost: number;
  pierceCount: number;
  turnRate: number;
}

export interface ArrowDefinition {
  type: ArrowType;
  name: string;
  shortName: string;
  symbol: string;
  tagline: string;
  description: string;
  colorHex: string;
  colorInt: number;
  accentHex: string;
  accentInt: number;
  unlockTier: number;
  baseStats: ArrowStats;
  perLevelScale: Partial<Record<keyof ArrowStats, number>>;
}

export interface ComboDefinition {
  id: ComboId;
  name: string;
  description: string;
  requires: [ArrowType, ArrowType];
  minLevel: number;
  colorHex: string;
  colorInt: number;
}

export interface GameSettings {
  quality: QualityPreset;
  sfxVolume: number;
  musicVolume: number;
  sfxEnabled: boolean;
  musicEnabled: boolean;
  cinematicCamera: boolean;
  showDamageNumbers: boolean;
  showTerritoryBorders: boolean;
}

export interface CustomSimulationConfig {
  teamCount: number;
  teamPalettes: string[];
  teamArrows: ArrowType[];
  teamPersonalities: AIPersonality[];
  startingTerritoryRatio: number;
  enabledArrows: ArrowType[];
  battleSpeed: number;
  matchDurationSeconds: number;
  difficulty: DifficultyLevel;
}

export interface ViewportSpec {
  worldWidth: number;
  worldHeight: number;
  targetCols: number;
}

export interface MatchConfig {
  mode: GameModeId;
  teams: TeamConfig[];
  enabledArrows: ArrowType[];
  startingTerritoryRatio: number;
  initialSpeed: number;
  maxDurationSeconds: number;
  difficulty: DifficultyLevel;
  seed?: number;
  viewport?: ViewportSpec;
}

export interface ArrowTypeStatsSnapshot {
  launched: number;
  hits: number;
  damage: number;
  captures: number;
}

export interface TeamRuntimeSnapshot {
  id: number;
  name: string;
  symbol: string;
  colorHex: string;
  glowHex: string;
  personality: AIPersonality;
  cellCount: number;
  territoryPercent: number;
  score: number;
  energy: number;
  maxEnergy: number;
  ultimateCharge: number;
  powerMultiplier: number;
  superCharge: number;
  eliminated: boolean;
  attacksLaunched: number;
  captures: number;
  damageDealt: number;
  arrowLevels: Record<ArrowType, number>;
  assignedArrows: ArrowType[];
  activeCombos: ComboId[];
  activeAbilityLabel: string;
  arrowStats: Record<ArrowType, ArrowTypeStatsSnapshot>;
}

export interface BattleNotification {
  id: number;
  timestamp: number;
  teamId: number;
  teamName: string;
  teamColor: string;
  title: string;
  subtitle: string;
  kind: 'upgrade' | 'combo' | 'ultimate' | 'capture' | 'elimination';
}

export interface BattleTimelineSample {
  time: number;
  percentages: Record<number, number>;
}

export interface SimulationSnapshot {
  elapsedTime: number;
  remainingTime: number | null;
  totalCells: number;
  neutralCells: number;
  activeProjectiles: number;
  paused: boolean;
  speed: number;
  finished: boolean;
  winnerTeamId: number | null;
  winReason: 'domination' | 'timeout' | 'survival' | null;
  teams: TeamRuntimeSnapshot[];
  recentArrows: Array<{ teamId: number; type: ArrowType; timestamp: number }>;
  notifications: BattleNotification[];
  timeline: BattleTimelineSample[];
  statusText: string;
}
