import { describe, expect, it } from "vitest";
import type { Quest } from "@/data/quests";
import { rankTrendingQuests, trendingScore, type QuestPopularity } from "./trendingQuests";

const quest = (databaseId: string, extra: Partial<Quest> = {}) =>
  ({ id: databaseId, databaseId, title: databaseId, category: "Culture", ...extra }) as Quest & { databaseId: string };

const pop = (quest_id: string, p: Partial<QuestPopularity>): QuestPopularity => ({
  quest_id, recent_viewers: 0, recent_starters: 0, recent_completers: 0,
  total_viewers: 0, total_starters: 0, total_completers: 0, ...p,
});

describe("trending quests", () => {
  it("weights starts and completions above views, and recent above old", () => {
    expect(trendingScore(pop("a", { recent_starters: 1 }))).toBeGreaterThan(trendingScore(pop("b", { recent_viewers: 2 })));
    expect(trendingScore(pop("a", { recent_viewers: 1, total_viewers: 1 }))).toBeGreaterThan(trendingScore(pop("b", { total_viewers: 4 })));
  });

  it("ranks by score and leaves out quests nobody has touched", () => {
    const ranked = rankTrendingQuests(
      [quest("cold"), quest("warm"), quest("hot")],
      [pop("warm", { recent_viewers: 2 }), pop("hot", { recent_starters: 2, recent_completers: 1 })],
    );
    expect(ranked.map((q) => q.databaseId)).toEqual(["hot", "warm"]);
  });

  it("drops events that have already ended", () => {
    const ended = quest("ended", { availability: { startAt: "2026-01-01", endAt: "2026-02-01" } } as Partial<Quest>);
    const ranked = rankTrendingQuests([ended], [pop("ended", { recent_starters: 5 })], 8, new Date("2026-12-13T00:00:00Z"));
    expect(ranked).toEqual([]);
  });
});
