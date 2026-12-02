import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lock, Sparkles, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import TigerAvatar from "@/components/TigerAvatar";
import { slotLabels, type ItemSlot } from "@/data/items";
import { useAuth } from "@/contexts/AuthContext";
import { useWardrobe } from "@/lib/wardrobe";
import type { TigerPose } from "@/lib/tigerPoses";
import { buildCatalog, collectionProgress, type CatalogItem } from "@/features/tiger/itemCatalog";

const SLOTS: ItemSlot[] = ["hat", "glasses", "accessory", "backpack", "outfit"];
const POSES: { pose: TigerPose; label: string; emoji: string }[] = [
  { pose: "wardrobe", label: "Stand", emoji: "🧍" },
  { pose: "wave", label: "Wave", emoji: "👋" },
  { pose: "camera", label: "Camera", emoji: "📸" },
  { pose: "map", label: "Map", emoji: "🗺️" },
  { pose: "cup", label: "Coffee", emoji: "☕" },
  { pose: "cheer", label: "Cheer", emoji: "🙌" },
];

type Filter = "all" | "owned" | ItemSlot;

const ItemArt = ({ entry, size }: { entry: CatalogItem; size: "sm" | "lg" }) => {
  const box = size === "lg" ? "h-28 w-28" : "h-14 w-14";
  const emojiSize = size === "lg" ? "text-6xl" : "text-3xl";
  if (entry.art) {
    return (
      <img
        src={entry.art}
        alt=""
        className={`${box} object-contain transition ${entry.owned ? "" : "brightness-0 opacity-20"}`}
        loading="lazy"
      />
    );
  }
  return <span className={`${emojiSize} leading-none ${entry.owned ? "" : "grayscale opacity-25"}`}>{entry.item.emoji}</span>;
};

const TigerRoom = () => {
  const navigate = useNavigate();
  const { isAnonymous } = useAuth();
  const { unlocked, equipped, equippedItems, equip, unequip } = useWardrobe();
  const [pose, setPose] = useState<TigerPose>("wardrobe");
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const catalog = useMemo(
    () => (isAnonymous ? buildCatalog([], {}) : buildCatalog(unlocked, equipped)),
    [unlocked, equipped, isAnonymous],
  );
  const progress = collectionProgress(catalog);
  const visible = catalog.filter((entry) =>
    filter === "all" ? true : filter === "owned" ? entry.owned : entry.item.slot === filter,
  );
  const selected = catalog.find((entry) => entry.item.id === selectedId) ?? null;
  const wearing = isAnonymous ? [] : equippedItems;

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "owned", label: `Mine (${progress.owned})` },
    ...SLOTS.filter((slot) => catalog.some((entry) => entry.item.slot === slot)).map((slot) => ({ value: slot as Filter, label: slotLabels[slot] })),
  ];

  return (
    <div className="min-h-full pb-8">
      {/* Stage */}
      <section className="relative overflow-hidden px-5 pb-5 pt-5" style={{ background: "var(--gradient-blossom)" }}>
        <div className="flex items-center justify-between">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 rounded-full bg-white/80 px-3 py-2 text-sm font-extrabold text-foreground shadow-sm backdrop-blur-sm">
            <ArrowLeft size={16} /> Back
          </button>
          <span className="rounded-full bg-white/80 px-3 py-1.5 text-xs font-extrabold text-primary shadow-sm">
            {progress.owned}/{progress.total} collected
          </span>
        </div>
        <div className="mt-2 text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-primary">Tiger Room</p>
          <h1 className="text-2xl font-black">K-Explorer Tiger</h1>
        </div>
        <div className="mx-auto mt-2 flex h-72 w-72 items-center justify-center">
          <TigerAvatar items={wearing} size={288} pose={pose} animated equipEffect />
        </div>
        <div role="radiogroup" aria-label="Tiger pose" className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {POSES.map((option) => (
            <button
              key={option.pose}
              type="button"
              role="radio"
              aria-checked={pose === option.pose}
              onClick={() => setPose(option.pose)}
              className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                pose === option.pose ? "bg-primary text-primary-foreground" : "bg-white/80 text-foreground"
              }`}
            >
              <span aria-hidden>{option.emoji}</span> {option.label}
            </button>
          ))}
        </div>
      </section>

      <main className="px-5">
        {isAnonymous && (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-primary/20 bg-card p-4 shadow-sm">
            <Lock size={20} className="shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Log in to dress up your tiger</p>
              <p className="text-xs text-muted-foreground">Items you earn from Quests are saved to your account.</p>
            </div>
            <Button size="sm" className="h-8 shrink-0 rounded-lg text-xs" onClick={() => navigate("/login")}>Log In</Button>
          </div>
        )}

        {/* Wearing now */}
        <section className="mt-4" aria-label="Wearing now">
          <div className="grid grid-cols-5 gap-2">
            {SLOTS.map((slot) => {
              const entry = catalog.find((candidate) => candidate.item.id === equipped[slot]);
              const isWorn = Boolean(entry) && !isAnonymous;
              return (
                <div key={slot} className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => isWorn && unequip(slot)}
                    disabled={!isWorn}
                    aria-label={isWorn ? `Take off ${entry!.item.name}` : `${slotLabels[slot]}: empty`}
                    className={`relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 transition ${
                      isWorn ? "border-primary bg-primary/10" : "border-dashed border-border bg-muted/40"
                    }`}
                  >
                    {isWorn ? <ItemArt entry={entry!} size="sm" /> : <span className="text-muted-foreground">·</span>}
                    {isWorn && (
                      <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground">
                        <X size={10} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                  <span className="text-[10px] font-semibold text-muted-foreground">{slotLabels[slot]}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Collection */}
        <section className="mt-6" aria-label="Item collection">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">Collection</p>
              <h2 className="mt-0.5 text-lg font-black">Item Book</h2>
            </div>
            <span className="text-xs font-bold text-muted-foreground">{progress.percent}% complete</span>
          </div>
          <Progress value={progress.percent} aria-label={`Collection ${progress.percent}% complete`} className="mt-2 h-2 rounded-full bg-muted [&>div]:rounded-full [&>div]:bg-[hsl(var(--xp))]" />

          <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {filters.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  filter === option.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {visible.map((entry) => (
              <button
                key={entry.item.id}
                type="button"
                onClick={() => setSelectedId(entry.item.id)}
                className={`relative flex flex-col items-center gap-1.5 rounded-2xl border-2 p-2.5 text-center transition active:scale-95 ${
                  entry.equipped && !isAnonymous
                    ? "border-primary bg-primary/10 shadow-sm"
                    : entry.owned
                      ? "border-border bg-card"
                      : "border-dashed border-border bg-muted/30"
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center"><ItemArt entry={entry} size="sm" /></div>
                <p className={`line-clamp-2 text-[11px] font-bold leading-tight ${entry.owned ? "" : "text-muted-foreground"}`}>
                  {entry.owned ? entry.item.name : "???"}
                </p>
                {!entry.owned && <Lock size={11} className="absolute right-2 top-2 text-muted-foreground" />}
                {entry.equipped && !isAnonymous && (
                  <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </button>
            ))}
          </div>
          {visible.length === 0 && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              {filter === "owned" ? "No items yet — complete a Quest to earn your first one! 🐯" : "No items here yet."}
            </p>
          )}
          {progress.owned === 0 && filter === "all" && (
            <p className="mt-4 text-center text-xs text-muted-foreground">Every Quest gives your tiger a souvenir. Tap a locked item to see where to find it.</p>
          )}
        </section>
      </main>

      {/* Item detail */}
      <Drawer open={Boolean(selected)} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DrawerContent className="mx-auto max-w-md">
          {selected && (
            <div className="px-6 pb-8 pt-4 text-center">
              <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-3xl" style={{ background: selected.owned ? "var(--gradient-blossom)" : undefined }}>
                <ItemArt entry={selected} size="lg" />
              </div>
              <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">{slotLabels[selected.item.slot]}</p>
              <DrawerTitle className="mt-1 text-xl font-black">{selected.owned ? selected.item.name : "Locked item"}</DrawerTitle>
              <DrawerDescription className="mt-1 text-sm">
                {selected.owned ? selected.item.description : "You haven't found this one yet."}
              </DrawerDescription>

              {!selected.owned && (
                <div className="mt-4 rounded-2xl bg-muted/50 p-4 text-left">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-primary"><Sparkles size={13} /> How to get it</p>
                  <p className="mt-1 text-sm font-bold">{selected.source.hint}</p>
                </div>
              )}

              <div className="mt-5 flex gap-2">
                {selected.owned && !isAnonymous ? (
                  selected.equipped ? (
                    <Button variant="outline" className="h-12 flex-1 rounded-xl font-extrabold" onClick={() => { unequip(selected.item.slot); setSelectedId(null); }}>
                      Take Off
                    </Button>
                  ) : (
                    <Button className="h-12 flex-1 rounded-xl font-extrabold" onClick={() => { equip(selected.item); setSelectedId(null); }}>
                      <Check size={16} /> Put On
                    </Button>
                  )
                ) : selected.source.questId !== null ? (
                  <Button className="h-12 flex-1 rounded-xl font-extrabold" onClick={() => navigate(`/quest/${selected.source.questId}`)}>
                    Go to Quest <ArrowRight size={16} />
                  </Button>
                ) : (
                  <Button variant="outline" className="h-12 flex-1 rounded-xl font-extrabold" onClick={() => navigate("/quests")}>
                    Browse Quests <ArrowRight size={16} />
                  </Button>
                )}
              </div>
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
};

export default TigerRoom;
