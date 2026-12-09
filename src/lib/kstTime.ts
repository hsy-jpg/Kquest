/**
 * K-Quest events happen in Korea, so "today", seasons and time-of-day are
 * always judged in Korea Standard Time (UTC+9, no daylight saving), even when
 * the traveler's phone is still set to their home time zone.
 */
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export type KstParts = { year: number; month: number; day: number; hour: number };

export function kstParts(date: Date): KstParts {
  const shifted = new Date(date.getTime() + KST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
  };
}

export function sameKstDay(left: Date, right: Date): boolean {
  const a = kstParts(left);
  const b = kstParts(right);
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

/** Whole KST calendar days from `from` to `to` (negative when `to` is earlier). */
export function kstDaysBetween(from: Date, to: Date): number {
  const a = kstParts(from);
  const b = kstParts(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 11" in KST. */
export function formatKstShortDate(date: Date): string {
  const { month, day } = kstParts(date);
  return `${MONTHS[month - 1]} ${day}`;
}
