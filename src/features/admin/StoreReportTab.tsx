import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { SortableHead } from "./SortableHead";
import {
  PARTNERSHIP_FILTER_OPTIONS,
  PARTNERSHIP_OPTIONS,
  PERIOD_OPTIONS,
  STORE_CATEGORY_OPTIONS,
  fetchStoreReport,
  labelOf,
  matchesPartnership,
  type PartnershipFilter,
  type PeriodKey,
  type StoreReportRow,
} from "./adminApi";
import { downloadCsv, formatDateTime, formatRate, toCsv, todayStamp, useSortedRows, type CsvColumn } from "./tableUtils";

type ReportKey = "name" | "status" | "quests" | "views" | "visitors" | "clicks" | "starts" | "completions" | "rate" | "retry" | "last";

const accessors: Record<ReportKey, (row: StoreReportRow) => string | number | null> = {
  name: (row) => row.store_name,
  status: (row) => row.partnership_status,
  quests: (row) => row.published_quests,
  views: (row) => row.views,
  visitors: (row) => row.unique_visitors,
  clicks: (row) => row.clicks,
  starts: (row) => row.starts,
  completions: (row) => row.completions,
  rate: (row) => (row.unique_visitors ? row.completions / row.unique_visitors : null),
  retry: (row) => row.ai_retry,
  last: (row) => (row.last_activity_at ? new Date(row.last_activity_at).getTime() : null),
};

function csvColumns(periodLabel: string): CsvColumn<StoreReportRow>[] {
  return [
    { header: "기간", value: () => periodLabel },
    { header: "매장명", value: (row) => row.store_name },
    { header: "업종", value: (row) => labelOf(STORE_CATEGORY_OPTIONS, row.category) },
    { header: "구", value: (row) => row.district },
    { header: "제휴 상태", value: (row) => labelOf(PARTNERSHIP_OPTIONS, row.partnership_status) },
    { header: "연결 퀘스트", value: (row) => row.linked_quests },
    { header: "공개 퀘스트", value: (row) => row.published_quests },
    { header: "조회", value: (row) => row.views },
    { header: "고유 방문자(조회 기준)", value: (row) => row.unique_visitors },
    { header: "클릭", value: (row) => row.clicks },
    { header: "시작", value: (row) => row.starts },
    { header: "인증 완료", value: (row) => row.completions },
    { header: "완료율(인증 완료/고유 방문자)", value: (row) => formatRate(row.completions, row.unique_visitors) },
    { header: "AI 재시도", value: (row) => row.ai_retry },
    { header: "최근 활동", value: (row) => row.last_activity_at ?? "" },
  ];
}

export default function StoreReportTab() {
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const reportQuery = useQuery({ queryKey: ["admin", "store-report", period], queryFn: () => fetchStoreReport(period) });
  const [partnership, setPartnership] = useState<PartnershipFilter>("PARTNERS");
  const [activeOnly, setActiveOnly] = useState(false);
  const [search, setSearch] = useState("");
  const allRows = reportQuery.data ?? [];
  const rows = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return allRows.filter((row) =>
      matchesPartnership(row.partnership_status, partnership)
      && (!activeOnly || row.views + row.clicks + row.starts + row.completions > 0)
      && (!keyword || row.store_name.toLowerCase().includes(keyword) || (row.district ?? "").toLowerCase().includes(keyword)),
    );
  }, [allRows, partnership, activeOnly, search]);
  const { sorted, sortKey, direction, toggleSort } = useSortedRows(rows, accessors, "completions");
  const periodLabel = labelOf(PERIOD_OPTIONS, period);

  const head = (label: string, key: ReportKey, align: "left" | "right" = "right") => (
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
        <Select value={partnership} onValueChange={(value) => setPartnership(value as PartnershipFilter)}>
          <SelectTrigger className="w-44" aria-label="제휴 상태 필터"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PARTNERSHIP_FILTER_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input
          className="w-44"
          placeholder="매장명 검색"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="매장 검색"
        />
        <label className="flex items-center gap-1.5 text-sm">
          <Checkbox checked={activeOnly} onCheckedChange={(checked) => setActiveOnly(checked === true)} />
          활동 있는 매장만
        </label>
        <span className="text-sm text-muted-foreground">{rows.length}곳 / 전체 {allRows.length}곳</span>
        <Button
          className="ml-auto gap-1"
          disabled={rows.length === 0}
          onClick={() => downloadCsv(`매장리포트_${period}_${todayStamp()}.csv`, toCsv(sorted, csvColumns(periodLabel)))}
        >
          <Download size={15} /> CSV 내려받기
        </Button>
      </div>

      <p className="text-xs text-muted-foreground">
        매장에 연결된 퀘스트의 활동을 합산합니다. 고유 방문자는 퀘스트 상세 화면을 본 사용자 수이며, 실제 매장 방문은 &lsquo;인증 완료&rsquo;로 확인합니다.
      </p>

      {reportQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : reportQuery.error ? (
        <p className="text-sm text-destructive">{(reportQuery.error as Error).message}</p>
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                {head("매장", "name", "left")}
                {head("제휴 상태", "status", "left")}
                {head("공개 퀘스트", "quests")}
                {head("조회", "views")}
                {head("고유 방문자", "visitors")}
                {head("클릭", "clicks")}
                {head("시작", "starts")}
                {head("인증 완료", "completions")}
                {head("완료율", "rate")}
                {head("AI 재시도", "retry")}
                {head("최근 활동", "last")}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="py-8 text-center text-sm text-muted-foreground">
                    {allRows.length === 0
                      ? "등록된 매장이 없습니다. ‘매장 관리’ 탭에서 매장을 추가하고 퀘스트에 연결하세요."
                      : partnership === "PARTNERS"
                        ? "아직 협약 매장(무료 시범·유료)이 없습니다. 영업 중인 매장을 보려면 제휴 상태를 ‘전체’로 바꾸세요."
                        : "조건에 맞는 매장이 없습니다."}
                  </TableCell>
                </TableRow>
              )}
              {sorted.map((row) => (
                <TableRow key={row.store_id}>
                  <TableCell>
                    <p className="font-semibold">{row.store_name}</p>
                    <p className="text-xs text-muted-foreground">{labelOf(STORE_CATEGORY_OPTIONS, row.category)}{row.district ? ` · ${row.district}` : ""}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{labelOf(PARTNERSHIP_OPTIONS, row.partnership_status)}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.published_quests}/{row.linked_quests}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.views}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.unique_visitors}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.clicks}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.starts}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{row.completions}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatRate(row.completions, row.unique_visitors)}</TableCell>
                  <TableCell className="text-right tabular-nums">{row.ai_retry}</TableCell>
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
