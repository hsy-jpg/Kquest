// Daily festival sync: pulls festivals running now (or starting within two
// weeks) from the Korea Tourism Organization's English TourAPI (EngService2,
// 행사정보조회 / searchFestival2) and publishes them as FESTIVAL quests, so the
// app's "For Today" section stays current without manual work.
//
// Secrets (Supabase → Edge Functions → Secrets):
//   TOURAPI_SERVICE_KEY  data.go.kr service key (Decoding key) for 한국관광공사_영문 관광정보서비스_GW
// Callers must send the Vault secret "sync_festivals_secret" as the x-sync-secret
// header; the scheduled job does this (see the migration). No other secret needed.
// Scheduled daily by pg_cron (see migration 20261209060000_schedule_festival_sync.sql).
//
// Quota: one run uses about 1 list call per 100 festivals + 2 detail calls per
// new festival (capped by MAX_NEW_PER_RUN), well under the 1,000 calls/day
// development quota.

import { createClient } from "npm:@supabase/supabase-js@2";
import { isRelevantFestival, kstYmd, questRowsFor, type TourFestivalItem } from "./festival.ts";

const API_BASE = "https://apis.data.go.kr/B551011/EngService2";
const MAX_PAGES = 10;
const MAX_NEW_PER_RUN = 60;

type ApiResult = { ok: true; items: Record<string, unknown>[]; totalCount: number } | { ok: false; error: string };

function redact(message: string, key: string) {
  return message.split(key).join("[REDACTED]");
}

async function requestApi(operation: string, params: Record<string, string>, serviceKey: string): Promise<ApiResult> {
  const query = new URLSearchParams({ serviceKey, MobileOS: "ETC", MobileApp: "KQuest", _type: "json", ...params });
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(`${API_BASE}/${operation}?${query}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
      const body = await response.text();
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = JSON.parse(body);
      const header = payload?.response?.header;
      if (header?.resultCode && header.resultCode !== "0000") throw new Error(`API ${header.resultCode}: ${header.resultMsg}`);
      const raw = payload?.response?.body?.items?.item;
      const items = !raw ? [] : Array.isArray(raw) ? raw : [raw];
      return { ok: true, items, totalCount: Number(payload?.response?.body?.totalCount ?? items.length) };
    } catch (error) {
      if (attempt === 3) return { ok: false, error: redact(String((error as Error)?.message ?? error), serviceKey) };
      await new Promise((done) => setTimeout(done, 500 * 2 ** (attempt - 1)));
    }
  }
  return { ok: false, error: "unreachable" };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const provided = req.headers.get("x-sync-secret") ?? "";
  const { data: authorized, error: authError } = await admin.rpc("is_valid_festival_sync_secret", { p_secret: provided });
  if (authError || authorized !== true) return json(401, { error: "unauthorized" });

  const serviceKey = Deno.env.get("TOURAPI_SERVICE_KEY");
  if (!serviceKey) return json(500, { error: "TOURAPI_SERVICE_KEY is not set" });
  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Festivals that started up to 120 days ago (long-running ones) or later.
  const candidates: TourFestivalItem[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await requestApi("searchFestival2", {
      eventStartDate: kstYmd(now, -120),
      arrange: "C",
      numOfRows: "100",
      pageNo: String(page),
    }, serviceKey);
    if (!result.ok) return json(502, { error: `searchFestival2 failed: ${result.error}` });
    candidates.push(...(result.items as TourFestivalItem[]));
    if (page * 100 >= result.totalCount) break;
  }
  const relevant = candidates.filter((item) => isRelevantFestival(item, now));

  // 2. Which ones do we already have? Existing places only get their dates refreshed.
  const ids = relevant.map((item) => String(item.contentid));
  const { data: existing, error: existingError } = await admin.from("tour_places").select("source_content_id, detail_data").in("source_content_id", ids.length ? ids : ["-"]);
  if (existingError) return json(500, { error: existingError.message });
  const known = new Map((existing ?? []).map((row) => [row.source_content_id as string, row.detail_data as Record<string, unknown>]));

  let refreshed = 0;
  let created = 0;
  const failures: string[] = [];

  for (const item of relevant) {
    const contentId = String(item.contentid);
    if (known.has(contentId)) {
      const detail = known.get(contentId) ?? {};
      const event = { ...(detail.event as Record<string, unknown> ?? {}), startDate: String(item.eventstartdate), endDate: String(item.eventenddate) };
      const { error } = await admin.from("tour_places").update({ detail_data: { ...detail, event }, last_synced_at: nowIso }).eq("source_content_id", contentId);
      if (error) failures.push(`${contentId}: ${error.message}`); else refreshed += 1;
      continue;
    }
    if (created >= MAX_NEW_PER_RUN) continue;

    const [common, intro] = await Promise.all([
      requestApi("detailCommon2", { contentId }, serviceKey),
      requestApi("detailIntro2", { contentId, contentTypeId: String(item.contenttypeid ?? "85") }, serviceKey),
    ]);
    const commonItem = common.ok ? common.items[0] ?? {} : {};
    const introItem = intro.ok ? intro.items[0] ?? {} : {};
    const { tourPlace, quest } = questRowsFor(item, {
      overview: String(commonItem.overview ?? ""),
      homepage: String(commonItem.homepage ?? ""),
      eventplace: String(introItem.eventplace ?? ""),
      playtime: String(introItem.playtime ?? ""),
      program: String(introItem.program ?? ""),
      usetimefestival: String(introItem.usetimefestival ?? ""),
    }, nowIso);

    const placeResult = await admin.from("tour_places").upsert(tourPlace, { onConflict: "source_content_id" });
    if (placeResult.error) { failures.push(`${contentId}: ${placeResult.error.message}`); continue; }
    // ignoreDuplicates: never overwrite a quest an admin may have edited.
    const questResult = await admin.from("quests").upsert(quest, { onConflict: "source_content_id", ignoreDuplicates: true });
    if (questResult.error) failures.push(`${contentId}: ${questResult.error.message}`); else created += 1;
  }

  return json(200, { fetched: candidates.length, relevant: relevant.length, created, refreshed, failures: failures.slice(0, 20) });
});
