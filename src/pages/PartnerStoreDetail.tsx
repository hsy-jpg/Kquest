import { ArrowLeft, ArrowRight, Clock3, Gift, MapPin, Navigation, Store, Zap } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { usePublishedQuests } from "@/features/quests/usePublishedQuests";
import { STORE_CATEGORY_META, storeLocationLabel, storeMapUrls, usePartnerStore } from "@/features/stores/partnerStores";

const PartnerStoreDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: store, isLoading } = usePartnerStore(id);
  const { data: quests = [] } = usePublishedQuests();

  if (isLoading) {
    return <div className="flex h-full items-center justify-center p-8 text-sm text-muted-foreground">Loading store...</div>;
  }

  if (!store) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
        <Store className="mb-3 text-muted-foreground" size={38} />
        <h1 className="text-xl font-extrabold">Store not found</h1>
        <p className="mt-1 text-sm text-muted-foreground">This store may no longer be a K-Quest partner.</p>
        <Button variant="ghost" className="mt-4" onClick={() => navigate("/stores")}>See partner stores</Button>
      </div>
    );
  }

  const meta = STORE_CATEGORY_META[store.category];
  const maps = storeMapUrls(store);
  const storeQuests = quests.filter((quest) => quest.storeId === store.id);

  return (
    <div className="min-h-full pb-8">
      <header className="relative overflow-hidden bg-[hsl(var(--korean-deep))] px-5 pb-6 pt-5 text-white">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 rounded-full bg-white/90 px-3 py-2 text-sm font-extrabold text-foreground shadow-sm">
          <ArrowLeft size={16} /> Back
        </button>
        <span aria-hidden className="absolute -right-4 top-6 text-[7rem] leading-none opacity-20">{meta.emoji}</span>
        <p className="mt-6 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/60">
          <Store size={13} /> K-Quest partner · {meta.label}
        </p>
        <h1 className="mt-1 text-2xl font-black leading-tight">{store.name}</h1>
        <p className="mt-1 flex items-center gap-1 text-sm font-bold text-white/80"><MapPin size={14} /> {storeLocationLabel(store)}</p>
      </header>

      <main className="space-y-4 px-5 py-5">
        {store.benefitTitle ? (
          <section className="rounded-2xl border-2 border-[hsl(var(--xp))] bg-[hsl(var(--xp)/0.12)] p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-foreground/70">
              <Gift size={14} className="text-xp" /> Traveler benefit
            </p>
            <p className="mt-1.5 text-lg font-black leading-snug">{store.benefitTitle}</p>
            {store.benefitDetail && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{store.benefitDetail}</p>}
          </section>
        ) : (
          <section className="rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            This shop welcomes K-Quest travelers. Say hi and tell them you found them through K-Quest!
          </section>
        )}

        <section className="rounded-2xl border border-border bg-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-muted-foreground"><MapPin size={14} /> Address</p>
          <p className="mt-1 text-sm font-bold">{store.address ?? storeLocationLabel(store)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={maps.google} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2.5 text-xs font-bold text-primary-foreground">
              <Navigation size={13} /> Google Maps
            </a>
            <a href={maps.kakao} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2.5 text-xs font-bold text-foreground">
              <Navigation size={13} /> Kakao Map
            </a>
          </div>
        </section>

        <section>
          <h2 className="text-lg font-black">Quests here</h2>
          {storeQuests.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">No Quests at this store yet — new ones are on the way.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {storeQuests.map((quest) => (
                <button
                  key={quest.databaseId}
                  type="button"
                  onClick={() => navigate(`/quest/${quest.id}`)}
                  className="flex w-full gap-3 rounded-2xl border border-border bg-card p-3 text-left shadow-sm active:scale-[0.98]"
                >
                  <img src={quest.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold leading-tight">{quest.title}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-[11px] font-bold text-muted-foreground">
                      <span className="flex items-center gap-1"><Clock3 size={12} /> {quest.time}</span>
                      <span className="flex items-center gap-1 text-xp"><Zap size={12} /> {quest.xp} XP</span>
                    </div>
                  </div>
                  <ArrowRight size={16} className="mt-1 shrink-0 text-primary" />
                </button>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default PartnerStoreDetail;
