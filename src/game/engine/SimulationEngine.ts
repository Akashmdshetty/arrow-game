import {
  ARROW_DEFINITIONS,
  COMBO_DEFINITIONS,
  computeArrowStats,
} from '../../config/arrows';
import {
  BATTLEFIELD_CONFIG,
  DIFFICULTY_MODIFIERS,
  ENERGY_AND_UPGRADES,
} from '../../config/gameBalance';
import {
  ArrowType,
  BattleNotification,
  MatchConfig,
  SimulationSnapshot,
  TeamConfig,
  TeamRuntimeSnapshot,
} from '../../config/types';
import { ScoreTracker } from '../../systems/scoring/ScoreTracker';
import { UpgradeManager } from '../../systems/upgrades/UpgradeManager';
import { AIController } from '../ai/AIController';
import { BattlefieldGenerator, SeededRng } from '../battlefield/BattlefieldGenerator';
import { CombatHitCallback, CombatResolver } from '../combat/CombatResolver';
import { Projectile } from '../projectiles/Projectile';
import { ProjectileManager } from '../projectiles/ProjectileManager';
import { HexCell } from '../territory/HexCell';
import { HexGrid } from '../territory/HexGrid';
import { TerritoryEngine } from '../territory/TerritoryEngine';
import { SimEventBus } from './EventBus';

export class SimulationEngine {
  public readonly config: MatchConfig;
  public readonly grid: HexGrid;
  public readonly territory: TerritoryEngine;
  public readonly eventBus: SimEventBus;
  public readonly projectiles: ProjectileManager;
  public readonly combat: CombatResolver;
  public readonly upgrades: UpgradeManager;
  public readonly scoring: ScoreTracker;
  public readonly ai: AIController;
  public readonly rng: SeededRng;
  public readonly worldWidth: number;
  public readonly worldHeight: number;

  private readonly teamMap = new Map<number, TeamConfig>();
  private readonly teamColorsHex = new Map<number, string>();
  private readonly championArrows = new Map<number, Projectile>();
  private readonly eliminatedTeams = new Set<number>();
  private readonly notifications: BattleNotification[] = [];
  private readonly recentArrows: Array<{
    teamId: number;
    type: ArrowType;
    timestamp: number;
  }> = [];

  private nextNotifId = 1;
  private accumulator = 0;
  public elapsedTime = 0;
  public paused = false;
  public speed = 1;
  public finished = false;
  public winnerTeamId: number | null = null;
  public winReason: 'domination' | 'timeout' | 'survival' | null = null;
  private survivalWaveTimer = 30;
  private survivalWaveIndex = 1;

  constructor(config: MatchConfig) {
    this.config = config;
    this.speed = config.initialSpeed;
    this.eventBus = new SimEventBus();

    const generated = BattlefieldGenerator.generate(config);
    this.grid = generated.grid;
    this.territory = generated.territory;
    this.rng = generated.rng;
    this.worldWidth = generated.worldWidth;
    this.worldHeight = generated.worldHeight;

    this.upgrades = new UpgradeManager();
    this.scoring = new ScoreTracker();
    this.scoring.init(config.teams);

    for (const t of config.teams) {
      this.teamMap.set(t.id, t);
      this.teamColorsHex.set(t.id, t.palette.primaryHex);
      this.upgrades.initTeam(t.id);
    }

    this.projectiles = new ProjectileManager(
      this.grid,
      this.eventBus,
      this.worldWidth,
      this.worldHeight
    );
    this.combat = new CombatResolver(
      this.grid,
      this.territory,
      this.projectiles,
      this.eventBus,
      this.teamColorsHex
    );
    this.ai = new AIController(
      config.teams,
      this.grid,
      this.territory,
      this.upgrades,
      config.enabledArrows,
      config.difficulty,
      this.rng
    );

    this.territory.onOwnershipChanged = (ev) => {
      if (ev.newOwnerId !== null) {
        const team = this.teamMap.get(ev.newOwnerId);
        this.eventBus.emit('cellCaptured', {
          x: ev.cell.x,
          y: ev.cell.y,
          colorInt: team?.palette.primaryInt ?? 0xffffff,
          teamId: ev.newOwnerId,
        });
      }
    };

    this.spawnChampionArrows();
  }

  private spawnChampionArrows(): void {
    const cx = (this.grid.minX + this.grid.maxX) * 0.5;
    const cy = (this.grid.minY + this.grid.maxY) * 0.5;

    for (const team of this.config.teams) {
      const cells = this.territory.getTeamCells(team.id);
      if (cells.length === 0) continue;

      // Pick a solid interior cell near the team's center of mass
      let sumX = 0;
      let sumY = 0;
      for (const c of cells) {
        sumX += c.x;
        sumY += c.y;
      }
      const meanX = sumX / cells.length;
      const meanY = sumY / cells.length;

      let spawnCell = cells[0];
      let bestDist = Infinity;
      for (const c of cells) {
        const d = Math.hypot(c.x - meanX, c.y - meanY);
        if (d < bestDist) {
          bestDist = d;
          spawnCell = c;
        }
      }

      const assigned = this.ai.getTeamAssignedArrows(team.id);
      const primaryType = assigned[0] ?? 'blaze';

      const champ = this.projectiles.launchArrow({
        teamId: team.id,
        teamColorInt: team.palette.primaryInt,
        teamAccentInt: team.palette.glowInt,
        type: primaryType,
        level: 1,
        startX: spawnCell.x,
        startY: spawnCell.y,
        targetX: cx,
        targetY: cy,
        targetCellId: null,
        activeCombos: [],
        isChampion: true,
      });

      if (champ) {
        this.championArrows.set(team.id, champ);
      }
    }
  }

  public advanceFrame(rawDeltaSeconds: number): void {
    if (this.paused || this.finished) return;
    const clamped = Math.min(BATTLEFIELD_CONFIG.maxFrameDelta, Math.max(0, rawDeltaSeconds));
    this.accumulator += clamped * this.speed;

    const dt = BATTLEFIELD_CONFIG.fixedDt;
    let steps = 0;
    const maxSteps = 12;
    while (this.accumulator >= dt && steps < maxSteps) {
      this.stepSimulation(dt);
      this.accumulator -= dt;
      steps++;
    }
  }

  public stepSimulation(dt: number): void {
    if (this.finished) return;
    this.elapsedTime += dt;

    const diffMod = DIFFICULTY_MODIFIERS[this.config.difficulty];
    const hitCallbacks: CombatHitCallback = {
      onDamageDealt: (teamId, arrowType, damage, captured) => {
        this.scoring.recordHit(teamId, arrowType, damage, captured);
        this.ai.addUltimateCharge(
          teamId,
          damage * ENERGY_AND_UPGRADES.ultimateChargePerDamage
        );

        const xpGain = (damage * 0.55 + (captured ? 25 : 0)) * diffMod.xpMult;
        const upg = this.upgrades.grantXp(
          teamId,
          arrowType,
          xpGain,
          this.config.enabledArrows
        );

        if (upg.leveledUp) {
          const team = this.teamMap.get(teamId);
          if (team) {
            const champ = this.championArrows.get(teamId);
            if (champ && champ.type === arrowType) {
              champ.level = upg.newLevel;
              const stats = computeArrowStats(arrowType, upg.newLevel);
              champ.damage = stats.damage;
              champ.powerInterval = Math.max(1.15, stats.cooldown);
            }
            this.eventBus.emit('upgradeReached', {
              teamId,
              arrowType,
              level: upg.newLevel,
            });
            this.pushNotification({
              teamId,
              teamName: team.name,
              teamColor: team.palette.primaryHex,
              title: `${ARROW_DEFINITIONS[arrowType].shortName} LV.${upg.newLevel}`,
              subtitle: `${team.name} upgraded ${ARROW_DEFINITIONS[arrowType].name}`,
              kind: 'upgrade',
            });
          }
        }

        for (const comboId of upg.unlockedCombos) {
          const team = this.teamMap.get(teamId);
          const combo = COMBO_DEFINITIONS.find((c) => c.id === comboId);
          if (team && combo) {
            this.eventBus.emit('comboUnlocked', { teamId, comboId });
            this.pushNotification({
              teamId,
              teamName: team.name,
              teamColor: combo.colorHex,
              title: `COMBO: ${combo.name.toUpperCase()}`,
              subtitle: `${team.name} unlocked ${combo.description.split(':')[0]}`,
              kind: 'combo',
            });
          }
        }
      },
    };

    // 1. Update Champion Arrows, Interval Powers & Super Attacks
    this.championArrows.forEach((champ, teamId) => {
      if (this.territory.getTeamCells(teamId).length === 0) {
        champ.active = false;
        return;
      }
      if (!champ.active) return;

      if (champ.superCharge >= 100) {
        this.triggerChampionSuperAttack(champ, hitCallbacks);
      } else if (champ.powerTimer <= 0) {
        this.triggerChampionPower(champ, hitCallbacks);
      }
    });

    // 2. AI Frontier Defence & Energy Management (Champion Arrows drive attacks across all modes)
    this.ai.update(dt, this.elapsedTime);

    // 3. Projectile & Champion Arrow Kinematics
    this.projectiles.update(dt);

    // 4. Spatial Collisions, Block Bounces, Mid-Air Clashes & Combat
    this.combat.resolveCollisions(hitCallbacks);

    // 5. Territory Update (Regen, DoT, Organic Capture, Connectivity)
    this.territory.update(dt, (teamId, damage, _cell, captured) => {
      this.scoring.recordHit(teamId, 'venom', damage, captured);
    });

    // 5b. Guarantee no Champion Arrow remains on a non-friendly cell after territory updates
    this.enforceChampionContainment();

    // 6. Survival Wave Reinforcement
    if (this.config.mode === 'survival') {
      this.updateSurvivalWaves();
    }

    // 7. Timeline & Match State
    const total = Math.max(1, this.grid.cells.length);
    const pctMap: Record<number, number> = {};
    for (const t of this.config.teams) {
      pctMap[t.id] = (this.territory.getTeamCells(t.id).length / total) * 100;
    }
    this.scoring.maybeSampleTimeline(this.elapsedTime, pctMap);
    this.evaluateMatchState();
  }

  private triggerChampionSuperAttack(
    champ: Projectile,
    hitCallbacks: CombatHitCallback
  ): void {
    const team = this.teamMap.get(champ.teamId);
    if (!team) return;

    const assigned = this.ai.getTeamAssignedArrows(champ.teamId);
    const superType: ArrowType =
      assigned.length === 1
        ? assigned[0]
        : assigned[Math.floor((this.elapsedTime * 1.5 + champ.teamId) % assigned.length)];

    champ.superCharge = 0;
    champ.powerTimer = Math.max(1.0, champ.powerInterval * 0.7);
    const pwr = champ.powerMultiplier;
    const lvl = this.upgrades.getArrowLevel(champ.teamId, superType);
    const stats = computeArrowStats(superType, lvl);
    const activeCombos = this.upgrades.getActiveCombos(champ.teamId);

    // Number of blocks directly converted by the Super Attack scales with the arrow's Power!
    const convertBudget = Math.min(12, Math.max(2, Math.round(1 + pwr * 2.2)));

    const targetCell = this.findPowerTarget(champ.teamId, champ.x, champ.y);
    const baseAngle = targetCell
      ? Math.atan2(targetCell.y - champ.y, targetCell.x - champ.x)
      : champ.angle;

    const superNames: Record<ArrowType, string> = {
      blaze: 'SOLAR ERUPTION',
      thunder: 'TEMPEST OVERLOAD',
      inferno: 'CATACLYSM NOVA',
      venom: 'PLAGUE SURGE',
      multishot: 'PRISM BARRAGE',
      piercer: 'HYPER RAILGUN',
      phantom: 'VOID SWARM',
      oblivion: 'SINGULARITY COLLAPSE',
    };
    const superLabel = superNames[superType];

    this.eventBus.emit('superAttack', {
      projectileId: champ.id,
      x: champ.x,
      y: champ.y,
      colorInt: ARROW_DEFINITIONS[superType].colorInt,
      type: superType,
      teamId: champ.teamId,
      powerMultiplier: pwr,
      label: `${superLabel} (${pwr.toFixed(1)}x)`,
    });

    // Launch signature Super visual barrage scaled by Power
    const shotCount = Math.min(9, 4 + Math.floor(pwr * 1.4));
    for (let i = 0; i < shotCount; i++) {
      const spread = (i / Math.max(1, shotCount - 1) - 0.5) * 1.15;
      const tx = champ.x + Math.cos(baseAngle + spread) * 280;
      const ty = champ.y + Math.sin(baseAngle + spread) * 280;
      const p = this.projectiles.launchArrow({
        teamId: champ.teamId,
        teamColorInt: team.palette.primaryInt,
        teamAccentInt: team.palette.glowInt,
        type: superType,
        level: lvl,
        startX: champ.x,
        startY: champ.y,
        targetX: tx,
        targetY: ty,
        targetCellId: targetCell?.id ?? null,
        activeCombos,
      });
      if (p) {
        p.damage *= pwr * 1.25;
        p.scale *= 1.18;
        this.recordArrowLaunch(champ.teamId, superType);
      }
    }

    // Trigger signature area impact + power-scaled frontier block conversion!
    if (superType === 'thunder' && targetCell) {
      this.combat.triggerDirectLightning(
        targetCell,
        champ.teamId,
        'thunder',
        stats.damage * pwr,
        stats.chainCount + Math.floor(pwr * 1.5),
        ARROW_DEFINITIONS.thunder.colorInt,
        hitCallbacks
      );
    } else if (superType === 'inferno' || superType === 'oblivion') {
      const focusX = targetCell?.x ?? champ.x;
      const focusY = targetCell?.y ?? champ.y;
      this.combat.triggerDirectExplosion(
        focusX,
        focusY,
        stats.explosionRadius * (1 + (pwr - 1) * 0.25),
        stats.damage * pwr * 0.9,
        champ.teamId,
        superType,
        ARROW_DEFINITIONS[superType].colorInt,
        hitCallbacks
      );
    } else if (superType === 'venom' && targetCell) {
      this.combat.triggerDirectPoison(
        targetCell.x,
        targetCell.y,
        stats.explosionRadius * (1 + (pwr - 1) * 0.25),
        champ.teamId,
        stats.specialStrength * pwr
      );
    }

    const converted = this.convertFrontierBlocks(
      champ.teamId,
      targetCell?.x ?? champ.x,
      targetCell?.y ?? champ.y,
      convertBudget,
      superType,
      hitCallbacks
    );

    this.pushNotification({
      teamId: team.id,
      teamName: team.name,
      teamColor: ARROW_DEFINITIONS[superType].colorHex,
      title: `${team.name}: ${superLabel}`,
      subtitle: `Power ${pwr.toFixed(1)}x converted ${converted} hexes!`,
      kind: 'ultimate',
    });
  }

  private convertFrontierBlocks(
    teamId: number,
    focusX: number,
    focusY: number,
    budget: number,
    arrowType: ArrowType,
    hitCallbacks: CombatHitCallback
  ): number {
    // Expand organically from the team's frontier near (focusX, focusY)
    const frontier = this.territory.getTeamFrontierCells(teamId);
    const candidateSet = new Set<HexCell>();
    for (const f of frontier) {
      for (const n of f.neighbors) {
        if (n.ownerId !== teamId) candidateSet.add(n);
      }
    }

    let pool = Array.from(candidateSet);
    if (pool.length === 0) {
      pool = this.grid.cells.filter((c) => c.ownerId !== teamId);
    }
    pool.sort(
      (a, b) =>
        Math.hypot(a.x - focusX, a.y - focusY) -
        Math.hypot(b.x - focusX, b.y - focusY)
    );

    let converted = 0;
    for (let i = 0; i < pool.length && converted < budget; i++) {
      const cell = pool[i];
      const dmgNeeded = cell.hp + 25;
      this.territory.setCellOwner(cell, teamId);
      hitCallbacks.onDamageDealt(teamId, arrowType, dmgNeeded, true);
      converted++;
    }
    if (converted > 0) {
      this.territory.rebuildCaches();
    }
    return converted;
  }

  private triggerChampionPower(
    champ: Projectile,
    hitCallbacks: CombatHitCallback
  ): void {
    const team = this.teamMap.get(champ.teamId);
    if (!team) return;

    const assigned = this.ai.getTeamAssignedArrows(champ.teamId);
    // In multi-arsenal modes, cycle/choose across available powers on each interval
    const powerType: ArrowType =
      assigned.length === 1
        ? assigned[0]
        : assigned[Math.floor((this.elapsedTime * 1.5 + champ.teamId) % assigned.length)];

    const lvl = this.upgrades.getArrowLevel(champ.teamId, powerType);
    const stats = computeArrowStats(powerType, lvl);
    const activeCombos = this.upgrades.getActiveCombos(champ.teamId);
    const diffMod = DIFFICULTY_MODIFIERS[this.config.difficulty];

    champ.powerInterval = Math.max(1.0, (stats.cooldown * 0.8) / diffMod.fireRateMult);
    champ.powerTimer = champ.powerInterval;
    champ.type = powerType;
    champ.colorInt = ARROW_DEFINITIONS[powerType].colorInt;
    champ.accentInt = ARROW_DEFINITIONS[powerType].accentInt;
    const pwr = champ.powerMultiplier;

    const targetCell = this.findPowerTarget(champ.teamId, champ.x, champ.y);
    if (!targetCell) return;

    const baseAngle = Math.atan2(targetCell.y - champ.y, targetCell.x - champ.x);

    const spawnScaled = (tx: number, ty: number) => {
      const p = this.projectiles.launchArrow({
        teamId: champ.teamId,
        teamColorInt: team.palette.primaryInt,
        teamAccentInt: team.palette.glowInt,
        type: powerType,
        level: lvl,
        startX: champ.x,
        startY: champ.y,
        targetX: tx,
        targetY: ty,
        targetCellId: targetCell.id,
        activeCombos,
      });
      if (p) {
        p.damage *= pwr;
        this.recordArrowLaunch(champ.teamId, powerType);
      }
      return p;
    };

    // Emit camera focus event when special power activates
    this.eventBus.emit('specialArrowLaunch', {
      projectileId: champ.id,
      x: champ.x,
      y: champ.y,
      colorInt: champ.colorInt,
      type: powerType,
      teamId: champ.teamId,
      label: `${ARROW_DEFINITIONS[powerType].shortName} ${pwr.toFixed(1)}x`,
    });

    switch (powerType) {
      case 'blaze': {
        champ.dashTimer = 0.55;
        for (const offset of [-0.22, 0, 0.22]) {
          spawnScaled(
            champ.x + Math.cos(baseAngle + offset) * 260,
            champ.y + Math.sin(baseAngle + offset) * 260
          );
        }
        break;
      }

      case 'thunder': {
        champ.dashTimer = 0.45;
        this.combat.triggerDirectLightning(
          targetCell,
          champ.teamId,
          'thunder',
          stats.damage * stats.specialStrength * pwr,
          stats.chainCount + Math.floor((pwr - 1) * 1.5),
          ARROW_DEFINITIONS.thunder.colorInt,
          hitCallbacks
        );
        for (const offset of [-0.18, 0.18]) {
          spawnScaled(
            champ.x + Math.cos(baseAngle + offset) * 280,
            champ.y + Math.sin(baseAngle + offset) * 280
          );
        }
        break;
      }

      case 'inferno': {
        this.combat.triggerDirectExplosion(
          champ.x,
          champ.y,
          stats.explosionRadius * (0.85 + (pwr - 1) * 0.12),
          stats.damage * 0.65 * pwr,
          champ.teamId,
          'inferno',
          ARROW_DEFINITIONS.inferno.colorInt,
          hitCallbacks
        );
        for (const offset of [-0.18, 0.18]) {
          spawnScaled(
            champ.x + Math.cos(baseAngle + offset) * 260,
            champ.y + Math.sin(baseAngle + offset) * 260
          );
        }
        break;
      }

      case 'venom': {
        this.combat.triggerDirectPoison(
          targetCell.x,
          targetCell.y,
          stats.explosionRadius,
          champ.teamId,
          stats.specialStrength
        );
        for (const offset of [-0.2, 0.2]) {
          const tx = champ.x + Math.cos(baseAngle + offset) * 250;
          const ty = champ.y + Math.sin(baseAngle + offset) * 250;
          const p = this.projectiles.launchArrow({
            teamId: champ.teamId,
            teamColorInt: team.palette.primaryInt,
            teamAccentInt: team.palette.glowInt,
            type: 'venom',
            level: lvl,
            startX: champ.x,
            startY: champ.y,
            targetX: tx,
            targetY: ty,
            targetCellId: targetCell.id,
            activeCombos,
          });
          if (p) this.recordArrowLaunch(champ.teamId, 'venom');
        }
        break;
      }

      case 'multishot': {
        for (const offset of [-0.24, 0.24]) {
          const tx = champ.x + Math.cos(baseAngle + offset) * 260;
          const ty = champ.y + Math.sin(baseAngle + offset) * 260;
          const p = this.projectiles.launchArrow({
            teamId: champ.teamId,
            teamColorInt: team.palette.primaryInt,
            teamAccentInt: team.palette.glowInt,
            type: 'multishot',
            level: lvl,
            startX: champ.x,
            startY: champ.y,
            targetX: tx,
            targetY: ty,
            targetCellId: targetCell.id,
            activeCombos,
          });
          if (p) this.recordArrowLaunch(champ.teamId, 'multishot');
        }
        break;
      }

      case 'piercer': {
        champ.dashTimer = 0.72;
        const p = this.projectiles.launchArrow({
          teamId: champ.teamId,
          teamColorInt: team.palette.primaryInt,
          teamAccentInt: team.palette.glowInt,
          type: 'piercer',
          level: lvl,
          startX: champ.x,
          startY: champ.y,
          targetX: targetCell.x,
          targetY: targetCell.y,
          targetCellId: targetCell.id,
          activeCombos,
        });
        if (p) this.recordArrowLaunch(champ.teamId, 'piercer');
        break;
      }

      case 'phantom': {
        for (const offset of [-0.45, 0, 0.45]) {
          const tx = champ.x + Math.cos(baseAngle + offset) * 240;
          const ty = champ.y + Math.sin(baseAngle + offset) * 240;
          const p = this.projectiles.launchArrow({
            teamId: champ.teamId,
            teamColorInt: team.palette.primaryInt,
            teamAccentInt: team.palette.glowInt,
            type: 'phantom',
            level: lvl,
            startX: champ.x,
            startY: champ.y,
            targetX: tx,
            targetY: ty,
            targetCellId: targetCell.id,
            activeCombos,
          });
          if (p) this.recordArrowLaunch(champ.teamId, 'phantom');
        }
        break;
      }

      case 'oblivion': {
        const p = this.projectiles.launchArrow({
          teamId: champ.teamId,
          teamColorInt: team.palette.primaryInt,
          teamAccentInt: team.palette.glowInt,
          type: 'oblivion',
          level: lvl,
          startX: champ.x,
          startY: champ.y,
          targetX: targetCell.x,
          targetY: targetCell.y,
          targetCellId: targetCell.id,
          activeCombos,
        });
        if (p) {
          this.recordArrowLaunch(champ.teamId, 'oblivion');
          this.pushNotification({
            teamId: team.id,
            teamName: team.name,
            teamColor: team.palette.primaryHex,
            title: `${team.name} — OBLIVION`,
            subtitle: 'Cyan Singularity Strike Inbound',
            kind: 'ultimate',
          });
        }
        break;
      }
    }
  }

  private findPowerTarget(teamId: number, fromX: number, fromY: number): HexCell | null {
    const candidates: HexCell[] = [];
    for (const c of this.grid.cells) {
      if (c.ownerId !== teamId) candidates.push(c);
    }
    if (candidates.length === 0) return null;

    // Prefer enemy cells at a visible distance (120-360px) so attacks travel cleanly across the plane
    const midRange = candidates.filter((c) => {
      const d = Math.hypot(c.x - fromX, c.y - fromY);
      return d >= 110 && d <= 380 && c.ownerId !== null;
    });
    const pool = midRange.length > 0 ? midRange : candidates;
    return this.rng.pick(pool);
  }

  private recordArrowLaunch(teamId: number, type: ArrowType): void {
    this.scoring.recordLaunch(teamId, type);
    this.ai.addUltimateCharge(teamId, ENERGY_AND_UPGRADES.ultimateChargePerAttack);
    this.recentArrows.unshift({
      teamId,
      type,
      timestamp: this.elapsedTime,
    });
    if (this.recentArrows.length > 24) {
      this.recentArrows.length = 24;
    }
  }

  private enforceChampionContainment(): void {
    this.championArrows.forEach((champ, teamId) => {
      if (!champ.active) return;
      const cur = this.grid.getCellAtWorld(champ.x, champ.y);
      if (cur && cur.ownerId === teamId) return;

      const teamCells = this.territory.getTeamCells(teamId).filter((c) => c.ownerId === teamId);
      if (teamCells.length === 0) {
        champ.active = false;
        return;
      }

      let nearest = teamCells[0];
      let bestDist = Infinity;
      for (let i = 0; i < teamCells.length; i++) {
        const c = teamCells[i];
        const d = Math.hypot(c.x - champ.x, c.y - champ.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = c;
        }
      }

      champ.x = nearest.x;
      champ.y = nearest.y;
      champ.prevX = nearest.x;
      champ.prevY = nearest.y;
    });
  }

  private updateSurvivalWaves(): void {
    if (this.elapsedTime < this.survivalWaveTimer) return;
    this.survivalWaveTimer += 30;
    this.survivalWaveIndex++;

    const waveTeams = this.config.teams.filter((t) => t.isSurvivalWave);
    const topCells = this.grid.cells
      .filter((c) => c.row <= 3)
      .sort((a, b) => a.row - b.row);

    for (const wt of waveTeams) {
      const currentCount = this.territory.getTeamCells(wt.id).length;
      if (currentCount < 18 && topCells.length > 0) {
        let converted = 0;
        for (const cell of topCells) {
          if (cell.ownerId !== wt.id && converted < 7) {
            this.territory.setCellOwner(cell, wt.id);
            converted++;
          }
        }
        if (converted > 0) {
          this.territory.rebuildCaches();
          this.pushNotification({
            teamId: wt.id,
            teamName: wt.name,
            teamColor: wt.palette.primaryHex,
            title: `SURVIVAL WAVE ${this.survivalWaveIndex}`,
            subtitle: `${wt.name} launched an orbital breach`,
            kind: 'capture',
          });
        }
      }
    }
  }

  private evaluateMatchState(): void {
    const aliveTeams: TeamConfig[] = [];
    const total = this.grid.cells.length;

    for (const team of this.config.teams) {
      const count = this.territory.getTeamCells(team.id).length;
      if (count > 0) {
        aliveTeams.push(team);
      } else if (!this.eliminatedTeams.has(team.id)) {
        this.eliminatedTeams.add(team.id);
        this.pushNotification({
          teamId: team.id,
          teamName: team.name,
          teamColor: team.palette.primaryHex,
          title: `${team.name} ELIMINATED`,
          subtitle: 'All territory lost',
          kind: 'elimination',
        });
      }
    }

    if (aliveTeams.length === 1 && this.elapsedTime > 2) {
      this.finished = true;
      this.winnerTeamId = aliveTeams[0].id;
      this.winReason = 'domination';
      return;
    }

    for (const team of aliveTeams) {
      const ratio = this.territory.getTeamCells(team.id).length / Math.max(1, total);
      if (ratio >= 0.96) {
        this.finished = true;
        this.winnerTeamId = team.id;
        this.winReason = 'domination';
        return;
      }
    }

    if (
      this.config.maxDurationSeconds > 0 &&
      this.elapsedTime >= this.config.maxDurationSeconds
    ) {
      this.finished = true;
      if (this.config.mode === 'survival' && this.territory.getTeamCells(1).length > 0) {
        this.winnerTeamId = 1;
        this.winReason = 'survival';
      } else {
        let bestTeam = this.config.teams[0];
        let bestCount = -1;
        for (const t of this.config.teams) {
          const cnt = this.territory.getTeamCells(t.id).length;
          if (cnt > bestCount) {
            bestCount = cnt;
            bestTeam = t;
          }
        }
        this.winnerTeamId = bestTeam.id;
        this.winReason = 'timeout';
      }
    }
  }

  private pushNotification(n: Omit<BattleNotification, 'id' | 'timestamp'>): void {
    this.notifications.unshift({
      ...n,
      id: this.nextNotifId++,
      timestamp: this.elapsedTime,
    });
    if (this.notifications.length > 6) {
      this.notifications.length = 6;
    }
  }

  public getSnapshot(): SimulationSnapshot {
    const totalCells = Math.max(1, this.grid.cells.length);
    const teams: TeamRuntimeSnapshot[] = this.config.teams.map((team) => {
      const cells = this.territory.getTeamCells(team.id);
      const metrics = this.scoring.getMetrics(team.id);
      const upgState = this.upgrades.getState(team.id);
      const pct = Math.round((cells.length / totalCells) * 1000) / 10;

      return {
        id: team.id,
        name: team.name,
        symbol: team.symbol,
        colorHex: team.palette.primaryHex,
        glowHex: team.palette.glowHex,
        personality: team.personality,
        cellCount: cells.length,
        territoryPercent: pct,
        score: this.scoring.computeScore(team.id, cells.length),
        energy: Math.round(this.ai.getTeamEnergy(team.id)),
        maxEnergy: ENERGY_AND_UPGRADES.maxEnergy,
        ultimateCharge: Math.round(this.ai.getTeamUltimateCharge(team.id)),
        powerMultiplier: Math.round((this.championArrows.get(team.id)?.powerMultiplier ?? 1) * 10) / 10,
        superCharge: Math.round(this.championArrows.get(team.id)?.superCharge ?? 0),
        eliminated: cells.length === 0,
        attacksLaunched: metrics.attacksLaunched,
        captures: metrics.captures,
        damageDealt: Math.round(metrics.damageDealt),
        arrowLevels: { ...upgState.levels },
        assignedArrows: this.ai.getTeamAssignedArrows(team.id),
        activeCombos: [...upgState.activeCombos],
        activeAbilityLabel: this.ai.getTeamStrategyLabel(team.id),
        arrowStats: { ...metrics.arrowStats },
      };
    });

    const sortedByCells = [...teams].sort((a, b) => b.cellCount - a.cellCount);
    const leader = sortedByCells[0];
    const statusText = this.finished
      ? `VICTORY: ${teams.find((t) => t.id === this.winnerTeamId)?.name ?? 'COMPLETE'}`
      : this.paused
      ? 'SIMULATION PAUSED'
      : leader
      ? `${leader.name} LEADS (${leader.territoryPercent.toFixed(1)}%)`
      : 'BATTLE ACTIVE';

    return {
      elapsedTime: this.elapsedTime,
      remainingTime:
        this.config.maxDurationSeconds > 0
          ? Math.max(0, this.config.maxDurationSeconds - this.elapsedTime)
          : null,
      totalCells,
      neutralCells: this.territory.getNeutralCellCount(),
      activeProjectiles: this.projectiles.pool.getActiveCount(),
      paused: this.paused,
      speed: this.speed,
      finished: this.finished,
      winnerTeamId: this.winnerTeamId,
      winReason: this.winReason,
      teams,
      recentArrows: [...this.recentArrows],
      notifications: this.notifications.filter(
        (n) => this.elapsedTime - n.timestamp < 4.5
      ),
      timeline: [...this.scoring.timeline],
      statusText,
    };
  }
}
