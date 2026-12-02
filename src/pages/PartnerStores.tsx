import { useMemo, useState } from "react";
import { ArrowLeft, Gift, Store } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import PartnerStoreCard from "@/components/PartnerStoreCard";
import { STORE_CATEGORY_META, usePartnerStores, type PartnerStore } from "@/features/stores/partnerStores";

type Filter = "ALL" | "BENEFIT" | PartnerStore["category"];

const PartnerStores = () => {
  const navigate = useNavigate();
  const { data: stores = [], isLoading, isError, refetch } = usePartnerStores();
  const [filter, setFilter] = useState<Filter>("ALL");

  const categories = useMemo(
    () => [...new Set(stores.map((store) => store.category))],
    [stores],
  );
  const visible = stores.filter((store) =>
    filter === "ALL" ? true : filter === "BENEFIT" ? Boolean(store.benefitTitle) : store.category === filter,
  );
  const chips: { value: Filter; label: string }[] = [
    { value: "ALL", label: "All" },
    { value: "BENEFIT", label: "🎁 With benefit" },
    ...categories.map((category) => ({
      value: category as Filter,
      label: `${STORE_CATEGORY_META[category].emoji} ${STORE_CATEGORY_META[category].label}`,
    })),
  ];

  return (
    <div className="min-h-full px-5 pb-8 pt-5">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm font-bold text-muted-foreground active:opacity-70">
        <ArrowLeft size={16} /> Back
      </button>
      <header className="mt-4">
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
          <Store size={14} /> Local partners
        </p>
        <h1 className="mt-1 text-2xl font-black">Partner Stores</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Neighborhood shops that welcome K-Quest travelers. Some have a little thank-you for you.
        </p>
      </header>

      {stores.length > 0 && (
        <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {chips.map((chip) => (
            <button
              key={chip.value}
              type="button"
              onClick={() => setFilter(chip.value)}
              aria-pressed={filter === chip.value}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                filter === chip.value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      <section className="mt-4 space-y-3" aria-live="polite">
        {isLoading && [0, 1, 2].map((key) => <div key={key} className="h-24 animate-pulse rounded-2xl bg-muted" />)}

        {isError && (
          <div className="rounded-2xl border border-border bg-card p-5 text-center">
            <p className="text-sm font-bold">Could not load partner stores.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>Try again</Button>
          </div>
        )}

        {!isLoading && !isError && stores.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 p-6 text-center">
            <Gift className="mx-auto text-muted-foreground" size={28} />
            <p className="mt-2 text-sm font-bold">Partner stores are coming soon</p>
            <p className="mt-1 text-xs text-muted-foreground">We're teaming up with local shops near your Quests. Check back later!</p>
          </div>
        )}

        {!isLoading && !isError && stores.length > 0 && visible.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">No stores match this filter.</p>
        )}

        {visible.map((store) => <PartnerStoreCard key={store.id} store={store} />)}
      </section>
    </div>
  );
};

export default PartnerStores;
