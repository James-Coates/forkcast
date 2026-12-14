import { randomUUID } from "crypto";
import { normalizeSection, shoppingUnit, tidyIngredientName } from "@/lib/domain/names";
import type { RecipeDraft } from "@/lib/domain/catalog";
import type { Ctx } from "@/lib/services/context";
import { ServiceError } from "@/lib/services/errors";
import { rebuildWeek } from "@/lib/services/shopping";
import type { HiddenVeg, Ingredient, MealType, Recipe, RecipeFeedback, Sentiment } from "@/lib/types";

export type RecipeInput = {
  title: string;
  summary?: string;
  ingredients: Ingredient[];
  steps: string[];
  hiddenVegNotes?: string;
  hiddenVeg?: HiddenVeg[];
  isBatchCook?: boolean;
  batchMultiplier?: number;
  tags?: string[];
  source?: Recipe["source"];
  mealType?: MealType;
  favourite?: boolean;
  servings?: number | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  imageUrl?: string | null;
};

function cleanIngredients(ingredients: Ingredient[]): Ingredient[] {
  return ingredients
    .map((ingredient) => {
      const unit = shoppingUnit(ingredient.name, ingredient.unit);
      return {
        name: tidyIngredientName(ingredient.name, unit),
        quantity: ingredient.quantity == null || Number.isNaN(Number(ingredient.quantity)) ? null : Number(ingredient.quantity),
        unit,
        section: normalizeSection(ingredient.section ?? null),
      };
    })
    .filter((ingredient) => ingredient.name.length > 0);
}

function cleanHiddenVeg(items: HiddenVeg[] | undefined): HiddenVeg[] {
  return (items ?? [])
    .map((item) => ({ vegetable: item.vegetable.trim(), howHidden: item.howHidden.trim() }))
    .filter((item) => item.vegetable.length > 0)
    .slice(0, 12);
}

function cleanCount(value: number | null | undefined): number | null {
  if (value == null || Number.isNaN(Number(value))) return null;
  const rounded = Math.round(Number(value));
  if (rounded < 0 || rounded > 600) return null;
  return rounded;
}

function mealTypeOf(value: MealType | undefined): MealType {
  return value === "lunch" ? "lunch" : "dinner";
}

export function cleanImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (/^https:\/\/.+/i.test(trimmed)) return trimmed.slice(0, 500);
  return null;
}

function cleanSteps(steps: string[]) {
  return steps.map((step) => step.trim()).filter(Boolean);
}

export function recipeFromDraft(ctx: Ctx, draft: RecipeDraft, source: Recipe["source"]): Recipe {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    householdId: ctx.actor.householdId,
    title: draft.title.trim(),
    summary: draft.summary.trim(),
    ingredients: cleanIngredients(draft.ingredients),
    steps: cleanSteps(draft.steps),
    hiddenVegNotes: draft.hiddenVegNotes.trim(),
    hiddenVeg: [],
    isBatchCook: draft.isBatchCook,
    batchMultiplier: draft.isBatchCook ? Math.min(6, Math.max(1, draft.batchMultiplier || 2)) : 1,
    mealType: mealTypeOf(draft.mealType),
    favourite: source !== "suggestion",
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    imageUrl: null,
    tags: draft.tags.map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
    source,
    createdByLabel: ctx.actor.label,
    createdAt: now,
    updatedAt: now,
    lastCookedOn: null,
  };
}

async function refreshIfPlanned(ctx: Ctx, recipeId: string) {
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (!week) return;
  const meals = await ctx.repo.listMeals(week.id);
  if (meals.some((meal) => meal.recipeId === recipeId)) await rebuildWeek(ctx, week.id);
}

export async function listRecipes(ctx: Ctx) {
  const [recipes, feedback] = await Promise.all([
    ctx.repo.listRecipes(ctx.actor.householdId),
    ctx.repo.listFeedback(ctx.actor.householdId),
  ]);
  const latest = new Map<string, RecipeFeedback>();
  for (const row of feedback) {
    const current = latest.get(row.recipeId);
    if (!current || current.createdAt < row.createdAt) latest.set(row.recipeId, row);
  }
  return recipes.map((recipe) => ({ ...recipe, feedback: latest.get(recipe.id) ?? null }));
}

export async function getRecipeDetail(ctx: Ctx, recipeId: string) {
  const recipe = await ctx.repo.getRecipe(ctx.actor.householdId, recipeId);
  if (!recipe) throw new ServiceError(404, "Recipe not found");
  const feedback = (await ctx.repo.listFeedback(ctx.actor.householdId))
    .filter((row) => row.recipeId === recipeId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { recipe, feedback };
}

export async function createRecipe(ctx: Ctx, input: RecipeInput) {
  if (!input.title.trim()) throw new ServiceError(400, "Give the recipe a name");
  const now = new Date().toISOString();
  const recipe: Recipe = {
    id: randomUUID(),
    householdId: ctx.actor.householdId,
    title: input.title.trim(),
    summary: input.summary?.trim() ?? "",
    ingredients: cleanIngredients(input.ingredients),
    steps: cleanSteps(input.steps),
    hiddenVegNotes: input.hiddenVegNotes?.trim() ?? "",
    hiddenVeg: cleanHiddenVeg(input.hiddenVeg),
    isBatchCook: Boolean(input.isBatchCook),
    batchMultiplier: input.isBatchCook ? Math.min(6, Math.max(1, input.batchMultiplier || 2)) : 1,
    mealType: mealTypeOf(input.mealType),
    favourite: input.favourite ?? (input.source ?? "manual") !== "suggestion",
    servings: cleanCount(input.servings),
    prepMinutes: cleanCount(input.prepMinutes),
    cookMinutes: cleanCount(input.cookMinutes),
    imageUrl: cleanImageUrl(input.imageUrl),
    tags: (input.tags ?? []).map((tag) => tag.trim()).filter(Boolean).slice(0, 12),
    source: input.source ?? "manual",
    createdByLabel: ctx.actor.label,
    createdAt: now,
    updatedAt: now,
    lastCookedOn: null,
  };
  return ctx.repo.createRecipe(recipe);
}

export async function updateRecipe(ctx: Ctx, recipeId: string, input: Partial<RecipeInput>) {
  const existing = await ctx.repo.getRecipe(ctx.actor.householdId, recipeId);
  if (!existing) throw new ServiceError(404, "Recipe not found");
  const isBatchCook = input.isBatchCook ?? existing.isBatchCook;
  const recipe = await ctx.repo.updateRecipe(ctx.actor.householdId, recipeId, {
    title: input.title?.trim() || existing.title,
    summary: input.summary?.trim() ?? existing.summary,
    ingredients: input.ingredients ? cleanIngredients(input.ingredients) : existing.ingredients,
    steps: input.steps ? cleanSteps(input.steps) : existing.steps,
    hiddenVegNotes: input.hiddenVegNotes?.trim() ?? existing.hiddenVegNotes,
    hiddenVeg: input.hiddenVeg ? cleanHiddenVeg(input.hiddenVeg) : existing.hiddenVeg ?? [],
    isBatchCook,
    batchMultiplier: isBatchCook ? Math.min(6, Math.max(1, input.batchMultiplier ?? existing.batchMultiplier ?? 2)) : 1,
    mealType: input.mealType ? mealTypeOf(input.mealType) : existing.mealType === "lunch" ? "lunch" : "dinner",
    favourite: input.favourite ?? existing.favourite !== false,
    servings: input.servings === undefined ? existing.servings ?? null : cleanCount(input.servings),
    prepMinutes: input.prepMinutes === undefined ? existing.prepMinutes ?? null : cleanCount(input.prepMinutes),
    cookMinutes: input.cookMinutes === undefined ? existing.cookMinutes ?? null : cleanCount(input.cookMinutes),
    imageUrl: input.imageUrl === undefined ? existing.imageUrl ?? null : cleanImageUrl(input.imageUrl),
    tags: input.tags ? input.tags.map((tag) => tag.trim()).filter(Boolean).slice(0, 12) : existing.tags,
  });
  await refreshIfPlanned(ctx, recipeId);
  return recipe;
}

export async function deleteRecipe(ctx: Ctx, recipeId: string) {
  const existing = await ctx.repo.getRecipe(ctx.actor.householdId, recipeId);
  if (!existing) throw new ServiceError(404, "Recipe not found");
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (week) {
    await ctx.repo.removeMeal(week.id, recipeId);
    await rebuildWeek(ctx, week.id);
  }
  await ctx.repo.deleteRecipe(ctx.actor.householdId, recipeId);
}

export async function addRecipeFeedback(ctx: Ctx, recipeId: string, input: { sentiment: Sentiment; note?: string }) {
  const recipe = await ctx.repo.getRecipe(ctx.actor.householdId, recipeId);
  if (!recipe) throw new ServiceError(404, "Recipe not found");
  if (!["loved", "mixed", "refused"].includes(input.sentiment)) throw new ServiceError(400, "Unknown reaction");
  return ctx.repo.addFeedback({
    id: randomUUID(),
    recipeId,
    householdId: ctx.actor.householdId,
    sentiment: input.sentiment,
    note: input.note?.trim() ?? "",
    createdByLabel: ctx.actor.label,
    createdAt: new Date().toISOString(),
  });
}
