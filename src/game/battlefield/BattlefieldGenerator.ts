import { BATTLEFIELD_CONFIG } from '../../config/gameBalance';
import { MatchConfig } from '../../config/types';
import { HexCell } from '../territory/HexCell';
import { HexGrid } from '../territory/HexGrid';
import { TerritoryEngine } from '../territory/TerritoryEngine';

export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 123456789;
  }

  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  public int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  public pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}

function organicNoise(x: number, y: number, seed: number): number {
  const s1 = (seed % 997) * 0.013;
  const s2 = ((seed >> 4) % 991) * 0.019;
  const v1 = Math.sin(x * 0.014 + s1) * Math.cos(y * 0.013 - s2);
  const v2 = Math.sin((x + y) * 0.022 - s1 * 1.7) * 0.55;
  const v3 = Math.cos((x - y) * 0.032 + s2 * 2.1) * 0.28;
  return (v1 + v2 + v3) / 1.83;
}

export class BattlefieldGenerator {
  public static generate(config: MatchConfig): {
    grid: HexGrid;
    territory: TerritoryEngine;
    rng: SeededRng;
    worldWidth: number;
    worldHeight: number;
  } {
    const seed = config.seed ?? Math.floor(Date.now() % 10000000);
    const rng = new SeededRng(seed);

    const worldWidth = config.viewport?.worldWidth ?? BATTLEFIELD_CONFIG.worldWidth;
    const worldHeight = config.viewport?.worldHeight ?? BATTLEFIELD_CONFIG.worldHeight;
    const targetCols = config.viewport?.targetCols ?? BATTLEFIELD_CONFIG.targetCols;

    const grid = new HexGrid(targetCols, {
      left: BATTLEFIELD_CONFIG.gridMarginX,
      right: worldWidth - BATTLEFIELD_CONFIG.gridMarginX,
      top: BATTLEFIELD_CONFIG.gridTopY,
      bottom: worldHeight - (BATTLEFIELD_CONFIG.worldHeight - BATTLEFIELD_CONFIG.gridBottomY),
    });

    const territory = new TerritoryEngine(grid);
    const teams = config.teams;
    const width = grid.maxX - grid.minX;
    const height = grid.maxY - grid.minY;
    const cx = (grid.minX + grid.maxX) * 0.5;
    const cy = (grid.minY + grid.maxY) * 0.5;

    interface Anchor {
      teamId: number;
      x: number;
      y: number;
      weight: number;
    }

    const anchors: Anchor[] = [];

    if (config.mode === 'survival') {
      anchors.push({
        teamId: teams[0].id,
        x: cx,
        y: cy + height * 0.14,
        weight: 1.15,
      });
      if (teams[1]) {
        anchors.push({
          teamId: teams[1].id,
          x: cx - width * 0.25,
          y: grid.minY + height * 0.16,
          weight: 0.95,
        });
      }
      if (teams[2]) {
        anchors.push({
          teamId: teams[2].id,
          x: cx + width * 0.25,
          y: grid.minY + height * 0.18,
          weight: 0.95,
        });
      }
    } else if (teams.length === 2) {
      // Diagonal frontline across the expanded battlefield
      anchors.push({
        teamId: teams[0].id,
        x: grid.minX + width * 0.25,
        y: grid.minY + height * 0.3,
        weight: 1.0,
      });
      anchors.push({
        teamId: teams[1].id,
        x: grid.minX + width * 0.75,
        y: grid.minY + height * 0.7,
        weight: 1.0,
      });
    } else if (config.mode === 'ffa') {
      teams.forEach((team, idx) => {
        const angle = (idx / teams.length) * Math.PI * 2 + rng.range(-0.2, 0.2);
        const rx = width * rng.range(0.22, 0.35);
        const ry = height * rng.range(0.24, 0.36);
        anchors.push({
          teamId: team.id,
          x: cx + Math.cos(angle) * rx,
          y: cy + Math.sin(angle) * ry,
          weight: 1.0,
        });
      });
    } else {
      teams.forEach((team, idx) => {
        const angle = -Math.PI * 0.75 + (idx / teams.length) * Math.PI * 2;
        anchors.push({
          teamId: team.id,
          x: cx + Math.cos(angle) * width * 0.34,
          y: cy + Math.sin(angle) * height * 0.35,
          weight: 1.0,
        });
      });
    }

    const neutralMarginThreshold = (1 - config.startingTerritoryRatio) * 165;

    for (const cell of grid.cells) {
      const n1 = organicNoise(cell.x, cell.y, seed) * 84;
      const n2 = organicNoise(cell.x * 1.9, cell.y * 1.9, seed + 41) * 36;

      let bestTeam = anchors[0].teamId;
      let bestDist = Infinity;
      let secondDist = Infinity;

      for (const anchor of anchors) {
        const dx = (cell.x - anchor.x) / anchor.weight;
        const dy = (cell.y - anchor.y) / anchor.weight;
        const dist = Math.hypot(dx, dy) + n1 + n2;
        if (dist < bestDist) {
          secondDist = bestDist;
          bestDist = dist;
          bestTeam = anchor.teamId;
        } else if (dist < secondDist) {
          secondDist = dist;
        }
      }

      const margin = secondDist - bestDist;
      if (margin < neutralMarginThreshold) {
        cell.ownerId = null;
        cell.hp = cell.maxHp * 0.45;
      } else {
        cell.ownerId = bestTeam;
      }
      cell.captureFlash = 0;
    }

    this.smoothStartingIslands(grid.cells);
    territory.evaluateConnectivityAndDefences();
    territory.rebuildCaches();

    return { grid, territory, rng, worldWidth, worldHeight };
  }

  private static smoothStartingIslands(cells: HexCell[]): void {
    for (let pass = 0; pass < 2; pass++) {
      for (const cell of cells) {
        if (cell.ownerId === null) continue;
        let sameCount = 0;
        const neighborTeams = new Map<number, number>();
        for (const n of cell.neighbors) {
          if (n.ownerId === cell.ownerId) {
            sameCount++;
          } else if (n.ownerId !== null) {
            neighborTeams.set(n.ownerId, (neighborTeams.get(n.ownerId) ?? 0) + 1);
          }
        }
        if (sameCount <= 1 && neighborTeams.size > 0) {
          let topTeam: number | null = null;
          let topCount = 0;
          neighborTeams.forEach((cnt, tid) => {
            if (cnt > topCount) {
              topCount = cnt;
              topTeam = tid;
            }
          });
          if (topTeam !== null && topCount >= 3) {
            cell.ownerId = topTeam;
          }
        }
      }
    }
  }
}
