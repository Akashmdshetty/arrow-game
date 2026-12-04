import { ALL_ARROW_TYPES } from '../../config/arrows';
import {
  ArrowType,
  ArrowTypeStatsSnapshot,
  BattleTimelineSample,
  TeamConfig,
} from '../../config/types';

export interface TeamMatchMetrics {
  teamId: number;
  attacksLaunched: number;
  captures: number;
  damageDealt: number;
  arrowStats: Record<ArrowType, ArrowTypeStatsSnapshot>;
}

export class ScoreTracker {
  private metrics = new Map<number, TeamMatchMetrics>();
  public readonly timeline: BattleTimelineSample[] = [];
  private nextSampleTime = 0;

  public init(teams: TeamConfig[]): void {
    this.metrics.clear();
    this.timeline.length = 0;
    this.nextSampleTime = 0;

    for (const t of teams) {
      const arrowStats = {} as Record<ArrowType, ArrowTypeStatsSnapshot>;
      for (const a of ALL_ARROW_TYPES) {
        arrowStats[a] = { launched: 0, hits: 0, damage: 0, captures: 0 };
      }
      this.metrics.set(t.id, {
        teamId: t.id,
        attacksLaunched: 0,
        captures: 0,
        damageDealt: 0,
        arrowStats,
      });
    }
  }

  public recordLaunch(teamId: number, type: ArrowType): void {
    const m = this.metrics.get(teamId);
    if (!m) return;
    m.attacksLaunched++;
    m.arrowStats[type].launched++;
  }

  public recordHit(
    teamId: number,
    type: ArrowType,
    damage: number,
    captured: boolean
  ): void {
    const m = this.metrics.get(teamId);
    if (!m) return;
    m.damageDealt += damage;
    m.arrowStats[type].hits++;
    m.arrowStats[type].damage += damage;
    if (captured) {
      m.captures++;
      m.arrowStats[type].captures++;
    }
  }

  public recordPassiveCapture(teamId: number): void {
    const m = this.metrics.get(teamId);
    if (!m) return;
    m.captures++;
  }

  public getMetrics(teamId: number): TeamMatchMetrics {
    return this.metrics.get(teamId)!;
  }

  public computeScore(teamId: number, cellCount: number): number {
    const m = this.metrics.get(teamId);
    if (!m) return cellCount * 10;
    return Math.round(cellCount * 18 + m.captures * 25 + m.damageDealt * 0.25);
  }

  public maybeSampleTimeline(
    elapsedTime: number,
    teamPercentages: Record<number, number>
  ): void {
    if (elapsedTime >= this.nextSampleTime) {
      this.nextSampleTime = elapsedTime + 2.5;
      this.timeline.push({
        time: Math.round(elapsedTime * 10) / 10,
        percentages: { ...teamPercentages },
      });
    }
  }
}
