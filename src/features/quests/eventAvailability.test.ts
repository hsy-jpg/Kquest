import { describe, expect, it } from "vitest";
import { eventBadge, eventStatus, isUnavailableNow } from "./eventAvailability";
import { kstParts, sameKstDay } from "@/lib/kstTime";
import { quests } from "@/data/quests";

const dated = { availability: { startAt: "2026-12-11T18:00:00+09:00", endAt: "2027-01-31T23:00:00+09:00" } };

describe("Korea time helpers", () => {
  it("uses Korea time regardless of the device time zone", () => {
    // 2026-12-09 23:30 UTC is already Dec 10, 08:30 in Seoul.
    expect(kstParts(new Date("2026-12-09T23:30:00Z"))).toMatchObject({ month: 12, day: 10, hour: 8 });
    expect(sameKstDay(new Date("2026-08-17T00:00:00+09:00"), new Date("2026-08-17T14:00:00+09:00"))).toBe(true);
  });
});

describe("event availability", () => {
  it("classifies dated events", () => {
    expect(eventStatus(dated, new Date("2026-12-09T12:00:00+09:00"))).toBe("upcoming");
    expect(eventStatus(dated, new Date("2026-12-20T12:00:00+09:00"))).toBe("active");
    expect(eventStatus(dated, new Date("2027-02-01T00:00:00+09:00"))).toBe("ended");
  });

  it("writes short badges", () => {
    expect(eventBadge(dated, new Date("2026-12-09T12:00:00+09:00"))).toBe("Opens Dec 11");
    expect(eventBadge(dated, new Date("2026-12-10T12:00:00+09:00"))).toBe("Opens tomorrow");
    expect(eventBadge(dated, new Date("2027-01-28T12:00:00+09:00"))).toBe("Ends in 3 days");
    expect(eventBadge(dated, new Date("2027-01-31T12:00:00+09:00"))).toBe("Last day");
  });

  it("hides seasonal specials out of season", () => {
    expect(isUnavailableNow({ seasonMonths: [5] }, new Date("2026-12-09T12:00:00+09:00"))).toBe(true);
    expect(isUnavailableNow({ seasonMonths: [12, 1] }, new Date("2026-12-09T12:00:00+09:00"))).toBe(false);
  });

  it("has no static festival that would show as live on a day it is not running", () => {
    const today = new Date("2026-12-09T12:00:00+09:00");
    const liveFestivals = quests.filter((quest) => quest.category === "Festival" && eventStatus(quest, today) === "active");
    expect(liveFestivals.map((quest) => quest.title).sort()).toEqual([
      "Christmas Village Busan",
      "Seoul Sculpture Festival: Winter Edition",
      "Shinsegae Square Christmas Lights",
    ]);
    for (const quest of liveFestivals) expect(quest.sourceUrl).toMatch(/^https:\/\//);
  });
});
