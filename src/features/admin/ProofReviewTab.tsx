import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ImageOff, RotateCcw } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PROOF_FILTER_OPTIONS,
  fetchAiProofs,
  proofPhotoUrl,
  reviewAiProof,
  type AiProofRow,
  type ProofDecision,
  type ProofFilter,
} from "./adminApi";
import { formatDateTime } from "./tableUtils";

function ProofPhoto({ path }: { path: string }) {
  const photoQuery = useQuery({
    queryKey: ["admin", "proof-photo", path],
    queryFn: () => proofPhotoUrl(path),
    staleTime: 5 * 60 * 1000,
  });

  if (photoQuery.isLoading) return <div className="aspect-square w-full animate-pulse rounded-lg bg-muted" />;
  if (photoQuery.error || !photoQuery.data) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg bg-muted text-xs text-muted-foreground">
        <ImageOff size={20} /> 사진을 불러오지 못했습니다
      </div>
    );
  }
  return (
    <a href={photoQuery.data} target="_blank" rel="noreferrer" title="원본 크기로 보기">
      <img src={photoQuery.data} alt="제출된 인증 사진" className="aspect-square w-full rounded-lg object-cover" loading="lazy" />
    </a>
  );
}

function decisionBadge(row: AiProofRow) {
  if (row.admin_decision === "APPROVED") return <Badge className="bg-emerald-600 hover:bg-emerald-600">관리자 승인</Badge>;
  if (row.admin_decision === "KEPT_RETRY") return <Badge variant="secondary">재시도 유지</Badge>;
  if (row.ai_result === "PASS") return <Badge className="bg-emerald-600 hover:bg-emerald-600">AI 통과</Badge>;
  return <Badge variant="destructive">AI 재시도</Badge>;
}

function ProofCard({ row, onDecide }: { row: AiProofRow; onDecide: (row: AiProofRow, decision: ProofDecision) => void }) {
  const reviewable = row.ai_result === "RETRY" && !row.admin_decision;
  const alreadyCompleted = row.user_quest_status === "COMPLETED";

  return (
    <div className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-[180px_1fr]">
      {/* Capped on narrow screens so the decision buttons stay in view. */}
      <div className="w-full max-w-[220px] sm:max-w-none"><ProofPhoto path={row.storage_path} /></div>
      <div className="min-w-0 space-y-2 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {decisionBadge(row)}
          {row.ai_confidence !== null && (
            <span className="text-xs text-muted-foreground">AI 확신도 {Math.round(Number(row.ai_confidence) * 100)}%</span>
          )}
          <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(row.submitted_at)}</span>
        </div>
        <p className="font-semibold">{row.quest_title}</p>
        <p className="text-xs text-muted-foreground">
          {row.store_name ? `매장: ${row.store_name} · ` : ""}사용자: {row.user_display_name ?? "Traveler"} ({row.user_id.slice(0, 8)})
          {alreadyCompleted && reviewable ? " · 이 퀘스트는 이미 완료됨" : ""}
        </p>
        {row.criteria_snapshot && (
          <p className="rounded-md bg-muted/60 px-2 py-1 text-xs"><span className="font-semibold">통과 조건</span> {row.criteria_snapshot}</p>
        )}
        {row.ai_reason && <p><span className="font-semibold">AI 판단</span> {row.ai_reason}</p>}
        {row.ai_retry_tip && row.ai_result === "RETRY" && (
          <p className="text-muted-foreground"><span className="font-semibold">사용자에게 보인 팁</span> {row.ai_retry_tip}</p>
        )}
        {row.admin_decision && (
          <p className="text-xs text-muted-foreground">
            검토 {formatDateTime(row.reviewed_at)}{row.review_notes ? ` · 메모: ${row.review_notes}` : ""}
          </p>
        )}
        {reviewable && (
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" className="gap-1" onClick={() => onDecide(row, "APPROVED")}>
              <CheckCircle2 size={15} /> 사진 인정 (완료 처리)
            </Button>
            <Button size="sm" variant="outline" className="gap-1" onClick={() => onDecide(row, "KEPT_RETRY")}>
              <RotateCcw size={15} /> AI 판단 유지
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProofReviewTab() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<ProofFilter>("NEEDS_REVIEW");
  const [pending, setPending] = useState<{ row: AiProofRow; decision: ProofDecision } | null>(null);
  const [note, setNote] = useState("");

  const proofsQuery = useQuery({ queryKey: ["admin", "ai-proofs", filter], queryFn: () => fetchAiProofs(filter) });
  const rows = proofsQuery.data ?? [];

  const reviewMutation = useMutation({
    mutationFn: ({ row, decision }: { row: AiProofRow; decision: ProofDecision }) => reviewAiProof(row.proof_id, decision, note),
    onSuccess: (result, { decision }) => {
      toast.success(
        decision === "APPROVED"
          ? result.xpAwarded > 0
            ? `사진을 인정했습니다. 퀘스트가 완료되고 ${result.xpAwarded} XP가 지급됐습니다.`
            : "사진을 인정했습니다. (이미 완료된 퀘스트라 XP는 추가되지 않았습니다.)"
          : "AI 판단을 유지했습니다.",
      );
      setPending(null);
      setNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "저장에 실패했습니다."),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filter} onValueChange={(value) => setFilter(value as ProofFilter)}>
          <SelectTrigger className="w-40" aria-label="보기"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PROOF_FILTER_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{rows.length}건{rows.length >= 200 ? " (최근 200건까지 표시)" : ""}</span>
      </div>

      <p className="text-xs text-muted-foreground">
        &lsquo;검토 필요&rsquo;는 AI가 다시 찍으라고 판단했고, 아직 검토하지 않았으며, 사용자가 그 뒤에 다른 사진으로 완료하지도 않은 건입니다.
        사진을 인정하면 AI 통과와 똑같이 퀘스트가 완료되고 XP와 연속 기록이 반영됩니다. AI의 원래 판정은 통계에 그대로 남습니다.
      </p>

      {proofsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : proofsQuery.error ? (
        <p className="text-sm text-destructive">{(proofsQuery.error as Error).message}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
          {filter === "NEEDS_REVIEW" ? "검토할 사진이 없습니다." : "해당하는 사진이 없습니다."}
        </p>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {rows.map((row) => (
            <ProofCard key={row.proof_id} row={row} onDecide={(target, decision) => setPending({ row: target, decision })} />
          ))}
        </div>
      )}

      <AlertDialog open={Boolean(pending)} onOpenChange={(open) => { if (!open) { setPending(null); setNote(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{pending?.decision === "APPROVED" ? "이 사진을 인정할까요?" : "AI 판단을 유지할까요?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {pending?.decision === "APPROVED"
                ? `'${pending?.row.quest_title}' 퀘스트가 이 사용자에게 완료 처리되고 XP가 지급됩니다. 되돌릴 수 없습니다.`
                : "검토 목록에서 빠지고, 사용자의 퀘스트는 진행 중으로 남습니다."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="메모 (선택, 관리자만 봄)"
            maxLength={300}
            rows={2}
          />
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              disabled={reviewMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (pending) reviewMutation.mutate(pending);
              }}
            >
              {pending?.decision === "APPROVED" ? "인정하고 완료 처리" : "유지"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
