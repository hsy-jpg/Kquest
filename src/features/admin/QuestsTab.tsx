import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Pencil, Plus, Sparkles } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { publishedQuestsQueryKey } from "@/features/quests/usePublishedQuests";
import QuestEditorDialog from "./QuestEditorDialog";
import { SortableHead } from "./SortableHead";
import {
  QUEST_TYPE_OPTIONS,
  STATUS_LABEL,
  fetchAdminQuests,
  fetchStores,
  labelOf,
  saveAdminQuest,
  setAdminQuestStatus,
  type AdminQuestInput,
  type AdminQuestRow,
  type QuestStatus,
} from "./adminApi";
import { formatDateTime, useSortedRows } from "./tableUtils";

const STATUS_FILTERS: { value: "ALL" | QuestStatus; label: string }[] = [
  { value: "ALL", label: "전체 상태" },
  { value: "PUBLISHED", label: "공개" },
  { value: "DRAFT", label: "임시저장" },
  { value: "PAUSED", label: "일시중지" },
  { value: "ARCHIVED", label: "보관" },
];

const statusVariant = (status: QuestStatus) =>
  status === "PUBLISHED" ? "default" : status === "DRAFT" ? "secondary" : "outline";

type QuestSortKey = "title" | "status" | "store" | "type" | "updated";

const accessors: Record<QuestSortKey, (row: AdminQuestRow) => string | number | null> = {
  title: (row) => row.title,
  status: (row) => row.status,
  store: (row) => row.stores?.name ?? null,
  type: (row) => row.quest_type,
  updated: (row) => new Date(row.updated_at).getTime(),
};

export default function QuestsTab() {
  const queryClient = useQueryClient();
  const questsQuery = useQuery({ queryKey: ["admin", "quests"], queryFn: fetchAdminQuests });
  const storesQuery = useQuery({ queryKey: ["admin", "stores"], queryFn: fetchStores });
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<AdminQuestRow | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | QuestStatus>("ALL");

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: publishedQuestsQueryKey });
  };

  const saveMutation = useMutation({
    mutationFn: (input: AdminQuestInput) => saveAdminQuest(input),
    onSuccess: () => {
      toast.success("퀘스트를 저장했습니다.");
      setEditorOpen(false);
      refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "저장에 실패했습니다."),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: QuestStatus }) => setAdminQuestStatus(id, status),
    onSuccess: (_data, variables) => {
      toast.success(`상태를 '${STATUS_LABEL[variables.status]}'(으)로 바꿨습니다.`);
      refresh();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "상태 변경에 실패했습니다."),
  });

  const filtered = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return (questsQuery.data ?? []).filter((row) =>
      (statusFilter === "ALL" || row.status === statusFilter)
      && (!keyword
        || row.title.toLowerCase().includes(keyword)
        || (row.stores?.name ?? "").toLowerCase().includes(keyword)
        || (row.district ?? "").toLowerCase().includes(keyword)),
    );
  }, [questsQuery.data, search, statusFilter]);

  const { sorted, sortKey, direction, toggleSort } = useSortedRows(filtered, accessors, "updated");

  const openEditor = (row: AdminQuestRow | null) => {
    setEditing(row);
    setEditorOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="w-60"
          placeholder="제목·매장·구 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="퀘스트 검색"
        />
        <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as "ALL" | QuestStatus)}>
          <SelectTrigger className="w-36" aria-label="상태 필터"><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUS_FILTERS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-sm text-muted-foreground">{sorted.length}개</span>
        <Button className="ml-auto gap-1" onClick={() => openEditor(null)}>
          <Plus size={16} /> 새 퀘스트
        </Button>
      </div>

      {questsQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      ) : questsQuery.error ? (
        <p className="text-sm text-destructive">{(questsQuery.error as Error).message}</p>
      ) : (
        <div className="rounded-xl border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <SortableHead label="제목" sortKey="title" activeKey={sortKey} direction={direction} onSort={toggleSort} />
                <SortableHead label="유형" sortKey="type" activeKey={sortKey} direction={direction} onSort={toggleSort} />
                <SortableHead label="매장" sortKey="store" activeKey={sortKey} direction={direction} onSort={toggleSort} />
                <SortableHead label="상태" sortKey="status" activeKey={sortKey} direction={direction} onSort={toggleSort} />
                <TableHead className="whitespace-nowrap">AI 인증</TableHead>
                <SortableHead label="수정일" sortKey="updated" activeKey={sortKey} direction={direction} onSort={toggleSort} />
                <TableHead className="text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                    조건에 맞는 퀘스트가 없습니다.
                  </TableCell>
                </TableRow>
              )}
              {sorted.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="max-w-72">
                    <p className="truncate font-semibold">{row.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[row.district, row.region].filter(Boolean).join(", ")} · {row.origin === "ADMIN" ? "직접 등록" : "관광공사 데이터"}
                    </p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{labelOf(QUEST_TYPE_OPTIONS, row.quest_type)}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{row.stores?.name ?? <span className="text-muted-foreground">-</span>}</TableCell>
                  <TableCell><Badge variant={statusVariant(row.status)}>{STATUS_LABEL[row.status] ?? row.status}</Badge></TableCell>
                  <TableCell>
                    {row.ai_verification_enabled
                      ? <span className="inline-flex items-center gap-1 text-xs font-bold text-primary"><Sparkles size={13} /> 켜짐</span>
                      : <span className="text-xs text-muted-foreground">꺼짐</span>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(row.updated_at)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      {row.status === "PUBLISHED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: row.id, status: "PAUSED" })}
                        >
                          비공개
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={statusMutation.isPending}
                          onClick={() => statusMutation.mutate({ id: row.id, status: "PUBLISHED" })}
                        >
                          공개
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" aria-label="수정" onClick={() => openEditor(row)}>
                        <Pencil size={15} />
                      </Button>
                      {row.status === "PUBLISHED" && (
                        <Button size="icon" variant="ghost" aria-label="앱에서 보기" asChild>
                          <a href={`/quest/${row.source_content_id}`} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={15} />
                          </a>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <QuestEditorDialog
        open={editorOpen}
        quest={editing}
        stores={storesQuery.data ?? []}
        saving={saveMutation.isPending}
        onClose={() => setEditorOpen(false)}
        onSave={(input) => saveMutation.mutate(input)}
      />
    </div>
  );
}
