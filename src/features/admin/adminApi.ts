import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";

export type StoreRow = Database["public"]["Tables"]["stores"]["Row"];
export type StoreInput = Database["public"]["Tables"]["stores"]["Insert"];
export type QuestStatRow = Database["public"]["Functions"]["admin_quest_stats"]["Returns"][number];
export type StoreReportRow = Database["public"]["Functions"]["admin_store_report"]["Returns"][number];

export type QuestStatus = "DRAFT" | "PUBLISHED" | "PAUSED" | "ARCHIVED";
export type StepKind = "VISIT" | "EXPLORE" | "PHOTO" | "ACTION";

export interface AdminQuestStep {
  kind: StepKind;
  prompt: string;
}

export interface AdminQuestRow {
  id: string;
  quest_id: string;
  source_content_id: string;
  title: string;
  description: string | null;
  quest_type: string;
  region: string;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  image: string | null;
  steps: Json;
  proof_requirement: string | null;
  ai_verification_enabled: boolean;
  verification_criteria: string | null;
  store_id: string | null;
  status: QuestStatus;
  origin: "PIPELINE" | "ADMIN";
  published_at: string | null;
  updated_at: string;
  stores: { name: string } | null;
  tour_places: { detail_data: Json } | null;
}

export interface AdminQuestInput {
  id: string | null;
  title: string;
  description: string;
  questType: string;
  region: string;
  district: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  image: string;
  steps: AdminQuestStep[];
  proofRequirement: string;
  aiVerificationEnabled: boolean;
  verificationCriteria: string;
  storeId: string | null;
}

export const QUEST_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "LOCAL_FOOD", label: "로컬 푸드" },
  { value: "MARKET", label: "시장" },
  { value: "SHOPPING", label: "쇼핑" },
  { value: "CRAFT_EXPERIENCE", label: "공방·체험" },
  { value: "CULTURE", label: "문화" },
  { value: "CULTURAL_HERITAGE", label: "문화유산" },
  { value: "NEIGHBORHOOD", label: "동네 탐방" },
  { value: "NATURE", label: "자연" },
  { value: "FESTIVAL", label: "축제" },
  { value: "NIGHTLIFE", label: "야간" },
  { value: "GENERIC_LOCAL_DISCOVERY", label: "기타 로컬" },
];

export const STEP_KIND_OPTIONS: { value: StepKind; label: string }[] = [
  { value: "VISIT", label: "방문" },
  { value: "EXPLORE", label: "탐색" },
  { value: "ACTION", label: "행동" },
  { value: "PHOTO", label: "사진" },
];

export const STATUS_LABEL: Record<QuestStatus, string> = {
  DRAFT: "임시저장",
  PUBLISHED: "공개",
  PAUSED: "일시중지",
  ARCHIVED: "보관",
};

export const STORE_CATEGORY_OPTIONS: { value: StoreRow["category"]; label: string }[] = [
  { value: "CAFE", label: "카페" },
  { value: "RESTAURANT", label: "음식점" },
  { value: "MARKET", label: "시장 점포" },
  { value: "CRAFT", label: "공방" },
  { value: "SHOP", label: "소매점" },
  { value: "OTHER", label: "기타" },
];

export const PARTNERSHIP_OPTIONS: { value: StoreRow["partnership_status"]; label: string }[] = [
  { value: "PROSPECT", label: "영업 대상" },
  { value: "PILOT", label: "무료 시범" },
  { value: "PAID", label: "유료" },
  { value: "PAUSED", label: "일시중지" },
  { value: "ENDED", label: "종료" },
];

export type PartnershipFilter = "ALL" | "PARTNERS" | StoreRow["partnership_status"];

/** "PARTNERS" = stores that agreed to a pilot or pay; prospects are still in sales. */
export const PARTNERSHIP_FILTER_OPTIONS: { value: PartnershipFilter; label: string }[] = [
  { value: "PARTNERS", label: "협약 매장 (시범·유료)" },
  { value: "ALL", label: "전체 제휴 상태" },
  ...PARTNERSHIP_OPTIONS,
];

export function matchesPartnership(status: string, filter: PartnershipFilter): boolean {
  if (filter === "ALL") return true;
  if (filter === "PARTNERS") return status === "PILOT" || status === "PAID";
  return status === filter;
}

export function labelOf<T extends string>(options: { value: T; label: string }[], value: string | null | undefined): string {
  return options.find((option) => option.value === value)?.label ?? value ?? "-";
}

function fail(action: string, error: { message: string } | null): never {
  throw new Error(`${action} 실패: ${error?.message ?? "알 수 없는 오류"}`);
}

export async function fetchIsAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) fail("관리자 권한 확인", error);
  return data === true;
}

const ADMIN_QUEST_SELECT = `
  id, quest_id, source_content_id, title, description, quest_type, region, district,
  latitude, longitude, image, steps, proof_requirement, ai_verification_enabled,
  verification_criteria, store_id, status, origin, published_at, updated_at,
  stores ( name ),
  tour_places!quests_source_content_id_fkey ( detail_data )
`;

export async function fetchAdminQuests(): Promise<AdminQuestRow[]> {
  const { data, error } = await supabase
    .from("quests")
    .select(ADMIN_QUEST_SELECT)
    .order("updated_at", { ascending: false });
  if (error) fail("퀘스트 목록 조회", error);
  return (data ?? []) as unknown as AdminQuestRow[];
}

export function questSteps(row: AdminQuestRow): AdminQuestStep[] {
  if (!Array.isArray(row.steps)) return [];
  return row.steps
    .filter((step): step is { kind: string; prompt: string; order?: number } =>
      Boolean(step) && typeof step === "object" && !Array.isArray(step) && typeof (step as { prompt?: unknown }).prompt === "string")
    .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
    .map((step) => ({
      kind: (["VISIT", "EXPLORE", "PHOTO", "ACTION"].includes(step.kind) ? step.kind : "ACTION") as StepKind,
      prompt: step.prompt,
    }));
}

export function questAddress(row: AdminQuestRow): string {
  const detail = row.tour_places?.detail_data;
  if (detail && typeof detail === "object" && !Array.isArray(detail) && typeof detail.address === "string") {
    return detail.address;
  }
  return "";
}

export async function saveAdminQuest(input: AdminQuestInput): Promise<string> {
  const { data, error } = await supabase.rpc("admin_save_quest", {
    p_quest_id: input.id,
    p_title: input.title,
    p_description: input.description || null,
    p_quest_type: input.questType,
    p_region: input.region,
    p_district: input.district || null,
    p_address: input.address || null,
    p_latitude: input.latitude,
    p_longitude: input.longitude,
    p_image: input.image || null,
    p_steps: input.steps.map((step) => ({ kind: step.kind, prompt: step.prompt })) as unknown as Json,
    p_proof_requirement: input.proofRequirement || null,
    p_ai_verification_enabled: input.aiVerificationEnabled,
    p_verification_criteria: input.verificationCriteria || null,
    p_store_id: input.storeId,
  });
  if (error) fail("퀘스트 저장", error);
  return data as string;
}

export async function setAdminQuestStatus(questId: string, status: QuestStatus): Promise<void> {
  const { error } = await supabase.rpc("admin_set_quest_status", { p_quest_id: questId, p_status: status });
  if (error) fail("공개 상태 변경", error);
}

export async function fetchStores(): Promise<StoreRow[]> {
  const { data, error } = await supabase.from("stores").select("*").order("name");
  if (error) fail("매장 목록 조회", error);
  return data ?? [];
}

export async function saveStore(id: string | null, input: StoreInput): Promise<void> {
  // The row id is never updated; it only selects the row.
  const { id: _ignoredId, ...fields } = input;
  const { error } = id
    ? await supabase.from("stores").update(fields).eq("id", id)
    : await supabase.from("stores").insert(fields);
  if (error) fail("매장 저장", error);
}

export async function deleteStore(id: string): Promise<void> {
  const { error } = await supabase.from("stores").delete().eq("id", id);
  if (error) fail("매장 삭제", error);
}

export type PeriodKey = "7d" | "30d" | "all";

export const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: "7d", label: "최근 7일" },
  { value: "30d", label: "최근 30일" },
  { value: "all", label: "전체 기간" },
];

export function periodStart(period: PeriodKey): string | null {
  if (period === "all") return null;
  const days = period === "7d" ? 7 : 30;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function fetchQuestStats(period: PeriodKey): Promise<QuestStatRow[]> {
  const { data, error } = await supabase.rpc("admin_quest_stats", { p_from: periodStart(period), p_to: null });
  if (error) fail("퀘스트 통계 조회", error);
  return data ?? [];
}

export async function fetchStoreReport(period: PeriodKey): Promise<StoreReportRow[]> {
  const { data, error } = await supabase.rpc("admin_store_report", { p_from: periodStart(period), p_to: null });
  if (error) fail("매장 리포트 조회", error);
  return data ?? [];
}

// ---------------------------------------------------------------------------
// AI photo decision review
// ---------------------------------------------------------------------------

export type AiProofRow = Database["public"]["Functions"]["admin_list_ai_proofs"]["Returns"][number];
export type ProofFilter = "NEEDS_REVIEW" | "RETRY" | "PASS" | "REVIEWED" | "ALL";
export type ProofDecision = "APPROVED" | "KEPT_RETRY";

export const PROOF_FILTER_OPTIONS: { value: ProofFilter; label: string }[] = [
  { value: "NEEDS_REVIEW", label: "검토 필요" },
  { value: "RETRY", label: "AI 재시도 전체" },
  { value: "PASS", label: "AI 통과" },
  { value: "REVIEWED", label: "검토 완료" },
  { value: "ALL", label: "전체" },
];

const PROOF_BUCKET = "quest-proofs";

export async function fetchAiProofs(filter: ProofFilter): Promise<AiProofRow[]> {
  const { data, error } = await supabase.rpc("admin_list_ai_proofs", { p_filter: filter, p_limit: 200 });
  if (error) fail("AI 판정 목록 조회", error);
  return data ?? [];
}

export async function reviewAiProof(proofId: string, decision: ProofDecision, note: string): Promise<{ xpAwarded: number }> {
  const { data, error } = await supabase.rpc("admin_review_ai_proof", {
    p_proof_id: proofId,
    p_decision: decision,
    p_note: note.trim() || null,
  });
  if (error) fail("판정 검토 저장", error);
  return { xpAwarded: Number(data?.[0]?.xp_awarded ?? 0) };
}

/** Short-lived link to a private proof photo (admins have read access to the bucket). */
export async function proofPhotoUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(storagePath, 60 * 10);
  if (error || !data?.signedUrl) fail("사진 불러오기", error);
  return data.signedUrl;
}

// ---------------------------------------------------------------------------
// Store owner report links
// ---------------------------------------------------------------------------

export async function setStoreReportLink(storeId: string, enabled: boolean): Promise<string | null> {
  const { data, error } = await supabase.rpc("admin_set_store_report_link", { p_store_id: storeId, p_enabled: enabled });
  if (error) fail(enabled ? "리포트 링크 만들기" : "리포트 링크 끄기", error);
  return (data as string | null) ?? null;
}

export function storeReportUrl(token: string): string {
  return `${window.location.origin}/store-report/${token}`;
}
