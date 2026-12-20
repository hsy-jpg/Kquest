import { Suspense, lazy, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import MobileLayout from "./components/MobileLayout";
import Index from "./pages/Index";
import Explore from "./pages/Explore";
import Quests from "./pages/Quests";
import Community from "./pages/Community";
import GroupChat from "./pages/GroupChat";
import JoinGroup from "./pages/JoinGroup";
import InviteFriends from "./pages/InviteFriends";
import Profile from "./pages/Profile";
import QuestDetail from "./pages/QuestDetail";
import QuestPlay from "./pages/QuestPlay";
import PhotoVerify from "./pages/PhotoVerify";
import QuestReview from "./pages/QuestReview";
import QuestRouteDetail from "./pages/QuestRouteDetail";
import PartnerStores from "./pages/PartnerStores";
import PartnerStoreDetail from "./pages/PartnerStoreDetail";
import GameZone from "./pages/GameZone";
import GamePlay from "./pages/GamePlay";
import Login from "./pages/Login";
import JournalEntryPage from "./pages/JournalEntry";
import PublicProfile from "./pages/PublicProfile";
import NotFound from "./pages/NotFound";
import TigerRoom from "./pages/TigerRoom";
import { LocationTerms, PrivacyPolicy, TermsOfService } from "./pages/Legal";
import Splash from "./components/Splash";
import PersonalizationGate from "./components/PersonalizationGate";
import { AuthProvider } from "./contexts/AuthContext";

// Staff-only pages are loaded on demand so travelers do not download the admin console.
const Admin = lazy(() => import("./pages/Admin"));
const StoreReport = lazy(() => import("./pages/StoreReport"));

const queryClient = new QueryClient();

/** Pages for operators and store owners, not travelers. */
function isStaffPath(pathname: string): boolean {
  return pathname.startsWith("/admin") || pathname.startsWith("/store-report/");
}

const App = () => {
  // The admin console and store-owner reports skip the splash and onboarding shown to travelers.
  const [showSplash, setShowSplash] = useState(() => !isStaffPath(window.location.pathname));
  return (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        {showSplash && <Splash onDone={() => setShowSplash(false)} />}
        <BrowserRouter>
          <PersonalizationGate ready={!showSplash} />
          <Routes>
            <Route path="/admin/*" element={<Suspense fallback={null}><Admin /></Suspense>} />
            <Route path="/store-report/:token" element={<Suspense fallback={null}><StoreReport /></Suspense>} />
            <Route path="*" element={<MobileLayout><AppRoutes /></MobileLayout>} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
  );
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    <Route path="/quests" element={<Quests />} />
    <Route path="/explore" element={<Explore />} />
    <Route path="/community" element={<Community />} />
    <Route path="/community/chat" element={<GroupChat />} />
    <Route path="/community/chat/:groupId" element={<GroupChat />} />
    <Route path="/community/groups" element={<JoinGroup />} />
    <Route path="/community/invite" element={<InviteFriends />} />
    <Route path="/profile" element={<Profile />} />
    <Route path="/tiger" element={<TigerRoom />} />
    <Route path="/login" element={<Login />} />
    <Route path="/privacy" element={<PrivacyPolicy />} />
    <Route path="/terms" element={<TermsOfService />} />
    <Route path="/location-terms" element={<LocationTerms />} />
    <Route path="/journal/:id" element={<JournalEntryPage />} />
    <Route path="/traveler/:userId" element={<PublicProfile />} />
    <Route path="/quest/:id" element={<QuestDetail />} />
    <Route path="/quest-route/:id" element={<QuestRouteDetail />} />
    <Route path="/stores" element={<PartnerStores />} />
    <Route path="/store/:id" element={<PartnerStoreDetail />} />
    <Route path="/games" element={<GameZone />} />
    <Route path="/games/:id" element={<GamePlay />} />
    <Route path="/quest/:id/play" element={<QuestPlay />} />
    <Route path="/quest/:id/verify" element={<PhotoVerify />} />
    <Route path="/quest/:id/review" element={<QuestReview />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

export default App;
