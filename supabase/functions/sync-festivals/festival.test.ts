import { describe, expect, it } from "vitest";
import { isRelevantFestival, kstYmd, questRowsFor, regionFromAddress } from "./festival.ts";

const now = new Date("2026-12-09T12:00:00+09:00");
const item = {
  contentid: "123", contenttypeid: "85", title: "Seoul Lantern Festival",
  addr1: "Sejong-daero, Jongno-gu, Seoul", mapx: "126.978", mapy: "37.569",
  firstimage: "https://example.com/a.jpg", eventstartdate: "20261211", eventenddate: "20270131",
  modifiedtime: "20261201093000",
};

describe("sync-festivals helpers", () => {
  it("uses Korea dates", () => {
    expect(kstYmd(new Date("2026-12-09T20:00:00Z"))).toBe("20261210");
    expect(kstYmd(now, 14)).toBe("20261223");
  });

  it("keeps festivals running now or starting within two weeks", () => {
    expect(isRelevantFestival(item, now)).toBe(true);
    expect(isRelevantFestival({ ...item, eventenddate: "20261208" }, now)).toBe(false);
    expect(isRelevantFestival({ ...item, eventstartdate: "20270301", eventenddate: "20270310" }, now)).toBe(false);
    expect(isRelevantFestival({ ...item, mapx: "" }, now)).toBe(false);
  });

  it("parses English addresses", () => {
    expect(regionFromAddress("239, Yuksa-ro, Andong-si, Gyeongsangbuk-do")).toEqual({ region: "Gyeongsangbuk-do", district: "Andong-si" });
    expect(regionFromAddress("Sejong-daero, Jongno-gu, Seoul")).toEqual({ region: "Seoul", district: "Jongno-gu" });
  });

  it("builds rows the app can read as a dated festival", () => {
    const { tourPlace, quest } = questRowsFor(item, { overview: "<p>Lanterns&nbsp;on the stream.</p>", eventplace: "Cheonggyecheon" }, "2026-12-09T03:00:00Z");
    expect(tourPlace.detail_data.event).toEqual({ startDate: "20261211", endDate: "20270131", venue: "Cheonggyecheon" });
    expect(tourPlace.description).toBe("Lanterns on the stream.");
    expect(quest).toMatchObject({ quest_type: "FESTIVAL", status: "PUBLISHED", region: "Seoul", source_content_id: "123" });
    expect(quest.steps).toHaveLength(4);
  });
});
