import { beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn();
const getSession = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getSession: () => getSession() }, from: () => ({ insert }) },
}));

import { logLocationUse } from "./locationUsageLog";

describe("logLocationUse", () => {
  beforeEach(() => { insert.mockReset(); getSession.mockReset(); });

  it("records only the feature, never coordinates", async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: "u1" } } } });
    insert.mockResolvedValue({ error: null });
    await logLocationUse("NEARBY_QUESTS");
    expect(insert).toHaveBeenCalledWith({ feature: "NEARBY_QUESTS" });
  });

  it("skips when signed out and never throws", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    await logLocationUse("MAP_LOCATE");
    expect(insert).not.toHaveBeenCalled();
    getSession.mockRejectedValue(new Error("offline"));
    await expect(logLocationUse("MAP_LOCATE")).resolves.toBeUndefined();
  });
});
