import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { canonicalName } from "@/lib/domain/names";
import { MemoryRepository } from "@/lib/data/memory-repository";
import { addRecipeToWeek } from "@/lib/services/planning";
import { importSeedRecipes } from "@/lib/seed/import";
import { loadStarterRecipes, parseSeedDocument, starterImageUrl } from "@/lib/seed/parse";
import type { Actor } from "@/lib/types";

const householdId = "house-seed";

async function kitchen() {
  const repo = new MemoryRepository();
  await repo.createHousehold({
    household: { id: householdId, name: "Our kitchen", inviteCode: "MALTA1", createdAt: new Date().toISOString() },
    profile: { id: "alex", householdId, displayName: "Alex", createdAt: new Date().toISOString() },
    staples: [],
  });
  const actor: Actor = { kind: "member", householdId, label: "Alex", userId: "alex", tokenId: null };
  return { repo, ctx: { repo, actor } };
}

describe("starter recipes", () => {
  it("reads the committed collection", () => {
    const recipes = loadStarterRecipes();
    expect(recipes).toHaveLength(17);
    expect(recipes.filter((recipe) => recipe.mealType === "lunch")).toHaveLength(3);
    expect(recipes.filter((recipe) => recipe.mealType === "dinner")).toHaveLength(14);
    expect(recipes.filter((recipe) => recipe.favourite)).toHaveLength(11);
    expect(recipes.filter((recipe) => recipe.isBatchCook)).toHaveLength(8);
    const tuna = recipes.find((recipe) => canonicalName(recipe.title) === "bulk tuna salad pitta filling");
    expect(tuna?.mealType).toBe("lunch");
    expect(tuna?.isBatchCook).toBe(true);
    expect(tuna?.batchMultiplier).toBe(1);
    expect(tuna?.ingredients.find((item) => canonicalName(item.name) === "tuna")).toMatchObject({ quantity: 4, unit: "tin" });
    expect(tuna?.hiddenVegNotes).toContain("Celery");
    expect(tuna?.servings).toBe(8);
    expect(tuna?.imageUrl).toBeFalsy();
    expect(starterImageUrl("bulk-tuna-salad-pitta-filling", undefined)).toBeNull();
  });

  it("accepts a wrapped recipes array and snake_case fields", () => {
    const parsed = parseSeedDocument({
      recipes: [
        {
          title: "Pitta filling",
          meal_type: "lunch",
          batch_cook: true,
          hidden_veg: [{ vegetable: "celery", how_hidden: "diced in" }],
          ingredients: [{ name: "tinned tuna", quantity: "2", unit: "piece", section: "pantry" }],
          steps: ["Mix it."],
        },
      ],
    });
    expect(parsed[0]?.mealType).toBe("lunch");
    expect(parsed[0]?.ingredients[0]).toMatchObject({ name: "tuna", quantity: 2, unit: "tin", section: "Pantry" });
  });

  it("loads into a household once, then updates in place", async () => {
    const { ctx } = await kitchen();
    const first = await importSeedRecipes(ctx, loadStarterRecipes());
    expect(first).toEqual({ created: 17, updated: 0 });
    const again = await importSeedRecipes(ctx, loadStarterRecipes());
    expect(again).toEqual({ created: 0, updated: 17 });
    const saved = await ctx.repo.listRecipes(householdId);
    expect(saved).toHaveLength(17);
    const tunaRecipe = saved.find((recipe) => recipe.mealType === "lunch" && recipe.isBatchCook);
    expect(tunaRecipe?.imageUrl).toBeNull();

    const list = await addRecipeToWeek(ctx, saved.find((recipe) => recipe.mealType === "lunch" && recipe.isBatchCook)!.id);
    expect(list.meals).toEqual([
      expect.objectContaining({ title: "Bulk Tuna Salad Pitta Filling", mealType: "lunch", isBatchCook: true }),
    ]);
    const tuna = list.items.find((item) => canonicalName(item.name) === "tuna");
    expect(tuna?.quantity).toBe(4);
    expect(tuna?.unit).toBe("tin");
    const mince = list.items.find((item) => canonicalName(item.name) === "beef mince");
    expect(mince).toBeUndefined();
  });

  it("stores the public starter photo and writes it again on a later load", async () => {
    const previous = process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://kitchen.supabase.co/";
    try {
      const expected = "https://kitchen.supabase.co/storage/v1/object/public/recipe-images/starter/bulk-tuna-salad-pitta-filling.webp";
      const { ctx } = await kitchen();
      await importSeedRecipes(ctx, loadStarterRecipes());
      const saved = await ctx.repo.listRecipes(householdId);
      const tuna = saved.find((recipe) => recipe.mealType === "lunch" && recipe.isBatchCook);
      expect(tuna?.imageUrl).toBe(expected);
      await ctx.repo.updateRecipe(householdId, tuna!.id, { imageUrl: null });
      await importSeedRecipes(ctx, loadStarterRecipes());
      const refilled = await ctx.repo.listRecipes(householdId);
      expect(refilled.find((recipe) => recipe.id === tuna!.id)?.imageUrl).toBe(expected);
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      else process.env.NEXT_PUBLIC_SUPABASE_URL = previous;
    }
  });

  it("keeps the readable copy next to the JSON", () => {
    const markdown = readFileSync(path.join(process.cwd(), "data", "recipes.md"), "utf8");
    expect(markdown).toContain("Bulk Tuna Salad Pitta Filling");
    expect(markdown).toContain("Hidden-Veg Cottage Pie");
  });
});
