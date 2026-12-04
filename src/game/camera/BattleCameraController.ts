import Phaser from 'phaser';
import { Projectile } from '../projectiles/Projectile';

export class BattleCameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private worldWidth: number;
  private worldHeight: number;
  private baseCenterX: number;
  private baseCenterY: number;

  private baseZoom = 1;
  private targetZoomOffset = 1;
  private currentZoomOffset = 1;
  private targetX: number;
  private targetY: number;
  private currentX: number;
  private currentY: number;

  private cinematicEnabled = true;
  private focusTimer = 0;
  private focusCooldown = 0;
  private focusPoint: { x: number; y: number } | null = null;
  private focusLabel: string | null = null;
  private shakeIntensity = 0;
  private userZoomOverride = 1;

  constructor(
    camera: Phaser.Cameras.Scene2D.Camera,
    worldWidth: number,
    worldHeight: number
  ) {
    this.camera = camera;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.baseCenterX = worldWidth * 0.5;
    this.baseCenterY = worldHeight * 0.5;
    this.targetX = this.baseCenterX;
    this.targetY = this.baseCenterY;
    this.currentX = this.baseCenterX;
    this.currentY = this.baseCenterY;
    this.recomputeFit();
    this.camera.centerOn(this.baseCenterX, this.baseCenterY);
  }

  public setWorldSize(worldWidth: number, worldHeight: number): void {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.baseCenterX = worldWidth * 0.5;
    this.baseCenterY = worldHeight * 0.5;
    this.resetFocus();
    this.recomputeFit();
  }

  public setCinematicEnabled(enabled: boolean): void {
    this.cinematicEnabled = enabled;
    if (!enabled) {
      this.resetFocus();
    }
  }

  public adjustUserZoom(delta: number): void {
    this.userZoomOverride = Phaser.Math.Clamp(
      this.userZoomOverride + delta,
      0.92,
      1.6
    );
  }

  public resetFocus(): void {
    this.focusTimer = 0;
    this.focusCooldown = 0;
    this.focusPoint = null;
    this.focusLabel = null;
    this.targetZoomOffset = 1;
    this.targetX = this.baseCenterX;
    this.targetY = this.baseCenterY;
    this.userZoomOverride = 1;
  }

  public recomputeFit(): void {
    const vw = this.camera.width;
    const vh = this.camera.height;
    if (vw <= 0 || vh <= 0) return;

    const scaleX = vw / this.worldWidth;
    const scaleY = vh / this.worldHeight;
    this.baseZoom = Math.min(scaleX, scaleY);
  }

  public getFocusInfo(): { x: number; y: number; label: string | null } | null {
    if (this.focusTimer <= 0 || !this.focusPoint) return null;
    return {
      x: this.focusPoint.x,
      y: this.focusPoint.y,
      label: this.focusLabel,
    };
  }

  public focusOnSpecialEvent(
    x: number,
    y: number,
    label: string,
    options?: {
      projectileId?: number | null;
      zoom?: number;
      duration?: number;
      force?: boolean;
    }
  ): void {
    if (!this.cinematicEnabled) return;
    if (!options?.force && this.focusCooldown > 0) return;

    // Gentle subtle zoom so both Champion Arrows and the arena remain comfortably visible
    const zoom = Math.min(1.11, options?.zoom ?? 1.07);
    const duration = options?.duration ?? 1.25;

    this.focusPoint = { x, y };
    this.focusLabel = label;
    this.focusTimer = duration;
    this.focusCooldown = options?.force ? 4.0 : 6.0;
    this.targetZoomOffset = zoom;
  }

  public focusOnUltimateLaunch(_projectileId: number, x: number, y: number): void {
    this.focusOnSpecialEvent(x, y, 'OBLIVION LAUNCH', {
      zoom: 1.08,
      duration: 1.35,
      force: true,
    });
  }

  public focusOnMajorImpact(x: number, y: number, isUltimate: boolean): void {
    this.triggerShake(isUltimate ? 4.5 : 2.0);
    if (!isUltimate) return;

    this.focusOnSpecialEvent(x, y, 'OBLIVION IMPACT', {
      zoom: 1.1,
      duration: 1.1,
      force: true,
    });
  }

  public triggerShake(intensity: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, Math.min(5.0, intensity));
  }

  public update(dt: number, activeProjectiles: Projectile[]): void {
    this.recomputeFit();

    if (this.focusCooldown > 0) {
      this.focusCooldown = Math.max(0, this.focusCooldown - dt);
    }

    // Compute balanced midpoint of all active Champion Arrows so both arrows are framed equally
    let sumX = 0;
    let sumY = 0;
    let champCount = 0;
    for (let i = 0; i < activeProjectiles.length; i++) {
      const p = activeProjectiles[i];
      if (p.active && p.isChampion) {
        sumX += p.x;
        sumY += p.y;
        champCount++;
      }
    }

    if (champCount > 0 && this.cinematicEnabled) {
      const midX = sumX / champCount;
      const midY = sumY / champCount;
      // Subtle 22% blend toward the dueling arrows' midpoint, keeping full arena centered
      const desiredX = this.baseCenterX * 0.78 + midX * 0.22;
      const desiredY = this.baseCenterY * 0.78 + midY * 0.22;
      this.targetX = Phaser.Math.Clamp(
        desiredX,
        this.baseCenterX - this.worldWidth * 0.06,
        this.baseCenterX + this.worldWidth * 0.06
      );
      this.targetY = Phaser.Math.Clamp(
        desiredY,
        this.baseCenterY - this.worldHeight * 0.06,
        this.baseCenterY + this.worldHeight * 0.06
      );
    } else {
      this.targetX = this.baseCenterX;
      this.targetY = this.baseCenterY;
    }

    if (this.focusTimer > 0) {
      this.focusTimer -= dt;
      if (this.focusTimer <= 0) {
        this.focusPoint = null;
        this.focusLabel = null;
        this.targetZoomOffset = 1;
      }
    }

    // Silky-smooth low-frequency damping so camera never jerks
    const lerp = 1 - Math.exp(-2.2 * dt);
    this.currentX += (this.targetX - this.currentX) * lerp;
    this.currentY += (this.targetY - this.currentY) * lerp;
    this.currentZoomOffset += (this.targetZoomOffset - this.currentZoomOffset) * lerp;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeIntensity > 0.1) {
      shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
      shakeY = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-10.5 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    this.camera.setZoom(this.baseZoom * this.currentZoomOffset * this.userZoomOverride);
    this.camera.centerOn(this.currentX + shakeX, this.currentY + shakeY);
  }
}
