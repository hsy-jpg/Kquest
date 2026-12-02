import { allItems, questItems, type ItemSlot, type WardrobeItem } from "@/data/items";
import { quests } from "@/data/quests";
import { equipmentFor } from "@/lib/tigerEquipment";

/** Items that are no longer handed out; shown only to travelers who already own them. */
const RETIRED_ITEM_IDS = new Set(["towel-hat", "hiking-cap"]);

/** Rewards for live Quests, matched by Quest theme rather than a single Quest. */
const THEME_HINTS: Record<string, string> = {
  "hiking-stick": "Finish a hiking, trail or forest Quest.",
  "picnic-sunglasses": "Finish a beach, coast or baduk Quest.",
  "traditional-fan": "Finish a palace, hanok or traditional culture Quest.",
  "camera-charm": "Finish any Quest that doesn't have its own special reward.",
};

export interface ItemSource {
  /** Catalogue Quest that awards this item, when there is exactly one place to get it. */
  questId: number | null;
  questTitle: string | null;
  hint: string;
}

export interface CatalogItem {
  item: WardrobeItem;
  /** Illustration used on the tiger, when the item has one. */
  art: string | null;
  owned: boolean;
  equipped: boolean;
  source: ItemSource;
}

export function itemSource(itemId: string): ItemSource {
  const entry = Object.entries(questItems).find(([, item]) => item.id === itemId);
  if (entry) {
    const quest = quests.find((q) => q.id === Number(entry[0]));
    if (quest) return { questId: quest.id, questTitle: quest.title, hint: `Complete "${quest.title}".` };
  }
  if (RETIRED_ITEM_IDS.has(itemId)) {
    return { questId: null, questTitle: null, hint: "A retired reward from an earlier K-Quest season." };
  }
  return { questId: null, questTitle: null, hint: THEME_HINTS[itemId] ?? "Complete Quests to discover where it hides." };
}

/** One entry per item id; some items are listed under more than one source. */
function uniqueItems(items: WardrobeItem[]): WardrobeItem[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

export function buildCatalog(
  owned: string[],
  equipped: Partial<Record<ItemSlot, string>>,
  items: WardrobeItem[] = allItems,
): CatalogItem[] {
  const ownedSet = new Set(owned);
  const equippedIds = new Set(Object.values(equipped));
  return uniqueItems(items)
    .filter((item) => !RETIRED_ITEM_IDS.has(item.id) || ownedSet.has(item.id))
    .map((item) => ({
      item,
      art: equipmentFor(item.id)?.src ?? null,
      owned: ownedSet.has(item.id),
      equipped: equippedIds.has(item.id),
      source: itemSource(item.id),
    }))
    // Owned first so the collection reads as "what I have", then what's next to find.
    .sort((a, b) => Number(b.owned) - Number(a.owned));
}

export function collectionProgress(catalog: CatalogItem[]) {
  const owned = catalog.filter((entry) => entry.owned).length;
  const total = catalog.length;
  return { owned, total, percent: total === 0 ? 0 : Math.round((owned / total) * 100) };
}
