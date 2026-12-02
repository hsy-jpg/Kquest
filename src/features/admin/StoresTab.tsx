import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, Pencil, Plus, Trash2 } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import StoreEditorDialog from "./StoreEditorDialog";
import StoreReportLinkDialog from "./StoreReportLinkDialog";
import {
  PARTNERSHIP_FILTER_OPTIONS,
  PARTNERSHIP_OPTIONS,
  STORE_CATEGORY_OPTIONS,
  matchesPartnership,
  type PartnershipFilter,
  deleteStore,
  fetchStores,
  labelOf,
  saveStore,
  type StoreInput,
  type StoreRow,
} from "./adminApi";

export default function StoresTab() {
  const queryClient = useQueryClient();
  const storesQuery = useQuery({ queryKey: ["admin", "stores"], queryFn: fetchStores });
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<StoreRow | null>(null);
  const [deleting, setDeleting] = useState<StoreRow | null>(null);
  const [linkStoreId, setLinkStoreId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [partnership, setPartnership] = useState<PartnershipFilter>("ALL");
  const [category, setCategory] = useState<"ALL" | StoreRow["category"]>("ALL");

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["admin"] });

  const saveMutation = useMutation({
    mutationFn: (input: StoreInput) => saveStore(editing?.id ?? null, input),
    onSuccess: () => {
      toast.success("매장을 저장했습니다.");
      setEditorOpen(false);
      refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "저장에 실패했습니다."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteStore(id),
    onSuccess: () => {
      toast.success("매장을 삭제했습니다. 연결된 퀘스트는 '연결 안 함'으로 바뀝니다.");
      setDeleting(null);
      refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "삭제에 실패했습니다."),
  });

  const allStores = storesQuery.data ?? [];
  const stores = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return allStores.filter((store) =>
      matchesPartnership(store.partnership_status, partnership)
      && (category === "ALL" || store.category === category)
      && (!keyword
        || [store.name, store.address, store.district, store.contact_name, store.memo]
          .some((field) => (field ?? "").toLowerCase().includes(keyword))),
    );
  }, [allStores, search, partnership, category]);
  // Read from the live list so the dialog shows a regenerated link right away.
  const linkStore = allStores.find((store) => store.id === linkStoreId) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="w-60"
          placeholder="매장명·주소·연락처·메모 검색"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="매장 검색"
        />
        <Select value={partnership} onValueChange={(value) => setPartnership(value as PartnershipFilter)}>
          <SelectTrigger className="w-44" aria-label="제휴 상태 필터"><SelectValue /></SelectTrigger>
          <SelectContent>
            {PARTNERSHIP_FILTER_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={(value) => setCategory(value as "ALL" | StoreRow["category"])}>
          <SelectTrigger className="w-32" aria-label="업종 필터"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">전체 업종</SelectItem>
            {STORE_CATEGORY_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">
          {stores.length === allStores.length ? `매장 ${allStores.length}곳` : `${stores.length}곳 / 전체 ${allStores.length}곳`}
        </span>
        <Button
          className="ml-auto gap-1"
          onClick={() => {
            setEditing(null);
            setEditorOpen(true);
          }}
        >
          <Plus size={16} /> 새 매장
        </Button>
      </div>

      {storesQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : storesQuery.error ? (
        <p className="text-sm text-destructive">{(storesQuery.error as Error).message}</p>
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>매장명</TableHead>
                <TableHead>업종</TableHead>
                <TableHead>구</TableHead>
                <TableHead>제휴 상태</TableHead>
                <TableHead>담당자</TableHead>
                <TableHead>점주 리포트</TableHead>
                <TableHead className="text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stores.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                    {allStores.length === 0 ? "아직 등록된 매장이 없습니다." : "조건에 맞는 매장이 없습니다."}
                  </TableCell>
                </TableRow>
              )}
              {stores.map((store) => (
                <TableRow key={store.id}>
                  <TableCell>
                    <p className="font-semibold">{store.name}</p>
                    {store.address && <p className="text-xs text-muted-foreground">{store.address}</p>}
                    {store.memo && <p className="max-w-xs truncate text-xs text-muted-foreground" title={store.memo}>{store.memo}</p>}
                  </TableCell>
                  <TableCell className="text-sm">{labelOf(STORE_CATEGORY_OPTIONS, store.category)}</TableCell>
                  <TableCell className="text-sm">{store.district ?? "-"}</TableCell>
                  <TableCell className="text-sm">{labelOf(PARTNERSHIP_OPTIONS, store.partnership_status)}</TableCell>
                  <TableCell className="text-sm">
                    {[store.contact_name, store.contact_phone].filter(Boolean).join(" · ") || "-"}
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => setLinkStoreId(store.id)}>
                      <Link2 size={14} /> {store.report_token ? "링크 있음" : "링크 만들기"}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="수정"
                        onClick={() => {
                          setEditing(store);
                          setEditorOpen(true);
                        }}
                      >
                        <Pencil size={15} />
                      </Button>
                      <Button size="icon" variant="ghost" className="text-destructive" aria-label="삭제" onClick={() => setDeleting(store)}>
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <StoreEditorDialog
        open={editorOpen}
        store={editing}
        saving={saveMutation.isPending}
        onClose={() => setEditorOpen(false)}
        onSave={(input) => saveMutation.mutate(input)}
      />

      <StoreReportLinkDialog store={linkStore} onClose={() => setLinkStoreId(null)} />

      <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>&lsquo;{deleting?.name}&rsquo; 매장을 삭제할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              매장 정보가 삭제되고, 이 매장에 연결된 퀘스트는 연결이 해제됩니다. 퀘스트와 활동 기록은 남지만 매장 리포트에서는 빠집니다.
              되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleting) deleteMutation.mutate(deleting.id);
              }}
            >
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
