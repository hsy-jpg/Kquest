import type { Quest } from "@/data/quests";
import { isUnavailableNow } from "./eventAvailability";

export interface QuestPopularity {
  quest_id: string;
  recent_viewers: number;
  recent_starters: number;
  recent_completers: number;
  total_viewers: number;
  total_starters: number;
  total_completers: number;
}

/** Below this many quests with real activity, the section falls back to "Local Favorites". */
export const MIN_TRENDING_QUESTS = 3;

/**
 * Starting or finishing a quest says far more than opening it, and the last
 * 30 days count much more than older activity. Counts are distinct travelers,
 * so one person reopening a quest does not inflate it.
 */
export function trendingScore(p: QuestPopularity): number {
  const recent = p.recent_viewers + 3 * p.recent_starters + 5 * p.recent_completers;
  const allTime = p.total_viewers + 3 * p.total_starters + 5 * p.total_completers;
  return recent * 4 + allTime;
}

export function rankTrendingQuests<T extends Quest & { databaseId: string }>(
  quests: T[],
  popularity: QuestPopularity[],
  limit = 8,
  now = new Date(),
): T[] {
  const scores = new Map(popularity.map((p) => [p.quest_id, trendingScore(p)]));
  return quests
    .filter((quest) => (scores.get(quest.databaseId) ?? 0) > 0 && !isUnavailableNow(quest, now))
    .sort((a, b) => scores.get(b.databaseId)! - scores.get(a.databaseId)!)
    .slice(0, limit);
}
