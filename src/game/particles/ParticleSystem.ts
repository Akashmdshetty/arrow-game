import { QUALITY_PRESETS } from '../../config/gameBalance';
import { QualityPreset } from '../../config/types';
import { ObjectPool, Poolable } from '../engine/ObjectPool';

export class Particle implements Poolable {
  public active = false;
  public x = 0;
  public y = 0;
  public vx = 0;
  public vy = 0;
  public drag = 0.94;
  public size = 2.8;
  public colorInt = 0xffffff;
  public alpha = 1;
  public life = 0.4;
  public maxLife = 0.4;
  public rise = false;

  public reset(): void {
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.drag = 0.94;
    this.size = 2.8;
    this.colorInt = 0xffffff;
    this.alpha = 1;
    this.life = 0.4;
    this.maxLife = 0.4;
    this.rise = false;
  }
}

export interface ShockwaveEffect {
  x: number;
  y: number;
  maxRadius: number;
  colorInt: number;
  age: number;
  duration: number;
  lineWidth: number;
}

export interface FlashEffect {
  x: number;
  y: number;
  radius: number;
  colorInt: number;
  age: number;
  duration: number;
}

export interface LightningEffect {
  segments: Array<{ x1: number; y1: number; x2: number; y2: number }>;
  colorInt: number;
  age: number;
  duration: number;
}

export interface PoisonZoneEffect {
  x: number;
  y: number;
  radius: number;
  age: number;
  duration: number;
}

export interface FloatingDamageEffect {
  x: number;
  y: number;
  text: string;
  colorHex: string;
  age: number;
  duration: number;
  isCritical: boolean;
}

export class ParticleSystem {
  private readonly pool: ObjectPool<Particle>;
  public readonly shockwaves: ShockwaveEffect[] = [];
  public readonly flashes: FlashEffect[] = [];
  public readonly lightningArcs: LightningEffect[] = [];
  public readonly poisonZones: PoisonZoneEffect[] = [];
  public readonly floatingDamages: FloatingDamageEffect[] = [];
  private quality: QualityPreset = 'high';

  constructor() {
    this.pool = new ObjectPool<Particle>(() => new Particle(), 500, 2000);
  }

  public setQuality(quality: QualityPreset): void {
    this.quality = quality;
  }

  public spawnBurst(
    x: number,
    y: number,
    colorInt: number,
    count: number,
    speedMin: number,
    speedMax: number,
    size = 3.0,
    life = 0.45
  ): void {
    const preset = QUALITY_PRESETS[this.quality];
    if (this.pool.getActiveCount() >= preset.maxParticles) return;

    const scaledCount = Math.max(1, Math.round(count * preset.trailDetail));
    for (let i = 0; i < scaledCount; i++) {
      const p = this.pool.acquire();
      if (!p) break;
      const angle = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.colorInt = colorInt;
      p.size = size * (0.7 + Math.random() * 0.75);
      p.maxLife = life * (0.7 + Math.random() * 0.6);
      p.life = p.maxLife;
      p.drag = 0.92;
      p.rise = false;
    }
  }

  public spawnEmber(x: number, y: number, colorInt = 0xff7b1a): void {
    const preset = QUALITY_PRESETS[this.quality];
    if (this.pool.getActiveCount() >= preset.maxParticles) return;
    const p = this.pool.acquire();
    if (!p) return;
    p.x = x + (Math.random() - 0.5) * 18;
    p.y = y + (Math.random() - 0.5) * 14;
    p.vx = (Math.random() - 0.5) * 26;
    p.vy = -30 - Math.random() * 34;
    p.colorInt = Math.random() > 0.35 ? colorInt : 0xffe08a;
    p.size = 2.2 + Math.random() * 2.4;
    p.maxLife = 0.52;
    p.life = 0.52;
    p.drag = 0.97;
    p.rise = true;
  }

  public spawnToxicSpore(x: number, y: number, radius: number): void {
    const preset = QUALITY_PRESETS[this.quality];
    if (this.pool.getActiveCount() >= preset.maxParticles) return;
    const p = this.pool.acquire();
    if (!p) return;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius * 0.78;
    p.x = x + Math.cos(a) * r;
    p.y = y + Math.sin(a) * r;
    p.vx = (Math.random() - 0.5) * 18;
    p.vy = -24 - Math.random() * 26;
    p.colorInt = Math.random() > 0.35 ? 0x2bff6e : 0xc4ffd8;
    p.size = 2.6 + Math.random() * 2.8;
    p.maxLife = 0.8;
    p.life = 0.8;
    p.drag = 0.98;
    p.rise = true;
  }

  public addShockwave(
    x: number,
    y: number,
    maxRadius: number,
    colorInt: number,
    duration = 0.45,
    lineWidth = 4.2
  ): void {
    this.shockwaves.push({
      x,
      y,
      maxRadius,
      colorInt,
      age: 0,
      duration,
      lineWidth,
    });
  }

  public addFlash(
    x: number,
    y: number,
    radius: number,
    colorInt: number,
    duration = 0.22
  ): void {
    this.flashes.push({ x, y, radius, colorInt, age: 0, duration });
  }

  public addLightning(
    segments: Array<{ x1: number; y1: number; x2: number; y2: number }>,
    colorInt: number
  ): void {
    this.lightningArcs.push({
      segments,
      colorInt,
      age: 0,
      duration: 0.28,
    });
  }

  public addPoisonZone(x: number, y: number, radius: number, duration: number): void {
    this.poisonZones.push({ x, y, radius, age: 0, duration });
  }

  public addFloatingDamage(
    x: number,
    y: number,
    amount: number,
    colorHex: string,
    isCritical: boolean
  ): void {
    if (this.floatingDamages.length > 35) return;
    this.floatingDamages.push({
      x,
      y,
      text: isCritical ? `${amount}!` : `${amount}`,
      colorHex,
      age: 0,
      duration: isCritical ? 0.85 : 0.62,
      isCritical,
    });
  }

  public update(dt: number): void {
    const all = this.pool.getAllAllocated();
    const damping = Math.pow(0.08, dt);

    for (let i = 0; i < all.length; i++) {
      const p = all[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (!p.rise) {
        p.vx *= 1 - (1 - damping) * (1 - p.drag) * 8;
        p.vy *= 1 - (1 - damping) * (1 - p.drag) * 8;
      }
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].age += dt;
      if (this.shockwaves[i].age >= this.shockwaves[i].duration) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].age += dt;
      if (this.flashes[i].age >= this.flashes[i].duration) {
        this.flashes.splice(i, 1);
      }
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].age += dt;
      if (this.lightningArcs[i].age >= this.lightningArcs[i].duration) {
        this.lightningArcs.splice(i, 1);
      }
    }

    for (let i = this.poisonZones.length - 1; i >= 0; i--) {
      const pz = this.poisonZones[i];
      pz.age += dt;
      if (Math.random() < 0.45) {
        this.spawnToxicSpore(pz.x, pz.y, pz.radius);
      }
      if (pz.age >= pz.duration) {
        this.poisonZones.splice(i, 1);
      }
    }

    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const fd = this.floatingDamages[i];
      fd.age += dt;
      fd.y -= 28 * dt;
      if (fd.age >= fd.duration) {
        this.floatingDamages.splice(i, 1);
      }
    }
  }

  public forEachParticle(cb: (p: Particle) => void): void {
    this.pool.forEachActive(cb);
  }

  public clearAll(): void {
    this.pool.clearAll();
    this.shockwaves.length = 0;
    this.flashes.length = 0;
    this.lightningArcs.length = 0;
    this.poisonZones.length = 0;
    this.floatingDamages.length = 0;
  }
}
