import { computeArrowStats } from '../../config/arrows';
import {
  DIFFICULTY_MODIFIERS,
  ENERGY_AND_UPGRADES,
} from '../../config/gameBalance';
import {
  AIPersonality,
  ArrowType,
  DifficultyLevel,
  TeamConfig,
} from '../../config/types';
import { UpgradeManager } from '../../systems/upgrades/UpgradeManager';
import { SeededRng } from '../battlefield/BattlefieldGenerator';
import { HexCell } from '../territory/HexCell';
import { HexGrid } from '../territory/HexGrid';
import { TerritoryEngine } from '../territory/TerritoryEngine';

export interface AIDecision {
  teamId: number;
  arrowType: ArrowType;
  originCell: HexCell;
  targetCell: HexCell;
  isOverdrive?: boolean;
}

interface TeamAIState {
  team: TeamConfig;
  teamArrows: ArrowType[];
  isSingleArrowDuel: boolean;
  energy: number;
  ultimateCharge: number;
  cooldowns: Record<ArrowType, number>;
  recentUsagePenalty: Record<ArrowType, number>;
  thinkTimer: number;
  defendPulseTimer: number;
  sectorCursor: number;
  lastStrategyLabel: string;
}

export class AIController {
  private readonly grid: HexGrid;
  private readonly territory: TerritoryEngine;
  private readonly upgrades: UpgradeManager;
  private readonly enabledArrows: ArrowType[];
  private readonly difficulty: DifficultyLevel;
  private readonly rng: SeededRng;
  private readonly teamStates = new Map<number, TeamAIState>();

  constructor(
    teams: TeamConfig[],
    grid: HexGrid,
    territory: TerritoryEngine,
    upgrades: UpgradeManager,
    enabledArrows: ArrowType[],
    difficulty: DifficultyLevel,
    rng: SeededRng
  ) {
    this.grid = grid;
    this.territory = territory;
    this.upgrades = upgrades;
    this.enabledArrows = enabledArrows;
    this.difficulty = difficulty;
    this.rng = rng;

    for (const team of teams) {
      const teamArrows =
        team.assignedArrows && team.assignedArrows.length > 0
          ? [...team.assignedArrows]
          : [...enabledArrows];
      const cooldowns = {} as Record<ArrowType, number>;
      const recentUsagePenalty = {} as Record<ArrowType, number>;
      for (const a of teamArrows) {
        cooldowns[a] = rng.range(0.05, 0.25);
        recentUsagePenalty[a] = 0;
      }
      this.teamStates.set(team.id, {
        team,
        teamArrows,
        isSingleArrowDuel: teamArrows.length === 1,
        energy: 95,
        ultimateCharge: 15,
        cooldowns,
        recentUsagePenalty,
        thinkTimer: rng.range(0.05, 0.2),
        defendPulseTimer: 3.5,
        sectorCursor: team.id % 4,
        lastStrategyLabel: this.getInitialLabel(team.personality),
      });
    }
  }

  public getTeamEnergy(teamId: number): number {
    return this.teamStates.get(teamId)?.energy ?? 0;
  }

  public getTeamUltimateCharge(teamId: number): number {
    return this.teamStates.get(teamId)?.ultimateCharge ?? 0;
  }

  public getTeamStrategyLabel(teamId: number): string {
    return this.teamStates.get(teamId)?.lastStrategyLabel ?? 'ENGAGING';
  }

  public getTeamAssignedArrows(teamId: number): ArrowType[] {
    return this.teamStates.get(teamId)?.teamArrows ?? this.enabledArrows;
  }

  public addUltimateCharge(teamId: number, amount: number): void {
    const s = this.teamStates.get(teamId);
    if (!s) return;
    s.ultimateCharge = Math.min(100, s.ultimateCharge + amount);
  }

  public update(dt: number, elapsedTime: number): AIDecision[] {
    const decisions: AIDecision[] = [];
    const diff = DIFFICULTY_MODIFIERS[this.difficulty];
    const totalCells = this.grid.cells.length;

    this.teamStates.forEach((state, teamId) => {
      const ownedCells = this.territory.getTeamCells(teamId);
      if (ownedCells.length === 0) return;

      const frontier = this.territory.getTeamFrontierCells(teamId);
      const territoryRatio = ownedCells.length / Math.max(1, totalCells);

      const waveBonus = state.team.isSurvivalWave
        ? 1 + Math.min(0.9, elapsedTime / 120)
        : 1;
      const personalityEnergyMult =
        state.team.personality === 'aggressive' ? 1.12 : 1.04;

      const energyRegen =
        (ENERGY_AND_UPGRADES.baseEnergyRegen +
          ownedCells.length * ENERGY_AND_UPGRADES.energyPerCellFactor) *
        diff.energyRegenMult *
        waveBonus *
        personalityEnergyMult;

      state.energy = Math.min(
        ENERGY_AND_UPGRADES.maxEnergy,
        state.energy + energyRegen * dt
      );
      state.ultimateCharge = Math.min(
        100,
        state.ultimateCharge +
          ENERGY_AND_UPGRADES.ultimateChargePassivePerSec * dt * diff.fireRateMult
      );

      for (const arrow of state.teamArrows) {
        if (state.cooldowns[arrow] > 0) {
          state.cooldowns[arrow] = Math.max(
            0,
            state.cooldowns[arrow] - dt * diff.fireRateMult
          );
        }
        if (state.recentUsagePenalty[arrow] > 0) {
          state.recentUsagePenalty[arrow] = Math.max(
            0,
            state.recentUsagePenalty[arrow] - dt * 6.5
          );
        }
      }

      state.defendPulseTimer -= dt;
      if (state.defendPulseTimer <= 0 && frontier.length > 0) {
        state.defendPulseTimer =
          state.team.personality === 'defensive' || state.team.personality === 'tactical'
            ? 2.8
            : 4.5;
        this.reinforceWeakFrontier(frontier, state);
      }

      state.thinkTimer -= dt;
      if (state.thinkTimer > 0) return;

      // In 1v1 Face-Off Duel mode, pace shots cleanly so both chosen arrows are clearly
      // readable flying face-to-face instead of a chaotic spam rampage
      const baseInterval = state.isSingleArrowDuel
        ? state.team.personality === 'aggressive'
          ? 0.34
          : 0.42
        : state.team.personality === 'aggressive'
        ? 0.14
        : state.team.personality === 'tactical'
        ? 0.17
        : 0.18;
      state.thinkTimer = baseInterval / diff.fireRateMult;

      const salvoCount = state.isSingleArrowDuel
        ? state.energy > 120
          ? 2
          : 1
        : state.energy > 95
        ? 3
        : state.energy > 45
        ? 2
        : 1;

      for (let s = 0; s < salvoCount; s++) {
        state.sectorCursor = (state.sectorCursor + 1) % 4;
        const decision = this.planAttack(
          state,
          ownedCells,
          frontier,
          territoryRatio,
          state.sectorCursor
        );
        if (!decision) break;
        decisions.push(decision);
      }
    });

    return decisions;
  }

  private reinforceWeakFrontier(frontier: HexCell[], state: TeamAIState): void {
    if (state.energy < 14) return;
    let weakest: HexCell | null = null;
    let lowestRatio = 1;

    for (const c of frontier) {
      const ratio = c.hp / c.maxHp;
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        weakest = c;
      }
    }

    if (weakest && lowestRatio < 0.78) {
      weakest.status.shieldTimer = 3.2;
      weakest.hp = Math.min(weakest.maxHp, weakest.hp + 26);
      state.energy -= 8;
    }
  }

  private planAttack(
    state: TeamAIState,
    ownedCells: HexCell[],
    frontier: HexCell[],
    territoryRatio: number,
    sectorIndex: number
  ): AIDecision | null {
    const teamId = state.team.id;
    if (ownedCells.length === 0) return null;

    const isUnderPressure =
      this.countDamagedCells(frontier) > frontier.length * 0.35;

    const candidates = this.gatherMultiSectorTargets(teamId, frontier, sectorIndex);
    if (candidates.length === 0) return null;

    const scoredTargets = candidates.map((target) => ({
      cell: target,
      score: this.scoreTargetCell(
        target,
        state.team.personality,
        territoryRatio,
        isUnderPressure
      ),
    }));
    scoredTargets.sort((a, b) => b.score - a.score);

    const topBucketSize = Math.min(5, scoredTargets.length);
    const chosenTarget = scoredTargets[this.rng.int(0, topBucketSize - 1)].cell;

    const originCell = this.pickBalancedLaunchOrigin(ownedCells, chosenTarget, sectorIndex);

    const arrowType = this.selectArrowType(
      state,
      originCell,
      chosenTarget,
      isUnderPressure,
      territoryRatio
    );
    if (!arrowType) return null;

    const level = this.upgrades.getArrowLevel(teamId, arrowType);
    const stats = computeArrowStats(arrowType, level);

    // If Oblivion is the team's sole signature arrow in a 1v1 duel, use balanced primary duel pacing
    const isPrimaryOblivion =
      state.isSingleArrowDuel && arrowType === 'oblivion';
    const effectiveCost = isPrimaryOblivion ? 28 : stats.energyCost;
    const effectiveCooldown = isPrimaryOblivion ? 1.25 : stats.cooldown;

    state.energy -= effectiveCost;
    state.cooldowns[arrowType] = effectiveCooldown;
    state.recentUsagePenalty[arrowType] += 18;

    let isOverdrive = false;
    if (state.ultimateCharge >= 100) {
      state.ultimateCharge = 0;
      isOverdrive = true;
      state.lastStrategyLabel =
        arrowType === 'oblivion'
          ? 'OBLIVION NOVA'
          : `${arrowType.toUpperCase()} OVERDRIVE`;
    } else {
      state.lastStrategyLabel = this.describeStrategy(
        arrowType,
        state.team.personality,
        isUnderPressure
      );
    }

    return {
      teamId,
      arrowType,
      originCell,
      targetCell: chosenTarget,
      isOverdrive,
    };
  }

  private gatherMultiSectorTargets(
    teamId: number,
    frontier: HexCell[],
    sectorIndex: number
  ): HexCell[] {
    const candidateMap = new Map<number, HexCell>();
    const midX = (this.grid.minX + this.grid.maxX) * 0.5;
    const midY = (this.grid.minY + this.grid.maxY) * 0.5;

    for (const f of frontier) {
      for (const n of f.neighbors) {
        if (n.ownerId !== teamId) candidateMap.set(n.id, n);
        for (const n2 of n.neighbors) {
          if (n2.ownerId !== teamId) candidateMap.set(n2.id, n2);
          for (const n3 of n2.neighbors) {
            if (n3.ownerId !== teamId) candidateMap.set(n3.id, n3);
          }
        }
      }
    }

    if (candidateMap.size < 12) {
      for (const cell of this.grid.cells) {
        if (cell.ownerId !== teamId) {
          candidateMap.set(cell.id, cell);
          if (candidateMap.size >= 45) break;
        }
      }
    }

    const all = Array.from(candidateMap.values());
    const sectorFiltered = all.filter((c) => {
      const qx = c.x >= midX ? 1 : 0;
      const qy = c.y >= midY ? 2 : 0;
      return qx + qy === sectorIndex;
    });

    return sectorFiltered.length >= 3 ? sectorFiltered : all;
  }

  private scoreTargetCell(
    target: HexCell,
    personality: AIPersonality,
    territoryRatio: number,
    isUnderPressure: boolean
  ): number {
    let score = 0;
    const hpWeakness = 1 - target.hp / Math.max(1, target.maxHp);
    const isNeutral = target.ownerId === null;

    let enemyCluster = 0;
    let friendlyBorderCount = 0;
    for (const n of target.neighbors) {
      if (n.ownerId !== null && n.ownerId === target.ownerId) enemyCluster++;
      if (n.ownerId !== target.ownerId && n.ownerId !== null) friendlyBorderCount++;
    }

    score += hpWeakness * 42;
    if (target.status.poisonTimer > 0 || target.status.burnTimer > 0) score += 14;
    if (target.isIsolated) score += 20;

    switch (personality) {
      case 'aggressive':
        score += isNeutral ? 12 : 34;
        score += enemyCluster * 6;
        break;
      case 'defensive':
        score += friendlyBorderCount * 14;
        score += isNeutral ? 28 : 14;
        if (isUnderPressure) score += friendlyBorderCount * 10;
        break;
      case 'tactical':
        score += hpWeakness * 36;
        score += enemyCluster * 10;
        score += target.defenceLevel === 0 ? 18 : -target.defenceLevel * 4;
        break;
      case 'balanced':
        score += isNeutral ? 20 : 24;
        score += enemyCluster * 6 + friendlyBorderCount * 6;
        break;
    }

    if (territoryRatio < 0.25 && isNeutral) score += 18;
    return score + this.rng.range(0, 12);
  }

  private pickBalancedLaunchOrigin(
    ownedCells: HexCell[],
    target: HexCell,
    sectorIndex: number
  ): HexCell {
    let best = ownedCells[0];
    let bestScore = -Infinity;
    const sampleCount = Math.min(26, ownedCells.length);

    for (let i = 0; i < sampleCount; i++) {
      const idx =
        ownedCells.length <= sampleCount
          ? i
          : this.rng.int(0, ownedCells.length - 1);
      const cell = ownedCells[idx];
      const dist = Math.hypot(cell.x - target.x, cell.y - target.y);

      let score = 0;
      if (dist >= 175 && dist <= 400) {
        score += 48;
      } else if (dist < 175) {
        score += dist * 0.25;
      } else {
        score += Math.max(0, 48 - (dist - 400) * 0.12);
      }

      if ((cell.id + sectorIndex) % 3 === 0) score += 10;
      if (!cell.isFrontier) score += 8;

      if (score > bestScore) {
        bestScore = score;
        best = cell;
      }
    }

    return best;
  }

  private selectArrowType(
    state: TeamAIState,
    origin: HexCell,
    target: HexCell,
    isUnderPressure: boolean,
    territoryRatio: number
  ): ArrowType | null {
    const teamId = state.team.id;
    const dist = Math.hypot(target.x - origin.x, target.y - origin.y);
    const enemyNeighbors = target.neighbors.filter((n) => n.ownerId !== teamId).length;

    // Single-arrow duel mode: fire the team's chosen signature arrow cleanly!
    if (state.isSingleArrowDuel) {
      const sole = state.teamArrows[0];
      if (state.cooldowns[sole] > 0) return null;
      const lvl = this.upgrades.getArrowLevel(teamId, sole);
      const stats = computeArrowStats(sole, lvl);
      const cost = sole === 'oblivion' ? 28 : stats.energyCost;
      return state.energy >= cost && dist <= stats.range * 1.1 ? sole : null;
    }

    // Multi-arrow arsenal mode: reserve energy if Oblivion is ready
    if (
      state.teamArrows.includes('oblivion') &&
      state.ultimateCharge >= 100 &&
      state.cooldowns.oblivion <= 0
    ) {
      const oblStats = computeArrowStats(
        'oblivion',
        this.upgrades.getArrowLevel(teamId, 'oblivion')
      );
      if (state.energy >= oblStats.energyCost && dist <= oblStats.range * 1.05) {
        return 'oblivion';
      }
      return null;
    }

    const available = state.teamArrows.filter((type) => {
      if (state.cooldowns[type] > 0) return false;
      if (type === 'oblivion') return false;
      const lvl = this.upgrades.getArrowLevel(teamId, type);
      const stats = computeArrowStats(type, lvl);
      return state.energy >= stats.energyCost && dist <= stats.range * 1.05;
    });

    if (available.length === 0) return null;

    let bestType = available[0];
    let bestUtility = -Infinity;

    for (const type of available) {
      let u = 18 - state.recentUsagePenalty[type];
      const lvl = this.upgrades.getArrowLevel(teamId, type);
      u += lvl * 2.5;

      switch (type) {
        case 'blaze':
          u += state.energy < 35 ? 18 : 12;
          if (state.team.personality === 'aggressive') u += 8;
          break;
        case 'thunder':
          u += enemyNeighbors >= 3 ? 22 : 12;
          if (state.team.personality === 'tactical') u += 8;
          break;
        case 'inferno':
          u += enemyNeighbors >= 4 ? 24 : 11;
          if (state.team.personality === 'aggressive') u += 7;
          break;
        case 'venom':
          u += target.status.poisonTimer <= 0 ? 20 : 6;
          if (state.team.personality === 'tactical' || state.team.personality === 'defensive') {
            u += 7;
          }
          break;
        case 'multishot':
          u += isUnderPressure ? 19 : 13;
          u += enemyNeighbors * 2.5;
          break;
        case 'piercer':
          u += dist > 180 ? 22 : 12;
          if (state.team.personality === 'tactical') u += 7;
          break;
        case 'phantom':
          u += target.hp < 65 ? 22 : 14;
          if (territoryRatio < 0.4 || state.team.personality === 'tactical') u += 6;
          break;
      }

      u += this.rng.range(0, 10);
      if (u > bestUtility) {
        bestUtility = u;
        bestType = type;
      }
    }

    return bestType;
  }

  private countDamagedCells(cells: HexCell[]): number {
    let count = 0;
    for (const c of cells) {
      if (c.hp < c.maxHp * 0.65) count++;
    }
    return count;
  }

  private getInitialLabel(p: AIPersonality): string {
    switch (p) {
      case 'aggressive':
        return 'BLITZ ASSAULT';
      case 'defensive':
        return 'AEGIS BASTION';
      case 'tactical':
        return 'PRECISION STRIKE';
      case 'balanced':
        return 'ADAPTIVE FRONT';
    }
  }

  private describeStrategy(
    arrow: ArrowType,
    personality: AIPersonality,
    underPressure: boolean
  ): string {
    if (underPressure && personality === 'defensive') return 'BORDER DEFENCE';
    switch (arrow) {
      case 'thunder':
        return 'ARC CHAINING';
      case 'inferno':
        return 'INFERNO SIEGE';
      case 'venom':
        return 'TOXIC BREACH';
      case 'multishot':
        return 'VOLLEY SPLIT';
      case 'piercer':
        return 'LANCE PIERCE';
      case 'phantom':
        return 'PHANTOM LOCK';
      default:
        return personality === 'aggressive' ? 'BLAZE ASSAULT' : 'PRECISION FIRE';
    }
  }
}
