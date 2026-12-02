import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Zap, Camera, Check, Clock3, MapPin, Navigation, RotateCcw, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { quests } from "@/data/quests";
import { usePublishedQuest } from "@/features/quests/usePublishedQuests";
import { startQuest } from "@/features/quests/questCompletion";
import { formatElapsed, isCheckableStep, summarizeProgress, useQuestProgress } from "@/features/quests/questProgress";
import { getMockQuestMapUrls } from "@/lib/questMapSearch";

const distanceKm = (from: GeolocationCoordinates, lat: number, lng: number) => {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat - from.latitude);
  const dLng = toRad(lng - from.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.latitude)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatDistance = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m away` : `${km.toFixed(1)} km away`);

const QuestPlay = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const mockQuest = quests.find((q) => q.id === Number(id));
  const { data: publishedQuest, isLoading } = usePublishedQuest(id);
  const quest = publishedQuest ?? mockQuest;
  const { progress, toggleStep, reset } = useQuestProgress(quest ? id : undefined);
  const [now, setNow] = useState(() => Date.now());
  const [distance, setDistance] = useState<{ status: "idle" | "loading" | "error"; text?: string }>({ status: "idle" });

  useEffect(() => {
    if (!publishedQuest) return;
    void startQuest(publishedQuest.databaseId).catch((error) => {
      console.error("Could not mark Quest as started.", error);
    });
  }, [publishedQuest]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (isLoading && !mockQuest) {
    return <div className="flex items-center justify-center h-full p-8 text-sm text-muted-foreground">Loading quest...</div>;
  }

  if (!quest) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <p className="text-4xl mb-3">😕</p>
        <p className="font-bold">Quest not found</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/")}>Go Home</Button>
      </div>
    );
  }

  const completedIds = progress?.completedStepIds ?? [];
  const summary = summarizeProgress(quest.steps, completedIds);
  const needsPhoto = publishedQuest ? publishedQuest.proofType === "PHOTO" : true;
  const hasCoords = publishedQuest?.latitude != null && publishedQuest?.longitude != null;
  const mockMapUrls = mockQuest ? getMockQuestMapUrls(mockQuest) : null;
  const fallbackQuery = encodeURIComponent(`${quest.title} ${quest.location}`);
  const googleMapUrl = publishedQuest?.experienceDetails.googleMapUrl
    ?? mockMapUrls?.google
    ?? `https://www.google.com/maps/search/?api=1&query=${fallbackQuery}`;
  const kakaoMapUrl = publishedQuest?.experienceDetails.kakaoMapUrl
    ?? mockMapUrls?.kakao
    ?? `https://map.kakao.com/link/search/${fallbackQuery}`;
  const address = publishedQuest?.experienceDetails.address ?? quest.location;

  const checkDistance = () => {
    if (!hasCoords || !navigator.geolocation) {
      setDistance({ status: "error", text: "Location is not available on this device." });
      return;
    }
    setDistance({ status: "loading" });
    navigator.geolocation.getCurrentPosition(
      (position) => setDistance({ status: "idle", text: formatDistance(distanceKm(position.coords, publishedQuest!.latitude!, publishedQuest!.longitude!)) }),
      () => setDistance({ status: "error", text: "Allow location access to see how far you are." }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  return (
    <div className="flex flex-col min-h-full">
      {/* Header with image */}
      <div className="relative">
        <img
          src={quest.image}
          alt={quest.title}
          className="w-full h-40 object-cover"
          width={800}
          height={512}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent" />
        <button
          onClick={() => navigate(`/quest/${quest.id}`)}
          className="absolute top-4 left-4 flex items-center gap-1 text-sm font-bold text-primary-foreground bg-foreground/30 backdrop-blur-sm px-3 py-1.5 rounded-full active:opacity-70"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
          <p className="font-extrabold text-primary-foreground text-lg leading-tight">{quest.title}</p>
          <span className="flex shrink-0 items-center gap-1 text-xp bg-card/90 backdrop-blur-sm text-xs font-bold px-2.5 py-1 rounded-full">
            <Zap size={13} /> {quest.xp} XP
          </span>
        </div>
      </div>

      {/* Progress */}
      <div className="px-5 pt-4 pb-2">
        <div className="flex items-center justify-between text-xs font-bold">
          <span className="text-muted-foreground">
            {summary.done} of {summary.total} steps
          </span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <Clock3 size={12} /> {progress ? formatElapsed(now - progress.startedAt) : "Just started"} · est. {quest.time}
          </span>
        </div>
        <Progress
          value={summary.percent}
          aria-label={`Quest progress ${summary.percent}%`}
          className="mt-2 h-2.5 rounded-full bg-muted [&>div]:bg-success [&>div]:rounded-full"
        />
      </div>

      <div className="flex-1 px-5 py-4 space-y-4">
        {/* Mission */}
        <section className="rounded-2xl bg-primary/5 border border-primary/15 p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">🎯 Your mission</p>
          <p className="mt-1.5 text-sm font-bold leading-relaxed">{quest.mission}</p>
        </section>

        {/* Steps */}
        <section aria-label="Quest steps" className="space-y-2.5">
          {quest.steps.map((step, index) => {
            const checkable = isCheckableStep(step);
            const done = completedIds.includes(step.id);
            const current = step.id === summary.currentStepId;
            const proofStep = !checkable;
            return (
              <div
                key={step.id}
                className={`flex gap-3 rounded-2xl border p-3.5 transition-colors ${
                  done
                    ? "border-success/30 bg-success/5"
                    : current
                      ? "border-primary bg-card shadow-sm ring-2 ring-primary/15"
                      : proofStep && summary.readyForProof
                        ? "border-primary bg-card shadow-sm ring-2 ring-primary/15"
                        : "border-border bg-card"
                }`}
              >
                {checkable ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`Mark "${step.title}" as ${done ? "not done" : "done"}`}
                    onClick={() => toggleStep(step.id)}
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black transition-colors active:scale-90 ${
                      done ? "border-success bg-success text-success-foreground" : current ? "border-primary text-primary" : "border-border text-muted-foreground"
                    }`}
                  >
                    {done ? <Check size={15} strokeWidth={3} /> : index + 1}
                  </button>
                ) : (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-primary/50 text-primary">
                    <Camera size={13} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-extrabold ${done ? "text-muted-foreground line-through decoration-2" : ""}`}>
                    <span aria-hidden className="mr-1">{step.emoji}</span>{step.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{step.description}</p>
                  {current && (
                    <Button size="sm" className="mt-2.5 h-8 rounded-lg px-3 text-xs font-extrabold" onClick={() => toggleStep(step.id)}>
                      <Check size={14} /> Done, next step
                    </Button>
                  )}
                  {proofStep && (
                    <p className="mt-1.5 text-[11px] font-bold text-primary">Completed when you upload your photo</p>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Getting there */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground"><MapPin size={14} /> Getting there</p>
          <p className="mt-1 text-sm font-bold">{address}</p>
          {hasCoords && (
            <div className="mt-2 flex items-center gap-2 text-xs">
              {distance.text && <span className={distance.status === "error" ? "text-destructive font-bold" : "font-extrabold text-primary"}>{distance.text}</span>}
              {(!distance.text || distance.status === "error") && (
                <button
                  type="button"
                  onClick={checkDistance}
                  disabled={distance.status === "loading"}
                  className="flex items-center gap-1 font-bold text-muted-foreground underline-offset-2 hover:underline disabled:opacity-60"
                >
                  <LocateFixed size={13} /> {distance.status === "loading" ? "Checking…" : "How far am I?"}
                </button>
              )}
            </div>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={googleMapUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2.5 text-xs font-bold text-primary-foreground">
              <Navigation size={13} /> Google Maps
            </a>
            <a href={kakaoMapUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2.5 text-xs font-bold text-foreground">
              <Navigation size={13} /> Kakao Map
            </a>
          </div>
        </section>

        {summary.done > 0 && (
          <button
            type="button"
            onClick={reset}
            className="mx-auto flex items-center gap-1 text-xs font-bold text-muted-foreground"
          >
            <RotateCcw size={12} /> Start steps over
          </button>
        )}
      </div>

      {/* CTA */}
      <div className="sticky bottom-0 bg-background/90 backdrop-blur-md border-t border-border px-5 py-4">
        {!summary.readyForProof && (
          <p className="mb-2 text-center text-[11px] font-bold text-muted-foreground">
            Finish the steps above first — or upload now if you're already done.
          </p>
        )}
        <Button
          variant={summary.readyForProof ? "default" : "outline"}
          className="w-full rounded-xl font-extrabold h-14 text-base shadow-lg gap-2"
          onClick={() => navigate(`/quest/${quest.id}/verify`)}
        >
          <Camera size={20} />
          {needsPhoto ? "Upload Photo to Complete Mission" : "Complete Mission"}
        </Button>
      </div>
    </div>
  );
};

export default QuestPlay;
