import { describe, expect, it } from "vitest";
import { questItems } from "@/data/items";
import { quests } from "@/data/quests";
import { buildCatalog, collectionProgress, itemSource } from "./itemCatalog";

describe("itemSource", () => {
  it("names the catalogue Quest that awards an item", () => {
    const source = itemSource(questItems[1].id);
    const quest = quests.find((q) => q.id === 1)!;
    expect(source).toMatchObject({ questId: 1, questTitle: quest.title });
  });

  it("gives a theme hint for rewards matched by Quest theme", () => {
    expect(itemSource("traditional-fan")).toMatchObject({ questId: null });
    expect(itemSource("traditional-fan").hint).toMatch(/palace|hanok/i);
  });
});

describe("buildCatalog", () => {
  it("lists each item once, owned items first, and marks equipped ones", () => {
    const catalog = buildCatalog(["coffee-cup"], { accessory: "coffee-cup" });
    const ids = catalog.map((entry) => entry.item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(catalog[0]).toMatchObject({ owned: true, equipped: true });
    expect(catalog[0].item.id).toBe("coffee-cup");
  });

  it("hides retired items unless the traveler already owns one", () => {
    expect(buildCatalog([], {}).some((entry) => entry.item.id === "towel-hat")).toBe(false);
    expect(buildCatalog(["towel-hat"], {}).some((entry) => entry.item.id === "towel-hat")).toBe(true);
  });

  it("uses the tiger illustration as item art when there is one", () => {
    const ramyeon = buildCatalog([], {}).find((entry) => entry.item.id === "ramyeon-bowl");
    expect(ramyeon?.art).toBeTruthy();
  });
});

describe("collectionProgress", () => {
  it("counts owned items", () => {
    const catalog = buildCatalog(["coffee-cup", "ramyeon-bowl"], {});
    const progress = collectionProgress(catalog);
    expect(progress.owned).toBe(2);
    expect(progress.total).toBe(catalog.length);
  });
});
