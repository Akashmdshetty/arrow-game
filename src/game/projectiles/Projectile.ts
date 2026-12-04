import { ArrowType, ComboId } from '../../config/types';
import { Poolable } from '../engine/ObjectPool';

export interface TrailNode {
  x: number;
  y: number;
}

export class Projectile implements Poolable {
  private static nextUid = 1;

  public readonly id: number;
  public active = false;

  public x = 0;
  public y = 0;
  public prevX = 0;
  public prevY = 0;
  public vx = 0;
  public vy = 0;
  public ax = 0;
  public ay = 0;
  public angle = 0;

  public speed = 300;
  public damage = 30;
  public range = 800;
  public distanceTraveled = 0;
  public age = 0;
  public lifetime = 3.0;

  public teamId = 1;
  public type: ArrowType = 'blaze';
  public level = 1;
  public colorInt = 0xff4818;
  public accentInt = 0xffffff;
  public scale = 1;

  // Trail config & history
  public trailLength = 26;
  public trailWidth = 3.2;
  public trailHistory: TrailNode[] = [];

  // Persistent Champion Arrow fields
  public isChampion = false;
  public powerTimer = 1.6;
  public powerInterval = 1.6;
  public powerMultiplier = 1.0;
  public superCharge = 0; // 0..100 -> triggers Super Attack
  public dashTimer = 0;
  public bounceCooldown = 0;
  public clashCooldown = 0;
  public retargetTimer = 0;

  // Special behavior fields
  public isChild = false;
  public hasSplit = false;
  public splitCount = 0;
  public splitAtDistance = 0;

  public pierceRemaining = 0;
  public hitCellIds = new Set<number>();

  public explosionRadius = 0;
  public specialStrength = 1;
  public chainCount = 0;

  public targetCellId: number | null = null;
  public targetX = 0;
  public targetY = 0;
  public turnRate = 0;

  public chargeDelay = 0;
  public activeCombos: ComboId[] = [];

  constructor() {
    this.id = Projectile.nextUid++;
  }

  public reset(): void {
    this.x = 0;
    this.y = 0;
    this.prevX = 0;
    this.prevY = 0;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.angle = 0;
    this.speed = 300;
    this.damage = 30;
    this.range = 800;
    this.distanceTraveled = 0;
    this.age = 0;
    this.lifetime = 3.0;
    this.teamId = 1;
    this.type = 'blaze';
    this.level = 1;
    this.colorInt = 0xff4818;
    this.accentInt = 0xffffff;
    this.scale = 1;
    this.trailLength = 26;
    this.trailWidth = 3.2;
    this.trailHistory.length = 0;
    this.isChampion = false;
    this.powerTimer = 1.6;
    this.powerInterval = 1.6;
    this.powerMultiplier = 1.0;
    this.superCharge = 0;
    this.dashTimer = 0;
    this.bounceCooldown = 0;
    this.clashCooldown = 0;
    this.retargetTimer = 0;
    this.isChild = false;
    this.hasSplit = false;
    this.splitCount = 0;
    this.splitAtDistance = 0;
    this.pierceRemaining = 0;
    this.hitCellIds.clear();
    this.explosionRadius = 0;
    this.specialStrength = 1;
    this.chainCount = 0;
    this.targetCellId = null;
    this.targetX = 0;
    this.targetY = 0;
    this.turnRate = 0;
    this.chargeDelay = 0;
    this.activeCombos = [];
  }

  public recordTrailPoint(): void {
    this.trailHistory.unshift({ x: this.x, y: this.y });
    const maxNodes = Math.max(4, Math.round(this.trailLength));
    if (this.trailHistory.length > maxNodes) {
      this.trailHistory.length = maxNodes;
    }
  }
}
