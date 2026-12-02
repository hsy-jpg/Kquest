import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type PartnerStoreRow = Database["public"]["Functions"]["list_partner_stores"]["Returns"][number];

export interface PartnerStore {
  id: string;
  name: string;
  category: PartnerStoreRow["category"];
  region: string;
  district: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  benefitTitle: string | null;
  benefitDetail: string | null;
  publishedQuestCount: number;
}

export const STORE_CATEGORY_META: Record<PartnerStore["category"], { label: string; emoji: string }> = {
  CAFE: { label: "Cafe", emoji: "☕" },
  RESTAURANT: { label: "Restaurant", emoji: "🍜" },
  MARKET: { label: "Market", emoji: "🧺" },
  CRAFT: { label: "Craft", emoji: "🎨" },
  SHOP: { label: "Shop", emoji: "🛍️" },
  OTHER: { label: "Local spot", emoji: "📍" },
};

export function adaptPartnerStore(row: PartnerStoreRow): PartnerStore {
  return {
    id: row.id,
    name: row.name,
    category: row.category in STORE_CATEGORY_META ? row.category : "OTHER",
    region: row.region,
    district: row.district,
    address: row.address,
    latitude: row.latitude,
    longitude: row.longitude,
    benefitTitle: row.benefit_title?.trim() || null,
    benefitDetail: row.benefit_detail?.trim() || null,
    publishedQuestCount: Number(row.published_quest_count) || 0,
  };
}

/** PostgREST answers PGRST202 when the function is not deployed yet. */
const isMissingFunction = (error: { code?: string; message?: string }) =>
  error.code === "PGRST202" || /could not find the function/i.test(error.message ?? "");

export async function fetchPartnerStores(): Promise<PartnerStore[]> {
  const { data, error } = await supabase.rpc("list_partner_stores");
  if (error) {
    // Until the partner-store migration is applied, behave as "no partners yet".
    if (isMissingFunction(error)) return [];
    throw new Error(`Failed to load partner stores: ${error.message}`);
  }
  return (data ?? []).map(adaptPartnerStore);
}

export function storeLocationLabel(store: Pick<PartnerStore, "district" | "region">) {
  return [store.district, store.region].filter(Boolean).join(", ");
}

export function storeMapUrls(store: Pick<PartnerStore, "name" | "address" | "latitude" | "longitude" | "district" | "region">) {
  const searchText = `${store.name} ${store.address ?? storeLocationLabel(store)}`.trim();
  const googleQuery = store.latitude != null && store.longitude != null
    ? `${store.latitude},${store.longitude}`
    : searchText;
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleQuery)}`,
    kakao: `https://map.kakao.com/link/search/${encodeURIComponent(searchText)}`,
  };
}

export const partnerStoresQueryKey = ["partner-stores"] as const;

export function usePartnerStores() {
  return useQuery({
    queryKey: partnerStoresQueryKey,
    queryFn: fetchPartnerStores,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePartnerStore(storeId: string | null | undefined) {
  const query = usePartnerStores();
  return {
    ...query,
    data: storeId ? query.data?.find((store) => store.id === storeId) ?? null : null,
  };
}
