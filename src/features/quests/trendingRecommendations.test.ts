import { adaptPublishedQuest, type PublishedQuestRecord, type SupabaseQuestCard } from "./supabaseQuestAdapter";
import { koreaCalendar, rankTrendingQuests } from "./trendingRecommendations";

function candidate(id: string, overrides: Partial<SupabaseQuestCard> = {}): SupabaseQuestCard {
  return {
    databaseId: id, sourceContentId: id, questId: `quest-${id}`, title: `Quest ${id}`,
    questType: "NATURE", qualityScore: 80, region: "Seoul", availability: null,
    sourcePlaceTitle: "A garden", seasonalSourceText: "An ordinary garden", ...overrides,
  } as SupabaseQuestCard;
}
const december = new Date("2026-12-19T09:00:00+09:00");

describe("seasonal trending", () => {
  it("does not fill the list with year-round places or unknown dates", () => {
    expect(rankTrendingQuests([candidate("1"), candidate("2", { questType: "FESTIVAL" })], 3, december)).toEqual([]);
  });
  it("shows winter activities in December and excludes cherry blossoms", () => {
    const winter = candidate("1", { seasonalSourceText: "A ski resort with snow sledding" });
    const spring = candidate("2", { seasonalSourceText: "Famous for cherry blossoms" });
    expect(rankTrendingQuests([winter, spring], 3, december).map(q => q.databaseId)).toEqual(["1"]);
    expect(rankTrendingQuests([winter, spring], 3, new Date("2027-04-01T00:00:00+09:00")).map(q => q.databaseId)).toEqual(["2"]);
  });
  it("uses Korean midnight at month boundaries, not the traveler's timezone", () => {
    expect(koreaCalendar(new Date("2026-11-30T15:00:00Z")).month).toBe(12);
    expect(koreaCalendar(new Date("2026-11-30T14:59:59Z")).month).toBe(11);
  });
  it("includes a festival through its last second and hides future, expired, invalid and year-round periods", () => {
    const event = (id: string, startAt: string, endAt: string) => candidate(id, { questType: "FESTIVAL", availability: { startAt, endAt } });
    const active = event("1", "2026-12-01T00:00:00+09:00", "2026-12-19T23:59:59+09:00");
    const future = event("2", "2026-12-20T00:00:00+09:00", "2026-12-31T23:59:59+09:00");
    const ended = event("3", "2026-12-01T00:00:00+09:00", "2026-12-18T23:59:59+09:00");
    const invalid = event("4", "bad", "bad");
    const permanent = event("5", "2026-01-01T00:00:00+09:00", "2026-12-31T23:59:59+09:00");
    expect(rankTrendingQuests([active, future, ended, invalid, permanent], 8, december).map(q => q.databaseId)).toEqual(["1"]);
    expect(rankTrendingQuests([active], 3, new Date("2026-12-19T23:59:59+09:00"))).toHaveLength(1);
    expect(rankTrendingQuests([active], 3, new Date("2026-12-20T00:00:00+09:00"))).toHaveLength(0);
  });
  it("deduplicates sources and honors zero limit", () => {
    const item = candidate("1", { seasonalSourceText: "A camellia garden" });
    expect(rankTrendingQuests([item, item], 3, december)).toHaveLength(1);
    expect(rankTrendingQuests([item], 0, december)).toEqual([]);
  });
  it("does not use generated mission text as seasonal evidence", () => {
    expect(rankTrendingQuests([candidate("1", { title: "Christmas hunt", description: "Snowy winter quest" })], 3, december)).toEqual([]);
  });
  it("carries original TourAPI description through the published-card adapter", () => {
    const record = {
      id: "1", quest_id: "q-1", source_content_id: "1", title: "Generated quest", description: "Generated copy",
      quest_type: "NATURE", secondary_tags: [], steps: [], classification_confidence: 0.9,
      region: "Jeju", latitude: 33, longitude: 126, created_at: "2026-01-01", published_at: "2026-01-01",
      tour_places: { title: "Camellia garden", description: "Camellias bloom in winter.", local_score: 70, quality_score: 80 },
    } as unknown as PublishedQuestRecord;
    const card = adaptPublishedQuest(record);
    expect(card.seasonalSourceText).toContain("Camellias bloom in winter");
    expect(rankTrendingQuests([card], 3, december)).toHaveLength(1);
  });
});
