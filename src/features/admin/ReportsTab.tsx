import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { REPORT_REASONS, type ReportTargetType } from "@/features/moderation/moderation";

type ReportRow = {
  id: string;
  target_type: ReportTargetType;
  target_id: string;
  target_user_id: string | null;
  reason: string;
  details: string | null;
  created_at: string;
  preview: string | null;
};

const TARGET_LABEL: Record<ReportTargetType, string> = {
  JOURNAL_ENTRY: "여행 일지",
  JOURNAL_COMMENT: "일지 댓글",
  GROUP_MESSAGE: "그룹 채팅",
  QUEST_REVIEW: "퀘스트 리뷰",
  PROFILE: "프로필",
};

const TARGET_TABLE: Partial<Record<ReportTargetType, { table: "journal_entries" | "journal_comments" | "group_messages" | "quest_reviews"; column: string }>> = {
  JOURNAL_ENTRY: { table: "journal_entries", column: "content" },
  JOURNAL_COMMENT: { table: "journal_comments", column: "content" },
  GROUP_MESSAGE: { table: "group_messages", column: "content" },
  QUEST_REVIEW: { table: "quest_reviews", column: "review_text" },
};

async function fetchOpenReports(): Promise<ReportRow[]> {
  const { data, error } = await supabase
    .from("content_reports")
    .select("id, target_type, target_id, target_user_id, reason, details, created_at")
    .eq("status", "OPEN")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return Promise.all(
    (data ?? []).map(async (row) => {
      const source = TARGET_TABLE[row.target_type];
      if (!source) return { ...row, preview: null };
      const { data: target } = await supabase.from(source.table).select(source.column).eq("id", row.target_id).maybeSingle();
      const text = target ? (target as unknown as Record<string, string>)[source.column] : null;
      return { ...row, preview: text ?? "(이미 삭제된 콘텐츠)" };
    }),
  );
}

/** Reports from travelers. App Store and Google Play expect them to be handled within 24 hours. */
const ReportsTab = () => {
  const queryClient = useQueryClient();
  const reports = useQuery({ queryKey: ["admin", "reports"], queryFn: fetchOpenReports });

  const resolve = useMutation({
    mutationFn: async ({ report, remove }: { report: ReportRow; remove: boolean }) => {
      const source = TARGET_TABLE[report.target_type];
      if (remove && source) {
        const { error } = await supabase.from(source.table).delete().eq("id", report.target_id);
        if (error) throw new Error(`삭제 실패: ${error.message}`);
      }
      const { error } = await supabase
        .from("content_reports")
        .update({ status: remove ? "REMOVED" : "DISMISSED", resolved_at: new Date().toISOString() })
        .eq("target_type", report.target_type)
        .eq("target_id", report.target_id)
        .eq("status", "OPEN");
      if (error) throw new Error(`처리 실패: ${error.message}`);
    },
    onSuccess: (_, { remove }) => {
      toast.success(remove ? "콘텐츠를 삭제하고 신고를 처리했어요." : "신고를 기각했어요.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
    },
    onError: (error) => toast.error(error.message),
  });

  if (reports.isLoading) return <p className="py-8 text-sm text-muted-foreground">불러오는 중...</p>;
  if (reports.isError) return <p className="py-8 text-sm text-destructive">{(reports.error as Error).message}</p>;
  if (!reports.data?.length) return <p className="py-8 text-sm text-muted-foreground">처리할 신고가 없어요.</p>;

  return (
    <div className="space-y-3 py-4">
      <p className="text-xs text-muted-foreground">신고는 24시간 안에 처리해 주세요. 사용자 차단이 필요하면 Supabase에서 계정을 정지할 수 있어요.</p>
      {reports.data.map((report) => (
        <div key={report.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-muted px-2 py-0.5 font-bold">{TARGET_LABEL[report.target_type]}</span>
            <span className="font-bold text-destructive">{REPORT_REASONS.find((r) => r.value === report.reason)?.label ?? report.reason}</span>
            <span className="text-muted-foreground">{new Date(report.created_at).toLocaleString("ko-KR")}</span>
          </div>
          {report.preview && <p className="mt-2 whitespace-pre-wrap rounded-lg bg-muted p-2 text-sm">{report.preview}</p>}
          {report.details && <p className="mt-2 text-xs text-muted-foreground">신고 내용: {report.details}</p>}
          <p className="mt-1 text-[11px] text-muted-foreground">작성자 ID: {report.target_user_id ?? "-"}</p>
          <div className="mt-3 flex gap-2">
            {TARGET_TABLE[report.target_type] && (
              <Button size="sm" variant="destructive" disabled={resolve.isPending} onClick={() => resolve.mutate({ report, remove: true })}>
                콘텐츠 삭제
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={resolve.isPending} onClick={() => resolve.mutate({ report, remove: false })}>
              {TARGET_TABLE[report.target_type] ? "기각" : "처리 완료"}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ReportsTab;
