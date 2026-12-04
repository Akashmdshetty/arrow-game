import { TERRITORY_BALANCE } from '../../config/gameBalance';
import { HexCell } from './HexCell';
import { HexGrid } from './HexGrid';

export interface TerritoryChangeEvent {
  cell: HexCell;
  previousOwnerId: number | null;
  newOwnerId: number | null;
}

export class TerritoryEngine {
  public readonly grid: HexGrid;
  private connectivityTimer = 0;
  private dirty = false;
  private teamCellsCache = new Map<number, HexCell[]>();
  private frontierCellsCache = new Map<number, HexCell[]>();
  private neutralCount = 0;

  public onOwnershipChanged?: (event: TerritoryChangeEvent) => void;

  constructor(grid: HexGrid) {
    this.grid = grid;
    this.rebuildCaches();
  }

  public rebuildCaches(): void {
    this.teamCellsCache.clear();
    this.frontierCellsCache.clear();
    this.neutralCount = 0;

    for (const cell of this.grid.cells) {
      cell.isFrontier = false;
      if (cell.ownerId === null) {
        this.neutralCount++;
        continue;
      }

      let list = this.teamCellsCache.get(cell.ownerId);
      if (!list) {
        list = [];
        this.teamCellsCache.set(cell.ownerId, list);
      }
      list.push(cell);

      for (const n of cell.neighbors) {
        if (n.ownerId !== cell.ownerId) {
          cell.isFrontier = true;
          break;
        }
      }

      if (cell.isFrontier) {
        let fList = this.frontierCellsCache.get(cell.ownerId);
        if (!fList) {
          fList = [];
          this.frontierCellsCache.set(cell.ownerId, fList);
        }
        fList.push(cell);
      }
    }
  }

  public getTeamCells(teamId: number): HexCell[] {
    return this.teamCellsCache.get(teamId) ?? [];
  }

  public getTeamFrontierCells(teamId: number): HexCell[] {
    return this.frontierCellsCache.get(teamId) ?? [];
  }

  public getNeutralCellCount(): number {
    return this.neutralCount;
  }

  public setCellOwner(cell: HexCell, newOwnerId: number | null): void {
    if (cell.ownerId === newOwnerId) return;
    const prev = cell.ownerId;
    cell.lastOwnerId = prev;
    cell.ownerId = newOwnerId;
    this.dirty = true;
    cell.captureFlash = 1.0;
    cell.captureProgress = 0;
    cell.capturingTeamId = null;

    if (newOwnerId === null) {
      cell.hp = TERRITORY_BALANCE.baseCellMaxHp * 0.45;
      cell.maxHp = TERRITORY_BALANCE.baseCellMaxHp;
      cell.defenceLevel = 0;
      cell.isCore = false;
    } else {
      cell.defenceLevel = this.computeCellDefenceLevel(cell, newOwnerId);
      cell.maxHp =
        TERRITORY_BALANCE.baseCellMaxHp +
        cell.defenceLevel * TERRITORY_BALANCE.defenceHpBonusPerLevel;
      cell.hp = Math.max(cell.maxHp * 0.58, 55);
      cell.isIsolated = false;
    }

    this.onOwnershipChanged?.({
      cell,
      previousOwnerId: prev,
      newOwnerId,
    });
  }

  public applyDamageToCell(
    cell: HexCell,
    rawDamage: number,
    attackerTeamId: number
  ): { appliedDamage: number; destroyed: boolean; captured: boolean } {
    if (cell.ownerId === attackerTeamId) {
      return { appliedDamage: 0, destroyed: false, captured: false };
    }

    const mult = cell.effectiveDefenceMultiplier;
    const damage = Math.max(1, rawDamage * mult);
    cell.hp -= damage;
    cell.hitFlash = 1.0;

    let destroyed = false;
    let captured = false;

    if (cell.hp <= 0) {
      if (cell.ownerId !== null) {
        // Enemy cell destroyed -> becomes neutral or immediately flips if surrounded by attacker
        destroyed = true;
        const friendlyNeighbors = this.countFriendlyNeighbors(cell, attackerTeamId);
        if (friendlyNeighbors >= 2) {
          this.setCellOwner(cell, attackerTeamId);
          captured = true;
        } else {
          this.setCellOwner(cell, null);
          cell.capturingTeamId = attackerTeamId;
          cell.captureProgress = TERRITORY_BALANCE.directHitCaptureBoost + friendlyNeighbors * 20;
        }
      } else {
        // Neutral cell hit by attacker -> fast capture progression
        cell.hp = TERRITORY_BALANCE.baseCellMaxHp * 0.45;
        if (cell.capturingTeamId === attackerTeamId) {
          cell.captureProgress += TERRITORY_BALANCE.directHitCaptureBoost * 1.4;
        } else {
          cell.capturingTeamId = attackerTeamId;
          cell.captureProgress = TERRITORY_BALANCE.directHitCaptureBoost;
        }
        if (cell.captureProgress >= TERRITORY_BALANCE.neutralCaptureThreshold) {
          this.setCellOwner(cell, attackerTeamId);
          captured = true;
        }
      }
    } else if (cell.ownerId === null) {
      // Partial hit on neutral cell advances capture
      if (cell.capturingTeamId === attackerTeamId || cell.capturingTeamId === null) {
        cell.capturingTeamId = attackerTeamId;
        cell.captureProgress += Math.min(45, damage * 0.85);
      } else {
        cell.captureProgress -= damage * 0.7;
        if (cell.captureProgress <= 0) {
          cell.capturingTeamId = attackerTeamId;
          cell.captureProgress = Math.abs(cell.captureProgress);
        }
      }
      if (cell.captureProgress >= TERRITORY_BALANCE.neutralCaptureThreshold) {
        this.setCellOwner(cell, attackerTeamId);
        captured = true;
      }
    }

    return { appliedDamage: damage, destroyed, captured };
  }

  public update(
    dt: number,
    onStatusTickDamage?: (teamId: number, damage: number, cell: HexCell, captured: boolean) => void
  ): void {
    let topologyDirty = false;

    for (const cell of this.grid.cells) {
      if (cell.captureFlash > 0) cell.captureFlash = Math.max(0, cell.captureFlash - dt * 2.2);
      if (cell.hitFlash > 0) cell.hitFlash = Math.max(0, cell.hitFlash - dt * 4.5);

      // Update status effects
      if (cell.status.shieldTimer > 0) {
        cell.status.shieldTimer = Math.max(0, cell.status.shieldTimer - dt);
      }

      if (cell.status.burnTimer > 0) {
        cell.status.burnTimer = Math.max(0, cell.status.burnTimer - dt);
        if (cell.status.burnTeamId !== null && cell.ownerId !== cell.status.burnTeamId) {
          const res = this.applyDamageToCell(
            cell,
            cell.status.burnDps * dt,
            cell.status.burnTeamId
          );
          if (res.destroyed || res.captured) topologyDirty = true;
          onStatusTickDamage?.(cell.status.burnTeamId, res.appliedDamage, cell, res.captured);
        }
      }

      if (cell.status.poisonTimer > 0) {
        cell.status.poisonTimer = Math.max(0, cell.status.poisonTimer - dt);
        if (cell.status.poisonTeamId !== null && cell.ownerId !== cell.status.poisonTeamId) {
          const res = this.applyDamageToCell(
            cell,
            cell.status.poisonDps * dt,
            cell.status.poisonTeamId
          );
          if (res.destroyed || res.captured) topologyDirty = true;
          onStatusTickDamage?.(cell.status.poisonTeamId, res.appliedDamage, cell, res.captured);
        }
        if (cell.status.poisonTimer <= 0) {
          cell.status.defenceDebuff = 0;
        }
      }

      // Passive friendly regeneration & isolated cell decay
      if (cell.ownerId !== null) {
        if (cell.isIsolated) {
          cell.hp -= TERRITORY_BALANCE.isolatedDecayPerSec * dt;
          if (cell.hp <= 0) {
            this.setCellOwner(cell, null);
            topologyDirty = true;
          }
        } else if (cell.hp < cell.maxHp && cell.status.poisonTimer <= 0 && cell.status.burnTimer <= 0) {
          const regen =
            TERRITORY_BALANCE.friendlyRegenPerSec +
            (cell.isCore ? TERRITORY_BALANCE.coreRegenBonus : 0);
          cell.hp = Math.min(cell.maxHp, cell.hp + regen * dt);
        }
      } else {
        // Neutral cell organic border expansion from adjacent teams
        const neighborCounts = new Map<number, number>();
        for (const n of cell.neighbors) {
          if (n.ownerId !== null && !n.isIsolated) {
            neighborCounts.set(n.ownerId, (neighborCounts.get(n.ownerId) ?? 0) + 1);
          }
        }

        if (neighborCounts.size > 0) {
          let dominantTeam: number | null = null;
          let dominantCount = 0;
          let secondCount = 0;
          neighborCounts.forEach((count, teamId) => {
            if (count > dominantCount) {
              secondCount = dominantCount;
              dominantCount = count;
              dominantTeam = teamId;
            } else if (count > secondCount) {
              secondCount = count;
            }
          });

          const netPressure = dominantCount - secondCount * 0.7;
          if (dominantTeam !== null && netPressure > 0.4) {
            const gain = netPressure * TERRITORY_BALANCE.frontierCaptureRatePerNeighbor * dt;
            if (cell.capturingTeamId === dominantTeam || cell.capturingTeamId === null) {
              cell.capturingTeamId = dominantTeam;
              cell.captureProgress += gain;
            } else {
              cell.captureProgress -= gain * 1.15;
              if (cell.captureProgress <= 0) {
                cell.capturingTeamId = dominantTeam;
                cell.captureProgress = Math.abs(cell.captureProgress);
              }
            }

            if (cell.captureProgress >= TERRITORY_BALANCE.neutralCaptureThreshold) {
              this.setCellOwner(cell, dominantTeam);
              topologyDirty = true;
            }
          }
        }
      }
    }

    this.connectivityTimer += dt;
    if (
      this.dirty ||
      topologyDirty ||
      this.connectivityTimer >= TERRITORY_BALANCE.connectivityCheckInterval
    ) {
      this.dirty = false;
      this.connectivityTimer = 0;
      this.evaluateConnectivityAndDefences();
      this.rebuildCaches();
    }
  }

  /**
   * Uses neighbor BFS from each team's largest connected cluster (its core)
   * to prevent isolated 1-2 cell islands from acting as immortal anchors.
   */
  public evaluateConnectivityAndDefences(): void {
    const visited = new Set<number>();
    const teamComponents = new Map<number, HexCell[][]>();

    for (const cell of this.grid.cells) {
      if (cell.ownerId === null || visited.has(cell.id)) continue;

      const teamId = cell.ownerId;
      const component: HexCell[] = [];
      const queue: HexCell[] = [cell];
      visited.add(cell.id);

      let head = 0;
      while (head < queue.length) {
        const current = queue[head++];
        component.push(current);
        for (const n of current.neighbors) {
          if (n.ownerId === teamId && !visited.has(n.id)) {
            visited.add(n.id);
            queue.push(n);
          }
        }
      }

      let list = teamComponents.get(teamId);
      if (!list) {
        list = [];
        teamComponents.set(teamId, list);
      }
      list.push(component);
    }

    teamComponents.forEach((components, teamId) => {
      components.sort((a, b) => b.length - a.length);
      const mainCluster = components[0];
      const mainSize = mainCluster.length;

      for (let i = 0; i < components.length; i++) {
        const comp = components[i];
        // A pocket is isolated if it's disconnected from the main cluster and small
        const isolated = i > 0 && comp.length <= Math.max(3, Math.floor(mainSize * 0.14));
        for (const c of comp) {
          c.isIsolated = isolated;
          c.isCore = false;
          c.defenceLevel = isolated ? 0 : this.computeCellDefenceLevel(c, teamId);
          c.maxHp =
            TERRITORY_BALANCE.baseCellMaxHp +
            c.defenceLevel * TERRITORY_BALANCE.defenceHpBonusPerLevel;
        }
      }

      // Mark deepest interior cells of main cluster as cores
      for (const c of mainCluster) {
        if (this.countFriendlyNeighbors(c, teamId) === c.neighbors.length && c.neighbors.length === 6) {
          let interiorDepth = 0;
          for (const n of c.neighbors) {
            if (this.countFriendlyNeighbors(n, teamId) >= 5) interiorDepth++;
          }
          if (interiorDepth >= 4) {
            c.isCore = true;
          }
        }
      }
    });
  }

  private computeCellDefenceLevel(cell: HexCell, teamId: number): number {
    const friendly = this.countFriendlyNeighbors(cell, teamId);
    if (friendly >= 6) return 3;
    if (friendly >= 4) return 2;
    if (friendly >= 2) return 1;
    return 0;
  }

  private countFriendlyNeighbors(cell: HexCell, teamId: number): number {
    let count = 0;
    for (const n of cell.neighbors) {
      if (n.ownerId === teamId) count++;
    }
    return count;
  }
}
