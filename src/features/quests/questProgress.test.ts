import { beforeEach, describe, expect, it } from "vitest";
import type { QuestStep } from "@/data/quests";
import { clearQuestProgress, formatElapsed, loadQuestProgress, summarizeProgress } from "./questProgress";

const steps: QuestStep[] = [
  { id: 1, title: "Go", description: "", emoji: "📍", type: "location" },
  { id: 2, title: "Order", description: "", emoji: "🍜", type: "action" },
  { id: 3, title: "Snap", description: "", emoji: "📸", type: "photo" },
];

describe("summarizeProgress", () => {
  it("points at the first unchecked step and keeps photo steps for the proof upload", () => {
    expect(summarizeProgress(steps, [])).toMatchObject({ done: 0, total: 3, percent: 0, currentStepId: 1, readyForProof: false });
    expect(summarizeProgress(steps, [1])).toMatchObject({ done: 1, percent: 33, currentStepId: 2 });
  });

  it("is ready for proof once every non-photo step is checked, in any order", () => {
    expect(summarizeProgress(steps, [2, 1])).toMatchObject({ done: 2, percent: 67, currentStepId: null, readyForProof: true });
  });

  it("ignores ids that are not steps of this Quest", () => {
    expect(summarizeProgress(steps, [99]).done).toBe(0);
  });
});

describe("formatElapsed", () => {
  it("formats minutes and hours", () => {
    expect(formatElapsed(20_000)).toBe("Just started");
    expect(formatElapsed(25 * 60_000)).toBe("25 min");
    expect(formatElapsed(120 * 60_000)).toBe("2 h");
    expect(formatElapsed(135 * 60_000)).toBe("2 h 15 min");
  });
});

describe("stored progress", () => {
  beforeEach(() => localStorage.clear());

  it("drops a Quest's progress when cleared after completion", () => {
    localStorage.setItem("kquest-quest-progress-v1", JSON.stringify({ "7": { completedStepIds: [1], startedAt: 1 } }));
    expect(loadQuestProgress("7")).toEqual({ completedStepIds: [1], startedAt: 1 });
    clearQuestProgress("7");
    expect(loadQuestProgress("7")).toBeNull();
  });

  it("treats corrupted storage as no progress", () => {
    localStorage.setItem("kquest-quest-progress-v1", "{not json");
    expect(loadQuestProgress("7")).toBeNull();
  });
});
