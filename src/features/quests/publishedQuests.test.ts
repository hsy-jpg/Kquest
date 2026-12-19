import { vi, describe, it, expect, beforeEach } from "vitest";
import { supabase } from "@/integrations/supabase/client";
import { fetchPublishedQuests } from "./publishedQuests";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
vi.mock("./supabaseQuestAdapter", () => ({ adaptPublishedQuest: (record: { id: string }) => ({ ...record, availability: null }) }));

const range = vi.fn();
const rows = (count: number, prefix = "q") => Array.from({ length: count }, (_, index) => ({ id: `${prefix}-${index}` }));
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockReturnValue(query);
  vi.mocked(supabase.from).mockReturnValue(query as unknown as ReturnType<typeof supabase.from>);
});

describe("weekly growth pagination", () => {
  it("loads the next page so older seasonal quests remain eligible", async () => {
    range.mockResolvedValueOnce({ data: rows(500), error: null })
      .mockResolvedValueOnce({ data: rows(1, "older"), error: null });
    const result = await fetchPublishedQuests();
    expect(result).toHaveLength(501);
    expect(range.mock.calls).toEqual([[0, 499], [500, 999]]);
    expect(result.at(-1)?.id).toBe("older-0");
  });
  it("accepts an empty published catalog without adding samples", async () => {
    range.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchPublishedQuests()).toEqual([]);
  });
  it("rejects a later-page error rather than returning a misleading partial list", async () => {
    range.mockResolvedValueOnce({ data: rows(500), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "temporarily unavailable" } });
    await expect(fetchPublishedQuests()).rejects.toThrow("temporarily unavailable");
  });
});
