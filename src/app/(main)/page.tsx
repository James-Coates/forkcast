import { LiveList } from "@/components/live-list";
import { ShopCook, type CookMeal } from "@/components/shop-cook";
import { getSessionActor } from "@/lib/auth/session";
import { displayName, formatQuantity } from "@/lib/domain/names";
import { getRepository } from "@/lib/data/get-repository";
import { getList } from "@/lib/services/shopping";
import { isSupabaseConfigured } from "@/lib/supabase/clients";

export default async function HomePage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const [list, recipes] = await Promise.all([getList({ repo, actor }), repo.listRecipes(actor.householdId)]);
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const meals: CookMeal[] = list.meals.flatMap((meal) => {
    const recipe = byId.get(meal.recipeId);
    if (!recipe) return [];
    return [
      {
        recipeId: recipe.id,
        title: recipe.title,
        mealType: meal.mealType,
        imageUrl: recipe.imageUrl,
        servings: recipe.servings,
        prepMinutes: recipe.prepMinutes,
        cookMinutes: recipe.cookMinutes,
        hiddenVegNotes: recipe.hiddenVegNotes,
        ingredients: recipe.ingredients.map((ingredient) => ({
          name: displayName(ingredient.name, ingredient.quantity, ingredient.unit),
          quantity: formatQuantity(ingredient.quantity, ingredient.unit),
        })),
        steps: recipe.steps,
      },
    ];
  });

  return (
    <>
      <LiveList householdId={actor.householdId} mode={isSupabaseConfigured() ? "supabase" : "poll"} />
      <ShopCook initial={list} meals={meals} />
    </>
  );
}
