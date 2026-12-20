/**
 * Consent records for the legal documents. Bump a version whenever the
 * matching document changes in a way people must agree to again.
 */
export const TERMS_VERSION = "2026-12-19";
export const PRIVACY_VERSION = "2026-12-19";
export const LOCATION_TERMS_VERSION = "2026-12-19";

const LOCATION_CONSENT_KEY = "kquest.consent.location";

export interface ConsentRecord {
  version: string;
  agreedAt: string;
}

export interface SignupConsents {
  age14: ConsentRecord;
  terms: ConsentRecord;
  privacy: ConsentRecord;
  location: ConsentRecord | null;
}

export function buildSignupConsents(agreeLocation: boolean, now = new Date()): SignupConsents {
  const at = now.toISOString();
  return {
    age14: { version: "1", agreedAt: at },
    terms: { version: TERMS_VERSION, agreedAt: at },
    privacy: { version: PRIVACY_VERSION, agreedAt: at },
    location: agreeLocation ? { version: LOCATION_TERMS_VERSION, agreedAt: at } : null,
  };
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** True when this device already agreed to the current Location-Based Service Terms. */
export function hasLocationConsent(): boolean {
  const raw = storage()?.getItem(LOCATION_CONSENT_KEY);
  if (!raw) return false;
  try {
    return (JSON.parse(raw) as ConsentRecord).version === LOCATION_TERMS_VERSION;
  } catch {
    return false;
  }
}

export function recordLocationConsent(now = new Date()): ConsentRecord {
  const record = { version: LOCATION_TERMS_VERSION, agreedAt: now.toISOString() };
  storage()?.setItem(LOCATION_CONSENT_KEY, JSON.stringify(record));
  return record;
}

export function withdrawLocationConsent(): void {
  storage()?.removeItem(LOCATION_CONSENT_KEY);
}
