import { RecipeForm } from "@/components/recipe-form";

export const metadata = { title: "New recipe" };

export default function NewRecipePage() {
  return (
    <main className="screen">
      <header>
        <p className="eyebrow">Write it down</p>
        <h1>New recipe</h1>
      </header>
      <RecipeForm />
    </main>
  );
}
