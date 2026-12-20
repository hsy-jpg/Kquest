import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BarChart3, Camera, Flag, ListChecks, ShieldAlert, Store, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAiProofs, fetchIsAdmin } from "@/features/admin/adminApi";
import ProofReviewTab from "@/features/admin/ProofReviewTab";
import QuestsTab from "@/features/admin/QuestsTab";
import StatsTab from "@/features/admin/StatsTab";
import StoreReportTab from "@/features/admin/StoreReportTab";
import StoresTab from "@/features/admin/StoresTab";
import ReportsTab from "@/features/admin/ReportsTab";

function Notice({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="mx-auto mt-24 max-w-md rounded-2xl border border-border bg-card p-6 text-center">
      <ShieldAlert className="mx-auto mb-3 text-muted-foreground" size={32} />
      <p className="font-bold">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const Admin = () => {
  const { user, isAnonymous, loading, signOut } = useAuth();
  const signedIn = Boolean(user) && !isAnonymous;
  const adminQuery = useQuery({
    queryKey: ["admin", "is-admin", user?.id],
    queryFn: fetchIsAdmin,
    enabled: signedIn,
    retry: false,
  });
  const reviewCountQuery = useQuery({
    queryKey: ["admin", "ai-proofs", "NEEDS_REVIEW"],
    queryFn: () => fetchAiProofs("NEEDS_REVIEW"),
    enabled: adminQuery.data === true,
  });
  const reviewCount = reviewCountQuery.data?.length ?? 0;

  if (loading || (signedIn && adminQuery.isLoading)) {
    return <p className="p-10 text-center text-sm text-muted-foreground">권한 확인 중...</p>;
  }

  if (!signedIn) {
    return (
      <Notice
        title="관리자 로그인이 필요합니다"
        body="관리자로 등록된 이메일 계정으로 로그인하세요."
        action={<Button asChild><Link to="/login?next=/admin">로그인</Link></Button>}
      />
    );
  }

  if (adminQuery.error) {
    return <Notice title="권한을 확인하지 못했습니다" body={(adminQuery.error as Error).message} />;
  }

  if (!adminQuery.data) {
    return (
      <Notice
        title="관리자 권한이 없습니다"
        body={`${user?.email ?? "이 계정"}은(는) 관리자로 등록되어 있지 않습니다. 운영자에게 admin_users 등록을 요청하세요.`}
        action={<Button variant="outline" onClick={() => void signOut()}>다른 계정으로 로그인</Button>}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-muted/30">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3">
          <p className="text-lg font-extrabold">K-Quest 관리자</p>
          <span className="text-xs text-muted-foreground">{user?.email}</span>
          <Button variant="ghost" size="sm" className="ml-auto" asChild>
            <Link to="/">앱으로 돌아가기</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-6">
        <Tabs defaultValue="quests">
          <TabsList className="mb-4 flex h-auto flex-wrap justify-start">
            <TabsTrigger value="quests" className="gap-1.5"><ListChecks size={15} /> 퀘스트 관리</TabsTrigger>
            <TabsTrigger value="review" className="gap-1.5">
              <Camera size={15} /> AI 판정 검토
              {reviewCount > 0 && (
                <span className="rounded-full bg-destructive px-1.5 text-[11px] font-bold leading-5 text-destructive-foreground">{reviewCount}</span>
              )}
            </TabsTrigger>
            <TabsTrigger value="stats" className="gap-1.5"><BarChart3 size={15} /> 퀘스트 통계</TabsTrigger>
            <TabsTrigger value="report" className="gap-1.5"><FileSpreadsheet size={15} /> 매장 리포트</TabsTrigger>
            <TabsTrigger value="stores" className="gap-1.5"><Store size={15} /> 매장 관리</TabsTrigger>
            <TabsTrigger value="reports" className="gap-1.5"><Flag size={15} /> 신고</TabsTrigger>
          </TabsList>
          <TabsContent value="quests"><QuestsTab /></TabsContent>
          <TabsContent value="review"><ProofReviewTab /></TabsContent>
          <TabsContent value="stats"><StatsTab /></TabsContent>
          <TabsContent value="report"><StoreReportTab /></TabsContent>
          <TabsContent value="stores"><StoresTab /></TabsContent>
          <TabsContent value="reports"><ReportsTab /></TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Admin;
