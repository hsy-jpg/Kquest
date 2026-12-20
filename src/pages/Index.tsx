import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Flame, Zap, HelpCircle, Clock, MapPin, ChevronRight, TrendingUp, Star, Sparkles, SlidersHorizontal, Navigation } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { quests, difficultyColor, localQuests, type Quest } from "@/data/quests";
import tigerMascot from "@/assets/tiger-mascot.webp";
import kquestLogo from "@/assets/kquest-logo.webp";
import PersonalizationOnboarding from "@/components/PersonalizationOnboarding";
import { ACTIVITIES, MOODS, PREFS_UPDATED_EVENT, REGIONS, loadPrefs, recommendedQuests, type Prefs } from "@/lib/personalization";
import { selectHomeForYouQuests } from "@/features/quests/homeForYou";
import { usePublishedQuests } from "@/features/quests/usePublishedQuests";
import { rankForYouQuests } from "@/features/quests/forYouRecommendations";
import { useQuestEventSignals } from "@/features/quests/useQuestEventSignals";
import { rankTrendingQuests } from "@/features/quests/trendingRecommendations";
import { useSeasonalClock } from "@/features/quests/useSeasonalTrending";
import { rankForTodayQuests } from "@/features/quests/forTodayRecommendations";
import { eventBadge, eventStatus, isTimeLimited, isUnavailableNow } from "@/features/quests/eventAvailability";
import { distanceKm, formatDistanceKm, useUserLocation } from "@/features/location/userLocation";
import LocationPermissionSheet from "@/components/LocationPermissionSheet";
import { useProfile } from "@/features/profile/useProfile";
import { levelFromXp } from "@/lib/leveling";
import { kstDaysBetween } from "@/lib/kstTime";
import { toast } from "sonner";

const FOR_TODAY_LIMIT = 5;
const LOCATION_SHEET_SEEN_KEY = "kquest.locationSheetSeen";

/**
 * Curated, dated events (checked against official sources) that are running
 * now, soonest-ending first, followed by ones opening within a week.
 */
function curatedEventsForToday(now: Date, position: { latitude: number; longitude: number } | null): Quest[] {
  const dated = quests.filter((quest) => quest.category === "Festival" && isTimeLimited(quest) && !isUnavailableNow(quest, now));
  const endOf = (quest: Quest) => new Date(quest.availability?.endAt ?? "9999-12-31").getTime();
  const kmTo = (quest: Quest) => position && quest.latitude != null && quest.longitude != null
    ? distanceKm(position, quest.latitude, quest.longitude)
    : Infinity;
  // Closest first when we know where the traveler is, otherwise the one ending soonest.
  const active = dated
    .filter((quest) => eventStatus(quest, now) === "active")
    .sort((a, b) => (position ? kmTo(a) - kmTo(b) : 0) || endOf(a) - endOf(b));
  const upcoming = dated
    .filter((quest) => eventStatus(quest, now) === "upcoming"
      && kstDaysBetween(now, new Date(quest.availability!.startAt!)) <= 7)
    .sort((a, b) => new Date(a.availability!.startAt!).getTime() - new Date(b.availability!.startAt!).getTime());
  return [...active, ...upcoming];
}

const labelFor = (list: readonly { id: string; emoji: string; label: string }[], id: string) => {
  const found = list.find((x) => x.id === id);
  return found ? `${found.emoji} ${found.label}` : id;
};

const Index = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [dailyRewardClaimed, setDailyRewardClaimed] = useState(false);
  const [prefs, setPrefs] = useState<Prefs | null>(() => loadPrefs());
  const [editingPrefs, setEditingPrefs] = useState(false);
  const [recentForYouIds, setRecentForYouIds] = useState<ReadonlySet<string>>(() => new Set());
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const userLocation = useUserLocation();
  const position = userLocation.position;
  const wantsNearby = prefs?.region === "near";
  const { data: profileData } = useProfile();
  const totalXp = profileData?.stats.totalXp ?? 0;
  const streak = profileData?.profile.currentStreak ?? 0;
  const level = levelFromXp(totalXp);
  const forYou = recommendedQuests(prefs, 6);
  const {
    data: publishedQuests,
    isLoading: publishedQuestsLoading,
    isError: publishedQuestsError,
  } = usePublishedQuests();
  const seasonalNow = useSeasonalClock();
  const trendingQuests = useMemo(
    () => rankTrendingQuests(publishedQuestsError ? [] : publishedQuests ?? [], 3, seasonalNow),
    [publishedQuests, publishedQuestsError, seasonalNow],
  );
  const { data: questEventSignals = [] } = useQuestEventSignals();
  const personalizedPublished = useMemo(
    () => prefs && publishedQuests ? rankForYouQuests(publishedQuests, prefs, questEventSignals, 6, new Date(), recentForYouIds, position) : publishedQuests,
    [prefs, publishedQuests, questEventSignals, recentForYouIds, position],
  );
  const displayedForYou = useMemo(
    () => selectHomeForYouQuests(
      personalizedPublished,
      forYou,
      publishedQuestsError,
      6,
      Boolean(prefs && prefs.region !== "korea" && prefs.region !== "near"),
    ),
    [personalizedPublished, forYou, publishedQuestsError, prefs],
  );
  // For Today = real events running today (Korea time): live festivals from the
  // TourAPI pipeline first, then curated events with official sources.
  const displayedForToday = useMemo<Quest[]>(() => {
    const now = new Date();
    const forYouIds = new Set(
      displayedForYou.flatMap((quest) => "databaseId" in quest ? [(quest as { databaseId: string }).databaseId] : []),
    );
    const live = !publishedQuestsError && publishedQuests?.length
      ? rankForTodayQuests(publishedQuests, questEventSignals, forYouIds, FOR_TODAY_LIMIT, now)
      : [];
    return [...live, ...curatedEventsForToday(now, position)].slice(0, FOR_TODAY_LIMIT);
  }, [publishedQuestsError, publishedQuests, displayedForYou, questEventSignals, position]);

  // Today's Quest: a live event if one is running, otherwise the top pick for this traveler.
  const todayQuest: Quest = useMemo(() => {
    const liveEvent = displayedForToday.find((quest) => eventStatus(quest) === "active");
    return liveEvent ?? displayedForYou[0] ?? localQuests[0] ?? quests[0];
  }, [displayedForToday, displayedForYou]);
  const todayIsEvent = eventStatus(todayQuest) === "active" && isTimeLimited(todayQuest);

  // "Near me": published quests sorted by real distance from the traveler.
  const nearbyQuests = useMemo(() => {
    if (!wantsNearby || !position) return [];
    const curated = quests.filter((quest) => quest.latitude != null && !isUnavailableNow(quest));
    return [...(publishedQuests ?? []), ...curated]
      .filter((quest) => quest.latitude != null && quest.longitude != null)
      .map((quest) => ({ quest, km: distanceKm(position, quest.latitude!, quest.longitude!) }))
      .filter(({ km }) => km <= 50)
      .sort((a, b) => a.km - b.km)
      .slice(0, 8);
  }, [wantsNearby, position, publishedQuests]);

  // Ask (with our own explanation first) once per session when the traveler chose "Near me".
  useEffect(() => {
    if (!wantsNearby || position) return;
    if (userLocation.status !== "prompt" && userLocation.status !== "unknown") return;
    try {
      if (sessionStorage.getItem(LOCATION_SHEET_SEEN_KEY)) return;
      sessionStorage.setItem(LOCATION_SHEET_SEEN_KEY, "1");
    } catch { /* private mode */ }
    setLocationSheetOpen(true);
  }, [wantsNearby, position, userLocation.status]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has("account-deleted")) return;
    toast.success("Your account and data were deleted.");
    navigate("/", { replace: true });
  }, [location.search, navigate]);

  useEffect(() => {
    if (location.hash !== "#for-you") return;
    requestAnimationFrame(() => document.getElementById("for-you")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [location.hash]);

  useEffect(() => {
    const handlePrefsUpdated = (event: Event) => {
      const nextPrefs = (event as CustomEvent<Prefs>).detail ?? loadPrefs();
      setPrefs(nextPrefs);
      setRecentForYouIds(new Set());
    };
    window.addEventListener(PREFS_UPDATED_EVENT, handlePrefsUpdated);
    return () => window.removeEventListener(PREFS_UPDATED_EVENT, handlePrefsUpdated);
  }, []);


  return (
    <div className="pb-4 space-y-5">
      {/* K-QUEST branded header */}
      <div className="px-5 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src={kquestLogo}
            alt="K-QUEST"
            className="h-20 w-auto object-contain drop-shadow-lg"
          />
        </div>
        <div className="flex items-center gap-2">
          {/* Static guide page in /public, so a full page load rather than a router link. */}
          <a
            href="/guide.html"
            aria-label="How to use K-Quest"
            title="How to use K-Quest"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-card border border-border text-muted-foreground shadow-sm"
          >
            <HelpCircle size={15} strokeWidth={2.5} />
          </a>
          <div className="flex items-center gap-1 rounded-full bg-card border border-border px-2 py-1 text-primary shadow-sm">
            <Flame size={14} strokeWidth={2.5} />
            <span className="text-xs font-extrabold" aria-label={`${streak} day streak`}>{streak}</span>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-card border border-border px-2 py-1 text-xp shadow-sm">
            <Zap size={14} strokeWidth={2.5} />
            <span className="text-xs font-extrabold" >{totalXp} XP</span>
          </div>
        </div>
      </div>

      {/* Tiger mascot greeting — gradient hero card */}
      <div className="mx-5 relative rounded-3xl p-5 overflow-hidden border border-white/70 shadow-[var(--shadow-soft)]"
        style={{ background: "linear-gradient(160deg, hsl(212 80% 88%), hsl(217 70% 78%))" }}>
        {/* Cloud pattern */}
        <svg aria-hidden className="absolute inset-0 w-full h-full opacity-25 text-white" viewBox="0 0 200 120" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="1">
          <path d="M10 30 q10 -14 24 -6 q10 -8 20 4 q8 10 -4 14 q-10 6 -18 -2 q-14 4 -22 -10z" />
          <path d="M130 20 q10 -12 22 -4 q12 -6 18 6 q6 10 -6 12 q-12 4 -18 -2 q-12 4 -16 -12z" />
          <path d="M40 90 q12 -14 26 -4 q10 -8 20 4 q8 10 -4 14 q-12 6 -22 -2 q-14 4 -20 -12z" />
        </svg>
        <div className="flex items-center gap-3 relative z-10">
          <div className="relative shrink-0">
            <div className="absolute inset-0 -m-4 rounded-full bg-white/50 blur-2xl animate-pulse" />
            {/* Floating sparkles around tiger */}
            <span className="absolute -top-1 -left-2 text-base animate-bounce-soft" style={{ animationDelay: "0.1s" }}>✨</span>
            <span className="absolute -top-2 right-2 text-sm animate-bounce-soft" style={{ animationDelay: "0.5s" }}>🌸</span>
            <span className="absolute bottom-2 -left-3 text-sm animate-bounce-soft" style={{ animationDelay: "0.8s" }}>⭐</span>
            <img
              src={tigerMascot}
              alt="K-Quest tiger mascot"
              className="relative w-36 h-36 object-contain drop-shadow-xl animate-tiger-wiggle origin-bottom"
              width={256}
              height={256}
            />
            <span className="absolute -bottom-1 right-1 text-[10px] font-extrabold bg-primary text-primary-foreground rounded-full px-2 py-0.5 shadow-md">
              Lv.{level.level}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-extrabold text-[hsl(var(--korean-deep))] uppercase tracking-widest">Hello, Explorer!</p>
            <p className="font-extrabold text-base leading-snug text-[hsl(var(--korean-deep))]">
              {prefs && prefs.region !== "near" && prefs.region !== "korea" ? `Let's discover ${labelFor(REGIONS, prefs.region).replace(/^\S+\s/, "")}` : "Let's discover Korea"} 🌸
            </p>
            <div className="mt-2 rounded-full bg-white/70 backdrop-blur p-1 pl-3 flex items-center gap-2">
              <span className="text-[10px] font-extrabold text-primary">XP</span>
              <div className="flex-1 h-2 rounded-full bg-white/80 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-[hsl(var(--korean-deep))]" style={{ width: `${level.progressPct}%` }} />
              </div>
              <span className="text-[10px] font-extrabold text-muted-foreground pr-2">{level.currentLevelXp}/{level.xpToNext}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Today's Quest - Image Card */}
      <div className="px-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold">Today's Quest</h2>
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-extrabold text-primary">
            {todayIsEvent ? `🎉 Live event${eventBadge(todayQuest) ? ` · ${eventBadge(todayQuest)}` : ""}` : prefs ? "✨ Picked for you" : "Local favorite"}
          </span>
        </div>
        <button
          onClick={() => navigate(`/quest/${todayQuest.id}`)}
          className="w-full text-left rounded-2xl overflow-hidden border border-border shadow-md transition-transform active:scale-[0.98]"
        >
          <div className="relative h-44">
            <img
              src={todayQuest.image}
              alt={todayQuest.title}
              className="w-full h-full object-cover"
              width={800}
              height={512}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-foreground/70 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-4">
              <p className="font-extrabold text-lg text-primary-foreground">{todayQuest.title}</p>
              <p className="text-xs text-primary-foreground/80 mt-0.5">{todayQuest.subtitle}</p>
              {todayQuest.hours && <p className="text-[11px] font-bold text-primary-foreground/90 mt-1">🕒 {todayQuest.hours}</p>}
            </div>
            <span className="absolute top-3 right-3 flex items-center gap-1 text-xp bg-card/90 backdrop-blur-sm text-xs font-bold px-2.5 py-1 rounded-full">
              <Zap size={13} /> {todayQuest.xp} XP
            </span>
          </div>
          <div className="p-4 bg-card">
            <div className="flex items-center gap-3 mb-3">
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${difficultyColor(todayQuest.difficulty)}`}>
                {todayQuest.difficulty}
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock size={12} /> {todayQuest.time}
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin size={12} /> {position && todayQuest.latitude != null && todayQuest.longitude != null
                  ? formatDistanceKm(distanceKm(position, todayQuest.latitude, todayQuest.longitude))
                  : todayQuest.location.split(",")[0]}
              </span>
            </div>
            <div className="rounded-xl bg-primary text-primary-foreground text-center py-3 font-bold text-sm">
              Start Quest
            </div>
          </div>
        </button>
      </div>

      {/* Near you — only when the traveler picked "Near me" */}
      {wantsNearby && (
        <div>
          <div className="flex items-center gap-2 mb-3 px-5">
            <Navigation size={18} className="text-primary" />
            <h2 className="text-lg font-bold">Near You</h2>
          </div>
          {position ? (
            nearbyQuests.length ? (
              <div className="flex gap-3 overflow-x-auto pb-2 px-5 scrollbar-hide">
                {nearbyQuests.map(({ quest: q, km }) => (
                  <button
                    key={`${"databaseId" in q ? "live" : "curated"}-${q.id}`}
                    onClick={() => navigate(`/quest/${q.id}`)}
                    className="min-w-[180px] max-w-[180px] rounded-2xl overflow-hidden border border-border shadow-sm text-left transition-transform active:scale-[0.97] shrink-0 bg-card"
                  >
                    <div className="h-24 relative">
                      <img src={q.image} alt={q.title} className="w-full h-full object-cover" loading="lazy" width={800} height={512} />
                      <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-card/95 px-2 py-0.5 text-[10px] font-extrabold text-primary shadow">
                        <Navigation size={10} /> {formatDistanceKm(km)}
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-bold leading-tight line-clamp-2">{q.title}</p>
                      {eventBadge(q) && <p className="mt-1 text-[10px] font-extrabold text-accent">{eventBadge(q)}</p>}
                    </div>
                  </button>
                ))}
              </div>
            ) : publishedQuestsLoading ? (
              <p className="px-5 py-2 text-xs text-muted-foreground">Finding quests around you…</p>
            ) : (
              <div className="mx-5 rounded-2xl border border-dashed border-border bg-card p-4 text-center">
                <p className="text-sm font-bold">No quests within 50 km yet</p>
                <p className="text-xs text-muted-foreground mt-1">Looks like you're not in Korea yet. Showing picks from all of Korea below.</p>
              </div>
            )
          ) : (
            <button
              onClick={() => setLocationSheetOpen(true)}
              className="mx-5 w-[calc(100%-2.5rem)] flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 text-left"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground"><MapPin size={20} /></span>
              <span className="flex-1">
                <span className="block text-sm font-extrabold">
                  {userLocation.status === "denied" ? "Location is off" : userLocation.status === "locating" ? "Finding you…" : "Turn on location"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {userLocation.status === "denied" ? "Tap to see how to turn it on, or pick a region." : "See quests sorted by distance from you."}
                </span>
              </span>
              <ChevronRight size={16} className="text-primary" />
            </button>
          )}
        </div>
      )}

      <LocationPermissionSheet
        open={locationSheetOpen}
        onOpenChange={setLocationSheetOpen}
        onChooseRegion={() => setEditingPrefs(true)}
      />

      {/* For You filter entry button */}
      <div className="px-5">
        <button
          onClick={() => setEditingPrefs(true)}
          className="w-full flex items-center gap-3 rounded-2xl border border-primary/40 bg-card p-4 shadow-sm transition-transform active:scale-[0.98]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles size={20} />
          </span>
          <span className="flex-1 text-left">
            <span className="block font-extrabold text-sm">For You</span>
            <span className="block text-xs text-muted-foreground">
              Set your mood, activity & region filters
            </span>
          </span>
          <SlidersHorizontal size={16} className="text-primary" />
        </button>
      </div>

      {/* For You — personalized recommendations */}
      <div id="for-you" className="scroll-mt-4">
        <div className="flex items-center justify-between mb-3 px-5">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-primary" />
            <h2 className="text-lg font-bold">For You ✨</h2>
          </div>
          <button
            onClick={() => setEditingPrefs(true)}
            className="flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-extrabold text-primary shadow-sm"
          >
            <SlidersHorizontal size={12} /> Edit
          </button>
        </div>


        {prefs ? (
          <>
            <div className="px-5 flex flex-wrap gap-1.5 mb-3">
              {prefs.moods.map((m) => (
                <span key={m} className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
                  {labelFor(MOODS, m)}
                </span>
              ))}
              {prefs.activities.map((a) => (
                <span key={a} className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
                  {labelFor(ACTIVITIES, a)}
                </span>
              ))}
              <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
                {labelFor(REGIONS, prefs.region)}
              </span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 px-5 scrollbar-hide">
              {publishedQuestsLoading ? (
                <p className="py-4 text-xs text-muted-foreground">Loading quests...</p>
              ) : displayedForYou.length ? displayedForYou.map((q) => (
                <button
                  key={q.id}
                  onClick={() => navigate(`/quest/${q.id}`)}
                  className="min-w-[200px] max-w-[200px] rounded-2xl overflow-hidden border border-primary/40 shadow-sm text-left transition-transform active:scale-[0.97] shrink-0 bg-card"
                >
                  <div className="h-28 relative">
                    <img
                      src={q.image}
                      alt={q.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      width={800}
                      height={512}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-foreground/55 to-transparent" />
                    <span className="absolute bottom-2 left-2 font-bold text-sm text-primary-foreground leading-tight">
                      {q.title}
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-[11px] text-muted-foreground line-clamp-1">{q.subtitle}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${difficultyColor(q.difficulty)}`}>
                        {q.difficulty}
                      </span>
                      <span className="flex items-center gap-0.5 text-xp text-xs font-bold">
                        <Zap size={12} /> {q.xp} XP
                      </span>
                    </div>
                  </div>
                </button>
              )) : (
                <p className="py-4 text-xs text-muted-foreground">No published quests match this region yet.</p>
              )}
              {publishedQuestsError && (
                <span className="sr-only" role="status">Live quests unavailable. Showing existing recommendations.</span>
              )}
            </div>
          </>
        ) : (
          <div className="mx-5 rounded-2xl border border-dashed border-primary/50 bg-card p-4 text-center">
            <p className="text-sm font-bold">Get quests picked for you</p>
            <p className="text-xs text-muted-foreground mt-1">Answer 3 quick questions</p>
            <Button className="mt-3 rounded-xl font-bold" onClick={() => setEditingPrefs(true)}>
              Personalize
            </Button>
          </div>
        )}
      </div>

      {editingPrefs && (
        <PersonalizationOnboarding
          initial={prefs}
          onClose={() => setEditingPrefs(false)}
          onDone={(p) => {
            setRecentForYouIds(new Set(displayedForYou.flatMap((quest) =>
              "databaseId" in quest ? [(quest as { databaseId: string }).databaseId] : [],
            )));
            setPrefs(p);
            setEditingPrefs(false);
          }}
        />
      )}


      {/* For Today ★ — featured limited-time / seasonal quests */}
      <div>
        <div className="flex items-center justify-between mb-3 px-5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-accent to-[hsl(var(--xp))] text-white shadow-md">
              <Star size={15} strokeWidth={2.8} fill="currentColor" />
              <span className="absolute inset-0 rounded-full bg-accent/40 animate-ping" />
            </span>
            <h2 className="text-lg font-bold">
              For Today <span className="text-accent">★</span>
            </h2>
          </div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-accent/90 bg-accent/15 px-2 py-1 rounded-full">
            Live today
          </span>
        </div>
        {displayedForToday.length === 0 && (
          <p className="mx-5 rounded-2xl border border-dashed border-border bg-card p-4 text-center text-xs text-muted-foreground">
            No special events today. Check back soon!
          </p>
        )}
        <div className="flex gap-3 overflow-x-auto pb-2 px-5 scrollbar-hide">
          {displayedForToday.map((q) => (
            <button
              key={`${"databaseId" in q ? "live" : "curated"}-${q.id}`}
              onClick={() => navigate(`/quest/${q.id}`)}
              className="relative min-w-[230px] max-w-[230px] rounded-2xl overflow-hidden border-2 border-accent/60 shadow-[0_8px_24px_-8px_hsl(var(--accent)/0.45)] text-left transition-transform active:scale-[0.97] shrink-0 bg-card"
            >
              {/* glowing star badge */}
              <span className="absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full bg-gradient-to-r from-accent to-[hsl(var(--xp))] text-white text-[10px] font-extrabold px-2 py-1 shadow-md">
                <Star size={11} strokeWidth={3} fill="currentColor" /> {eventBadge(q) ?? q.featuredTag ?? "Featured"}
              </span>
              <div className="h-32 relative">
                <img
                  src={q.image}
                  alt={q.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  width={800}
                  height={512}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-foreground/75 via-foreground/20 to-transparent" />
                <span className="absolute top-2 right-2 flex items-center gap-1 text-xp bg-card/90 backdrop-blur-sm text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  <Zap size={11} /> {q.xp} XP
                </span>
                <div className="absolute bottom-2 left-2 right-2">
                  <p className="font-extrabold text-sm text-primary-foreground leading-tight">
                    {q.title} <span className="text-accent">★</span>
                  </p>
                </div>
              </div>
              <div className="p-3">
                <p className="text-[11px] text-muted-foreground line-clamp-1">{q.subtitle}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <MapPin size={11} /> {q.location.split(",")[0]}
                  </span>
                  <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock size={11} /> {q.time}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Trending Quests */}
      <div>
        <div className="flex items-center justify-between mb-3 px-5">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-secondary" />
            <h2 className="text-lg font-bold">Trending Quests</h2>
          </div>
          <button onClick={() => navigate("/quests?view=trending#individual-quests")} className="flex items-center gap-0.5 text-xs font-bold text-primary">
            See all <ChevronRight size={14} />
          </button>
        </div>
        <p className="px-5 mb-3 text-xs text-muted-foreground">Seasonal picks for this month in Korea</p>
        <div className="flex gap-3 overflow-x-auto pb-2 px-5 scrollbar-hide">
          {!trendingQuests.length && <p role="status" className="py-5 text-sm text-muted-foreground">{publishedQuestsLoading ? "Finding seasonal quests…" : publishedQuestsError ? "Seasonal quests could not be loaded. Please try again." : "No verified seasonal quests are available right now. Check back soon."}</p>}
          {trendingQuests.map((q) => (
            <button
              key={q.id}
              onClick={() => navigate(`/quest/${q.questId}`)}
              className="min-w-[200px] max-w-[200px] rounded-2xl overflow-hidden border border-border shadow-sm text-left transition-transform active:scale-[0.97] shrink-0"
            >
              <div className="h-28 relative">
                <img
                  src={q.image}
                  alt={q.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  width={800}
                  height={512}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-foreground/50 to-transparent" />
                <span className="absolute bottom-2 left-2 font-bold text-sm text-primary-foreground leading-tight">
                  {q.title}
                </span>
              </div>
              <div className="p-3 bg-card">
                <p className="mb-1 text-[10px] font-bold text-primary">{q.trendingReason}</p>
                <p className="text-[11px] text-muted-foreground line-clamp-1">{q.subtitle}</p>
                <div className="flex items-center justify-between mt-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${difficultyColor(q.difficulty)}`}>
                    {q.difficulty}
                  </span>
                  <span className="flex items-center gap-0.5 text-xp text-xs font-bold">
                    <Zap size={12} /> {q.xp} XP
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Index;
