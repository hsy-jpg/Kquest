import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PARTNERSHIP_OPTIONS, STORE_CATEGORY_OPTIONS, type StoreInput, type StoreRow } from "./adminApi";

interface StoreForm {
  name: string;
  category: StoreRow["category"];
  region: string;
  district: string;
  address: string;
  latitude: string;
  longitude: string;
  contactName: string;
  contactPhone: string;
  partnershipStatus: StoreRow["partnership_status"];
  memo: string;
  benefitTitle: string;
  benefitDetail: string;
}

function toForm(store: StoreRow | null): StoreForm {
  return {
    name: store?.name ?? "",
    category: store?.category ?? "RESTAURANT",
    region: store?.region ?? "Seoul",
    district: store?.district ?? "Mapo-gu",
    address: store?.address ?? "",
    latitude: store?.latitude?.toString() ?? "",
    longitude: store?.longitude?.toString() ?? "",
    contactName: store?.contact_name ?? "",
    contactPhone: store?.contact_phone ?? "",
    partnershipStatus: store?.partnership_status ?? "PILOT",
    memo: store?.memo ?? "",
    benefitTitle: store?.benefit_title ?? "",
    benefitDetail: store?.benefit_detail ?? "",
  };
}

function optionalNumber(value: string): number | null {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
}

interface StoreEditorDialogProps {
  open: boolean;
  store: StoreRow | null;
  saving: boolean;
  onClose: () => void;
  onSave: (input: StoreInput) => void;
}

export default function StoreEditorDialog({ open, store, saving, onClose, onSave }: StoreEditorDialogProps) {
  const [form, setForm] = useState<StoreForm>(() => toForm(null));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(toForm(store));
    setError(null);
  }, [open, store]);

  const update = <K extends keyof StoreForm>(key: K, value: StoreForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSave = () => {
    const latitude = optionalNumber(form.latitude);
    const longitude = optionalNumber(form.longitude);
    if (!form.name.trim()) return setError("매장명을 입력하세요.");
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) return setError("위도·경도는 숫자로 입력하세요.");
    setError(null);
    onSave({
      name: form.name.trim(),
      category: form.category,
      region: form.region.trim() || "Seoul",
      district: form.district.trim() || null,
      address: form.address.trim() || null,
      latitude,
      longitude,
      contact_name: form.contactName.trim() || null,
      contact_phone: form.contactPhone.trim() || null,
      partnership_status: form.partnershipStatus,
      memo: form.memo.trim() || null,
      benefit_title: form.benefitTitle.trim() || null,
      benefit_detail: form.benefitDetail.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{store ? "매장 수정" : "새 매장 등록"}</DialogTitle>
          <DialogDescription>
            제휴 상태가 시범·유료인 매장은 여행자 앱에 매장명·업종·주소·위치·혜택만 공개됩니다. 담당자·연락처·메모는 관리자만 볼 수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="store-name">매장명</Label>
            <Input id="store-name" value={form.name} maxLength={100} onChange={(e) => update("name", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>업종</Label>
            <Select value={form.category} onValueChange={(value) => update("category", value as StoreForm["category"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STORE_CATEGORY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label>제휴 상태</Label>
            <Select value={form.partnershipStatus} onValueChange={(value) => update("partnershipStatus", value as StoreForm["partnershipStatus"])}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PARTNERSHIP_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="store-region">지역</Label>
            <Input id="store-region" value={form.region} onChange={(e) => update("region", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="store-district">구</Label>
            <Input id="store-district" value={form.district} onChange={(e) => update("district", e.target.value)} />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="store-address">주소</Label>
            <Input id="store-address" value={form.address} onChange={(e) => update("address", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="store-lat">위도</Label>
            <Input id="store-lat" inputMode="decimal" value={form.latitude} onChange={(e) => update("latitude", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="store-lng">경도</Label>
            <Input id="store-lng" inputMode="decimal" value={form.longitude} onChange={(e) => update("longitude", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="store-contact">담당자</Label>
            <Input id="store-contact" value={form.contactName} onChange={(e) => update("contactName", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="store-phone">연락처</Label>
            <Input id="store-phone" value={form.contactPhone} onChange={(e) => update("contactPhone", e.target.value)} />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="store-benefit-title">여행자 혜택 (공개)</Label>
            <Input
              id="store-benefit-title"
              value={form.benefitTitle}
              maxLength={80}
              placeholder="예: 10% off for K-Quest travelers"
              onChange={(e) => update("benefitTitle", e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="store-benefit-detail">혜택 받는 방법 (공개)</Label>
            <Textarea
              id="store-benefit-detail"
              rows={2}
              maxLength={500}
              value={form.benefitDetail}
              placeholder="예: Show your completed Quest screen to staff when ordering."
              onChange={(e) => update("benefitDetail", e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="store-memo">메모 (관리자 전용)</Label>
            <Textarea id="store-memo" rows={2} value={form.memo} onChange={(e) => update("memo", e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>취소</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "저장 중..." : "저장"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
