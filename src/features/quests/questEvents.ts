import { supabase } from "@/integrations/supabase/client";
import { ensureMvpUser } from "./questCompletion";

export async function recordQuestView(questId: string): Promise<boolean> {
  await ensureMvpUser();
  const { data, error } = await supabase.rpc("record_quest_view", { p_quest_id: questId });
  if (error || !data?.[0]) throw new Error(`Quest view save failed: ${error?.message ?? "No result returned"}`);
  return data[0].recorded;
}

export type QuestClickTarget = "START_CTA" | "MAP_GOOGLE" | "MAP_KAKAO" | "HOMEPAGE" | "PHONE";

/** Records a CTA click for admin statistics. Never throws: analytics must not block the user. */
export function recordQuestClick(questId: string, target: QuestClickTarget): void {
  void (async () => {
    try {
      await ensureMvpUser();
      const { error } = await supabase.rpc("record_quest_click", { p_quest_id: questId, p_target: target });
      if (error) console.warn("Quest click was not recorded.", error.message);
    } catch (error) {
      console.warn("Quest click was not recorded.", error);
    }
  })();
}
