import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// Public application region IDs stay stable; API requests use legal-dong codes.
export const LEGAL_REGION_CODES = {
  "1": "11", "2": "28", "3": "30", "4": "27", "5": "29", "6": "26", "7": "31", "8": "36",
  "31": "41", "32": "51", "33": "43", "34": "44", "35": "47", "36": "48", "37": "52", "38": "46", "39": "50",
};

export function legacyRegionCode(source, requestedRegion) {
  const legalCode = String(source.lDongRegnCd ?? "").trim();
  if (legalCode) return Object.entries(LEGAL_REGION_CODES).find(([, code]) => code === legalCode)?.[0] ?? "";
  return String(source.areacode || requestedRegion || "");
}

export async function loadEnvironment() {
  let content = "";
  try { content = await readFile(resolve(".env"), "utf8"); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const local = {};
  for (const line of content.split(/\r?\n/)) {
    const match = line.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    local[match[1]] = match[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return { ...local, ...process.env };
}

export function koreaDate(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now).replaceAll("-", "");
}

export function selectSeasonalFestivals(items, now = new Date(), limit = 40) {
  const parseDay = value => {
    const text = String(value ?? "");
    if (!/^\d{8}$/.test(text)) return NaN;
    const date = new Date(`${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}T00:00:00+09:00`);
    return Number.isNaN(date.getTime()) || koreaDate(date) !== text ? NaN : date.getTime();
  };
  const today = koreaDate(now);
  const through = koreaDate(new Date(now.getTime() + 31 * 86_400_000));
  return items.filter(item => {
    const start = parseDay(item.eventstartdate), end = parseDay(item.eventenddate);
    return Number.isFinite(start) && Number.isFinite(end) && end >= start
      && end - start <= 119 * 86_400_000
      && String(item.eventenddate) >= today && String(item.eventstartdate) <= through;
  }).sort((a, b) => {
    const activeA = String(a.eventstartdate) <= today ? 0 : 1;
    const activeB = String(b.eventstartdate) <= today ? 0 : 1;
    return activeA - activeB || String(a.eventenddate).localeCompare(String(b.eventenddate));
  }).slice(0, limit);
}
