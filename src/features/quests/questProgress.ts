import { useCallback, useEffect, useState } from "react";
import type { QuestStep } from "@/data/quests";

const STORAGE_KEY = "kquest-quest-progress-v1";
const CHANGE_EVENT = "kquest-quest-progress-change";

export interface QuestProgress {
  /** Step ids the traveler has checked off. */
  completedStepIds: number[];
  /** When the traveler first opened the play screen (epoch ms). */
  startedAt: number;
}

type ProgressStore = Record<string, QuestProgress>;

const readStore = (): ProgressStore => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as ProgressStore | null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeStore = (store: ProgressStore) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

export function loadQuestProgress(questKey: string): QuestProgress | null {
  const entry = readStore()[questKey];
  if (!entry || !Array.isArray(entry.completedStepIds) || typeof entry.startedAt !== "number") return null;
  return entry;
}

function saveQuestProgress(questKey: string, progress: QuestProgress) {
  writeStore({ ...readStore(), [questKey]: progress });
}

export function clearQuestProgress(questKey: string) {
  const store = readStore();
  if (!(questKey in store)) return;
  delete store[questKey];
  writeStore(store);
}

/**
 * Photo steps are finished by uploading proof on the verify screen,
 * so only the other steps can be checked off while playing.
 */
export const isCheckableStep = (step: QuestStep) => step.type !== "photo";

export interface QuestProgressSummary {
  done: number;
  total: number;
  percent: number;
  /** First step that is not done yet, or null when every checkable step is done. */
  currentStepId: number | null;
  readyForProof: boolean;
}

export function summarizeProgress(steps: QuestStep[], completedStepIds: number[]): QuestProgressSummary {
  const completed = new Set(completedStepIds);
  const checkable = steps.filter(isCheckableStep);
  const done = checkable.filter((step) => completed.has(step.id)).length;
  // Photo steps count toward the total so the bar only reaches 100% after proof.
  const total = steps.length;
  const current = checkable.find((step) => !completed.has(step.id)) ?? null;
  return {
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    currentStepId: current?.id ?? null,
    readyForProof: current === null,
  };
}

export function formatElapsed(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 1) return "Just started";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Keeps step check-offs for one Quest in localStorage, so leaving the screen keeps progress. */
export function useQuestProgress(questKey: string | undefined) {
  const [progress, setProgress] = useState<QuestProgress | null>(() => (questKey ? loadQuestProgress(questKey) : null));

  useEffect(() => {
    if (!questKey) return;
    const existing = loadQuestProgress(questKey);
    if (existing) {
      setProgress(existing);
    } else {
      const fresh = { completedStepIds: [], startedAt: Date.now() };
      saveQuestProgress(questKey, fresh);
      setProgress(fresh);
    }
    const sync = () => setProgress(loadQuestProgress(questKey));
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [questKey]);

  const toggleStep = useCallback((stepId: number) => {
    if (!questKey) return;
    const current = loadQuestProgress(questKey) ?? { completedStepIds: [], startedAt: Date.now() };
    const completedStepIds = current.completedStepIds.includes(stepId)
      ? current.completedStepIds.filter((id) => id !== stepId)
      : [...current.completedStepIds, stepId];
    saveQuestProgress(questKey, { ...current, completedStepIds });
  }, [questKey]);

  const reset = useCallback(() => {
    if (!questKey) return;
    saveQuestProgress(questKey, { completedStepIds: [], startedAt: Date.now() });
  }, [questKey]);

  return { progress, toggleStep, reset };
}
