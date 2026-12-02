import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Link2Off, RefreshCw } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { setStoreReportLink, storeReportUrl, type StoreRow } from "./adminApi";
import { formatDateTime } from "./tableUtils";

interface Props {
  store: StoreRow | null;
  onClose: () => void;
}

export default function StoreReportLinkDialog({ store, onClose }: Props) {
  const queryClient = useQueryClient();
  const token = store?.report_token ?? null;
  const url = token ? storeReportUrl(token) : "";

  const linkMutation = useMutation({
    mutationFn: (enabled: boolean) => setStoreReportLink(store!.id, enabled),
    onSuccess: (newToken) => {
      if (!newToken) toast.success("리포트 링크를 껐습니다.");
      else if (token) toast.success("새 리포트 링크로 바꿨습니다. 이전 링크는 더 이상 열리지 않습니다.");
      else toast.success("리포트 링크를 만들었습니다.");
      void queryClient.invalidateQueries({ queryKey: ["admin", "stores"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "처리에 실패했습니다."),
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("링크를 복사했습니다.");
    } catch {
      toast.error("복사하지 못했습니다. 링크를 직접 선택해 복사하세요.");
    }
  };

  return (
    <Dialog open={Boolean(store)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>&lsquo;{store?.name}&rsquo; 점주용 리포트 링크</DialogTitle>
          <DialogDescription>
            링크를 받은 사람은 로그인 없이 이 매장에 연결된 퀘스트의 조회·클릭·시작·인증 완료 수와 주간 추이를 볼 수 있습니다.
            연락처·메모와 다른 매장 정보는 보이지 않습니다.
          </DialogDescription>
        </DialogHeader>

        {token ? (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input value={url} readOnly onFocus={(event) => event.currentTarget.select()} aria-label="리포트 링크" />
              <Button variant="outline" size="icon" onClick={() => void copy()} aria-label="링크 복사"><Copy size={16} /></Button>
              <Button variant="outline" size="icon" asChild aria-label="새 창에서 열기">
                <a href={url} target="_blank" rel="noreferrer"><ExternalLink size={16} /></a>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">만든 시각 {formatDateTime(store?.report_token_created_at)}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="gap-1" disabled={linkMutation.isPending} onClick={() => linkMutation.mutate(true)}>
                <RefreshCw size={15} /> 새 링크로 바꾸기
              </Button>
              <Button variant="ghost" className="gap-1 text-destructive" disabled={linkMutation.isPending} onClick={() => linkMutation.mutate(false)}>
                <Link2Off size={15} /> 링크 끄기
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">링크가 다른 사람에게 퍼졌다면 &lsquo;새 링크로 바꾸기&rsquo;를 누르세요. 이전 링크는 바로 막힙니다.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">아직 링크가 없습니다.</p>
            <Button disabled={linkMutation.isPending || !store} onClick={() => linkMutation.mutate(true)}>리포트 링크 만들기</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
