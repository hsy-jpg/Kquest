import { describe, expect, it } from "vitest";
import { publicSiteUrl } from "./AuthContext";

describe("publicSiteUrl", () => {
  it("keeps the website's own origin", () => {
    expect(publicSiteUrl("https://kquest-rose.vercel.app")).toBe("https://kquest-rose.vercel.app");
    expect(publicSiteUrl("https://kquest-git-seoeun-hsy5.vercel.app")).toBe("https://kquest-git-seoeun-hsy5.vercel.app");
  });

  it("sends email links from the iOS app to the website", () => {
    expect(publicSiteUrl("capacitor://localhost")).toBe("https://kquest-rose.vercel.app");
  });
});
