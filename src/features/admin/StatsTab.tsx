import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHead } from "./SortableHead";
import { PERIOD_OPTIONS, STATUS_LABEL, fetchQuestStats, labelOf, type PeriodKey, type QuestStatRow, type QuestStatus } from "./adminApi";
import { downloadCsv, formatDateTime, formatRate, toCsv, todayStamp, useSortedRows, type CsvColumn } from "./tableUtils";

type StatKey = "title" | "store" | "views" | "unique" | "clicks" | "starts" | "completions" | "aiPass" | "aiRetry" | "rate" | "last";

const rate = (row: QuestStatRow) => (row.unique_viewers ? row.completions / row.unique_viewers : null);

const accessors: Record<StatKey, (row: QuestStatRow) => string | number | null> = {
  title: (row) => row.title,
  store: (row) => row.store_name,
  views: (row) => row.views,
  unique: (row) => row.unique_viewers,
  clicks: (row) => row.clicks,
  starts: (row) => row.starts,
  completions: (row) => row.completions,
  aiPass: (row) => row.ai_pass,
  aiRetry: (row) => row.ai_retry,
  rate,
  last: (row) => (row.last_activity_at ? new Date(row.last_activity_at).getTime() : null),
};

const csvColumns: CsvColumn<QuestStatRow>[] = [
  { header: "퀘스트", value: (row) => row.title },
  { header: "상태", value: (row) => STATUS_LABEL[row.status as QuestStatus] ?? row.status },
  { header: "매장", value: (row) => row.store_name },
  { header: "조회", value: (row) => row.views },
  { header: "고유 조회자", value: (row) => row.unique_viewers },
  { header: "클릭", value: (row) => row.clicks },
  { header: "시작", value: (row) => row.starts },
  { header: "인증 완료", value: (row) => row.completions },
  { header: "AI 통과", value: (row) => row.ai_pass },
  { header: "AI 재시도", value: (row) => row.ai_retry },
  { header: "완료율(인증 완료/고유 조회자)", value: (row) => formatRate(row.completions, row.unique_viewers) },
  { header: "최근 활동", value: (row) => row.last_activity_at ?? "" },
];

export default function StatsTab() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const statsQuery = useQuery({ queryKey: ["admin", "quest-stats", period], queryFn: () => fetchQuestStats(period) });
  const rows = statsQuery.data ?? [];
  const { sorted, sortKey, direction, toggleSort } = useSortedRows(rows, accessors, "views");

  const totals = rows.reduce(
    (sum, row) => ({
      views: sum.views + row.views,
      clicks: sum.clicks + row.clicks,
      completions: sum.completions + row.completions,
      aiRetry: sum.aiRetry + row.ai_retry,
    }),
    { views: 0, clicks: 0, completions: 0, aiRetry: 0 },
  );

  const head = (label: string, key: StatKey, align: "left" | "right" = "right") => (
    <SortableHead label={label} sortKey={key} activeKey={sortKey} direction={direction} onSort={toggleSort} align={align} />
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={period} onValueChange={(value) => setPeriod(value as PeriodKey)}>
          <SelectTrigger className="w-36" aria-label="기간"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PERIOD_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">
          {labelOf(PERIOD_OPTIONS, period)} · 조회 {totals.views} · 클릭 {totals.clicks} · 인증 완료 {totals.completions} · AI 재시도 {totals.aiRetry}
        </p>
        <Button
          variant="outline"
          className="ml-auto gap-1"
          disabled={rows.length === 0}
          onClick={() => downloadCsv(`퀘스트통계_${period}_${todayStamp()}.csv`, toCsv(sorted, csvColumns))}
        >
          <Download size={15} /> CSV
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        조회 = 퀘스트 상세 화면 진입(같은 사용자 30분 내 중복 제외) · 클릭 = 시작 버튼·지도 버튼 클릭 · 인증 완료 = 사진 인증을 통과해 완료된 사용자 수.
        앱 안의 예시(데모) 퀘스트는 집계되지 않습니다.
      </p>

      {statsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : statsQuery.error ? (
        <p className="text-sm text-destructive">{(statsQuery.error as Error).message}</p>
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {head("퀘스트", "title", "left")}
                {head("매장", "store", "left")}
                {head("조회", "views")}
                {head("고유 조회자", "unique")}
                {head("클릭", "clicks")}
                {head("시작", "starts")}
                {head("인증 완료", "completions")}
                {head("AI 통과", "aiPass")}
                {head("AI 재시도", "aiRetry")}
                {head("완료율", "rate")}
                {head("최근 활동", "last")}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="py-8 text-center text-sm text-muted-foreground">아직 집계할 퀘스트가 없습니다.</TableCell>
                </TableRow>
              )}
              {sorted.map((row) => (
                <TableRow key={row.quest_id}>
                  <TableCell className="max-w-64">
                    <p className="truncate font-semibold">{row.title}</p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      {STATUS_LABEL[row.status as QuestStatus] ?? row.status}
                      {row.ai_verification_enabled && <><span>·</span><Sparkles size={11} className="text-primary" /> AI</>}
                    </p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{row.store_name ?? "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.views}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.unique_viewers}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.clicks}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.starts}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{row.completions}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.ai_pass}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.ai_retry}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatRate(row.completions, row.unique_viewers)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right text-xs text-muted-foreground">{formatDateTime(row.last_activity_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
