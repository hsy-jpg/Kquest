import type { SupabaseQuestCard } from "./supabaseQuestAdapter";

// These are seasonal recommendations, not claims about user popularity. Only
// source descriptions (never generated mission copy) supply seasonal evidence.
const THEMES = [
  { pattern: /cherry blossom|벚꽃/i, months: [3, 4], label: "Cherry blossom season" },
  { pattern: /azalea|canola|rapeseed|tulip|진달래|유채|튤립/i, months: [3, 4, 5], label: "Spring flowers" },
  { pattern: /plum blossom|매화/i, months: [2, 3], label: "Plum blossom season" },
  { pattern: /rose garden|rose festival|장미/i, months: [5, 6], label: "Rose season" },
  { pattern: /lavender|라벤더/i, months: [6, 7], label: "Lavender season" },
  { pattern: /hydrangea|수국/i, months: [6, 7], label: "Hydrangea season" },
  { pattern: /lotus|연꽃/i, months: [7, 8], label: "Lotus season" },
  { pattern: /sunflower|해바라기/i, months: [7, 8], label: "Sunflower season" },
  { pattern: /cosmos flower|cosmos field|코스모스/i, months: [9, 10], label: "Cosmos season" },
  { pattern: /autumn foliage|fall foliage|autumn leaves|fall colors|fall colours|단풍/i, months: [10, 11], label: "Autumn foliage" },
  { pattern: /silver grass|pampas grass|pink muhly|억새|핑크뮬리/i, months: [9, 10, 11], label: "Autumn grasses" },
  { pattern: /camellia|동백/i, months: [12, 1, 2, 3], label: "Camellia season" },
  { pattern: /snow festival|snow-covered|snowy|snow sled|sledding|ski resort|skiing|ice fishing|ice skating|눈꽃|눈썰매|스키|빙어|얼음낚시/i, months: [12, 1, 2], label: "Winter activities" },
  { pattern: /christmas|크리스마스/i, months: [12], label: "Christmas season" },
] as const;

export type TrendingQuest = SupabaseQuestCard & { trendingReason: string; trendingScore: number };

export function koreaCalendar(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)!.value;
  return { month: Number(part("month")), dayKey: `${part("year")}-${part("month")}-${part("day")}` };
}

export function rankTrendingQuests(quests: SupabaseQuestCard[], limit = 3, now = new Date()): TrendingQuest[] {
  if (limit <= 0) return [];
  const { month, dayKey } = koreaCalendar(now);
  const seen = new Set<string>();
  const candidates = quests.flatMap((quest): TrendingQuest[] => {
    if (seen.has(quest.sourceContentId)) return [];
    seen.add(quest.sourceContentId);
    const start = quest.availability?.startAt ? new Date(quest.availability.startAt).getTime() : NaN;
    const end = quest.availability?.endAt ? new Date(quest.availability.endAt).getTime() : NaN;
    const dated = Number.isFinite(start) && Number.isFinite(end) && start <= end;
    if (quest.questType === "FESTIVAL" || quest.availability) {
      if (!dated || now.getTime() < start || now.getTime() > end) return [];
      // Do not call permanent exhibitions and year-round festivals seasonal.
      if (end - start > 120 * 86_400_000) return [];
      return [{ ...quest, trendingReason: "Happening now", trendingScore: 200 + quest.qualityScore / 10 }];
    }
    const text = quest.seasonalSourceText ?? "";
    const matching = THEMES.filter((theme) => theme.pattern.test(text));
    const current = matching.find((theme) => (theme.months as readonly number[]).includes(month));
    if (!current) return [];
    // Put places explicitly named for this season ahead of descriptions that
    // happen to mention several seasons. No year-round filler is eligible.
    const titleMatch = current.pattern.test(quest.sourcePlaceTitle ?? quest.title);
    const rotation = [...`${dayKey}:${quest.sourceContentId}`].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) % 100 / 100;
    return [{ ...quest, trendingReason: current.label, trendingScore: 100 + (titleMatch ? 15 : 0) + quest.qualityScore / 10 + rotation }];
  }).sort((a, b) => b.trendingScore - a.trendingScore || a.sourceContentId.localeCompare(b.sourceContentId));

  const selected: TrendingQuest[] = [];
  const themes = new Set<string>();
  for (const quest of candidates) {
    const key = `${quest.trendingReason}:${quest.region}`;
    if (themes.has(key)) continue;
    themes.add(key);
    selected.push(quest);
    if (selected.length >= limit) return selected;
  }
  for (const quest of candidates) {
    if (!selected.includes(quest)) selected.push(quest);
    if (selected.length >= limit) break;
  }
  return selected;
}
