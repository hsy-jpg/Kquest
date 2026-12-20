import { test } from "node:test";
import assert from "node:assert/strict";
import { legacyRegionCode, LEGAL_REGION_CODES, koreaDate, selectSeasonalFestivals } from "./tourapi-config.mjs";
import { normalizeItem, numberOrNull, evaluate } from "./run-tourapi-pipeline.mjs";
import { protectedSourceIds, questRowForRefresh } from "./import-kquest-json-to-supabase.mjs";

test("all 17 stable region IDs map to new legal-dong codes", () => {
  assert.equal(Object.keys(LEGAL_REGION_CODES).length, 17);
  assert.equal(LEGAL_REGION_CODES["31"], "41");
  assert.equal(legacyRegionCode({ areacode: "", lDongRegnCd: "51" }), "32");
  assert.equal(legacyRegionCode({ areacode: "", lDongRegnCd: "52" }), "37");
  assert.equal(legacyRegionCode({ areacode: "" }, "1"), "1");
});
test("blank coordinates are missing, never Null Island", () => {
  for (const value of ["", null, undefined, "not a number"]) assert.equal(numberOrNull(value), null);
  assert.equal(numberOrNull("37.5"), 37.5);
});
test("new taxonomy and empty legacy region fields still classify and locate a source", () => {
  const input = normalizeItem({ contentid: "123", contenttypeid: "76", title: "Garden", areacode: "", lDongRegnCd: "50", lclsSystm1: "NA", lclsSystm3: "NA0101", addr1: "Garden, Jeju", mapx: "126", mapy: "33", modifiedtime: "20261201000000", cpyrhtDivCd: "Type1", firstimage: "https://example.com/garden.jpg" }, { overview: "A locally grounded garden in Jeju." }, {}, [], { detailCommon2: true, detailIntro2: true, detailInfo2: true });
  assert.equal(input.region, "Jeju");
  assert.equal(evaluate(input).selectionStatus, "AUTO_ACCEPTED");
  assert.equal(evaluate({ ...input, fetch: { ...input.fetch, detailCommon2: false } }).selectionStatus, "REVIEW");
});
test("pipeline event expiry follows Korea time", () => {
  assert.equal(koreaDate(new Date("2026-12-31T15:00:00Z")), "20270101");
});

test("seasonal discovery reserves slots for short events instead of year-round shows", () => {
  const annual = { contentid: "annual", eventstartdate: "20260101", eventenddate: "20261231" };
  const active = { contentid: "active", eventstartdate: "20261211", eventenddate: "20270104" };
  const future = { contentid: "future", eventstartdate: "20261225", eventenddate: "20270131" };
  const expired = { contentid: "expired", eventstartdate: "20261101", eventenddate: "20261218" };
  const invalid = { contentid: "invalid", eventstartdate: "20260230", eventenddate: "20261231" };
  const now = new Date("2026-12-19T00:00:00+09:00");
  assert.deepEqual(selectSeasonalFestivals([annual, future, expired, invalid, active], now, 1).map(item => item.contentid), ["active"]);
  assert.deepEqual(selectSeasonalFestivals([active, future], now).map(item => item.contentid), ["active", "future"]);
});

test("weekly imports protect unpublished sources and resolved reviews", () => {
  const rows = values => new Map(values.map(row => [row.source_content_id, row]));
  const blocked = protectedSourceIds(
    rows([{ source_content_id: "1", status: "PAUSED" }, { source_content_id: "2", status: "PUBLISHED" }]),
    rows([{ source_content_id: "3", status: "REJECTED" }, { source_content_id: "4", status: "PENDING" }]),
    rows([{ source_content_id: "5", selection_status: "ARCHIVED" }]),
  );
  assert.deepEqual([...blocked], ["1", "3", "5"]);
});

test("weekly refresh keeps edited missions, permanent URLs, original publication and proof fields", () => {
  const input = { sourceContentId: "123", questId: "new-template-link", title: "Generated title", steps: [], region: "Seoul", latitude: 37.5, longitude: 127, classificationConfidence: 0.9 };
  const existing = { quest_id: "permanent-link", title: "Edited title", description: "Edited description", steps: [{ prompt: "Edited mission" }], published_at: "2026-01-01", template_id: "CUSTOM", quest_type: "CULTURE", secondary_tags: [], classification_confidence: 0.8 };
  const row = questRowForRefresh(input, existing, true);
  assert.equal(row.quest_id, "permanent-link");
  assert.equal(row.title, "Edited title");
  assert.deepEqual(row.steps, existing.steps);
  assert.equal(row.published_at, "2026-01-01");
  assert.equal(row.latitude, 37.5);
  assert.equal(Object.hasOwn(row, "completion_rule"), false);
  assert.equal(Object.hasOwn(row, "proof_type"), false);
});
