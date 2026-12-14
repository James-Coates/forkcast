import { SwipeDeck } from "@/components/swipe-deck";
import { getSessionActor } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";
import { generateDeck } from "@/lib/services/planning";
import { getList } from "@/lib/services/shopping";

export const metadata = { title: "Plan" };

export default async function PlanPage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const ctx = { repo, actor };
  const [deck, list] = await Promise.all([generateDeck(ctx, {}), getList(ctx)]);
  return (
    <main className="screen">
      <SwipeDeck
        initialCards={deck.cards}
        initialMeals={list.meals.map((meal) => ({
          recipeId: meal.recipeId,
          title: meal.title,
          isBatchCook: meal.isBatchCook,
          mealType: meal.mealType,
        }))}
      />
    </main>
  );
}
