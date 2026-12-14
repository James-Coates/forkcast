import { describe, expect, it } from "vitest";
import { generateApiToken, hashToken, tokenMatches } from "@/lib/auth/tokens";

describe("api tokens", () => {
  it("creates a token that verifies against its hash and hides the secret", () => {
    const minted = generateApiToken();
    expect(minted.token.startsWith("fc_")).toBe(true);
    expect(minted.prefix).toBe(minted.token.slice(0, 10));
    expect(minted.hash).toBe(hashToken(minted.token));
    expect(minted.hash).not.toContain(minted.token);
    expect(tokenMatches(minted.token, minted.hash)).toBe(true);
  });

  it("rejects a different secret and a truncated hash", () => {
    const minted = generateApiToken();
    expect(tokenMatches(`${minted.token}x`, minted.hash)).toBe(false);
    expect(tokenMatches("fc_nope", minted.hash)).toBe(false);
    expect(tokenMatches(minted.token, "abc")).toBe(false);
  });
});
