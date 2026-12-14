/**
 * Password checks for sign-up and password changes.
 *
 * Supabase's built-in leaked-password protection needs the Pro plan, so we
 * check against Have I Been Pwned from the browser using k-anonymity: only
 * the first 5 characters of the password's SHA-1 hash are sent, never the
 * password itself. https://haveibeenpwned.com/API/v3#PwnedPasswords
 */
export const MIN_PASSWORD_LENGTH = 8;

async function sha1Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Number of times the password appears in known breaches; null if the check could not run. */
export async function pwnedCount(password: string, fetcher: typeof fetch = fetch): Promise<number | null> {
  try {
    const hash = await sha1Hex(password);
    const prefix = hash.slice(0, 5);
    const suffix = hash.slice(5);
    const response = await fetcher(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const body = await response.text();
    for (const line of body.split("\n")) {
      const [candidate, count] = line.trim().split(":");
      if (candidate === suffix) return Number(count) || 0;
    }
    return 0;
  } catch {
    return null;
  }
}

/** Returns an error message, or null when the password is acceptable. */
export async function validateNewPassword(password: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  const count = await pwnedCount(password, fetcher);
  // If the breach service is unreachable we don't block sign-up.
  if (count && count > 0) return "This password has appeared in a data breach. Please choose a different one.";
  return null;
}
