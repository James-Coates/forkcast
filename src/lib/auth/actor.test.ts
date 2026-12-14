import { describe, expect, it } from "vitest";
import { resolveActor } from "@/lib/auth/actor";
import { generateApiToken } from "@/lib/auth/tokens";
import { MemoryRepository } from "@/lib/data/memory-repository";
import { ServiceError } from "@/lib/services/errors";
import type { Actor } from "@/lib/types";

const parent: Actor = {
  kind: "member",
  householdId: "house-1",
  label: "Alex",
  userId: "user-1",
  tokenId: null,
};

async function kitchen() {
  const repo = new MemoryRepository();
  await repo.createHousehold({
    household: { id: "house-1", name: "Our kitchen", inviteCode: "ABCDEF", createdAt: new Date().toISOString() },
    profile: { id: "user-1", householdId: "house-1", displayName: "Alex", createdAt: new Date().toISOString() },
    staples: [],
  });
  const minted = generateApiToken();
  await repo.createToken({
    id: "token-1",
    householdId: "house-1",
    name: "Butler",
    tokenHash: minted.hash,
    tokenPrefix: minted.prefix,
    createdAt: new Date().toISOString(),
    revokedAt: null,
    lastUsedAt: null,
  });
  return { repo, secret: minted.token };
}

describe("resolveActor", () => {
  it("accepts a live bot token and attributes the actor as Butler", async () => {
    const { repo, secret } = await kitchen();
    const actor = await resolveActor(`Bearer ${secret}`, repo, async () => null);
    expect(actor).toMatchObject({ kind: "bot", label: "Butler", householdId: "house-1", tokenId: "token-1" });
    const [token] = await repo.listTokens("house-1");
    expect(token?.lastUsedAt).toBeTruthy();
  });

  it("accepts a case-insensitive bearer scheme", async () => {
    const { repo, secret } = await kitchen();
    const actor = await resolveActor(`bearer ${secret}`, repo, async () => parent);
    expect(actor.kind).toBe("bot");
  });

  it("rejects a missing, wrong, or revoked token", async () => {
    const { repo, secret } = await kitchen();
    await expect(resolveActor(null, repo, async () => null)).rejects.toMatchObject({ status: 401 });
    await expect(resolveActor("Bearer fc_wrong", repo, async () => parent)).rejects.toBeInstanceOf(ServiceError);
    await expect(resolveActor("Bearer", repo, async () => parent)).rejects.toMatchObject({ status: 401 });
    await repo.revokeToken("house-1", "token-1");
    await expect(resolveActor(`Bearer ${secret}`, repo, async () => parent)).rejects.toMatchObject({ status: 401 });
  });

  it("uses the signed-in parent when no token is sent", async () => {
    const { repo } = await kitchen();
    const actor = await resolveActor(null, repo, async () => parent);
    expect(actor).toEqual(parent);
  });
});
