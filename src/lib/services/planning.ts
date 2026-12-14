import { randomUUID } from "crypto";
import { canonicalName } from "@/lib/domain/names";
import { buildDeck } from "@/lib/domain/deck";
import { catalogIdeas, type RecipeDraft } from "@/lib/domain/catalog";
import { draftRecipeForIdea, suggestFreshIdeas } from "@/lib/ai/provider";
import type { Ctx } from "@/lib/services/context";
import { ServiceError } from "@/lib/services/errors";
import { createRecipe, recipeFromDraft } from "@/lib/services/recipes";
import { ensureActiveWeek, getList, rebuildWeek, type ListView } from "@/lib/services/shopping";
import type { DeckCard, Idea, Recipe, Steer } from "@/lib/types";

export async function addRecipeToWeek(ctx: Ctx, recipeId: string): Promise<ListView> {
  const recipe = await ctx.repo.getRecipe(ctx.actor.householdId, recipeId);
  if (!recipe) throw new ServiceError(404, "Recipe not found");
  const week = await ensureActiveWeek(ctx);
  const meals = await ctx.repo.listMeals(week.id);
  if (!meals.some((meal) => meal.recipeId === recipeId)) {
    await ctx.repo.addMeal({
      id: randomUUID(),
      weekId: week.id,
      recipeId,
      householdId: ctx.actor.householdId,
      position: meals.length,
      createdByLabel: ctx.actor.label,
      createdAt: new Date().toISOString(),
    });
    await ctx.repo.updateRecipe(ctx.actor.householdId, recipeId, { lastCookedOn: new Date().toISOString() });
  }
  await rebuildWeek(ctx, week.id);
  return getList(ctx);
}

export async function removeRecipeFromWeek(ctx: Ctx, recipeId: string): Promise<ListView> {
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (!week) return getList(ctx);
  await ctx.repo.removeMeal(week.id, recipeId);
  await rebuildWeek(ctx, week.id);
  return getList(ctx);
}

async function savedForDeck(ctx: Ctx) {
  const [recipes, feedback] = await Promise.all([
    ctx.repo.listRecipes(ctx.actor.householdId),
    ctx.repo.listFeedback(ctx.actor.householdId),
  ]);
  const latest = new Map<string, (typeof feedback)[number]>();
  for (const row of feedback) {
    const current = latest.get(row.recipeId);
    if (!current || current.createdAt < row.createdAt) latest.set(row.recipeId, row);
  }
  return { recipes, latest };
}

export async function generateDeck(ctx: Ctx, input: { steer?: Steer; skipTitles?: string[] }): Promise<{ cards: DeckCard[] }> {
  const steer = input.steer ?? {};
  const { recipes, latest } = await savedForDeck(ctx);
  const savedTitles = recipes.map((recipe) => recipe.title);
  const savedKeys = new Set(savedTitles.map((title) => canonicalName(title)));
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  const meals = week ? await ctx.repo.listMeals(week.id) : [];
  const planned = meals.flatMap((meal) => {
    const recipe = recipes.find((row) => row.id === meal.recipeId);
    return recipe ? [recipe.title] : [];
  });
  const classics = catalogIdeas().filter(
    (idea) => idea.freshness === "classic" && !savedKeys.has(canonicalName(idea.title)),
  );
  const feedbackNotes = recipes.flatMap((recipe) => {
    const row = latest.get(recipe.id);
    return row ? [{ title: recipe.title, sentiment: row.sentiment }] : [];
  });
  const fresh = await suggestFreshIdeas({
    count: 3,
    steer,
    savedTitles,
    feedback: feedbackNotes,
    excludeTitles: [...savedTitles, ...(input.skipTitles ?? [])],
  });
  const cards = buildDeck({
    saved: recipes.map((recipe) => ({
      id: recipe.id,
      title: recipe.title,
      summary: recipe.summary,
      tags: recipe.tags,
      isBatchCook: recipe.isBatchCook,
      hiddenVegNotes: recipe.hiddenVegNotes,
      mealType: recipe.mealType,
      favourite: recipe.favourite,
      imageUrl: recipe.imageUrl,
      feedback: latest.get(recipe.id)?.sentiment ?? null,
    })),
    ideas: [...classics, ...fresh],
    steer,
    excludeTitles: [...planned, ...(input.skipTitles ?? [])],
  });
  return { cards };
}

export async function saveIdea(ctx: Ctx, idea: Idea, addToWeek: boolean): Promise<{ recipe: Recipe; list: ListView | null }> {
  if (!idea.title?.trim()) throw new ServiceError(400, "That idea needs a name");
  const recipes = await ctx.repo.listRecipes(ctx.actor.householdId);
  let recipe = recipes.find((row) => canonicalName(row.title) === canonicalName(idea.title)) ?? null;
  if (!recipe) {
    const draft: RecipeDraft = await draftRecipeForIdea({
      title: idea.title.trim(),
      blurb: idea.blurb ?? "",
      tags: idea.tags ?? [],
      isBatchCook: Boolean(idea.isBatchCook),
      hiddenVeg: idea.hiddenVeg ?? "",
      freshness: idea.freshness ?? "new",
      mealType: idea.mealType === "lunch" ? "lunch" : "dinner",
    });
    recipe = await createRecipe(ctx, { ...recipeFromDraft(ctx, draft, "suggestion") });
  }
  const list = addToWeek ? await addRecipeToWeek(ctx, recipe.id) : null;
  return { recipe, list };
}
