import { BATTLEFIELD_CONFIG } from '../../config/gameBalance';
import {
  ArrowLaunchParams,
  configureProjectileForArrow,
  stepArrowFlight,
} from '../arrows/ArrowBehaviors';
import { SimEventBus } from '../engine/EventBus';
import { ObjectPool } from '../engine/ObjectPool';
import { HexGrid } from '../territory/HexGrid';
import { Projectile } from './Projectile';

export class ProjectileManager {
  public readonly pool: ObjectPool<Projectile>;
  private readonly grid: HexGrid;
  private readonly eventBus: SimEventBus;
  private readonly worldWidth: number;
  private readonly worldHeight: number;

  constructor(
    grid: HexGrid,
    eventBus: SimEventBus,
    worldWidth = BATTLEFIELD_CONFIG.worldWidth,
    worldHeight = BATTLEFIELD_CONFIG.worldHeight
  ) {
    this.grid = grid;
    this.eventBus = eventBus;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.pool = new ObjectPool<Projectile>(
      () => new Projectile(),
      200,
      BATTLEFIELD_CONFIG.maxProjectiles
    );
  }

  public launchArrow(params: ArrowLaunchParams): Projectile | null {
    const p = this.pool.acquire();
    if (!p) return null;

    configureProjectileForArrow(p, params);

    this.eventBus.emit('arrowLaunched', {
      teamId: p.teamId,
      type: p.type,
      x: p.x,
      y: p.y,
      angle: p.angle,
      colorInt: p.colorInt,
      isChild: false,
    });

    if (p.type === 'oblivion') {
      this.eventBus.emit('ultimateLaunch', {
        projectileId: p.id,
        x: p.x,
        y: p.y,
        colorInt: p.colorInt,
        teamId: p.teamId,
      });
    }

    return p;
  }

  public spawnChildProjectile(parent: Projectile, angleOffset: number): Projectile | null {
    const child = this.pool.acquire();
    if (!child) return null;

    child.teamId = parent.teamId;
    child.type = parent.type === 'oblivion' ? 'blaze' : parent.type;
    child.level = parent.level;
    child.isChild = true;
    child.hasSplit = true;
    child.activeCombos = [...parent.activeCombos];

    child.x = parent.x;
    child.y = parent.y;
    child.prevX = parent.x;
    child.prevY = parent.y;
    child.angle = parent.angle + angleOffset;
    child.speed = parent.speed * 1.15;
    child.vx = Math.cos(child.angle) * child.speed;
    child.vy = Math.sin(child.angle) * child.speed;
    child.damage = Math.max(14, parent.damage * Math.max(0.5, parent.specialStrength));
    child.range = Math.max(240, parent.range - parent.distanceTraveled + 120);
    child.trailLength = Math.max(14, parent.trailLength - 2);
    child.trailWidth = 2.7;
    child.scale = 0.96;
    child.colorInt = parent.colorInt;
    child.accentInt = parent.accentInt;
    child.lifetime = child.range / child.speed + 0.5;
    child.recordTrailPoint();

    this.eventBus.emit('arrowLaunched', {
      teamId: child.teamId,
      type: child.type,
      x: child.x,
      y: child.y,
      angle: child.angle,
      colorInt: child.colorInt,
      isChild: true,
    });

    return child;
  }

  public update(dt: number): void {
    const items = this.pool.getAllAllocated();
    const ctx = {
      grid: this.grid,
      spawnChildProjectile: (parent: Projectile, angleOffset: number) => {
        this.spawnChildProjectile(parent, angleOffset);
      },
      onSplitTriggered: (p: Projectile) => {
        this.eventBus.emit('splitBurst', {
          x: p.x,
          y: p.y,
          colorInt: p.colorInt,
          count: p.splitCount,
        });
      },
      onFlightParticle: (p: Projectile) => {
        this.eventBus.emit('flightTrailParticle', {
          x: p.x,
          y: p.y,
          colorInt: p.colorInt,
          accentInt: p.accentInt,
          type: p.type,
        });
      },
    };

    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (!p.active) continue;
      stepArrowFlight(p, dt, ctx);

      if (
        !p.isChampion &&
        (p.x < -100 ||
          p.x > this.worldWidth + 100 ||
          p.y < -100 ||
          p.y > this.worldHeight + 100)
      ) {
        p.active = false;
      }
    }
  }

  public getActiveProjectiles(): Projectile[] {
    const out: Projectile[] = [];
    this.pool.forEachActive((p) => out.push(p));
    return out;
  }
}
