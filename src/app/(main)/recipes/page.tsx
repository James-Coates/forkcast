import Link from "next/link";
import { MealPhoto } from "@/components/meal-photo";
import { RecipeSeed } from "@/components/recipe-seed";
import { getSessionActor } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";
import { listRecipes } from "@/lib/services/recipes";

export const metadata = { title: "Recipes" };

export default async function RecipesPage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const recipes = await listRecipes({ repo, actor });
  return (
    <main className="screen">
      <header className="split">
        <div>
          <p className="eyebrow">Your kitchen</p>
          <h1>Recipes</h1>
        </div>
        <Link className="button primary" href="/recipes/new">
          New
        </Link>
      </header>
      <RecipeSeed empty={recipes.length === 0} />
      {recipes.length === 0 ? (
        <section className="card stack">
          <h2>The book is blank. Honest.</h2>
          <p className="muted">Flick a keeper upward while you plan. It lands here with quantities, steps and where the veg hid.</p>
          <Link className="button sage" href="/plan">
            Find dinner
          </Link>
        </section>
      ) : (
        <div className="recipe-grid">
          {recipes.map((recipe) => (
            <Link key={recipe.id} href={`/recipes/${recipe.id}`} prefetch className="card recipe-card">
              <MealPhoto title={recipe.title} imageUrl={recipe.imageUrl} />
              <div className="split">
                <h2>{recipe.title}</h2>
                <span className="note">
                  {recipe.mealType === "lunch" ? "Lunch" : "Dinner"}
                  {recipe.isBatchCook ? ` · batch ×${recipe.batchMultiplier}` : ""}
                </span>
              </div>
              <p className="muted">{recipe.summary || recipe.hiddenVegNotes}</p>
              <div className="pills">
                {recipe.feedback?.sentiment === "loved" ? <span className="note sage">Kids loved it</span> : null}
                {recipe.feedback?.sentiment === "refused" ? <span className="note">Kids wouldn’t touch it</span> : null}
                <span className="note">By {recipe.createdByLabel}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
