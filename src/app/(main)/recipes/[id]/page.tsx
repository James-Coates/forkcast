import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteRecipe, FeedbackBar } from "@/components/feedback";
import { MealPhoto } from "@/components/meal-photo";
import { PhotoRefresh } from "@/components/photo-refresh";
import { RecipeForm } from "@/components/recipe-form";
import { getSessionActor } from "@/lib/auth/session";
import { displayName, formatQuantity } from "@/lib/domain/names";
import { getRepository } from "@/lib/data/get-repository";
import { getRecipeDetail } from "@/lib/services/recipes";
import { ServiceError } from "@/lib/services/errors";

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  try {
    const { recipe, feedback } = await getRecipeDetail({ repo, actor }, id);
    const latest = feedback[0]?.sentiment ?? null;
    return (
      <main className="screen">
        <Link href="/recipes" className="small">
          ← Recipes
        </Link>
        <MealPhoto title={recipe.title} imageUrl={recipe.imageUrl} priority className="meal-photo-page" />
        <PhotoRefresh recipeId={recipe.id} />
        <header>
          <p className="eyebrow">
            {recipe.mealType === "lunch" ? "Lunch" : "Dinner"}
            {recipe.isBatchCook ? ` · batch ×${recipe.batchMultiplier}` : ""}
            {recipe.favourite ? "" : " · new idea"}
          </p>
          <h1>{recipe.title}</h1>
          <p className="muted">{recipe.summary}</p>
          <p className="small muted">
            {[
              recipe.servings ? `Serves ${recipe.servings}` : "",
              recipe.prepMinutes ? `${recipe.prepMinutes} min prep` : "",
              recipe.cookMinutes ? `${recipe.cookMinutes} min cook` : "",
              `Written down by ${recipe.createdByLabel}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </header>
        {recipe.hiddenVegNotes ? <p className="callout">{recipe.hiddenVegNotes}</p> : null}
        <section>
          <h2 className="section-label">Ingredients</h2>
          {recipe.ingredients.map((ingredient, index) => (
            <div className="list-row" key={`${ingredient.name}-${index}`}>
              <span />
              <div className="name">
                {displayName(ingredient.name, ingredient.quantity, ingredient.unit)}
                {ingredient.quantity != null ? <span className="muted"> · {formatQuantity(ingredient.quantity, ingredient.unit)}</span> : null}
              </div>
            </div>
          ))}
        </section>
        <section>
          <h2 className="section-label">Steps</h2>
          <ol className="steps">
            {recipe.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <FeedbackBar recipeId={recipe.id} current={latest} />
        <details className="card">
          <summary>Edit this recipe</summary>
          <div style={{ marginTop: 12 }}>
            <RecipeForm recipe={recipe} />
          </div>
        </details>
        <DeleteRecipe id={recipe.id} title={recipe.title} />
      </main>
    );
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) notFound();
    throw error;
  }
}
