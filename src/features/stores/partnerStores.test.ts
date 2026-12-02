import { describe, expect, it } from "vitest";
import { adaptPartnerStore, storeMapUrls } from "./partnerStores";

const row = {
  id: "s1",
  name: "Mangwon Tteok House",
  category: "RESTAURANT" as const,
  region: "Seoul",
  district: "Mapo-gu",
  address: "12 Mangwon-ro, Mapo-gu",
  latitude: 37.556,
  longitude: 126.905,
  benefit_title: "  Free sikhye with any order ",
  benefit_detail: "",
  published_quest_count: 2,
};

describe("adaptPartnerStore", () => {
  it("trims the benefit and treats empty text as no benefit", () => {
    const store = adaptPartnerStore(row);
    expect(store.benefitTitle).toBe("Free sikhye with any order");
    expect(store.benefitDetail).toBeNull();
    expect(store.publishedQuestCount).toBe(2);
  });

  it("falls back to OTHER for an unknown category", () => {
    expect(adaptPartnerStore({ ...row, category: "SPA" as never }).category).toBe("OTHER");
  });
});

describe("storeMapUrls", () => {
  it("uses coordinates for Google and the name plus address for Kakao", () => {
    const urls = storeMapUrls(adaptPartnerStore(row));
    expect(urls.google).toContain(encodeURIComponent("37.556,126.905"));
    expect(urls.kakao).toContain(encodeURIComponent("Mangwon Tteok House 12 Mangwon-ro, Mapo-gu"));
  });

  it("searches by name and area when there are no coordinates or address", () => {
    const urls = storeMapUrls({ ...adaptPartnerStore(row), latitude: null, longitude: null, address: null });
    expect(urls.google).toContain(encodeURIComponent("Mangwon Tteok House Mapo-gu, Seoul"));
  });
});
