import { supabase } from "@/integrations/supabase/client";

export type LocationFeature = "NEARBY_QUESTS" | "MAP_LOCATE";

/**
 * Records that the location was used (위치정보법 Art. 16(2) 확인자료).
 * Stores only the user, the time and the feature, never the coordinates.
 * Never blocks or breaks the feature: failures are ignored.
 */
export async function logLocationUse(feature: LocationFeature): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    await supabase.from("location_usage_logs").insert({ feature });
  } catch {
    // Logging must never get in the way of the feature.
  }
}
