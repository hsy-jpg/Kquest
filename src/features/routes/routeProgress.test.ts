import { beforeEach, describe, expect, it } from "vitest";
import { completedCatalogueQuestIds, loadRouteRecord, summarizeRoute } from "./routeProgress";

describe("completedCatalogueQuestIds", () => {
  it("keeps only demo-catalogue Quests", () => {
    const ids = completedCatalogueQuestIds([{ questId: "mock-12" }, { questId: "b0c4-uuid" }, { questId: "mock-5" }]);
    expect([...ids].sort((a, b) => a - b)).toEqual([5, 12]);
  });
});

describe("summarizeRoute", () => {
  const route = [12, 17, 8, 5];

  it("marks the first open Quest as next and the rest as upcoming", () => {
    const summary = summarizeRoute(route, new Set());
    expect(summary.statuses).toEqual(["next", "upcoming", "upcoming", "upcoming"]);
    expect(summary).toMatchObject({ done: 0, total: 4, percent: 0, nextIndex: 0, complete: false });
  });

  it("allows Quests to be finished out of order", () => {
    const summary = summarizeRoute(route, new Set([17, 5]));
    expect(summary.statuses).toEqual(["next", "done", "upcoming", "done"]);
    expect(summary).toMatchObject({ done: 2, percent: 50, nextIndex: 0 });
  });

  it("is complete only when every Quest is done", () => {
    const summary = summarizeRoute(route, new Set([12, 17, 8, 5, 99]));
    expect(summary).toMatchObject({ done: 4, percent: 100, nextIndex: null, complete: true });
  });

  it("never treats an empty route as complete", () => {
    expect(summarizeRoute([], new Set()).complete).toBe(false);
  });
});

describe("route records", () => {
  beforeEach(() => localStorage.clear());

  it("ignores missing or corrupted storage", () => {
    expect(loadRouteRecord("r1")).toBeNull();
    localStorage.setItem("kquest-route-progress-v1", "oops");
    expect(loadRouteRecord("r1")).toBeNull();
  });
});
