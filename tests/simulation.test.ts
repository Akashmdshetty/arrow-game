import { describe, expect, it } from 'vitest';
import { ALL_ARROW_TYPES, computeArrowStats } from '../src/config/arrows';
import { computeResponsiveViewport } from '../src/config/gameBalance';
import { buildMatchConfig, DEFAULT_CUSTOM_CONFIG } from '../src/config/modes';
import { GameModeId } from '../src/config/types';
import { BattlefieldGenerator } from '../src/game/battlefield/BattlefieldGenerator';
import { SimulationEngine } from '../src/game/engine/SimulationEngine';

describe('Hexagonal Territory Engine & Scale', () => {
  it('generates compact 11-12 column mobile 9:16 arena of chunky hexagons', () => {
    const viewport = computeResponsiveViewport(450, 800);
    const cfg = buildMatchConfig('1v1', DEFAULT_CUSTOM_CONFIG, undefined, viewport);
    cfg.seed = 4242;

    expect(cfg.teams[0].name).toBe('BLAZE');
    expect(cfg.teams[1].name).toBe('THUNDER');
    expect(cfg.teams[0].palette.primaryHex).toBe('#ff7b1a');
    expect(cfg.teams[1].palette.primaryHex).toBe('#189eff');

    const { grid, territory } = BattlefieldGenerator.generate(cfg);

    expect(grid.cols).toBeGreaterThanOrEqual(11);
    expect(grid.cols).toBeLessThanOrEqual(12);
    // Bold chunky hex radius (~31px+)
    expect(grid.radius).toBeGreaterThan(30);
    expect(grid.cells.length).toBeGreaterThan(120);

    for (const cell of grid.cells) {
      expect(cell.neighbors.length).toBeGreaterThanOrEqual(2);
      expect(cell.neighbors.length).toBeLessThanOrEqual(6);
    }

    const t1 = territory.getTeamCells(1);
    const t2 = territory.getTeamCells(2);
    expect(t1.length).toBeGreaterThan(35);
    expect(t2.length).toBeGreaterThan(35);
  });

  it('handles damage, destruction, neutral transition, and territory capture', () => {
    const cfg = buildMatchConfig('1v1');
    cfg.seed = 9001;
    cfg.startingTerritoryRatio = 1.0;
    const { territory } = BattlefieldGenerator.generate(cfg);

    const frontier1 = territory.getTeamFrontierCells(1);
    const enemyTarget = frontier1
      .flatMap((c) => c.neighbors)
      .find((n) => n.ownerId === 2);

    expect(enemyTarget).toBeDefined();
    if (!enemyTarget) return;

    const res = territory.applyDamageToCell(enemyTarget, 500, 1);
    expect(res.appliedDamage).toBeGreaterThan(100);
    expect(res.destroyed).toBe(true);

    if (!res.captured) {
      territory.applyDamageToCell(enemyTarget, 200, 1);
      territory.applyDamageToCell(enemyTarget, 200, 1);
      territory.applyDamageToCell(enemyTarget, 200, 1);
    }
    expect(enemyTarget.ownerId).toBe(1);
  });

  it('flags isolated tiny pockets and decays them over time', () => {
    const cfg = buildMatchConfig('1v1');
    cfg.seed = 101;
    const { grid, territory } = BattlefieldGenerator.generate(cfg);

    const isolated = grid.cells.find(
      (c) => c.ownerId === 2 && c.neighbors.every((n) => n.ownerId === 2)
    );
    expect(isolated).toBeDefined();
    if (!isolated) return;

    territory.setCellOwner(isolated, 1);
    territory.evaluateConnectivityAndDefences();
    expect(isolated.isIsolated).toBe(true);

    const initialHp = isolated.hp;
    territory.update(1.0);
    expect(isolated.hp).toBeLessThan(initialHp);
  });
});

describe('All 8 Arrow Classes (Blaze..Oblivion) & Combos', () => {
  it('supports distinct projectile behaviors for every arrow type', () => {
    const cfg = buildMatchConfig('1v1');
    cfg.seed = 777;
    const sim = new SimulationEngine(cfg);

    const t1Origin = sim.territory.getTeamCells(1)[0];
    const t2Target = sim.territory.getTeamCells(2)[0];
    expect(t1Origin).toBeDefined();
    expect(t2Target).toBeDefined();

    for (const arrowType of ALL_ARROW_TYPES) {
      const proj = sim.projectiles.launchArrow({
        teamId: 1,
        teamColorInt: 0xff4818,
        teamAccentInt: 0xffffff,
        type: arrowType,
        level: 3,
        startX: t1Origin.x,
        startY: t1Origin.y,
        targetX: t2Target.x,
        targetY: t2Target.y,
        targetCellId: t2Target.id,
        activeCombos: [
          'solar_cataclysm',
          'tempest_volley',
          'void_blight',
          'plasma_lance',
        ],
      });
      expect(proj).not.toBeNull();
    }

    let splitTriggered = false;
    sim.eventBus.on('splitBurst', () => {
      splitTriggered = true;
    });

    for (let i = 0; i < 90; i++) {
      sim.stepSimulation(1 / 60);
    }

    expect(splitTriggered).toBe(true);
  });

  it('prevents Champion Arrows from entering unconverted enemy territory, scales Power, and triggers Super Attacks', () => {
    const cfg = buildMatchConfig('1v1', DEFAULT_CUSTOM_CONFIG, {
      arrow1: 'blaze',
      arrow2: 'thunder',
    });
    cfg.seed = 2026;
    const sim = new SimulationEngine(cfg);

    let superTriggered = false;
    sim.eventBus.on('superAttack', () => {
      superTriggered = true;
    });

    // Step 8 seconds (480 frames) and verify strict containment & escalating Power
    for (let i = 0; i < 480; i++) {
      sim.stepSimulation(1 / 60);

      for (const p of sim.projectiles.getActiveProjectiles()) {
        if (!p.isChampion) continue;
        const cell = sim.grid.getCellAtWorld(p.x, p.y);
        if (cell) {
          // A Champion Arrow must never sit inside an unconverted enemy/neutral cell!
          expect(cell.ownerId).toBe(p.teamId);
        }
      }
    }

    const snap = sim.getSnapshot();
    expect(snap.teams[0].powerMultiplier).toBeGreaterThan(1.1);
    expect(snap.teams[1].powerMultiplier).toBeGreaterThan(1.1);
    expect(superTriggered).toBe(true);
  });

  it('uses all 8 arrow types actively in 8team Champion Arrow battle', () => {
    const cfg = buildMatchConfig('8team');
    cfg.seed = 2026;
    const sim = new SimulationEngine(cfg);

    for (let i = 0; i < 900; i++) {
      sim.stepSimulation(1 / 60);
    }

    const snap = sim.getSnapshot();
    for (const arrowType of ALL_ARROW_TYPES) {
      const totalFired = snap.teams.reduce(
        (sum, t) => sum + (t.arrowStats[arrowType]?.launched ?? 0),
        0
      );
      expect(totalFired).toBeGreaterThan(0);
    }
  });

  it('supports customizable 1-minute (60s) match duration across modes', () => {
    const cfg = buildMatchConfig('4team', DEFAULT_CUSTOM_CONFIG, {
      durationSeconds: 60,
    });
    expect(cfg.maxDurationSeconds).toBe(60);
    // All 4 teams match their assigned arrow names & colours
    expect(cfg.teams.map((t) => t.name)).toEqual([
      'BLAZE',
      'THUNDER',
      'VENOM',
      'PHANTOM',
    ]);
  });

  it('scales arrow stats cleanly across all 5 upgrade levels', () => {
    for (const type of ALL_ARROW_TYPES) {
      const lv1 = computeArrowStats(type, 1);
      const lv5 = computeArrowStats(type, 5);
      expect(lv5.damage).toBeGreaterThan(lv1.damage);
      expect(lv5.cooldown).toBeLessThanOrEqual(lv1.cooldown);
    }
  });
});

describe('Game Modes, Multi-Front Combat & Stress Performance', () => {
  const modes: GameModeId[] = ['1v1', '4team', '8team', 'ffa', 'survival', 'custom'];

  for (const mode of modes) {
    it(`simulates ${mode} mode stably with continuous multi-front attacks`, () => {
      const cfg = buildMatchConfig(mode, {
        ...DEFAULT_CUSTOM_CONFIG,
        teamCount: 5,
      });
      cfg.seed = 1337;
      const sim = new SimulationEngine(cfg);

      for (let i = 0; i < 720; i++) {
        sim.stepSimulation(1 / 60);
      }

      const snap = sim.getSnapshot();
      const totalAttacks = snap.teams.reduce((s, t) => s + t.attacksLaunched, 0);
      const totalDamage = snap.teams.reduce((s, t) => s + t.damageDealt, 0);

      expect(totalAttacks).toBeGreaterThan(10);
      expect(totalDamage).toBeGreaterThan(300);
      expect(snap.timeline.length).toBeGreaterThanOrEqual(4);
    });
  }

  it('handles 400+ simultaneous pooled projectiles efficiently', () => {
    const cfg = buildMatchConfig('8team');
    cfg.seed = 5555;
    const sim = new SimulationEngine(cfg);

    const t1 = sim.territory.getTeamCells(1)[0];
    const t2 = sim.territory.getTeamCells(2)[0];

    for (let i = 0; i < 420; i++) {
      sim.projectiles.launchArrow({
        teamId: 1,
        teamColorInt: 0xff4818,
        teamAccentInt: 0xffffff,
        type: ALL_ARROW_TYPES[i % 7],
        level: 2,
        startX: t1.x,
        startY: t1.y,
        targetX: t2.x + (i % 15) * 4,
        targetY: t2.y + (i % 11) * 4,
        targetCellId: t2.id,
        activeCombos: [],
      });
    }

    expect(sim.projectiles.pool.getActiveCount()).toBeGreaterThanOrEqual(400);

    const start = performance.now();
    for (let f = 0; f < 60; f++) {
      sim.stepSimulation(1 / 60);
    }
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(1000);
  });
});
