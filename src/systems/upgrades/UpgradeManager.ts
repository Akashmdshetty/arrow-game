import { ALL_ARROW_TYPES, COMBO_DEFINITIONS } from '../../config/arrows';
import { ENERGY_AND_UPGRADES } from '../../config/gameBalance';
import { ArrowType, ComboId } from '../../config/types';

export interface TeamUpgradeState {
  levels: Record<ArrowType, number>;
  xp: Record<ArrowType, number>;
  activeCombos: ComboId[];
}

export class UpgradeManager {
  private states = new Map<number, TeamUpgradeState>();

  public initTeam(teamId: number): void {
    const levels = {} as Record<ArrowType, number>;
    const xp = {} as Record<ArrowType, number>;
    for (const t of ALL_ARROW_TYPES) {
      levels[t] = 1;
      xp[t] = 0;
    }
    this.states.set(teamId, {
      levels,
      xp,
      activeCombos: [],
    });
  }

  public getState(teamId: number): TeamUpgradeState {
    let s = this.states.get(teamId);
    if (!s) {
      this.initTeam(teamId);
      s = this.states.get(teamId)!;
    }
    return s;
  }

  public getArrowLevel(teamId: number, type: ArrowType): number {
    return this.getState(teamId).levels[type] ?? 1;
  }

  public getActiveCombos(teamId: number): ComboId[] {
    return this.getState(teamId).activeCombos;
  }

  public grantXp(
    teamId: number,
    arrowType: ArrowType,
    amount: number,
    enabledArrows: ArrowType[]
  ): {
    leveledUp: boolean;
    newLevel: number;
    unlockedCombos: ComboId[];
  } {
    const state = this.getState(teamId);
    const currentLevel = state.levels[arrowType];
    if (currentLevel >= ENERGY_AND_UPGRADES.maxArrowLevel) {
      return { leveledUp: false, newLevel: currentLevel, unlockedCombos: [] };
    }

    state.xp[arrowType] += amount;
    const nextThreshold = ENERGY_AND_UPGRADES.upgradeThresholdsXp[currentLevel];
    let leveledUp = false;

    if (nextThreshold !== undefined && state.xp[arrowType] >= nextThreshold) {
      state.levels[arrowType] = currentLevel + 1;
      leveledUp = true;
    }

    const unlockedCombos: ComboId[] = [];
    if (leveledUp) {
      for (const combo of COMBO_DEFINITIONS) {
        if (state.activeCombos.includes(combo.id)) continue;
        const [a, b] = combo.requires;
        if (!enabledArrows.includes(a) || !enabledArrows.includes(b)) continue;
        if (
          state.levels[a] >= combo.minLevel &&
          state.levels[b] >= combo.minLevel
        ) {
          state.activeCombos.push(combo.id);
          unlockedCombos.push(combo.id);
        }
      }
    }

    return {
      leveledUp,
      newLevel: state.levels[arrowType],
      unlockedCombos,
    };
  }
}
