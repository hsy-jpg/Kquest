import { formatKstShortDate, kstDaysBetween, kstParts } from "@/lib/kstTime";

/** Anything that may carry an event period or a seasonal window. */
export type DatedQuest = {
  category?: string;
  questType?: string;
  availability?: { startAt: string | null; endAt: string | null } | null;
  seasonMonths?: number[];
};

export type EventStatus = "always" | "active" | "upcoming" | "ended" | "out-of-season";

function parse(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function eventStatus(quest: DatedQuest, now = new Date()): EventStatus {
  const start = parse(quest.availability?.startAt);
  const end = parse(quest.availability?.endAt);
  if (start && end) {
    if (now < start) return "upcoming";
    if (now > end) return "ended";
    return "active";
  }
  if (quest.seasonMonths?.length) {
    return quest.seasonMonths.includes(kstParts(now).month) ? "active" : "out-of-season";
  }
  return "always";
}

/** True when the Quest is a dated event that is over, or a seasonal one out of season. */
export function isUnavailableNow(quest: DatedQuest, now = new Date()): boolean {
  const status = eventStatus(quest, now);
  return status === "ended" || status === "out-of-season";
}

/** True for time-limited Quests (dated events and seasonal specials). */
export function isTimeLimited(quest: DatedQuest): boolean {
  return Boolean((quest.availability?.startAt && quest.availability?.endAt) || quest.seasonMonths?.length);
}

/** Short badge text such as "Ends in 3 days", "Opens Dec 11" or "Last day". */
export function eventBadge(quest: DatedQuest, now = new Date()): string | null {
  const status = eventStatus(quest, now);
  const start = parse(quest.availability?.startAt);
  const end = parse(quest.availability?.endAt);
  if (status === "upcoming" && start) {
    const days = kstDaysBetween(now, start);
    return days <= 1 ? (days === 1 ? "Opens tomorrow" : "Opens today") : `Opens ${formatKstShortDate(start)}`;
  }
  if (status === "active" && end) {
    const days = kstDaysBetween(now, end);
    if (days <= 0) return "Last day";
    if (days <= 7) return `Ends in ${days} day${days === 1 ? "" : "s"}`;
    return `Until ${formatKstShortDate(end)}`;
  }
  if (status === "active" && quest.seasonMonths?.length) return "In season";
  return null;
}
