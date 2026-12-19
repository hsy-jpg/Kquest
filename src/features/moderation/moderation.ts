import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ensureMvpUser } from "@/features/quests/questCompletion";

export type ReportTargetType = "JOURNAL_ENTRY" | "JOURNAL_COMMENT" | "GROUP_MESSAGE" | "QUEST_REVIEW" | "PROFILE";
export type ReportReason = "SPAM" | "HARASSMENT" | "HATE" | "SEXUAL" | "VIOLENCE" | "PRIVACY" | "OTHER";

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "SPAM", label: "Spam or scam" },
  { value: "HARASSMENT", label: "Harassment or bullying" },
  { value: "HATE", label: "Hate speech" },
  { value: "SEXUAL", label: "Sexual content" },
  { value: "VIOLENCE", label: "Violence or dangerous acts" },
  { value: "PRIVACY", label: "Shows someone without consent / private info" },
  { value: "OTHER", label: "Something else" },
];

export interface ReportInput {
  targetType: ReportTargetType;
  targetId: string;
  targetUserId?: string | null;
  reason: ReportReason;
  details?: string;
}

export async function reportContent(input: ReportInput): Promise<void> {
  await ensureMvpUser();
  const { error } = await supabase.from("content_reports").insert({
    target_type: input.targetType,
    target_id: input.targetId,
    target_user_id: input.targetUserId ?? null,
    reason: input.reason,
    details: input.details?.trim() ? input.details.trim().slice(0, 500) : null,
  });
  // Reporting the same thing twice is fine: the first report already reached us.
  if (error && error.code !== "23505") throw new Error(`Could not send the report: ${error.message}`);
}

const blockedKey = ["moderation", "blocked"] as const;

async function fetchBlockedUserIds(): Promise<string[]> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return [];
  const { data, error } = await supabase.from("user_blocks").select("blocked_id");
  if (error) throw new Error(`Could not load blocked users: ${error.message}`);
  return (data ?? []).map((row) => row.blocked_id);
}

export function useBlockedUserIds() {
  const { data } = useQuery({ queryKey: blockedKey, queryFn: fetchBlockedUserIds, staleTime: 5 * 60 * 1000 });
  return new Set(data ?? []);
}

export function useBlockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, block }: { userId: string; block: boolean }) => {
      await ensureMvpUser();
      if (block) {
        const { error } = await supabase.from("user_blocks").insert({ blocked_id: userId });
        if (error && error.code !== "23505") throw new Error(`Could not block this traveler: ${error.message}`);
      } else {
        const { error } = await supabase.from("user_blocks").delete().eq("blocked_id", userId);
        if (error) throw new Error(`Could not unblock this traveler: ${error.message}`);
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: blockedKey }),
  });
}

/** Hides posts by travelers the viewer blocked. */
export function withoutBlocked<T extends { userId: string }>(items: T[] | undefined, blocked: Set<string>): T[] {
  return (items ?? []).filter((item) => !blocked.has(item.userId));
}
