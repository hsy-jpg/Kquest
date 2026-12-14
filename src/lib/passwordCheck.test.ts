// @vitest-environment node
import { describe, expect, it } from "vitest";
import { validateNewPassword } from "./passwordCheck";

// SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
const fakeFetch = (body: string, ok = true) =>
  (async () => new Response(body, { status: ok ? 200 : 503 })) as unknown as typeof fetch;

describe("validateNewPassword", () => {
  it("rejects short passwords", async () => {
    expect(await validateNewPassword("abc", fakeFetch(""))).toMatch(/at least 8/);
  });

  it("rejects breached passwords using only the hash prefix", async () => {
    let requested = "";
    const fetcher = (async (url: string) => {
      requested = url;
      return new Response("1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824\r\n0000000000000000000000000000000000A:0");
    }) as unknown as typeof fetch;
    expect(await validateNewPassword("password", fetcher)).toMatch(/data breach/);
    expect(requested).toBe("https://api.pwnedpasswords.com/range/5BAA6");
  });

  it("accepts a password not in the list, and fails open when the service is down", async () => {
    expect(await validateNewPassword("a-long-unique-passphrase", fakeFetch("ABCDEF:1"))).toBeNull();
    expect(await validateNewPassword("password", fakeFetch("", false))).toBeNull();
  });
});
