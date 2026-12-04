import { GameModeId, SimulationSnapshot } from '../../config/types';

export interface MatchHistoryRecord {
  id: number;
  mode: GameModeId;
  winnerName: string;
  winnerColor: string;
  winnerPercent: number;
  duration: number;
  totalAttacks: number;
  timestamp: number;
}

export interface CareerStats {
  matchesPlayed: number;
  totalAttacks: number;
  totalCaptures: number;
  totalDamage: number;
  teamWins: Record<string, number>;
  history: MatchHistoryRecord[];
}

const STORAGE_KEY = 'arrow_war_career_stats_v1';

const DEFAULT_CAREER: CareerStats = {
  matchesPlayed: 0,
  totalAttacks: 0,
  totalCaptures: 0,
  totalDamage: 0,
  teamWins: {},
  history: [],
};

export function loadCareerStats(): CareerStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAREER, teamWins: {}, history: [] };
    const parsed = JSON.parse(raw) as CareerStats;
    return {
      matchesPlayed: parsed.matchesPlayed ?? 0,
      totalAttacks: parsed.totalAttacks ?? 0,
      totalCaptures: parsed.totalCaptures ?? 0,
      totalDamage: parsed.totalDamage ?? 0,
      teamWins: parsed.teamWins ?? {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { ...DEFAULT_CAREER, teamWins: {}, history: [] };
  }
}

export function recordCompletedMatch(
  mode: GameModeId,
  snapshot: SimulationSnapshot
): CareerStats {
  const stats = loadCareerStats();
  const winner =
    snapshot.teams.find((t) => t.id === snapshot.winnerTeamId) ??
    [...snapshot.teams].sort((a, b) => b.territoryPercent - a.territoryPercent)[0];

  let matchAttacks = 0;
  let matchCaptures = 0;
  let matchDamage = 0;
  for (const t of snapshot.teams) {
    matchAttacks += t.attacksLaunched;
    matchCaptures += t.captures;
    matchDamage += t.damageDealt;
  }

  stats.matchesPlayed += 1;
  stats.totalAttacks += matchAttacks;
  stats.totalCaptures += matchCaptures;
  stats.totalDamage += Math.round(matchDamage);

  if (winner) {
    stats.teamWins[winner.name] = (stats.teamWins[winner.name] ?? 0) + 1;
    stats.history.unshift({
      id: Date.now(),
      mode,
      winnerName: winner.name,
      winnerColor: winner.colorHex,
      winnerPercent: winner.territoryPercent,
      duration: Math.round(snapshot.elapsedTime),
      totalAttacks: matchAttacks,
      timestamp: Date.now(),
    });
    if (stats.history.length > 15) stats.history.length = 15;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }

  return stats;
}

export function clearCareerStats(): CareerStats {
  const fresh: CareerStats = {
    matchesPlayed: 0,
    totalAttacks: 0,
    totalCaptures: 0,
    totalDamage: 0,
    teamWins: {},
    history: [],
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore
  }
  return fresh;
}
