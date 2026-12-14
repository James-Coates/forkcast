"use server";

import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSessionActor, getAuthIdentity, SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";
import { createSupabaseServer, isSupabaseConfigured } from "@/lib/supabase/clients";
import type { Ctx } from "@/lib/services/context";
import { ServiceError } from "@/lib/services/errors";
import { joinWithCode, startHousehold, createBotToken, renameHousehold, replaceStaples, revokeBotToken } from "@/lib/services/household";
import { addRecipeToWeek, generateDeck, removeRecipeFromWeek, saveIdea } from "@/lib/services/planning";
import { addRecipeFeedback, createRecipe, deleteRecipe, updateRecipe, type RecipeInput } from "@/lib/services/recipes";
import { importSeedRecipes } from "@/lib/seed/import";
import { loadStarterRecipes, parseSeedDocument } from "@/lib/seed/parse";
import { addListItem, decideStaple, finishWeek, removeListItem, setItemChecked } from "@/lib/services/shopping";
import type { DeckCard, Idea, Section, Sentiment, StapleMode, Steer } from "@/lib/types";

function refresh() {
  revalidatePath("/", "layout");
}

async function getCtx(): Promise<Ctx> {
  const repo = getRepository();
  const identity = await getAuthIdentity();
  if (!identity) redirect("/login");
  const actor = await getSessionActor(repo);
  if (!actor) redirect("/welcome");
  return { repo, actor };
}

function message(error: unknown) {
  if (error instanceof ServiceError) return error.message;
  return "That didn't work. Try again.";
}

export async function localEnterAction(input: { name: string; code?: string }) {
  if (isSupabaseConfigured()) return { error: "This kitchen uses email sign-in." };
  try {
    const repo = getRepository();
    const userId = randomUUID();
    const code = input.code?.trim();
    if (code) await joinWithCode(repo, { userId, displayName: input.name, inviteCode: code });
    else await startHousehold(repo, { userId, displayName: input.name });
    const jar = await cookies();
    jar.set(SESSION_COOKIE, signSession(userId), sessionCookieOptions());
  } catch (error) {
    return { error: message(error) };
  }
  redirect("/");
}

export async function welcomeAction(input: { name: string; householdName?: string; code?: string }) {
  const identity = await getAuthIdentity();
  if (!identity) redirect("/login");
  try {
    const repo = getRepository();
    const code = input.code?.trim();
    if (code) await joinWithCode(repo, { userId: identity.userId, displayName: input.name, inviteCode: code });
    else await startHousehold(repo, { userId: identity.userId, displayName: input.name, householdName: input.householdName });
  } catch (error) {
    return { error: message(error) };
  }
  redirect("/");
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServer();
    await supabase.auth.signOut();
  }
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function addItemAction(name: string) {
  const ctx = await getCtx();
  const list = await addListItem(ctx, { name });
  refresh();
  return list;
}

export async function toggleItemAction(itemId: string, checked: boolean) {
  const ctx = await getCtx();
  const list = await setItemChecked(ctx, itemId, checked);
  refresh();
  return list;
}

export async function removeItemAction(itemId: string) {
  const ctx = await getCtx();
  const list = await removeListItem(ctx, itemId);
  refresh();
  return list;
}

export async function decideStapleAction(name: string, include: boolean) {
  const ctx = await getCtx();
  const list = await decideStaple(ctx, name, include);
  refresh();
  return list;
}

export async function finishShopAction() {
  const ctx = await getCtx();
  const list = await finishWeek(ctx);
  refresh();
  return list;
}

export async function removeMealAction(formData: FormData) {
  const ctx = await getCtx();
  const recipeId = String(formData.get("recipeId") ?? "");
  if (recipeId) await removeRecipeFromWeek(ctx, recipeId);
  refresh();
}

export async function loadDeckAction(steer: Steer, skipTitles: string[]) {
  const ctx = await getCtx();
  return generateDeck(ctx, { steer, skipTitles });
}

function asIdea(card: DeckCard): Idea {
  return {
    title: card.title,
    blurb: card.blurb,
    tags: card.tags,
    isBatchCook: card.isBatchCook,
    hiddenVeg: card.hiddenVeg,
    freshness: card.freshness === "saved" ? "classic" : card.freshness,
    mealType: card.mealType === "lunch" ? "lunch" : "dinner",
  };
}

export async function cookCardAction(card: DeckCard) {
  const ctx = await getCtx();
  const list =
    card.origin === "saved" && card.recipeId
      ? await addRecipeToWeek(ctx, card.recipeId)
      : (await saveIdea(ctx, asIdea(card), true)).list;
  refresh();
  return list;
}

export async function saveCardAction(card: DeckCard) {
  const ctx = await getCtx();
  if (card.origin === "saved") return { saved: true };
  await saveIdea(ctx, asIdea(card), false);
  refresh();
  return { saved: true };
}

export async function importStarterAction() {
  const ctx = await getCtx();
  const result = await importSeedRecipes(ctx, loadStarterRecipes());
  refresh();
  return result;
}

export async function importRecipesAction(raw: unknown) {
  const ctx = await getCtx();
  try {
    const result = await importSeedRecipes(ctx, parseSeedDocument(raw));
    refresh();
    return result;
  } catch (error) {
    if (error instanceof ServiceError) return { created: 0, updated: 0, error: error.message };
    throw error;
  }
}

export async function createRecipeAction(input: RecipeInput) {
  const ctx = await getCtx();
  const recipe = await createRecipe(ctx, input);
  refresh();
  return recipe;
}

export async function updateRecipeAction(recipeId: string, input: RecipeInput) {
  const ctx = await getCtx();
  const recipe = await updateRecipe(ctx, recipeId, input);
  refresh();
  return recipe;
}

export async function deleteRecipeAction(recipeId: string) {
  const ctx = await getCtx();
  await deleteRecipe(ctx, recipeId);
  refresh();
  redirect("/recipes");
}

export async function feedbackAction(recipeId: string, sentiment: Sentiment) {
  const ctx = await getCtx();
  const row = await addRecipeFeedback(ctx, recipeId, { sentiment });
  refresh();
  return row;
}

export async function renameKitchenAction(name: string) {
  const ctx = await getCtx();
  const household = await renameHousehold(ctx, name);
  refresh();
  return household;
}

export async function saveStaplesAction(
  staples: Array<{ name: string; section: Section; quantity: number | null; unit: string | null; mode: StapleMode }>,
) {
  const ctx = await getCtx();
  const saved = await replaceStaples(ctx, staples);
  refresh();
  return saved;
}

export async function createTokenAction(name: string) {
  const ctx = await getCtx();
  const minted = await createBotToken(ctx, name);
  refresh();
  return minted;
}

export async function revokeTokenAction(tokenId: string) {
  const ctx = await getCtx();
  await revokeBotToken(ctx, tokenId);
  refresh();
}
