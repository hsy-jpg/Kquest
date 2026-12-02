import { useCallback, useEffect, useState } from "react";
import type { CompletedQuestSummary } from "@/features/profile/profileStats";

const STORAGE_KEY = "kquest-route-progress-v1";
const CHANGE_EVENT = "kquest-route-progress-change";

export interface RouteRecord {
  startedAt: number;
  /** Set the first time every Quest in the route is done. */
  completedAt?: number;
  /** Set once the traveler has seen the full-screen completion celebration. */
  celebratedAt?: number;
}

type RouteStore = Record<string, RouteRecord>;

const readStore = (): RouteStore => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as RouteStore | null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeStore = (store: RouteStore) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  window.dispatchEvent(new Event(CHANGE_EVENT));
};

export function loadRouteRecord(routeId: string): RouteRecord | null {
  const record = readStore()[routeId];
  return record && typeof record.startedAt === "number" ? record : null;
}

function updateRouteRecord(routeId: string, patch: Partial<RouteRecord>) {
  const store = readStore();
  const current = store[routeId] ?? { startedAt: Date.now() };
  writeStore({ ...store, [routeId]: { ...current, ...patch } });
}

/** Demo-catalogue Quest ids the traveler has completed ("mock-12" → 12). */
export function completedCatalogueQuestIds(completed: Pick<CompletedQuestSummary, "questId">[]): Set<number> {
  const ids = new Set<number>();
  for (const { questId } of completed) {
    const match = /^mock-(\d+)$/.exec(questId);
    if (match) ids.add(Number(match[1]));
  }
  return ids;
}

export type RouteStopStatus = "done" | "next" | "upcoming";

export interface RouteProgressSummary {
  statuses: RouteStopStatus[];
  done: number;
  total: number;
  percent: number;
  /** Index of the first Quest that is not done yet, or null when the route is complete. */
  nextIndex: number | null;
  complete: boolean;
}

/** Quests can be done in any order; "next" is simply the first one still open. */
export function summarizeRoute(questIds: number[], completedIds: Set<number>): RouteProgressSummary {
  const doneFlags = questIds.map((id) => completedIds.has(id));
  const nextIndex = doneFlags.indexOf(false);
  const done = doneFlags.filter(Boolean).length;
  const total = questIds.length;
  return {
    statuses: doneFlags.map((isDone, index) => (isDone ? "done" : index === nextIndex ? "next" : "upcoming")),
    done,
    total,
    percent: total === 0 ? 0 : Math.round((done / total) * 100),
    nextIndex: nextIndex === -1 ? null : nextIndex,
    complete: total > 0 && done === total,
  };
}

export function useRouteRecord(routeId: string | undefined) {
  const [record, setRecord] = useState<RouteRecord | null>(() => (routeId ? loadRouteRecord(routeId) : null));

  useEffect(() => {
    if (!routeId) return;
    const sync = () => setRecord(loadRouteRecord(routeId));
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [routeId]);

  const start = useCallback(() => {
    if (routeId && !loadRouteRecord(routeId)) updateRouteRecord(routeId, { startedAt: Date.now() });
  }, [routeId]);

  const markCompleted = useCallback(() => {
    if (routeId && !loadRouteRecord(routeId)?.completedAt) updateRouteRecord(routeId, { completedAt: Date.now() });
  }, [routeId]);

  const markCelebrated = useCallback(() => {
    if (routeId) updateRouteRecord(routeId, { celebratedAt: Date.now() });
  }, [routeId]);

  return { record, start, markCompleted, markCelebrated };
}
