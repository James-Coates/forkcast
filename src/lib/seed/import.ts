import { canonicalName } from "@/lib/domain/names";
import type { Ctx } from "@/lib/services/context";
import { createRecipe, updateRecipe } from "@/lib/services/recipes";
import type { SeedRecipe } from "@/lib/seed/parse";

export async function importSeedRecipes(ctx: Ctx, recipes: SeedRecipe[]) {
  const existing = await ctx.repo.listRecipes(ctx.actor.householdId);
  const byTitle = new Map(existing.map((recipe) => [canonicalName(recipe.title), recipe]));
  let created = 0;
  let updated = 0;
  for (const seed of recipes) {
    const match = byTitle.get(canonicalName(seed.title));
    if (match) {
      const recipe = await updateRecipe(ctx, match.id, seed);
      byTitle.set(canonicalName(recipe.title), recipe);
      updated += 1;
    } else {
      const recipe = await createRecipe(ctx, seed);
      byTitle.set(canonicalName(recipe.title), recipe);
      created += 1;
    }
  }
  return { created, updated };
}
