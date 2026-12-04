import { ARROW_DEFINITIONS, computeArrowStats } from '../../config/arrows';
import { ArrowType, ComboId } from '../../config/types';
import { Projectile } from '../projectiles/Projectile';
import { HexCell } from '../territory/HexCell';
import { HexGrid } from '../territory/HexGrid';

export interface ArrowLaunchParams {
  teamId: number;
  teamColorInt: number;
  teamAccentInt: number;
  type: ArrowType;
  level: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  targetCellId: number | null;
  activeCombos: ComboId[];
  isChampion?: boolean;
}

export interface ArrowBehaviorContext {
  grid: HexGrid;
  spawnChildProjectile: (parent: Projectile, angleOffset: number) => void;
  onSplitTriggered: (p: Projectile) => void;
  onFlightParticle: (p: Projectile) => void;
}

export function configureProjectileForArrow(
  p: Projectile,
  params: ArrowLaunchParams
): void {
  const def = ARROW_DEFINITIONS[params.type];
  const stats = computeArrowStats(params.type, params.level);

  p.teamId = params.teamId;
  p.type = params.type;
  p.level = params.level;
  p.activeCombos = [...params.activeCombos];
  p.isChampion = Boolean(params.isChampion);

  p.x = params.startX;
  p.y = params.startY;
  p.prevX = params.startX;
  p.prevY = params.startY;

  const dx = params.targetX - params.startX;
  const dy = params.targetY - params.startY;
  const baseAngle = Math.atan2(dy, dx);
  const dist = Math.hypot(dx, dy);

  p.angle = baseAngle;
  p.speed = stats.speed;
  p.damage = stats.damage;
  p.range = stats.range;
  p.trailLength = stats.trailLength;
  p.explosionRadius = stats.explosionRadius;
  p.specialStrength = stats.specialStrength;
  p.splitCount = Math.round(stats.splitCount);
  p.chainCount = Math.round(stats.chainCount);
  p.pierceRemaining = Math.round(stats.pierceCount);
  p.turnRate = stats.turnRate;
  p.targetCellId = params.targetCellId;
  p.targetX = params.targetX;
  p.targetY = params.targetY;

  p.colorInt = def.colorInt;
  p.accentInt = def.accentInt;

  if (p.isChampion) {
    p.speed = params.type === 'piercer' ? 310 : params.type === 'thunder' ? 295 : 270;
    p.trailLength = 34;
    p.trailWidth = 5.6;
    p.scale = params.type === 'oblivion' ? 1.85 : 1.64;
    p.turnRate = params.type === 'phantom' ? 3.5 : 2.85;
    p.powerInterval = Math.max(1.05, stats.cooldown * 0.8);
    p.powerTimer = p.powerInterval * 0.45;
    p.powerMultiplier = 1.0;
    p.superCharge = 15;
    p.lifetime = Infinity;
    p.range = Infinity;
    p.vx = Math.cos(p.angle) * p.speed;
    p.vy = Math.sin(p.angle) * p.speed;
    p.recordTrailPoint();
    return;
  }

  switch (params.type) {
    case 'blaze': {
      p.trailWidth = 3.8;
      p.scale = 1.24;
      p.ax = Math.cos(baseAngle) * 75;
      p.ay = Math.sin(baseAngle) * 75;
      break;
    }
    case 'thunder': {
      p.trailWidth = 3.5;
      p.scale = 1.22;
      p.ax = Math.cos(baseAngle) * 110;
      p.ay = Math.sin(baseAngle) * 110;
      break;
    }
    case 'inferno': {
      p.trailWidth = 4.6;
      p.scale = 1.42;
      break;
    }
    case 'venom': {
      p.trailWidth = 3.8;
      p.scale = 1.24;
      break;
    }
    case 'multishot': {
      p.trailWidth = 3.6;
      p.scale = 1.28;
      p.splitAtDistance = Math.max(95, Math.min(dist * 0.45, 190));
      break;
    }
    case 'piercer': {
      p.trailWidth = 4.8;
      p.scale = 1.34;
      if (p.activeCombos.includes('plasma_lance')) {
        p.pierceRemaining += 2;
        p.damage *= 1.15;
      }
      break;
    }
    case 'phantom': {
      p.trailWidth = 4.0;
      p.scale = 1.28;
      const arcOffset = p.id % 2 === 0 ? 0.54 : -0.54;
      p.angle = baseAngle + arcOffset;
      break;
    }
    case 'oblivion': {
      p.trailWidth = 7.4;
      p.scale = 2.2;
      p.chargeDelay = 0.32;
      p.lifetime = 5.5;
      break;
    }
  }

  p.vx = Math.cos(p.angle) * p.speed;
  p.vy = Math.sin(p.angle) * p.speed;
  p.lifetime = Math.max(p.lifetime, p.range / Math.max(120, p.speed) + 0.8);
  p.recordTrailPoint();
}

export function stepArrowFlight(
  p: Projectile,
  dt: number,
  ctx: ArrowBehaviorContext
): void {
  p.prevX = p.x;
  p.prevY = p.y;
  p.age += dt;

  if (p.isChampion) {
    stepChampionArrow(p, dt, ctx);
    return;
  }

  if (p.chargeDelay > 0) {
    p.chargeDelay -= dt;
    p.recordTrailPoint();
    return;
  }

  if ((p.type === 'phantom' || p.type === 'oblivion') && p.turnRate > 0) {
    let tx = p.targetX;
    let ty = p.targetY;

    let targetValid = false;
    if (p.targetCellId !== null) {
      const cell = ctx.grid.cells[p.targetCellId];
      if (cell && cell.ownerId !== p.teamId) {
        tx = cell.x;
        ty = cell.y;
        targetValid = true;
      }
    }

    if (!targetValid) {
      const candidate = findNearestEnemyCell(ctx.grid, p.x, p.y, p.teamId, 380);
      if (candidate) {
        p.targetCellId = candidate.id;
        p.targetX = candidate.x;
        p.targetY = candidate.y;
        tx = candidate.x;
        ty = candidate.y;
      }
    }

    const desiredAngle = Math.atan2(ty - p.y, tx - p.x);
    let diff = desiredAngle - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const maxTurn = p.turnRate * dt;
    if (Math.abs(diff) <= maxTurn) {
      p.angle = desiredAngle;
    } else {
      p.angle += Math.sign(diff) * maxTurn;
    }

    p.vx = Math.cos(p.angle) * p.speed;
    p.vy = Math.sin(p.angle) * p.speed;
  } else {
    p.vx += p.ax * dt;
    p.vy += p.ay * dt;
    const currentSpeed = Math.hypot(p.vx, p.vy);
    if (currentSpeed > 1) {
      p.angle = Math.atan2(p.vy, p.vx);
    }
  }

  const dx = p.vx * dt;
  const dy = p.vy * dt;
  p.x += dx;
  p.y += dy;
  p.distanceTraveled += Math.hypot(dx, dy);

  if ((p.age * 60) % 2 < 1.0) {
    ctx.onFlightParticle(p);
  }

  if (
    p.type === 'multishot' &&
    !p.isChild &&
    !p.hasSplit &&
    p.distanceTraveled >= p.splitAtDistance
  ) {
    p.hasSplit = true;
    const count = Math.max(2, p.splitCount);
    const spread = 0.68;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1) - 0.5;
      ctx.spawnChildProjectile(p, t * spread);
    }
    ctx.onSplitTriggered(p);
    p.active = false;
    return;
  }

  p.recordTrailPoint();

  if (p.distanceTraveled >= p.range || p.age >= p.lifetime) {
    p.active = false;
  }
}

function stepChampionArrow(
  p: Projectile,
  dt: number,
  ctx: ArrowBehaviorContext
): void {
  if (p.bounceCooldown > 0) p.bounceCooldown = Math.max(0, p.bounceCooldown - dt);
  if (p.clashCooldown > 0) p.clashCooldown = Math.max(0, p.clashCooldown - dt);
  if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);
  if (p.powerTimer > 0) p.powerTimer = Math.max(0, p.powerTimer - dt);

  // Power escalates continuously throughout the match + with upgrades
  p.powerMultiplier = Math.min(4.0, 1.0 + p.age * 0.032 + (p.level - 1) * 0.22);
  p.scale = (p.type === 'oblivion' ? 1.82 : 1.56) + Math.min(0.45, (p.powerMultiplier - 1) * 0.16);
  p.superCharge = Math.min(100, p.superCharge + dt * (14 + p.powerMultiplier * 2.0));

  p.retargetTimer -= dt;
  if (p.bounceCooldown <= 0 && p.retargetTimer <= 0) {
    p.retargetTimer = 0.4;
    let needsTarget = true;
    if (p.targetCellId !== null) {
      const cur = ctx.grid.cells[p.targetCellId];
      if (cur && cur.ownerId !== p.teamId) {
        p.targetX = cur.x;
        p.targetY = cur.y;
        needsTarget = false;
      }
    }
    if (needsTarget) {
      const next = findBestEnemyTarget(ctx.grid, p.x, p.y, p.teamId);
      if (next) {
        p.targetCellId = next.id;
        p.targetX = next.x;
        p.targetY = next.y;
      }
    }
  }

  if (p.bounceCooldown <= 0) {
    const desired = Math.atan2(p.targetY - p.y, p.targetX - p.x);
    const weave = Math.sin(p.age * 3.1 + p.id) * 0.26;
    let diff = desired + weave - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const maxTurn = p.turnRate * dt;
    if (Math.abs(diff) <= maxTurn) {
      p.angle += diff;
    } else {
      p.angle += Math.sign(diff) * maxTurn;
    }
  }

  const effectiveSpeed = p.speed * (p.dashTimer > 0 ? 1.45 : 1.0);
  p.vx = Math.cos(p.angle) * effectiveSpeed;
  p.vy = Math.sin(p.angle) * effectiveSpeed;

  const nextX = p.x + p.vx * dt;
  const nextY = p.y + p.vy * dt;

  // STRICT TERRITORY CONTAINMENT:
  // A Champion Arrow CANNOT enter a hexagon of another colour (or unconverted hex)
  // unless that hex is converted to its own team colour!
  const currentCell = ctx.grid.getCellAtWorld(p.x, p.y);
  if (currentCell && currentCell.ownerId !== p.teamId) {
    // Territory flipped under the arrow: retreat cleanly to nearest friendly cell
    const safe = findNearestFriendlyCell(ctx.grid, p.x, p.y, p.teamId);
    if (safe) {
      const backAngle = Math.atan2(safe.y - p.y, safe.x - p.x);
      p.x += Math.cos(backAngle) * effectiveSpeed * dt * 1.35;
      p.y += Math.sin(backAngle) * effectiveSpeed * dt * 1.35;
      p.angle = backAngle;
      p.bounceCooldown = 0.14;
    }
  } else {
    const nextCell = ctx.grid.getCellAtWorld(nextX, nextY);
    if (nextCell && nextCell.ownerId === p.teamId) {
      p.x = nextX;
      p.y = nextY;
    } else {
      // Blocked at the enemy/neutral border: CombatResolver will strike & bounce off nextCell!
      // Keep position safely inside own territory until the border cell converts.
      p.x = nextX;
      p.y = nextY;
    }
  }

  const pad = Math.max(12, ctx.grid.radius * 0.55);
  const left = ctx.grid.minX + pad;
  const right = ctx.grid.maxX - pad;
  const top = ctx.grid.minY + pad;
  const bottom = ctx.grid.maxY - pad;

  if (p.x < left) {
    p.x = left;
    p.vx = Math.abs(p.vx);
    p.angle = Math.atan2(p.vy, p.vx);
    p.bounceCooldown = 0.16;
  } else if (p.x > right) {
    p.x = right;
    p.vx = -Math.abs(p.vx);
    p.angle = Math.atan2(p.vy, p.vx);
    p.bounceCooldown = 0.16;
  }

  if (p.y < top) {
    p.y = top;
    p.vy = Math.abs(p.vy);
    p.angle = Math.atan2(p.vy, p.vx);
    p.bounceCooldown = 0.16;
  } else if (p.y > bottom) {
    p.y = bottom;
    p.vy = -Math.abs(p.vy);
    p.angle = Math.atan2(p.vy, p.vx);
    p.bounceCooldown = 0.16;
  }

  if ((p.age * 60) % 2 < 1.0) {
    ctx.onFlightParticle(p);
  }

  p.recordTrailPoint();
}

function findNearestEnemyCell(
  grid: HexGrid,
  x: number,
  y: number,
  teamId: number,
  maxRadius: number
): HexCell | null {
  const candidates = grid.getCellsInRadius(x, y, maxRadius);
  let best: HexCell | null = null;
  let bestScore = Infinity;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.ownerId === teamId) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    const priorityPenalty = c.ownerId === null ? 75 : 0;
    const score = d + priorityPenalty + c.hp * 0.25;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

function findNearestFriendlyCell(
  grid: HexGrid,
  x: number,
  y: number,
  teamId: number
): HexCell | null {
  let best: HexCell | null = null;
  let bestDist = Infinity;
  for (let i = 0; i < grid.cells.length; i++) {
    const c = grid.cells[i];
    if (c.ownerId !== teamId) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function findBestEnemyTarget(
  grid: HexGrid,
  x: number,
  y: number,
  teamId: number
): HexCell | null {
  let best: HexCell | null = null;
  let bestScore = Infinity;
  const cells = grid.cells;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c.ownerId === teamId) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    const enemyPriority = c.ownerId === null ? 80 : 0;
    const score = d + enemyPriority + c.hp * 0.2;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}
