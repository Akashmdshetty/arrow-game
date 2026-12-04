import { ArrowType } from '../../config/types';
import { SimEventBus } from '../engine/EventBus';
import { SpatialGrid } from '../engine/SpatialGrid';
import { Projectile } from '../projectiles/Projectile';
import { ProjectileManager } from '../projectiles/ProjectileManager';
import { HexCell } from '../territory/HexCell';
import { HexGrid } from '../territory/HexGrid';
import { TerritoryEngine } from '../territory/TerritoryEngine';

export interface CombatHitCallback {
  onDamageDealt: (
    teamId: number,
    arrowType: ArrowType,
    damage: number,
    captured: boolean
  ) => void;
}

export class CombatResolver {
  private readonly grid: HexGrid;
  private readonly territory: TerritoryEngine;
  private readonly projectileManager: ProjectileManager;
  private readonly spatialGrid: SpatialGrid<HexCell>;
  private readonly eventBus: SimEventBus;
  private readonly teamColors: Map<number, string>;

  constructor(
    grid: HexGrid,
    territory: TerritoryEngine,
    projectileManager: ProjectileManager,
    eventBus: SimEventBus,
    teamColors: Map<number, string>
  ) {
    this.grid = grid;
    this.territory = territory;
    this.projectileManager = projectileManager;
    this.eventBus = eventBus;
    this.teamColors = teamColors;
    this.spatialGrid = new SpatialGrid<HexCell>(72);

    for (const cell of grid.cells) {
      this.spatialGrid.insert(cell);
    }
  }

  public resolveCollisions(callbacks: CombatHitCallback): void {
    const items = this.projectileManager.pool.getAllAllocated();
    const champions: Projectile[] = [];

    for (let i = 0; i < items.length; i++) {
      const p = items[i];
      if (!p.active || p.chargeDelay > 0) continue;

      if (p.isChampion) {
        champions.push(p);
        this.handleChampionBlockCollision(p, callbacks);
        continue;
      }

      const hitCell = this.findSweptCollisionCell(p);
      if (!hitCell) continue;

      this.handleProjectileImpact(p, hitCell, callbacks);
    }

    // Resolve Champion Arrow vs Champion Arrow face-to-face clashes!
    for (let a = 0; a < champions.length; a++) {
      for (let b = a + 1; b < champions.length; b++) {
        const ca = champions[a];
        const cb = champions[b];
        if (ca.teamId === cb.teamId) continue;
        if (ca.clashCooldown > 0 || cb.clashCooldown > 0) continue;

        const dx = cb.x - ca.x;
        const dy = cb.y - ca.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 48) {
          const nx = dx / dist;
          const ny = dy / dist;

          // Separate and bounce apart cleanly
          const overlap = (48 - dist) * 0.5 + 3;
          ca.x -= nx * overlap;
          ca.y -= ny * overlap;
          cb.x += nx * overlap;
          cb.y += ny * overlap;

          ca.angle = Math.atan2(-ny, -nx) + (Math.random() - 0.5) * 0.35;
          cb.angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * 0.35;
          ca.bounceCooldown = 0.24;
          cb.bounceCooldown = 0.24;
          ca.clashCooldown = 0.65;
          cb.clashCooldown = 0.65;

          const cx = (ca.x + cb.x) * 0.5;
          const cy = (ca.y + cb.y) * 0.5;
          // Clash shockwave shakes nearby contested blocks
          const nearby = this.spatialGrid.queryRadius(cx, cy, 58);
          for (let k = 0; k < nearby.length; k++) {
            const c = nearby[k];
            if (c.ownerId === null) {
              this.territory.applyDamageToCell(c, 14, ca.teamId);
            }
          }

          this.eventBus.emit('arrowClash', {
            x: cx,
            y: cy,
            colorA: ca.colorInt,
            colorB: cb.colorInt,
          });
        }
      }
    }
  }

  private handleChampionBlockCollision(
    p: Projectile,
    callbacks: CombatHitCallback
  ): void {
    const cell = this.grid.getCellAtWorld(p.x, p.y);
    if (!cell || cell.ownerId === p.teamId) return;

    // Deal scaled contact damage to the enemy/neutral border block
    const hitDmg =
      p.damage * p.powerMultiplier * (p.dashTimer > 0 ? 1.15 : 0.78);
    const res = this.territory.applyDamageToCell(cell, hitDmg, p.teamId);
    callbacks.onDamageDealt(p.teamId, p.type, res.appliedDamage, res.captured);

    // Reward Super Charge on block hits & captures
    p.superCharge = Math.min(
      100,
      p.superCharge + (res.captured ? 12 : 4.5)
    );

    const teamColorHex = this.teamColors.get(p.teamId) ?? '#ffffff';
    if (res.appliedDamage >= 16) {
      this.eventBus.emit('floatingDamage', {
        x: cell.x,
        y: cell.y - 10,
        amount: Math.round(res.appliedDamage),
        colorHex: teamColorHex,
        isCritical: res.captured,
      });
    }

    if (p.type === 'blaze') {
      cell.status.burnTeamId = p.teamId;
      cell.status.burnTimer = 2.0;
      cell.status.burnDps = 10 * p.powerMultiplier;
      this.eventBus.emit('fireImpact', {
        x: cell.x,
        y: cell.y,
        colorInt: p.colorInt,
      });
    } else if (p.type === 'venom') {
      cell.status.poisonTeamId = p.teamId;
      cell.status.poisonTimer = 2.5;
      cell.status.poisonDps = 9 * p.powerMultiplier;
      cell.status.defenceDebuff = 0.25;
      this.eventBus.emit('laserImpact', {
        x: cell.x,
        y: cell.y,
        colorInt: p.colorInt,
        angle: p.angle,
        teamId: p.teamId,
      });
    } else {
      this.eventBus.emit('laserImpact', {
        x: cell.x,
        y: cell.y,
        colorInt: p.colorInt,
        angle: p.angle,
        teamId: p.teamId,
      });
    }

    // STRICT TERRITORY RULE:
    // If the hit converted this block into the arrow's own colour, the arrow breaks through!
    if (cell.ownerId === p.teamId) {
      return;
    }

    // Otherwise, push the arrow back into its own territory and reflect off the unconverted border!
    p.x = p.prevX;
    p.y = p.prevY;

    const dx = p.x - cell.x;
    const dy = p.y - cell.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dx / len;
    const ny = dy / len;

    const dot = p.vx * nx + p.vy * ny;
    if (dot < 0) {
      const rx = p.vx - 2 * dot * nx;
      const ry = p.vy - 2 * dot * ny;
      p.angle = Math.atan2(ry, rx) + (Math.random() - 0.5) * 0.3;
    } else {
      p.angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * 0.35;
    }
    p.bounceCooldown = 0.22;
    p.targetCellId = null;
  }

  private findSweptCollisionCell(p: Projectile): HexCell | null {
    const dist = Math.hypot(p.x - p.prevX, p.y - p.prevY);
    const steps = Math.max(1, Math.ceil(dist / (this.grid.radius * 0.65)));

    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = p.prevX + (p.x - p.prevX) * t;
      const sy = p.prevY + (p.y - p.prevY) * t;
      const cell = this.grid.getCellAtWorld(sx, sy);
      if (!cell) continue;
      if (cell.ownerId === p.teamId) continue;
      if (p.hitCellIds.has(cell.id)) continue;
      return cell;
    }
    return null;
  }

  private handleProjectileImpact(
    p: Projectile,
    cell: HexCell,
    callbacks: CombatHitCallback
  ): void {
    p.hitCellIds.add(cell.id);
    const teamColorHex = this.teamColors.get(p.teamId) ?? '#ffffff';

    const directRes = this.territory.applyDamageToCell(cell, p.damage, p.teamId);
    callbacks.onDamageDealt(
      p.teamId,
      p.type,
      directRes.appliedDamage,
      directRes.captured
    );

    if (directRes.appliedDamage >= 18) {
      this.eventBus.emit('floatingDamage', {
        x: cell.x,
        y: cell.y - 10,
        amount: Math.round(directRes.appliedDamage),
        colorHex: teamColorHex,
        isCritical: p.type === 'oblivion' || directRes.captured,
      });
    }

    switch (p.type) {
      case 'blaze': {
        cell.status.burnTeamId = p.teamId;
        cell.status.burnTimer = 3.2;
        cell.status.burnDps = 13 * p.specialStrength;

        let ignited = 0;
        for (const n of cell.neighbors) {
          if (n.ownerId !== p.teamId && ignited < 2) {
            n.status.burnTeamId = p.teamId;
            n.status.burnTimer = 2.4;
            n.status.burnDps = 9 * p.specialStrength;
            ignited++;
          }
        }

        this.eventBus.emit('fireImpact', {
          x: cell.x,
          y: cell.y,
          colorInt: p.colorInt,
        });
        p.active = false;
        break;
      }

      case 'thunder': {
        this.triggerLightningChain(
          cell,
          p.teamId,
          p.type,
          p.damage * p.specialStrength,
          p.chainCount,
          p.colorInt,
          callbacks
        );
        p.active = false;
        break;
      }

      case 'inferno': {
        const isBurnCombo = p.activeCombos.includes('solar_cataclysm');
        this.triggerRadialExplosion(
          cell.x,
          cell.y,
          p.explosionRadius,
          p.damage * p.specialStrength,
          p.teamId,
          p.type,
          p.colorInt,
          false,
          true,
          isBurnCombo,
          cell.id,
          callbacks
        );
        p.active = false;
        break;
      }

      case 'venom': {
        this.applyPoisonZone(
          cell.x,
          cell.y,
          Math.max(58, p.explosionRadius),
          p.teamId,
          p.specialStrength
        );
        p.active = false;
        break;
      }

      case 'multishot': {
        this.eventBus.emit('laserImpact', {
          x: cell.x,
          y: cell.y,
          colorInt: p.colorInt,
          angle: p.angle,
          teamId: p.teamId,
        });

        if (p.isChild && p.activeCombos.includes('tempest_volley')) {
          this.triggerLightningChain(
            cell,
            p.teamId,
            p.type,
            p.damage * 0.6,
            2,
            0x189eff,
            callbacks
          );
        }
        p.active = false;
        break;
      }

      case 'piercer': {
        this.eventBus.emit('laserImpact', {
          x: cell.x,
          y: cell.y,
          colorInt: p.colorInt,
          angle: p.angle,
          teamId: p.teamId,
        });
        if (p.hitCellIds.size >= 2) {
          this.eventBus.emit('pierceStreak', {
            projectileId: p.id,
            x: cell.x,
            y: cell.y,
            colorInt: p.colorInt,
            hitsCount: p.hitCellIds.size,
          });
        }
        if (p.activeCombos.includes('plasma_lance')) {
          cell.status.burnTeamId = p.teamId;
          cell.status.burnTimer = 2.6;
          cell.status.burnDps = 12;
        }
        if (p.pierceRemaining > 0) {
          p.pierceRemaining--;
          p.vx *= 0.94;
          p.vy *= 0.94;
          p.damage *= Math.max(0.78, p.specialStrength);
        } else {
          p.active = false;
        }
        break;
      }

      case 'phantom': {
        this.eventBus.emit('laserImpact', {
          x: cell.x,
          y: cell.y,
          colorInt: p.colorInt,
          angle: p.angle,
          teamId: p.teamId,
        });
        if (p.activeCombos.includes('void_blight')) {
          this.applyPoisonZone(cell.x, cell.y, 58, p.teamId, 1.1);
        }
        p.active = false;
        break;
      }

      case 'oblivion': {
        this.triggerRadialExplosion(
          cell.x,
          cell.y,
          p.explosionRadius,
          p.damage * 0.78,
          p.teamId,
          p.type,
          p.colorInt,
          true,
          true,
          true,
          cell.id,
          callbacks
        );
        this.triggerLightningChain(
          cell,
          p.teamId,
          p.type,
          p.damage * 0.38,
          p.chainCount,
          0x66ffff,
          callbacks
        );
        const shrapnelCount = Math.max(5, p.splitCount);
        for (let s = 0; s < shrapnelCount; s++) {
          const offset = (s / shrapnelCount) * Math.PI * 2;
          this.projectileManager.spawnChildProjectile(p, offset);
        }
        p.active = false;
        break;
      }
    }
  }

  public triggerDirectLightning(
    startCell: HexCell,
    teamId: number,
    arrowType: ArrowType,
    chainDamage: number,
    chainCount: number,
    colorInt: number,
    callbacks: CombatHitCallback
  ): void {
    this.triggerLightningChain(
      startCell,
      teamId,
      arrowType,
      chainDamage,
      chainCount,
      colorInt,
      callbacks
    );
  }

  public triggerDirectExplosion(
    cx: number,
    cy: number,
    radius: number,
    baseDamage: number,
    teamId: number,
    arrowType: ArrowType,
    colorInt: number,
    callbacks: CombatHitCallback
  ): void {
    this.triggerRadialExplosion(
      cx,
      cy,
      radius,
      baseDamage,
      teamId,
      arrowType,
      colorInt,
      false,
      true,
      true,
      -1,
      callbacks
    );
  }

  public triggerDirectPoison(
    cx: number,
    cy: number,
    radius: number,
    teamId: number,
    strength: number
  ): void {
    this.applyPoisonZone(cx, cy, radius, teamId, strength);
  }

  private triggerRadialExplosion(
    cx: number,
    cy: number,
    radius: number,
    baseDamage: number,
    teamId: number,
    arrowType: ArrowType,
    colorInt: number,
    isUltimate: boolean,
    isInferno: boolean,
    applyBurn: boolean,
    skipCellId: number,
    callbacks: CombatHitCallback
  ): void {
    const affected = this.spatialGrid.queryRadius(cx, cy, radius);
    for (let i = 0; i < affected.length; i++) {
      const target = affected[i];
      if (target.ownerId === teamId) continue;
      if (target.id !== skipCellId) {
        const dist = Math.hypot(target.x - cx, target.y - cy);
        const falloff = Math.max(0.35, 1 - dist / (radius * 1.15));
        const res = this.territory.applyDamageToCell(
          target,
          baseDamage * falloff,
          teamId
        );
        callbacks.onDamageDealt(teamId, arrowType, res.appliedDamage, res.captured);
      }

      if (applyBurn && target.ownerId !== teamId) {
        target.status.burnTeamId = teamId;
        target.status.burnTimer = isUltimate ? 3.6 : 2.8;
        target.status.burnDps = isUltimate ? 16 : 11;
      }
    }

    this.eventBus.emit('explosion', {
      x: cx,
      y: cy,
      radius,
      colorInt,
      isUltimate,
      isBurn: isInferno || applyBurn,
    });
  }

  private triggerLightningChain(
    startCell: HexCell,
    teamId: number,
    arrowType: ArrowType,
    chainDamage: number,
    chainCount: number,
    colorInt: number,
    callbacks: CombatHitCallback
  ): void {
    const visited = new Set<number>([startCell.id]);
    const segments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    let current = startCell;
    let dmg = chainDamage;
    const chainRange = Math.max(155, this.grid.radius * 5.0);

    for (let c = 0; c < chainCount; c++) {
      const candidates = this.spatialGrid.queryRadius(current.x, current.y, chainRange);
      let nextCell: HexCell | null = null;
      let bestDist = Infinity;

      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        if (cand.ownerId === teamId || visited.has(cand.id)) continue;
        const d = Math.hypot(cand.x - current.x, cand.y - current.y);
        if (d < bestDist) {
          bestDist = d;
          nextCell = cand;
        }
      }

      if (!nextCell) break;
      visited.add(nextCell.id);
      segments.push({
        x1: current.x,
        y1: current.y,
        x2: nextCell.x,
        y2: nextCell.y,
      });

      const res = this.territory.applyDamageToCell(nextCell, dmg, teamId);
      callbacks.onDamageDealt(teamId, arrowType, res.appliedDamage, res.captured);

      current = nextCell;
      dmg *= 0.84;
    }

    if (segments.length > 0) {
      this.eventBus.emit('lightningChain', {
        segments,
        colorInt,
      });
    }
  }

  private applyPoisonZone(
    cx: number,
    cy: number,
    radius: number,
    teamId: number,
    strength: number
  ): void {
    const duration = 4.6 + strength * 0.9;
    const affected = this.spatialGrid.queryRadius(cx, cy, radius);
    for (let i = 0; i < affected.length; i++) {
      const c = affected[i];
      if (c.ownerId === teamId) continue;
      c.status.poisonTeamId = teamId;
      c.status.poisonTimer = duration;
      c.status.poisonDps = 11 * strength;
      c.status.defenceDebuff = Math.min(0.45, 0.3 + strength * 0.08);
    }

    this.eventBus.emit('poisonCloud', {
      x: cx,
      y: cy,
      radius,
      duration,
    });
  }
}
