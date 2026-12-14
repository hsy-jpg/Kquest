import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { QuestPopularity } from "./trendingQuests";

async function fetchQuestPopularity(): Promise<QuestPopularity[]> {
  const { data, error } = await supabase.from("quest_popularity").select("*");
  if (error) throw error;
  return (data ?? []) as QuestPopularity[];
}

export function useQuestPopularity() {
  return useQuery({
    queryKey: ["quests", "popularity"],
    queryFn: fetchQuestPopularity,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}
