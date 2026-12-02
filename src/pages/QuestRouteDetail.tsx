import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, Clock3, Flag, Play, Route, Trophy, Zap } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getQuestRoute, getRouteQuests, type QuestRoute } from "@/data/questRoutes";
import SaveRouteButton from "@/components/SaveRouteButton";
import { fetchProfileData } from "@/features/profile/profileStats";
import { profileQueryKey } from "@/features/profile/useProfile";
import { completedCatalogueQuestIds, summarizeRoute, useRouteRecord } from "@/features/routes/routeProgress";
import tigerCheer from "@/assets/tiger-cheer.png";

const RouteCompleteCelebration = ({ route, onClose, onMore }: { route: QuestRoute; onClose: () => void; onMore: () => void }) => (
  <div role="dialog" aria-modal="true" aria-labelledby="route-complete-title" className="fixed inset-0 z-[60] mx-auto flex max-w-md flex-col items-center justify-center overflow-hidden bg-[hsl(var(--korean-deep))] px-6 text-center text-white animate-fade-in">
    <div aria-hidden className="absolute left-7 top-20 text-3xl animate-bounce">⭐</div>
    <div aria-hidden className="absolute right-8 top-36 text-3xl animate-bounce [animation-delay:150ms]">{route.emoji}</div>
    <div aria-hidden className="absolute bottom-10 left-10 text-3xl animate-bounce [animation-delay:300ms]">🎉</div>
    <img src={tigerCheer} alt="" className="h-44 w-44 object-contain drop-shadow-2xl" />
    <p className="mt-2 text-xs font-black uppercase tracking-[0.24em] text-[hsl(var(--xp))]">Route complete</p>
    <h1 id="route-complete-title" className="mt-2 text-3xl font-black leading-tight">{route.title}</h1>
    <div className="mt-6 w-full rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
      <Trophy className="mx-auto text-[hsl(var(--xp))]" size={38} />
      <p className="mt-2 text-xs font-black uppercase tracking-widest text-white/60">Reward unlocked</p>
      <p className="mt-1 text-xl font-black">🏆 {route.reward}</p>
      <p className="mt-2 text-xs text-white/65">All {route.questIds.length} Quests done. That's a real Korean day.</p>
    </div>
    <div className="mt-6 flex w-full gap-3">
      <Button variant="outline" className="flex-1 border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white" onClick={onClose}>View Route</Button>
      <Button className="flex-1 bg-[hsl(var(--xp))] font-black text-[hsl(var(--xp-foreground))] hover:bg-[hsl(var(--xp))]/90" onClick={onMore}>More Routes</Button>
    </div>
  </div>
);

const QuestRouteDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const route = getQuestRoute(id);
  const { record, start, markCompleted, markCelebrated } = useRouteRecord(route?.id);
  const started = Boolean(record);
  // Completion comes from the traveler's verified Quests; only load it once they start the route.
  const { data: profile, isLoading: progressLoading } = useQuery({
    queryKey: profileQueryKey,
    queryFn: fetchProfileData,
    staleTime: 30 * 1000,
    enabled: started,
  });
  const completedIds = completedCatalogueQuestIds(profile?.completedQuests ?? []);
  const summary = summarizeRoute(route?.questIds ?? [], completedIds);

  useEffect(() => {
    if (started && summary.complete) markCompleted();
  }, [started, summary.complete, markCompleted]);

  if (!route) {
    return <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center"><Route className="mb-3 text-muted-foreground" size={38} /><h1 className="text-xl font-extrabold">Route not found</h1><Button variant="ghost" className="mt-4" onClick={() => navigate("/quests")}>Back to Quests</Button></div>;
  }

  const routeQuests = getRouteQuests(route);
  const nextQuest = summary.nextIndex !== null ? routeQuests[summary.nextIndex] : null;
  const showCelebration = started && summary.complete && !record?.celebratedAt;

  const handleCta = () => {
    if (!started) start();
    const target = nextQuest ?? routeQuests[0];
    if (target) navigate(`/quest/${target.id}`);
  };

  return (
    <div className="min-h-full pb-8">
      {showCelebration && (
        <RouteCompleteCelebration
          route={route}
          onClose={markCelebrated}
          onMore={() => { markCelebrated(); navigate("/quests"); }}
        />
      )}
      <header className="relative h-72 overflow-hidden">
        <img src={route.coverImage} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[hsl(var(--korean-deep))] via-[hsl(var(--korean-deep)/0.72)] to-black/15" />
        <button onClick={() => navigate(-1)} className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-white/90 px-3 py-2 text-sm font-extrabold text-foreground shadow-sm"><ArrowLeft size={16} /> Back</button>
        <SaveRouteButton route={route} className="absolute right-4 top-4" />
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <div className="mb-2 flex flex-wrap gap-2"><span className="rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold backdrop-blur-sm">{route.theme}</span><span className="rounded-full bg-[hsl(var(--xp))] px-3 py-1 text-xs font-extrabold text-[hsl(var(--xp-foreground))]">{route.duration}</span></div>
          <h1 className="text-2xl font-black leading-tight">{route.emoji} {route.title}</h1>
          <p className="mt-1 text-sm font-bold text-white/85">{route.subtitle}</p>
          <div className="mt-3 flex items-center gap-4 text-xs font-bold text-white/80"><span className="flex items-center gap-1"><Flag size={14} /> {routeQuests.length} Missions</span><span className="flex items-center gap-1"><Clock3 size={14} /> {route.estimatedTime}</span></div>
        </div>
      </header>
      <main className="px-5 py-6">
        {started && (
          <section aria-label="Route progress" className={`mb-5 rounded-2xl border p-4 shadow-sm ${summary.complete ? "border-success/30 bg-success/5" : "border-primary/20 bg-card"}`}>
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className={summary.complete ? "text-success" : "text-primary"}>
                {summary.complete ? "🏆 Route complete!" : "Your journey"}
              </span>
              <span className="text-muted-foreground">
                {progressLoading ? "Checking progress…" : `${summary.done} / ${summary.total} Quests`}
              </span>
            </div>
            <Progress
              value={summary.percent}
              aria-label={`Route progress ${summary.percent}%`}
              className="mt-2 h-2.5 rounded-full bg-muted [&>div]:rounded-full [&>div]:bg-success"
            />
            {!summary.complete && nextQuest && !progressLoading && (
              <p className="mt-2 text-xs text-muted-foreground">Next up: <span className="font-bold text-foreground">{nextQuest.title}</span></p>
            )}
          </section>
        )}

        <p className="text-sm leading-relaxed text-muted-foreground">{route.description}</p>
        <div className="mt-6 flex items-center justify-between"><div><p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-primary">Mission path</p><h2 className="mt-1 text-lg font-black">Start to route complete</h2></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-extrabold text-primary">{route.region}</span></div>
        <div className="mt-5">
          <div className="mb-2 ml-3 flex items-center gap-2 text-xs font-black uppercase tracking-widest text-primary"><span className="h-3 w-3 rounded-full bg-primary ring-4 ring-primary/15" /> Start</div>
          {routeQuests.map((quest, index) => {
            const status = started ? summary.statuses[index] : "upcoming";
            const done = status === "done";
            const next = status === "next";
            return (
              <div key={quest.id} className="relative flex gap-4">
                {index < routeQuests.length - 1 && <div className={`absolute bottom-0 left-[17px] top-9 w-0.5 ${done ? "bg-success/60" : "bg-gradient-to-b from-primary/55 to-primary/15"}`} />}
                <div
                  aria-label={done ? "Done" : next ? "Next" : `Step ${index + 1}`}
                  className={`relative z-10 mt-5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black shadow-sm ${
                    done ? "border-success bg-success text-success-foreground" : next ? "border-primary bg-primary text-primary-foreground ring-4 ring-primary/20" : "border-primary bg-background text-primary"
                  }`}
                >
                  {done ? <Check size={16} strokeWidth={3} /> : index + 1}
                </div>
                <article className={`mb-4 flex-1 rounded-2xl border p-4 shadow-sm ${done ? "border-success/25 bg-success/5" : next ? "border-primary bg-card ring-2 ring-primary/10" : "border-border bg-card"}`}>
                  {next && <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-primary">Up next</p>}
                  <div className="flex gap-3"><img src={quest.image} alt="" className={`h-16 w-16 shrink-0 rounded-xl object-cover ${done ? "opacity-70" : ""}`} loading="lazy" /><div className="min-w-0"><p className="font-extrabold leading-tight">{quest.title}</p><p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{quest.subtitle}</p></div></div>
                  <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-3">
                    <div className="flex items-center gap-3 text-[11px] font-bold text-muted-foreground"><span className="flex items-center gap-1"><Clock3 size={12} /> {quest.time}</span><span className="flex items-center gap-1 text-xp"><Zap size={12} /> {quest.xp} XP</span></div>
                    {done
                      ? <span className="flex items-center gap-1 text-xs font-extrabold text-success"><Check size={13} /> Completed</span>
                      : <Button size="sm" variant="ghost" className="h-8 rounded-lg px-2 text-xs font-extrabold text-primary" onClick={() => navigate(`/quest/${quest.id}`)}>View Quest <ArrowRight size={13} /></Button>}
                  </div>
                </article>
              </div>
            );
          })}
          <div className={`ml-3 mt-1 flex items-center gap-2 text-xs font-black uppercase tracking-widest ${started && summary.complete ? "text-success" : "text-primary"}`}><span className={`h-3 w-3 rounded-full ring-4 ${started && summary.complete ? "bg-success ring-success/20" : "bg-primary ring-primary/15"}`} /> Route complete</div>
        </div>
        <section className="mt-6 overflow-hidden rounded-2xl bg-[hsl(var(--korean-deep))] p-5 text-white shadow-lg"><div className="flex items-start gap-3"><div className="rounded-xl bg-[hsl(var(--xp))] p-2.5 text-[hsl(var(--xp-foreground))]"><Trophy size={22} /></div><div><p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/60">{started && summary.complete ? "Reward unlocked" : "Completion reward"}</p><p className="mt-1 font-black">{route.reward}</p><p className="mt-1 text-xs text-white/65">{started && summary.complete ? "You finished every Quest in this route. 🎉" : "Complete every Quest in this route to finish the journey."}</p></div></div></section>
      </main>

      {!(started && summary.complete) && (
        <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-10 px-5">
          <Button className="h-14 w-full rounded-2xl text-base font-black shadow-lg" onClick={handleCta} disabled={started && progressLoading}>
            {!started
              ? <><Play size={18} /> Start This Route</>
              : <><span className="truncate">Continue: {nextQuest?.title ?? "Next Quest"}</span> <ArrowRight size={18} className="shrink-0" /></>}
          </Button>
        </div>
      )}
    </div>
  );
};

export default QuestRouteDetail;
