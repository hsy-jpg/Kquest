import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  QUEST_TYPE_OPTIONS,
  STEP_KIND_OPTIONS,
  questAddress,
  questSteps,
  type AdminQuestInput,
  type AdminQuestRow,
  type StepKind,
  type StoreRow,
} from "./adminApi";

const NO_STORE = "__none__";

function emptyInput(): AdminQuestInput {
  return {
    id: null,
    title: "",
    description: "",
    questType: "LOCAL_FOOD",
    region: "Seoul",
    district: "Mapo-gu",
    address: "",
    latitude: null,
    longitude: null,
    image: "",
    steps: [
      { kind: "VISIT", prompt: "" },
      { kind: "PHOTO", prompt: "" },
    ],
    proofRequirement: "",
    aiVerificationEnabled: true,
    verificationCriteria: "",
    storeId: null,
  };
}

function fromRow(row: AdminQuestRow): AdminQuestInput {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    questType: row.quest_type,
    region: row.region,
    district: row.district ?? "",
    address: questAddress(row),
    latitude: row.latitude,
    longitude: row.longitude,
    image: row.image ?? "",
    steps: questSteps(row).length ? questSteps(row) : emptyInput().steps,
    proofRequirement: row.proof_requirement ?? "",
    aiVerificationEnabled: row.ai_verification_enabled,
    verificationCriteria: row.verification_criteria ?? "",
    storeId: row.store_id,
  };
}

function parseCoordinate(value: string): number | null {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
}

export function validateQuestInput(input: AdminQuestInput): string | null {
  if (input.title.trim().length < 2) return "제목을 2자 이상 입력하세요.";
  if (!input.region.trim()) return "지역(region)을 입력하세요.";
  if (input.steps.length === 0) return "단계를 1개 이상 추가하세요.";
  if (input.steps.some((step) => step.prompt.trim().length < 3)) return "각 단계 안내문을 3자 이상 입력하세요.";
  if ((input.latitude === null) !== (input.longitude === null)) return "위도와 경도는 함께 입력하세요.";
  if (Number.isNaN(input.latitude) || Number.isNaN(input.longitude)) return "위도·경도는 숫자로 입력하세요.";
  if (input.aiVerificationEnabled && input.verificationCriteria.trim().length < 5) {
    return "AI 사진 인증을 켜려면 통과 조건을 5자 이상 입력하세요.";
  }
  return null;
}

interface QuestEditorDialogProps {
  open: boolean;
  quest: AdminQuestRow | null;
  stores: StoreRow[];
  saving: boolean;
  onClose: () => void;
  onSave: (input: AdminQuestInput) => void;
}

export default function QuestEditorDialog({ open, quest, stores, saving, onClose, onSave }: QuestEditorDialogProps) {
  const [input, setInput] = useState<AdminQuestInput>(emptyInput);
  const [latitudeText, setLatitudeText] = useState("");
  const [longitudeText, setLongitudeText] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const next = quest ? fromRow(quest) : emptyInput();
    setInput(next);
    setLatitudeText(next.latitude?.toString() ?? "");
    setLongitudeText(next.longitude?.toString() ?? "");
    setError(null);
  }, [open, quest]);

  const update = <K extends keyof AdminQuestInput>(key: K, value: AdminQuestInput[K]) =>
    setInput((current) => ({ ...current, [key]: value }));

  const updateStep = (index: number, patch: Partial<{ kind: StepKind; prompt: string }>) =>
    setInput((current) => ({
      ...current,
      steps: current.steps.map((step, i) => (i === index ? { ...step, ...patch } : step)),
    }));

  const moveStep = (index: number, delta: -1 | 1) =>
    setInput((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.steps.length) return current;
      const steps = [...current.steps];
      [steps[index], steps[target]] = [steps[target], steps[index]];
      return { ...current, steps };
    });

  const handleSave = () => {
    const prepared: AdminQuestInput = {
      ...input,
      latitude: parseCoordinate(latitudeText),
      longitude: parseCoordinate(longitudeText),
    };
    const message = validateQuestInput(prepared);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    onSave(prepared);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{quest ? "퀘스트 수정" : "새 퀘스트 등록"}</DialogTitle>
          <DialogDescription>
            {quest
              ? "저장하면 바로 반영되며, 공개 상태는 그대로 유지됩니다."
              : "새 퀘스트는 임시저장 상태로 만들어집니다. 목록에서 ‘공개’를 눌러야 사용자에게 보입니다."}
            {quest?.origin === "PIPELINE" && " 관광공사 데이터로 만든 퀘스트는 장소 원본 정보는 바뀌지 않고 퀘스트 내용만 수정됩니다."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="quest-title">제목 (사용자에게 보이는 영문 제목 권장)</Label>
            <Input id="quest-title" value={input.title} onChange={(e) => update("title", e.target.value)} maxLength={120} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="quest-description">설명</Label>
            <Textarea id="quest-description" rows={3} value={input.description} onChange={(e) => update("description", e.target.value)} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label>퀘스트 유형</Label>
              <Select value={input.questType} onValueChange={(value) => update("questType", value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {QUEST_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>연결 매장</Label>
              <Select value={input.storeId ?? NO_STORE} onValueChange={(value) => update("storeId", value === NO_STORE ? null : value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_STORE}>연결 안 함</SelectItem>
                  {stores.map((store) => (
                    <SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="quest-region">지역 (예: Seoul)</Label>
              <Input id="quest-region" value={input.region} onChange={(e) => update("region", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="quest-district">구 (예: Mapo-gu)</Label>
              <Input id="quest-district" value={input.district} onChange={(e) => update("district", e.target.value)} />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="quest-address">주소 (지도 검색에 사용)</Label>
              <Input id="quest-address" value={input.address} onChange={(e) => update("address", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="quest-lat">위도</Label>
              <Input id="quest-lat" inputMode="decimal" placeholder="37.5563" value={latitudeText} onChange={(e) => setLatitudeText(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="quest-lng">경도</Label>
              <Input id="quest-lng" inputMode="decimal" placeholder="126.9057" value={longitudeText} onChange={(e) => setLongitudeText(e.target.value)} />
            </div>
            <div className="grid gap-1.5 sm:col-span-2">
              <Label htmlFor="quest-image">대표 이미지 URL (비우면 유형별 기본 이미지)</Label>
              <Input id="quest-image" value={input.image} onChange={(e) => update("image", e.target.value)} />
            </div>
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label>미션 단계</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1"
                disabled={input.steps.length >= 10}
                onClick={() => update("steps", [...input.steps, { kind: "ACTION", prompt: "" }])}
              >
                <Plus size={14} /> 단계 추가
              </Button>
            </div>
            {input.steps.map((step, index) => (
              <div key={index} className="flex items-start gap-2 rounded-lg border border-border p-2">
                <span className="mt-2 w-5 text-center text-xs font-bold text-muted-foreground">{index + 1}</span>
                <Select value={step.kind} onValueChange={(value) => updateStep(index, { kind: value as StepKind })}>
                  <SelectTrigger className="w-24 shrink-0"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STEP_KIND_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  rows={2}
                  className="min-h-0 flex-1"
                  aria-label={`${index + 1}단계 안내문`}
                  placeholder="사용자에게 보이는 안내문 (영문 권장)"
                  value={step.prompt}
                  onChange={(e) => updateStep(index, { prompt: e.target.value })}
                />
                <div className="flex flex-col gap-1">
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label="위로" onClick={() => moveStep(index, -1)}>
                    <ArrowUp size={14} />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label="아래로" onClick={() => moveStep(index, 1)}>
                    <ArrowDown size={14} />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive"
                    aria-label="단계 삭제"
                    disabled={input.steps.length <= 1}
                    onClick={() => update("steps", input.steps.filter((_, i) => i !== index))}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="quest-proof">사진 촬영 안내 (사용자 화면 &lsquo;What to capture&rsquo;)</Label>
            <Input
              id="quest-proof"
              placeholder="예: Take a photo of your tteokbokki at the store"
              value={input.proofRequirement}
              onChange={(e) => update("proofRequirement", e.target.value)}
            />
          </div>

          <div className="rounded-xl border border-primary/25 bg-primary/5 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold"><Sparkles size={15} className="text-primary" /> AI 사진 인증</p>
                <p className="text-xs text-muted-foreground">켜면 AI가 아래 조건으로 사진을 판정하고, 통과해야 퀘스트가 완료됩니다.</p>
              </div>
              <Switch
                checked={input.aiVerificationEnabled}
                onCheckedChange={(checked) => update("aiVerificationEnabled", checked)}
                aria-label="AI 사진 인증 사용"
              />
            </div>
            {input.aiVerificationEnabled && (
              <div className="mt-3 grid gap-1.5">
                <Label htmlFor="quest-criteria">통과 조건 (사용자에게도 표시됨, 영문 권장)</Label>
                <Textarea
                  id="quest-criteria"
                  rows={3}
                  maxLength={1000}
                  placeholder="예: The photo clearly shows a plate of tteokbokki (rice cakes in red sauce). The store's menu board or tray may appear."
                  value={input.verificationCriteria}
                  onChange={(e) => update("verificationCriteria", e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  찍어야 할 대상을 구체적으로 적어 주세요. 얼굴이 나와야 하는 조건은 넣지 마세요.
                </p>
              </div>
            )}
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>취소</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "저장 중..." : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
