import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

type PeriodKey = "7d" | "30d" | "all";

const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: "7d", label: "최근 7일" },
  { value: "30d", label: "최근 30일" },
  { value: "all", label: "전체 기간" },
];

const CATEGORY_LABEL: Record<string, string> = {
  CAFE: "카페",
  RESTAURANT: "음식점",
  MARKET: "시장 점포",
  CRAFT: "공방",
  SHOP: "소매점",
  OTHER: "기타",
};

interface Metrics {
  views: number;
  unique_visitors: number;
  clicks: number;
  starts: number;
  completions: number;
}

interface StoreReportData {
  store: { name: string; category: string; district: string | null };
  generated_at: string;
  totals: Metrics & { last_activity_at: string | null };
  quests: (Metrics & { title: string; is_live: boolean })[];
  weekly: { week_start: string; views: number; completions: number }[];
}

function periodStart(period: PeriodKey): string | null {
  if (period === "all") return null;
  return new Date(Date.now() - (period === "7d" ? 7 : 30) * 24 * 60 * 60 * 1000).toISOString();
}

async function fetchReport(token: string, period: PeriodKey): Promise<StoreReportData | null> {
  const { data, error } = await supabase.rpc("store_report_by_token", { p_token: token, p_from: periodStart(period) });
  if (error) throw new Error(error.message);
  return (data as unknown as StoreReportData | null) ?? null;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "-";
  return new Date(value).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
}

function rate(numerator: number, denominator: number): string {
  if (!denominator) return "-";
  return `${Math.round((numerator / denominator) * 1000) / 10}%`;
}

function Kpi({ label, value, hint, strong }: { label: string; value: string | number; hint: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${strong ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold tabular-nums ${strong ? "text-primary" : ""}`}>{value}</p>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

function WeeklyChart({ weeks }: { weeks: StoreReportData["weekly"] }) {
  const max = Math.max(1, ...weeks.map((week) => week.views));
  return (
    <div>
      <div className="flex h-40 items-end gap-2" role="img" aria-label="최근 8주 주간 조회와 인증 완료">
        {weeks.map((week) => (
          <div key={week.week_start} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[11px] tabular-nums text-muted-foreground">{week.views}</span>
            <div className="relative w-full overflow-hidden rounded-t-md bg-primary/15" style={{ height: `${(week.views / max) * 100}%`, minHeight: 2 }}>
              <div className="absolute inset-x-0 bottom-0 bg-primary" style={{ height: week.views ? `${(week.completions / week.views) * 100}%` : 0 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2">
        {weeks.map((week) => (
          <span key={week.week_start} className="flex-1 text-center text-[10px] text-muted-foreground">
            {new Date(`${week.week_start}T00:00:00`).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric" })}
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-4 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary/15" /> 조회</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" /> 인증 완료</span>
        <span className="ml-auto">주 시작일(월요일) 기준</span>
      </div>
    </div>
  );
}

const StoreReport = () => {
  const { token = "" } = useParams();
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const reportQuery = useQuery({
    queryKey: ["store-report", token, period],
    queryFn: () => fetchReport(token, period),
    retry: false,
  });
  const report = reportQuery.data;

  if (reportQuery.isLoading) {
    return <p className="p-10 text-center text-sm text-muted-foreground">리포트를 불러오는 중...</p>;
  }

  if (reportQuery.error || !report) {
    return (
      <div className="mx-auto mt-24 max-w-sm px-6 text-center">
        <p className="text-lg font-bold">리포트를 열 수 없습니다</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {reportQuery.error ? "잠시 후 다시 시도해 주세요." : "링크가 잘못되었거나 새 링크로 바뀌었습니다. K-Quest 담당자에게 최신 링크를 요청해 주세요."}
        </p>
      </div>
    );
  }

  const { totals } = report;

  return (
    <div className="min-h-[100dvh] bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-3xl px-5 py-4">
          <p className="text-xs font-semibold text-primary">K-Quest 매장 리포트</p>
          <h1 className="mt-0.5 text-xl font-extrabold">{report.store.name}</h1>
          <p className="text-xs text-muted-foreground">
            {CATEGORY_LABEL[report.store.category] ?? report.store.category}
            {report.store.district ? ` · ${report.store.district}` : ""} · 기준 시각 {formatDate(report.generated_at)}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-5 py-5">
        <div className="flex gap-1 rounded-xl bg-card p-1 shadow-sm" role="tablist" aria-label="기간">
          {PERIODS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={period === option.value}
              onClick={() => setPeriod(option.value)}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${period === option.value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="퀘스트 조회" value={totals.views} hint={`K-Quest 사용자 ${totals.unique_visitors}명이 매장 퀘스트를 봤습니다`} />
          <Kpi label="버튼 클릭" value={totals.clicks} hint="퀘스트 시작·지도 버튼을 누른 횟수" />
          <Kpi label="퀘스트 시작" value={totals.starts} hint="퀘스트 진행 화면에 들어간 사용자 수" />
          <Kpi
            label="방문 인증 완료"
            value={totals.completions}
            hint={`사진 인증으로 퀘스트를 마친 사용자 수 · 조회한 사람 대비 ${rate(totals.completions, totals.unique_visitors)}`}
            strong
          />
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-bold">최근 8주 추이</h2>
          <WeeklyChart weeks={report.weekly} />
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-bold">퀘스트별 성과</h2>
          {report.quests.length === 0 ? (
            <p className="text-sm text-muted-foreground">아직 이 매장에 연결된 공개 퀘스트가 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="py-2 text-left font-semibold">퀘스트</th>
                    <th className="py-2 text-right font-semibold">조회</th>
                    <th className="py-2 text-right font-semibold">클릭</th>
                    <th className="py-2 text-right font-semibold">시작</th>
                    <th className="py-2 text-right font-semibold">인증 완료</th>
                  </tr>
                </thead>
                <tbody>
                  {report.quests.map((quest) => (
                    <tr key={quest.title} className="border-b border-border/60 last:border-0">
                      <td className="py-2 pr-2">
                        {quest.title}
                        {!quest.is_live && <span className="ml-1 text-xs text-muted-foreground">(운영 중지)</span>}
                      </td>
                      <td className="py-2 text-right tabular-nums">{quest.views}</td>
                      <td className="py-2 text-right tabular-nums">{quest.clicks}</td>
                      <td className="py-2 text-right tabular-nums">{quest.starts}</td>
                      <td className="py-2 text-right font-bold tabular-nums">{quest.completions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="space-y-1 text-[11px] leading-relaxed text-muted-foreground">
          <p className="font-semibold">지표 기준</p>
          <p>조회: K-Quest 앱에서 이 매장 퀘스트 화면을 연 횟수입니다. 같은 사람이 30분 안에 다시 보면 1번으로 셉니다.</p>
          <p>클릭: 퀘스트 화면의 시작·Google 지도·카카오맵 버튼을 누른 횟수입니다. 10초 안의 같은 버튼 중복은 1번으로 셉니다.</p>
          <p>방문 인증 완료: 퀘스트에서 요구한 사진을 올려 퀘스트를 완료한 사용자 수입니다(사람·퀘스트당 1번). 이 리포트의 지표 중 실제 방문에 가장 가까운 숫자입니다.</p>
          <p>마지막 활동 {formatDate(totals.last_activity_at)}</p>
        </section>
      </main>
    </div>
  );
};

export default StoreReport;
