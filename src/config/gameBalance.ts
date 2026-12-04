import { DifficultyLevel, QualityPreset, ViewportSpec } from './types';

export const BATTLEFIELD_CONFIG = {
  // Mobile 9:16 portrait arena dimensions
  worldWidth: 675,
  worldHeight: 1200,
  gridMarginX: 22,
  gridTopY: 144,
  gridBottomY: 1018,
  // Bold, chunky hexagons in an intense 11-column mobile arena
  hexRadius: 31,
  targetCols: 11,
  hexGap: 2.5,
  // Simulation timestep
  fixedDt: 1 / 60,
  maxFrameDelta: 0.1,
  // Pools
  maxProjectiles: 850,
  maxParticles: 2000,
};

export function computeResponsiveViewport(
  width: number,
  height: number
): ViewportSpec {
  const safeW = Math.max(280, width || 450);
  const safeH = Math.max(480, height || 800);
  const aspect = safeW / safeH;

  const worldHeight = BATTLEFIELD_CONFIG.worldHeight;
  const worldWidth = Math.round(
    Math.max(620, Math.min(760, aspect * worldHeight))
  );
  const targetCols = worldWidth >= 720 ? 12 : 11;

  return { worldWidth, worldHeight, targetCols };
}

export const TERRITORY_BALANCE = {
  baseCellMaxHp: 100,
  defenceHpBonusPerLevel: 26,
  defenceDamageReductionPerLevel: 0.11,
  neutralCaptureThreshold: 100,
  frontierCaptureRatePerNeighbor: 40,
  directHitCaptureBoost: 38,
  friendlyRegenPerSec: 3.2,
  coreRegenBonus: 4.5,
  isolatedDecayPerSec: 20,
  connectivityCheckInterval: 0.45,
};

export const ENERGY_AND_UPGRADES = {
  maxEnergy: 160,
  baseEnergyRegen: 48,
  energyPerCellFactor: 0.16,
  ultimateChargePerAttack: 2.2,
  ultimateChargePerDamage: 0.03,
  ultimateChargePassivePerSec: 2.0,
  upgradeThresholdsXp: [0, 140, 340, 620, 980],
  maxArrowLevel: 5,
};

export const DIFFICULTY_MODIFIERS: Record<
  DifficultyLevel,
  { fireRateMult: number; energyRegenMult: number; xpMult: number }
> = {
  casual: { fireRateMult: 0.82, energyRegenMult: 0.85, xpMult: 0.85 },
  standard: { fireRateMult: 1.0, energyRegenMult: 1.0, xpMult: 1.0 },
  intense: { fireRateMult: 1.25, energyRegenMult: 1.2, xpMult: 1.2 },
  omega: { fireRateMult: 1.5, energyRegenMult: 1.45, xpMult: 1.4 },
};

export const QUALITY_PRESETS: Record<
  QualityPreset,
  {
    maxParticles: number;
    trailDetail: number;
    glowLayers: number;
    borderPulse: boolean;
    screenShake: boolean;
  }
> = {
  low: {
    maxParticles: 400,
    trailDetail: 0.5,
    glowLayers: 1,
    borderPulse: false,
    screenShake: false,
  },
  medium: {
    maxParticles: 850,
    trailDetail: 0.75,
    glowLayers: 2,
    borderPulse: true,
    screenShake: true,
  },
  high: {
    maxParticles: 1450,
    trailDetail: 1.0,
    glowLayers: 3,
    borderPulse: true,
    screenShake: true,
  },
  ultra: {
    maxParticles: 2000,
    trailDetail: 1.3,
    glowLayers: 4,
    borderPulse: true,
    screenShake: true,
  },
};
