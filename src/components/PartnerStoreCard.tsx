import { ChevronRight, Gift, Store } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { STORE_CATEGORY_META, storeLocationLabel, type PartnerStore } from "@/features/stores/partnerStores";

interface PartnerStoreCardProps {
  store: PartnerStore;
  /** "quest" shows the "Partner store" eyebrow used inside Quest Detail. */
  variant?: "quest" | "list";
}

const PartnerStoreCard = ({ store, variant = "list" }: PartnerStoreCardProps) => {
  const navigate = useNavigate();
  const meta = STORE_CATEGORY_META[store.category];
  return (
    <button
      type="button"
      onClick={() => navigate(`/store/${store.id}`)}
      className="w-full rounded-2xl border border-primary/20 bg-card p-4 text-left shadow-sm transition-transform active:scale-[0.98]"
    >
      {variant === "quest" && (
        <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
          <Store size={13} /> K-Quest partner store
        </p>
      )}
      <div className="flex items-center gap-3">
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-2xl">
          {meta.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{store.name}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {meta.label} · {storeLocationLabel(store)}
          </p>
        </div>
        <ChevronRight size={18} className="shrink-0 text-muted-foreground" />
      </div>
      {store.benefitTitle && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[hsl(var(--xp)/0.15)] px-3 py-2 text-xs font-extrabold text-foreground">
          <Gift size={14} className="shrink-0 text-xp" /> {store.benefitTitle}
        </p>
      )}
    </button>
  );
};

export default PartnerStoreCard;
