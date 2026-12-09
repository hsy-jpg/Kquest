/**
 * Pure helpers for the daily festival sync (no Deno or network APIs here, so
 * they can be unit-tested with Vitest).
 */

export type TourFestivalItem = {
  contentid?: string | number;
  contenttypeid?: string | number;
  title?: string;
  addr1?: string;
  addr2?: string;
  mapx?: string | number;
  mapy?: string | number;
  firstimage?: string;
  firstimage2?: string;
  eventstartdate?: string | number;
  eventenddate?: string | number;
  modifiedtime?: string | number;
  tel?: string;
};

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** YYYYMMDD in Korea time, shifted by `offsetDays`. */
export function kstYmd(now: Date, offsetDays = 0): string {
  const shifted = new Date(now.getTime() + KST_OFFSET_MS + offsetDays * 86_400_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

const text = (value: unknown): string => (value === undefined || value === null ? "" : String(value).trim());

/** Strips HTML tags/entities TourAPI sometimes returns in text fields. */
export function cleanText(value: unknown): string {
  return text(value)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

/** "239, Yuksa-ro, Andong-si, Gyeongsangbuk-do" → region "Gyeongsangbuk-do", district "Andong-si". */
export function regionFromAddress(address: string): { region: string; district: string | null } {
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return { region: "Korea", district: null };
  const region = parts[parts.length - 1];
  const before = parts[parts.length - 2] ?? "";
  const district = /-(si|gu|gun)$/i.test(before) ? before : null;
  return { region, district };
}

/** Keeps events that are running today or start within `lookaheadDays`. */
export function isRelevantFestival(item: TourFestivalItem, now: Date, lookaheadDays = 14): boolean {
  const start = text(item.eventstartdate);
  const end = text(item.eventenddate);
  if (!/^\d{8}$/.test(start) || !/^\d{8}$/.test(end)) return false;
  if (!text(item.contentid) || !cleanText(item.title)) return false;
  if (!Number(item.mapx) || !Number(item.mapy)) return false;
  return end >= kstYmd(now) && start <= kstYmd(now, lookaheadDays);
}

/** "20261211123000" → ISO timestamp (KST). */
export function modifiedTimeIso(value: unknown): string | null {
  const raw = text(value);
  if (!/^\d{14}$/.test(raw)) return null;
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)}+09:00`;
}

export function questRowsFor(
  item: TourFestivalItem,
  detail: { overview?: string; eventplace?: string; playtime?: string; program?: string; usetimefestival?: string; homepage?: string },
  nowIso: string,
) {
  const contentId = text(item.contentid);
  const title = cleanText(item.title);
  const address = cleanText(item.addr1);
  const { region, district } = regionFromAddress(address);
  const latitude = Number(item.mapy);
  const longitude = Number(item.mapx);
  const image = text(item.firstimage) || text(item.firstimage2) || null;
  const overview = cleanText(detail.overview);
  const venue = cleanText(detail.eventplace) || null;
  const summary = overview.length > 280 ? `${overview.slice(0, 277).trimEnd()}…` : overview;

  const tourPlace = {
    source_provider: "KTO_ENG_SERVICE_2",
    source_content_id: contentId,
    title,
    description: overview || null,
    region,
    district,
    latitude,
    longitude,
    image,
    content_type: "85",
    source_modified_time: modifiedTimeIso(item.modifiedtime),
    local_score: 70,
    quality_score: Math.min(100, 50 + (image ? 20 : 0) + (overview.length > 80 ? 20 : 0) + (venue ? 10 : 0)),
    selection_status: "AUTO_ACCEPTED",
    last_synced_at: nowIso,
    detail_data: {
      event: { startDate: text(item.eventstartdate), endDate: text(item.eventenddate), venue },
      address,
      tel: cleanText(item.tel) || null,
      homepage: cleanText(detail.homepage) || null,
      operating: { useTime: cleanText(detail.playtime) || null, restDate: null, parking: null, informationCenter: null },
      experience: { program: cleanText(detail.program) || null, guide: null, ageRange: null, fee: cleanText(detail.usetimefestival) || null },
      detailInfo: [],
      syncedBy: "sync-festivals",
    },
  };

  const photoPrompt = "Photograph the festival's official sign, banner or stage from outside, without capturing people's faces.";
  const quest = {
    quest_id: `kq-kto-${contentId}-festival-live`,
    source_content_id: contentId,
    title: `Join ${title}`,
    description: [summary, `Find one thing that shows what ${title} is celebrating.`].filter(Boolean).join(" "),
    quest_type: "FESTIVAL",
    secondary_tags: ["LIVE_EVENT"],
    template_id: "FESTIVAL_LIVE_SYNC_V1",
    steps: [
      { order: 1, kind: "VISIT", prompt: `Go to ${title}${venue ? ` at ${venue}` : ""} and check in at the entrance or main stage.`, verification: "GEOFENCE" },
      { order: 2, kind: "EXPLORE", prompt: "Find the official symbol, mascot, poster or main program of the festival.", verification: "SELF_CONFIRM" },
      { order: 3, kind: "PHOTO", prompt: photoPrompt, verification: "USER_PHOTO" },
      { order: 4, kind: "ACTION", prompt: "Write one sentence about what surprised you most.", verification: "TEXT_OR_CHOICE" },
    ],
    classification_confidence: 0.9,
    region,
    district,
    latitude,
    longitude,
    image,
    status: "PUBLISHED",
    source_modified_time: modifiedTimeIso(item.modifiedtime),
    published_at: nowIso,
    proof_type: "PHOTO",
    proof_requirement: photoPrompt,
    completion_rule: { requiredStepOrders: [1, 2, 3, 4], minimumCompletedSteps: 4, proofRequired: true, proofType: "PHOTO" },
    origin: "PIPELINE",
  };

  return { tourPlace, quest };
}
