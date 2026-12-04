import Phaser from 'phaser';
import {
  BATTLEFIELD_CONFIG,
  QUALITY_PRESETS,
} from '../../config/gameBalance';
import { GameSettings, TeamPalette } from '../../config/types';
import { SoundEngine } from '../audio/SoundEngine';
import { BattleCameraController } from '../camera/BattleCameraController';
import { SimulationEngine } from '../engine/SimulationEngine';
import { ParticleSystem } from '../particles/ParticleSystem';
import { Projectile } from '../projectiles/Projectile';
import { HexCell } from '../territory/HexCell';

const HEX_ANGLES = Array.from({ length: 6 }, (_, i) => ((60 * i - 30) * Math.PI) / 180);

export class PhaserBattleScene extends Phaser.Scene {
  private sim: SimulationEngine | null = null;
  private soundEngine: SoundEngine | null = null;
  private particles = new ParticleSystem();
  private cameraCtrl: BattleCameraController | null = null;
  private settings: GameSettings = {
    quality: 'high',
    sfxVolume: 0.65,
    musicVolume: 0.35,
    sfxEnabled: true,
    musicEnabled: true,
    cinematicCamera: true,
    showDamageNumbers: true,
    showTerritoryBorders: true,
  };

  private bgGraphics!: Phaser.GameObjects.Graphics;
  private hexGraphics!: Phaser.GameObjects.Graphics;
  private borderGraphics!: Phaser.GameObjects.Graphics;
  private trailGraphics!: Phaser.GameObjects.Graphics;
  private arrowGraphics!: Phaser.GameObjects.Graphics;
  private vfxGraphics!: Phaser.GameObjects.Graphics;
  private flashOverlay!: Phaser.GameObjects.Rectangle;
  private damageTextPool: Phaser.GameObjects.Text[] = [];

  private paletteMap = new Map<number, TeamPalette>();
  private unsubscribes: Array<() => void> = [];
  private illuminationAlpha = 0;
  private renderTime = 0;

  constructor() {
    super({ key: 'BattleScene' });
  }

  public create(): void {
    this.cameras.main.setBackgroundColor('#05060c');

    this.bgGraphics = this.add.graphics().setDepth(0);
    this.hexGraphics = this.add.graphics().setDepth(1);
    this.borderGraphics = this.add.graphics().setDepth(2);
    this.trailGraphics = this.add
      .graphics()
      .setDepth(3)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.arrowGraphics = this.add.graphics().setDepth(4);
    this.vfxGraphics = this.add
      .graphics()
      .setDepth(5)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.flashOverlay = this.add
      .rectangle(
        BATTLEFIELD_CONFIG.worldWidth * 0.5,
        BATTLEFIELD_CONFIG.worldHeight * 0.5,
        BATTLEFIELD_CONFIG.worldWidth * 2,
        BATTLEFIELD_CONFIG.worldHeight * 2,
        0x99ffff,
        0
      )
      .setDepth(6)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.cameraCtrl = new BattleCameraController(
      this.cameras.main,
      BATTLEFIELD_CONFIG.worldWidth,
      BATTLEFIELD_CONFIG.worldHeight
    );
    this.cameraCtrl.setCinematicEnabled(this.settings.cinematicCamera);

    this.input.on(
      'wheel',
      (_p: unknown, _go: unknown, _dx: number, dy: number) => {
        this.cameraCtrl?.adjustUserZoom(dy > 0 ? -0.08 : 0.08);
      }
    );

    this.drawBackgroundBackdrop(
      BATTLEFIELD_CONFIG.worldWidth,
      BATTLEFIELD_CONFIG.worldHeight
    );
  }

  public attachSimulation(
    sim: SimulationEngine,
    soundEngine: SoundEngine
  ): void {
    this.detachSimulation();
    this.sim = sim;
    this.soundEngine = soundEngine;
    this.paletteMap.clear();
    for (const t of sim.config.teams) {
      this.paletteMap.set(t.id, t.palette);
    }

    this.particles.clearAll();
    this.cameraCtrl?.setWorldSize(sim.worldWidth, sim.worldHeight);
    this.flashOverlay.setPosition(sim.worldWidth * 0.5, sim.worldHeight * 0.5);
    const t1Col = sim.config.teams[0]?.palette.primaryInt ?? 0xff7b1a;
    const t2Col = sim.config.teams[1]?.palette.primaryInt ?? 0x189eff;
    this.drawBackgroundBackdrop(sim.worldWidth, sim.worldHeight, t1Col, t2Col);

    const bus = sim.eventBus;
    this.unsubscribes.push(
      bus.on('arrowLaunched', (ev) => {
        if (!ev.isChild) {
          this.soundEngine?.playArrowLaunch(ev.type);
        }
        this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 4, 30, 85, 2.4, 0.25);
      }),
      bus.on('flightTrailParticle', (ev) => {
        if (ev.type === 'blaze' || ev.type === 'inferno') {
          this.particles.spawnEmber(ev.x, ev.y, ev.colorInt);
        } else if (ev.type === 'venom') {
          this.particles.spawnToxicSpore(ev.x, ev.y, 12);
        } else {
          this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 1, 14, 48, 2.0, 0.22);
        }
      }),
      bus.on('laserImpact', (ev) => {
        this.soundEngine?.playLaserImpact();
        this.particles.addFlash(ev.x, ev.y, 18, ev.colorInt, 0.14);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 9, 45, 145, 2.8, 0.3);
      }),
      bus.on('fireImpact', (ev) => {
        this.soundEngine?.playLaserImpact();
        this.particles.addFlash(ev.x, ev.y, 24, 0xff9d42, 0.18);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 12, 45, 150, 3.0, 0.36);
        this.particles.spawnEmber(ev.x, ev.y, 0xff7b1a);
      }),
      bus.on('explosion', (ev) => {
        this.soundEngine?.playExplosion(ev.isUltimate);
        const burstCount = ev.isUltimate ? 54 : 26;
        this.particles.addFlash(
          ev.x,
          ev.y,
          ev.isUltimate ? ev.radius * 0.8 : ev.radius * 0.55,
          ev.isUltimate ? 0xffffff : 0xffd166,
          ev.isUltimate ? 0.32 : 0.2
        );
        this.particles.spawnBurst(
          ev.x,
          ev.y,
          ev.colorInt,
          burstCount,
          75,
          ev.isUltimate ? 320 : 210,
          ev.isUltimate ? 4.5 : 3.4,
          ev.isUltimate ? 0.78 : 0.52
        );
        if (ev.isBurn || ev.isUltimate) {
          this.particles.spawnBurst(
            ev.x,
            ev.y,
            0xffae42,
            ev.isUltimate ? 28 : 14,
            45,
            165,
            3.0,
            0.58
          );
        }
        this.particles.addShockwave(
          ev.x,
          ev.y,
          ev.radius * 1.2,
          ev.colorInt,
          ev.isUltimate ? 0.7 : 0.4,
          ev.isUltimate ? 6.2 : 3.8
        );
        if (ev.isUltimate) {
          this.particles.addShockwave(ev.x, ev.y, ev.radius * 1.55, 0xffffff, 0.85, 3.2);
          this.illuminationAlpha = 0.26;
        }
        if (QUALITY_PRESETS[this.settings.quality].screenShake) {
          this.cameraCtrl?.focusOnMajorImpact(ev.x, ev.y, ev.isUltimate);
        }
      }),
      bus.on('lightningChain', (ev) => {
        this.soundEngine?.playLightning();
        this.particles.addLightning(ev.segments, ev.colorInt);
        for (const seg of ev.segments) {
          this.particles.addFlash(seg.x2, seg.y2, 16, 0xccf5ff, 0.14);
          this.particles.spawnBurst(seg.x2, seg.y2, ev.colorInt, 6, 35, 115, 2.5, 0.26);
        }
      }),
      bus.on('poisonCloud', (ev) => {
        this.particles.addPoisonZone(ev.x, ev.y, ev.radius, ev.duration);
        this.particles.addFlash(ev.x, ev.y, 26, 0x2bff6e, 0.2);
        this.particles.spawnBurst(ev.x, ev.y, 0x2bff6e, 14, 24, 85, 3.2, 0.58);
      }),
      bus.on('splitBurst', (ev) => {
        this.particles.addFlash(ev.x, ev.y, 22, 0xfff6b3, 0.16);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 12, 50, 130, 2.5, 0.28);
        this.particles.addShockwave(ev.x, ev.y, 32, ev.colorInt, 0.24, 2.6);
      }),
      bus.on('pierceStreak', (_ev) => {
        // Handled cleanly without jerky camera snapping
      }),
      bus.on('specialArrowLaunch', (ev) => {
        this.particles.addShockwave(ev.x, ev.y, 44, ev.colorInt, 0.34, 3.0);
      }),
      bus.on('arrowClash', (ev) => {
        this.soundEngine?.playLaserImpact();
        this.particles.addFlash(ev.x, ev.y, 32, 0xffffff, 0.18);
        this.particles.addShockwave(ev.x, ev.y, 46, 0xffffff, 0.32, 3.4);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorA, 10, 60, 180, 3.0, 0.36);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorB, 10, 60, 180, 3.0, 0.36);
        this.cameraCtrl?.triggerShake(2.4);
        this.cameraCtrl?.focusOnSpecialEvent(ev.x, ev.y, 'ARROW CLASH', {
          zoom: 1.07,
          duration: 0.9,
        });
      }),
      bus.on('superAttack', (ev) => {
        this.soundEngine?.playUltimate();
        this.particles.addFlash(ev.x, ev.y, 64, ev.colorInt, 0.28);
        this.particles.addShockwave(ev.x, ev.y, 110, ev.colorInt, 0.58, 5.2);
        this.particles.addShockwave(ev.x, ev.y, 145, 0xffffff, 0.65, 2.8);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 36, 80, 260, 4.0, 0.6);
        this.illuminationAlpha = 0.2;
        if (QUALITY_PRESETS[this.settings.quality].screenShake) {
          this.cameraCtrl?.triggerShake(4.2);
        }
        this.cameraCtrl?.focusOnSpecialEvent(ev.x, ev.y, ev.label, {
          zoom: 1.09,
          duration: 1.3,
          force: true,
        });
      }),
      bus.on('cellCaptured', (ev) => {
        this.soundEngine?.playCapture();
        this.particles.addShockwave(ev.x, ev.y, 34, ev.colorInt, 0.3, 2.2);
        this.particles.spawnBurst(ev.x, ev.y, ev.colorInt, 8, 35, 105, 2.6, 0.36);
      }),
      bus.on('ultimateLaunch', (ev) => {
        this.soundEngine?.playUltimate();
        this.particles.addShockwave(ev.x, ev.y, 76, 0x66ffff, 0.48, 4.0);
        this.cameraCtrl?.focusOnUltimateLaunch(ev.projectileId, ev.x, ev.y);
      }),
      bus.on('floatingDamage', (ev) => {
        if (!this.settings.showDamageNumbers) return;
        this.particles.addFloatingDamage(
          ev.x,
          ev.y,
          ev.amount,
          ev.colorHex,
          ev.isCritical
        );
      })
    );
  }

  public applySettings(settings: GameSettings): void {
    this.settings = { ...settings };
    this.particles.setQuality(settings.quality);
    this.cameraCtrl?.setCinematicEnabled(settings.cinematicCamera);
  }

  private detachSimulation(): void {
    for (const unsub of this.unsubscribes) {
      unsub();
    }
    this.unsubscribes = [];
  }

  public update(_time: number, deltaMs: number): void {
    if (!this.sim) return;
    const rawDt = Math.min(0.05, deltaMs / 1000);
    this.renderTime += rawDt;

    this.sim.advanceFrame(rawDt);
    const vfxDt = this.sim.paused ? 0 : rawDt * Math.min(2.5, this.sim.speed);
    this.particles.update(vfxDt);

    const activeProjectiles = this.sim.projectiles.getActiveProjectiles();
    this.cameraCtrl?.update(rawDt, activeProjectiles);

    if (this.illuminationAlpha > 0) {
      this.illuminationAlpha = Math.max(0, this.illuminationAlpha - rawDt * 1.1);
    }
    this.flashOverlay.setAlpha(this.illuminationAlpha);

    this.renderBattlefield();
    this.renderProjectiles(activeProjectiles);
    this.renderVfx();
  }

  private drawBackgroundBackdrop(
    w: number,
    h: number,
    topColor = 0xff7b1a,
    bottomColor = 0x189eff
  ): void {
    const g = this.bgGraphics;
    g.clear();

    g.fillStyle(0x04050a, 1);
    g.fillRect(0, 0, w, h);

    g.lineStyle(1, 0x101729, 0.5);
    const step = 54;
    for (let x = 0; x <= w; x += step) {
      g.lineBetween(x, 0, x, h);
    }
    for (let y = 0; y <= h; y += step) {
      g.lineBetween(0, y, w, y);
    }

    g.lineStyle(2.0, 0x24335e, 0.88);
    const frameX = BATTLEFIELD_CONFIG.gridMarginX - 10;
    const frameY = BATTLEFIELD_CONFIG.gridTopY - 10;
    const frameW = w - (BATTLEFIELD_CONFIG.gridMarginX - 10) * 2;
    const frameH =
      h -
      BATTLEFIELD_CONFIG.gridTopY -
      (BATTLEFIELD_CONFIG.worldHeight - BATTLEFIELD_CONFIG.gridBottomY) +
      20;
    g.strokeRoundedRect(frameX, frameY, frameW, frameH, 14);

    // Glowing neon corner brackets matching active Arrow/Team colours
    const brk = 24;
    g.lineStyle(3.2, topColor, 0.92);
    g.lineBetween(frameX, frameY + brk, frameX, frameY);
    g.lineBetween(frameX, frameY, frameX + brk, frameY);
    g.lineBetween(frameX + frameW - brk, frameY, frameX + frameW, frameY);
    g.lineBetween(frameX + frameW, frameY, frameX + frameW, frameY + brk);

    g.lineStyle(3.2, bottomColor, 0.92);
    g.lineBetween(frameX, frameY + frameH - brk, frameX, frameY + frameH);
    g.lineBetween(frameX, frameY + frameH, frameX + brk, frameY + frameH);
    g.lineBetween(frameX + frameW - brk, frameY + frameH, frameX + frameW, frameY + frameH);
    g.lineBetween(frameX + frameW, frameY + frameH, frameX + frameW, frameY + frameH - brk);
  }

  private renderBattlefield(): void {
    if (!this.sim) return;
    const cells = this.sim.grid.cells;
    const r = this.sim.grid.radius - BATTLEFIELD_CONFIG.hexGap * 0.5;
    const preset = QUALITY_PRESETS[this.settings.quality];

    const hg = this.hexGraphics;
    const bg = this.borderGraphics;
    hg.clear();
    bg.clear();

    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const pal = cell.ownerId !== null ? this.paletteMap.get(cell.ownerId) : undefined;
      const hpRatio = Math.max(0.2, Math.min(1, cell.hp / Math.max(1, cell.maxHp)));

      if (pal) {
        const pulse = preset.borderPulse
          ? Math.sin(this.renderTime * 2.5 + cell.pulsePhase) * 0.05
          : 0;

        // Outer rich dark-tinted interior so bright arrows stand out starkly against blocks
        const outerAlpha =
          (cell.isFrontier ? 0.95 : 0.88) * (0.64 + hpRatio * 0.36) + pulse;
        hg.fillStyle(pal.darkInt, Math.min(0.98, outerAlpha));
        this.fillHex(hg, cell.x, cell.y, r);

        // Mid-depth gradient layer
        hg.fillStyle(pal.primaryInt, (0.14 + hpRatio * 0.16) + (cell.isFrontier ? 0.08 : 0));
        this.fillHex(hg, cell.x, cell.y, r * 0.76);

        // Subtle inner core glow
        hg.fillStyle(pal.glowInt, cell.isCore ? 0.24 : 0.1 * hpRatio);
        this.fillHex(hg, cell.x, cell.y, r * 0.4);

        // Gradual ownership capture transition pulse
        if (cell.captureFlash > 0.02) {
          hg.fillStyle(pal.glowInt, cell.captureFlash * 0.62);
          this.fillHex(hg, cell.x, cell.y, r * 0.96);
          hg.lineStyle(2.4, 0xffffff, cell.captureFlash * 0.75);
          this.strokeHex(hg, cell.x, cell.y, r * (1.02 - cell.captureFlash * 0.14));
        }
        if (cell.hitFlash > 0.02) {
          hg.fillStyle(0xffffff, cell.hitFlash * 0.5);
          this.fillHex(hg, cell.x, cell.y, r * 0.88);
        }

        // Clearly visible outer hexagon border
        hg.lineStyle(1.4, pal.primaryInt, cell.isFrontier ? 0.72 : 0.42);
        this.strokeHex(hg, cell.x, cell.y, r);
      } else {
        // Neutral contested hexagon with clear depth
        hg.fillStyle(0x111729, 0.84);
        this.fillHex(hg, cell.x, cell.y, r);
        hg.fillStyle(0x1a233d, 0.45);
        this.fillHex(hg, cell.x, cell.y, r * 0.68);

        if (cell.capturingTeamId !== null && cell.captureProgress > 4) {
          const capPal = this.paletteMap.get(cell.capturingTeamId);
          if (capPal) {
            const pRatio = Math.min(1, cell.captureProgress / 100);
            hg.fillStyle(capPal.primaryInt, pRatio * 0.48);
            this.fillHex(hg, cell.x, cell.y, r * (0.3 + pRatio * 0.62));
          }
        }
        hg.lineStyle(1.3, 0x33416b, 0.62);
        this.strokeHex(hg, cell.x, cell.y, r);
      }

      // Status overlays + live burning ember spawn
      if (cell.status.poisonTimer > 0) {
        hg.lineStyle(2.0, 0x2bff6e, 0.85);
        this.strokeHex(hg, cell.x, cell.y, r * 0.76);
      } else if (cell.status.burnTimer > 0) {
        hg.lineStyle(2.2, 0xff7b1a, 0.9);
        this.strokeHex(hg, cell.x, cell.y, r * 0.76);
        if (Math.random() < 0.08) {
          this.particles.spawnEmber(cell.x, cell.y, 0xff7b1a);
        }
      } else if (cell.status.shieldTimer > 0) {
        hg.lineStyle(2.2, 0x80f0ff, 0.85);
        this.strokeHex(hg, cell.x, cell.y, r * 0.82);
      }

      if (this.settings.showTerritoryBorders && pal && cell.isFrontier) {
        this.drawFrontierEdges(bg, cell, r, pal.borderInt);
      }
    }
  }

  private drawFrontierEdges(
    g: Phaser.GameObjects.Graphics,
    cell: HexCell,
    r: number,
    borderColor: number
  ): void {
    const dirAngles = [0, -Math.PI / 3, (-2 * Math.PI) / 3, Math.PI, (2 * Math.PI) / 3, Math.PI / 3];
    const pulseAlpha = 0.82 + Math.sin(this.renderTime * 4.5 + cell.pulsePhase) * 0.16;

    for (let e = 0; e < 6; e++) {
      const targetAngle = dirAngles[e];
      const nx = cell.x + Math.cos(targetAngle) * r * 1.75;
      const ny = cell.y + Math.sin(targetAngle) * r * 1.75;
      const neighbor = this.sim!.grid.getCellAtWorld(nx, ny);
      if (neighbor && neighbor.ownerId === cell.ownerId) continue;

      const v1Angle = targetAngle - Math.PI / 6;
      const v2Angle = targetAngle + Math.PI / 6;
      const x1 = cell.x + Math.cos(v1Angle) * r;
      const y1 = cell.y + Math.sin(v1Angle) * r;
      const x2 = cell.x + Math.cos(v2Angle) * r;
      const y2 = cell.y + Math.sin(v2Angle) * r;

      g.lineStyle(4.2, borderColor, 0.3);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(2.4, borderColor, pulseAlpha);
      g.lineBetween(x1, y1, x2, y2);
    }
  }

  private renderProjectiles(projectiles: Projectile[]): void {
    const tg = this.trailGraphics;
    const ag = this.arrowGraphics;
    tg.clear();
    ag.clear();

    const glowLayers = QUALITY_PRESETS[this.settings.quality].glowLayers;

    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      const teamPal = this.paletteMap.get(p.teamId);

      // 1. Multi-layer glowing motion trail
      const pts = p.trailHistory;
      if (pts.length >= 2) {
        for (let k = 0; k < pts.length - 1; k++) {
          const t = 1 - k / pts.length;
          const a = pts[k];
          const b = pts[k + 1];

          if (glowLayers >= 2) {
            tg.lineStyle(p.trailWidth * 2.8 * t, p.colorInt, 0.28 * t);
            tg.lineBetween(a.x, a.y, b.x, b.y);
          }
          tg.lineStyle(p.trailWidth * 1.35 * t, p.colorInt, 0.8 * t);
          tg.lineBetween(a.x, a.y, b.x, b.y);
          if (glowLayers >= 3 || p.type === 'piercer' || p.type === 'oblivion') {
            tg.lineStyle(Math.max(1.2, p.trailWidth * 0.5 * t), p.accentInt, 0.95 * t);
            tg.lineBetween(a.x, a.y, b.x, b.y);
          }
        }
      }

      // 2. Oblivion dramatic charge halo
      if (p.type === 'oblivion' && p.chargeDelay > 0) {
        const pulse = 24 + Math.sin(this.renderTime * 30) * 8;
        tg.lineStyle(3.5, 0xffffff, 0.95);
        tg.strokeCircle(p.x, p.y, pulse);
        tg.lineStyle(2.5, p.colorInt, 0.72);
        tg.strokeCircle(p.x, p.y, pulse * 1.5);
      }

      // 2b. Champion Arrow Power Interval Gauge Ring + High-Contrast Spotlight Halo
      if (p.isChampion) {
        const ringR = p.scale * 17.5;
        const charge = Math.max(
          0,
          Math.min(1, 1 - p.powerTimer / Math.max(0.1, p.powerInterval))
        );
        // Dark contrast ring backing so the arrow & charge gauge pop against matching blocks
        ag.fillStyle(0x03050a, 0.72);
        ag.fillCircle(p.x, p.y, ringR * 0.92);

        tg.lineStyle(2.2, 0xffffff, 0.32);
        tg.strokeCircle(p.x, p.y, ringR * 1.18);

        const teamCol = teamPal?.primaryInt ?? p.colorInt;
        tg.lineStyle(2.2, teamCol, 0.48);
        tg.strokeCircle(p.x, p.y, ringR);

        if (charge > 0.03) {
          tg.lineStyle(3.6, 0xffffff, 0.95);
          tg.beginPath();
          tg.arc(
            p.x,
            p.y,
            ringR,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * charge,
            false
          );
          tg.strokePath();
        }
      }

      // 3. Soft outer aura around arrowhead
      tg.fillStyle(p.colorInt, p.isChampion ? 0.56 : 0.36);
      tg.fillCircle(p.x, p.y, p.scale * 15.5);

      // 4. Large custom geometric arrowhead with dark contrast rim + white highlight
      this.drawGeometricArrowhead(ag, p, teamPal?.primaryInt ?? p.colorInt);
    }
  }

  private drawGeometricArrowhead(
    g: Phaser.GameObjects.Graphics,
    p: Projectile,
    teamColorInt: number
  ): void {
    const cos = Math.cos(p.angle);
    const sin = Math.sin(p.angle);
    const s = p.scale * 14.5;

    const rotX = (lx: number, ly: number) => p.x + lx * cos - ly * sin;
    const rotY = (lx: number, ly: number) => p.y + lx * sin + ly * cos;

    let pts: Array<{ x: number; y: number }>;

    switch (p.type) {
      case 'oblivion': {
        pts = [
          { x: rotX(s * 1.5, 0), y: rotY(s * 1.5, 0) },
          { x: rotX(s * 0.1, -s * 0.55), y: rotY(s * 0.1, -s * 0.55) },
          { x: rotX(-s * 0.95, -s * 0.95), y: rotY(-s * 0.95, -s * 0.95) },
          { x: rotX(-s * 0.45, 0), y: rotY(-s * 0.45, 0) },
          { x: rotX(-s * 0.95, s * 0.95), y: rotY(-s * 0.95, s * 0.95) },
          { x: rotX(s * 0.1, s * 0.55), y: rotY(s * 0.1, s * 0.55) },
        ];
        break;
      }

      case 'piercer': {
        pts = [
          { x: rotX(s * 1.65, 0), y: rotY(s * 1.65, 0) },
          { x: rotX(-s * 0.9, -s * 0.48), y: rotY(-s * 0.9, -s * 0.48) },
          { x: rotX(-s * 0.5, 0), y: rotY(-s * 0.5, 0) },
          { x: rotX(-s * 0.9, s * 0.48), y: rotY(-s * 0.9, s * 0.48) },
        ];
        break;
      }

      case 'inferno': {
        pts = [
          { x: rotX(s * 1.32, 0), y: rotY(s * 1.32, 0) },
          { x: rotX(0, -s * 0.78), y: rotY(0, -s * 0.78) },
          { x: rotX(-s * 0.95, -s * 0.45), y: rotY(-s * 0.95, -s * 0.45) },
          { x: rotX(-s * 0.65, 0), y: rotY(-s * 0.65, 0) },
          { x: rotX(-s * 0.95, s * 0.45), y: rotY(-s * 0.95, s * 0.45) },
          { x: rotX(0, s * 0.78), y: rotY(0, s * 0.78) },
        ];
        break;
      }

      case 'thunder': {
        pts = [
          { x: rotX(s * 1.45, 0), y: rotY(s * 1.45, 0) },
          { x: rotX(s * 0.15, -s * 0.7), y: rotY(s * 0.15, -s * 0.7) },
          { x: rotX(-s * 0.15, -s * 0.35), y: rotY(-s * 0.15, -s * 0.35) },
          { x: rotX(-s * 0.95, -s * 0.68), y: rotY(-s * 0.95, -s * 0.68) },
          { x: rotX(-s * 0.4, 0), y: rotY(-s * 0.4, 0) },
          { x: rotX(-s * 0.95, s * 0.68), y: rotY(-s * 0.95, s * 0.68) },
          { x: rotX(-s * 0.15, s * 0.35), y: rotY(-s * 0.15, s * 0.35) },
          { x: rotX(s * 0.15, s * 0.7), y: rotY(s * 0.15, s * 0.7) },
        ];
        break;
      }

      default: {
        pts = [
          { x: rotX(s * 1.35, 0), y: rotY(s * 1.35, 0) },
          { x: rotX(-s * 0.85, -s * 0.72), y: rotY(-s * 0.85, -s * 0.72) },
          { x: rotX(-s * 0.35, 0), y: rotY(-s * 0.35, 0) },
          { x: rotX(-s * 0.85, s * 0.72), y: rotY(-s * 0.85, s * 0.72) },
        ];
        break;
      }
    }

    // Thick dark obsidian outline so arrows pop crisply over matching-colour blocks
    g.lineStyle(p.isChampion ? 4.8 : 3.4, 0x020308, 0.98);
    g.strokePoints(pts, true);

    // Vivid neon body fill
    g.fillStyle(p.colorInt, 1);
    g.fillPoints(pts, true);

    // Crisp bright white edge highlight
    g.lineStyle(p.isChampion ? 2.1 : 1.4, 0xffffff, 0.94);
    g.strokePoints(pts, true);

    // Blazing white/accent inner core
    g.fillStyle(0xffffff, 0.96);
    g.fillTriangle(
      rotX(s * 1.0, 0),
      rotY(s * 1.0, 0),
      rotX(-s * 0.25, -s * 0.28),
      rotY(-s * 0.25, -s * 0.28),
      rotX(-s * 0.25, s * 0.28),
      rotY(-s * 0.25, s * 0.28)
    );
    g.fillStyle(teamColorInt, 0.95);
    g.fillCircle(rotX(-s * 0.42, 0), rotY(-s * 0.42, 0), Math.max(2.4, s * 0.16));
  }

  private renderVfx(): void {
    const vg = this.vfxGraphics;
    vg.clear();

    // 1. Poison zones
    for (const pz of this.particles.poisonZones) {
      const t = 1 - pz.age / pz.duration;
      const pulse = 1 + Math.sin(this.renderTime * 5 + pz.x) * 0.08;
      vg.fillStyle(0x2bff6e, 0.16 * t);
      vg.fillCircle(pz.x, pz.y, pz.radius * pulse);
      vg.lineStyle(2.0, 0x2bff6e, 0.45 * t);
      vg.strokeCircle(pz.x, pz.y, pz.radius * pulse);
    }

    // 2. Central explosion flashes
    for (const fl of this.particles.flashes) {
      const alpha = Math.pow(1 - fl.age / fl.duration, 1.4);
      vg.fillStyle(fl.colorInt, alpha * 0.85);
      vg.fillCircle(fl.x, fl.y, fl.radius * (0.65 + (fl.age / fl.duration) * 0.45));
    }

    // 3. Expanding Shockwaves
    for (const sw of this.particles.shockwaves) {
      const progress = sw.age / sw.duration;
      const curR = sw.maxRadius * (0.18 + progress * 0.82);
      const alpha = Math.pow(1 - progress, 1.45);
      vg.lineStyle(sw.lineWidth * (1 - progress * 0.6), sw.colorInt, alpha * 0.95);
      vg.strokeCircle(sw.x, sw.y, curR);
      vg.lineStyle(sw.lineWidth * 2.4, sw.colorInt, alpha * 0.28);
      vg.strokeCircle(sw.x, sw.y, curR * 0.94);
    }

    // 4. Flickering Electrical Lightning Branches
    for (const arc of this.particles.lightningArcs) {
      const alpha = 1 - arc.age / arc.duration;
      for (const seg of arc.segments) {
        const midX = (seg.x1 + seg.x2) * 0.5 + (Math.random() - 0.5) * 24;
        const midY = (seg.y1 + seg.y2) * 0.5 + (Math.random() - 0.5) * 24;

        vg.lineStyle(5.2, arc.colorInt, alpha * 0.38);
        vg.lineBetween(seg.x1, seg.y1, midX, midY);
        vg.lineBetween(midX, midY, seg.x2, seg.y2);

        vg.lineStyle(2.1, 0xe8ffff, alpha * 0.98);
        vg.lineBetween(seg.x1, seg.y1, midX, midY);
        vg.lineBetween(midX, midY, seg.x2, seg.y2);
      }
    }

    // 5. Pooled Particles
    this.particles.forEachParticle((pt) => {
      vg.fillStyle(pt.colorInt, pt.alpha * 0.92);
      vg.fillCircle(pt.x, pt.y, pt.size);
    });

    // 5b. Cinematic Focus Target Reticle when zooming onto a special arrow/event
    const focusInfo = this.cameraCtrl?.getFocusInfo();
    if (focusInfo) {
      const rPulse = 34 + Math.sin(this.renderTime * 12) * 5;
      vg.lineStyle(2.0, 0x00ffff, 0.72);
      vg.strokeCircle(focusInfo.x, focusInfo.y, rPulse);
      const rot = this.renderTime * 2.5;
      for (let q = 0; q < 4; q++) {
        const a = rot + (q * Math.PI) / 2;
        vg.lineStyle(2.6, 0xffffff, 0.85);
        vg.lineBetween(
          focusInfo.x + Math.cos(a) * (rPulse - 6),
          focusInfo.y + Math.sin(a) * (rPulse - 6),
          focusInfo.x + Math.cos(a) * (rPulse + 8),
          focusInfo.y + Math.sin(a) * (rPulse + 8)
        );
      }
    }

    // 6. Floating Damage Numbers
    const fds = this.particles.floatingDamages;
    while (this.damageTextPool.length < fds.length) {
      const txt = this.add
        .text(0, 0, '', {
          fontFamily: 'Orbitron, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setDepth(7)
        .setVisible(false);
      this.damageTextPool.push(txt);
    }

    for (let i = 0; i < this.damageTextPool.length; i++) {
      const txt = this.damageTextPool[i];
      if (i < fds.length) {
        const fd = fds[i];
        const alpha = 1 - fd.age / fd.duration;
        txt
          .setPosition(fd.x, fd.y)
          .setText(fd.text)
          .setColor(fd.colorHex)
          .setFontSize(fd.isCritical ? 16 : 12)
          .setAlpha(alpha)
          .setVisible(true);
      } else {
        txt.setVisible(false);
      }
    }
  }

  private fillHex(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    r: number
  ): void {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const px = cx + Math.cos(HEX_ANGLES[i]) * r;
      const py = cy + Math.sin(HEX_ANGLES[i]) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fillPath();
  }

  private strokeHex(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    r: number
  ): void {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const px = cx + Math.cos(HEX_ANGLES[i]) * r;
      const py = cy + Math.sin(HEX_ANGLES[i]) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.strokePath();
  }
}
