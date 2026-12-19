import { beforeEach, describe, expect, it } from "vitest";
import { LOCATION_TERMS_VERSION, buildSignupConsents, hasLocationConsent, recordLocationConsent, withdrawLocationConsent } from "./consent";

describe("consent records", () => {
  beforeEach(() => localStorage.clear());

  it("remembers and withdraws location consent on this device", () => {
    expect(hasLocationConsent()).toBe(false);
    recordLocationConsent(new Date("2026-12-19T00:00:00Z"));
    expect(hasLocationConsent()).toBe(true);
    withdrawLocationConsent();
    expect(hasLocationConsent()).toBe(false);
  });

  it("asks again when the location terms change", () => {
    localStorage.setItem("kquest.consent.location", JSON.stringify({ version: "old", agreedAt: "2026-01-01" }));
    expect(hasLocationConsent()).toBe(false);
  });

  it("records the optional location consent only when given", () => {
    const now = new Date("2026-12-19T00:00:00Z");
    expect(buildSignupConsents(false, now).location).toBeNull();
    expect(buildSignupConsents(true, now).location).toEqual({ version: LOCATION_TERMS_VERSION, agreedAt: now.toISOString() });
  });
});
