import { randomUUID } from "crypto";
import { canonicalName, normalizeSection } from "@/lib/domain/names";
import { defaultStapleSeeds } from "@/lib/domain/week";
import { generateApiToken, makeInviteCode } from "@/lib/auth/tokens";
import type { Repository } from "@/lib/data/repository";
import type { Ctx } from "@/lib/services/context";
import { ServiceError } from "@/lib/services/errors";
import { rebuildWeek } from "@/lib/services/shopping";
import type { Household, Profile, Section, Staple, StapleMode } from "@/lib/types";

function cleanName(name: string, fallback: string) {
  const trimmed = name.replace(/\s+/g, " ").trim();
  return (trimmed || fallback).slice(0, 60);
}

export async function startHousehold(
  repo: Repository,
  input: { userId: string; displayName: string; householdName?: string },
) {
  const displayName = cleanName(input.displayName, "Parent");
  const householdName = cleanName(input.householdName ?? "", "Our kitchen");
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const householdId = randomUUID();
    const now = new Date().toISOString();
    try {
      return await repo.createHousehold({
        household: { id: householdId, name: householdName, inviteCode: makeInviteCode(), createdAt: now },
        profile: { id: input.userId, householdId, displayName, createdAt: now },
        staples: defaultStapleSeeds().map((seed) => ({ ...seed, id: randomUUID(), householdId })),
      });
    } catch (error) {
      if (error instanceof ServiceError && error.message.includes("Invite code") && attempt < 4) continue;
      throw error;
    }
  }
  throw new ServiceError(500, "Couldn't start a kitchen");
}

export async function joinWithCode(
  repo: Repository,
  input: { userId: string; displayName: string; inviteCode: string },
) {
  const displayName = cleanName(input.displayName, "Parent");
  const now = new Date().toISOString();
  return repo.joinHousehold({
    inviteCode: input.inviteCode,
    profile: { id: input.userId, householdId: "", displayName, createdAt: now },
  });
}

export async function getHouseholdView(ctx: Ctx) {
  const [household, members, staples, tokens] = await Promise.all([
    ctx.repo.getHousehold(ctx.actor.householdId),
    ctx.repo.listMembers(ctx.actor.householdId),
    ctx.repo.listStaples(ctx.actor.householdId),
    ctx.repo.listTokens(ctx.actor.householdId),
  ]);
  if (!household) throw new ServiceError(404, "Kitchen not found");
  return {
    household,
    members,
    staples,
    tokens: tokens.map(publicToken),
    you: { label: ctx.actor.label, kind: ctx.actor.kind },
  };
}

export async function renameHousehold(ctx: Ctx, name: string): Promise<Household> {
  return ctx.repo.renameHousehold(ctx.actor.householdId, cleanName(name, "Our kitchen"));
}

export type StapleInput = {
  name: string;
  section?: Section | null;
  quantity?: number | null;
  unit?: string | null;
  mode: StapleMode;
};

export async function replaceStaples(ctx: Ctx, inputs: StapleInput[]) {
  const staples: Staple[] = inputs
    .map((input) => ({
      id: randomUUID(),
      householdId: ctx.actor.householdId,
      name: input.name.trim(),
      section: normalizeSection(input.section ?? null) ?? "Other",
      quantity: input.quantity ?? null,
      unit: input.unit?.trim() || null,
      mode: input.mode,
    }))
    .filter((staple) => staple.name && ["always", "ask", "off"].includes(staple.mode));
  const unique = new Map<string, Staple>();
  for (const staple of staples) unique.set(canonicalName(staple.name), staple);
  const saved = await ctx.repo.replaceStaples(ctx.actor.householdId, [...unique.values()]);
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (week) await rebuildWeek(ctx, week.id);
  return saved;
}

function assertParent(ctx: Ctx) {
  if (ctx.actor.kind !== "member") {
    throw new ServiceError(403, "Only a parent can create or revoke API tokens");
  }
}

export function publicToken(token: {
  id: string;
  name: string;
  tokenPrefix: string;
  createdAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
}) {
  return {
    id: token.id,
    name: token.name,
    prefix: token.tokenPrefix,
    createdAt: token.createdAt,
    revokedAt: token.revokedAt,
    lastUsedAt: token.lastUsedAt,
  };
}

export async function createBotToken(ctx: Ctx, name: string) {
  assertParent(ctx);
  const minted = generateApiToken();
  const now = new Date().toISOString();
  const saved = await ctx.repo.createToken({
    id: randomUUID(),
    householdId: ctx.actor.householdId,
    name: cleanName(name, "Butler"),
    tokenHash: minted.hash,
    tokenPrefix: minted.prefix,
    createdAt: now,
    revokedAt: null,
    lastUsedAt: null,
  });
  return { token: minted.token, ...publicToken(saved) };
}

export async function revokeBotToken(ctx: Ctx, tokenId: string) {
  assertParent(ctx);
  await ctx.repo.revokeToken(ctx.actor.householdId, tokenId);
}

export async function listBotTokens(ctx: Ctx) {
  const tokens = await ctx.repo.listTokens(ctx.actor.householdId);
  return tokens.map(publicToken);
}

export type { Profile };
