"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createRecipeAction, updateRecipeAction } from "@/app/actions";
import { tap, toast } from "@/components/toast";
import { SECTIONS, type Ingredient, type MealType, type Recipe, type Section } from "@/lib/types";

type Draft = {
  title: string;
  summary: string;
  hiddenVegNotes: string;
  mealType: MealType;
  isBatchCook: boolean;
  batchMultiplier: number;
  ingredients: Ingredient[];
  steps: string[];
  tags: string[];
};

export function RecipeForm({ recipe }: { recipe?: Recipe }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({
    title: recipe?.title ?? "",
    summary: recipe?.summary ?? "",
    hiddenVegNotes: recipe?.hiddenVegNotes ?? "",
    mealType: recipe?.mealType === "lunch" ? "lunch" : "dinner",
    isBatchCook: recipe?.isBatchCook ?? false,
    batchMultiplier: recipe?.batchMultiplier ?? 2,
    ingredients: recipe?.ingredients?.length ? recipe.ingredients : [{ name: "", quantity: null, unit: null, section: "Produce" }],
    steps: recipe?.steps?.length ? recipe.steps : [""],
    tags: recipe?.tags ?? [],
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    tap();
    const input = {
      ...draft,
      tags: draft.tags,
      ingredients: draft.ingredients.filter((ingredient) => ingredient.name.trim()),
      steps: draft.steps.filter((step) => step.trim()),
    };
    if (recipe) toast("Saved.");
    start(async () => {
      try {
        if (recipe) {
          await updateRecipeAction(recipe.id, input);
          router.refresh();
        } else {
          const created = await createRecipeAction(input);
          router.push(`/recipes/${created.id}`);
        }
      } catch {
        setError("The recipe stayed on the counter.");
        toast("The recipe stayed on the counter.");
      }
    });
  }

  return (
    <div className="stack">
      <label className="stack">
        <span className="section-label">Name</span>
        <input className="field" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
      </label>
      <label className="stack">
        <span className="section-label">What it’s like</span>
        <textarea className="field" value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} />
      </label>
      <label className="stack">
        <span className="section-label">Where the veg hides</span>
        <textarea className="field" value={draft.hiddenVegNotes} onChange={(event) => setDraft({ ...draft, hiddenVegNotes: event.target.value })} />
      </label>
      <div className="chips" role="group" aria-label="Meal">
        {(["dinner", "lunch"] as const).map((mealType) => (
          <button
            key={mealType}
            className={`chip ${draft.mealType === mealType ? "on" : ""}`}
            type="button"
            aria-pressed={draft.mealType === mealType}
            onClick={() => setDraft({ ...draft, mealType })}
          >
            {mealType === "lunch" ? "Lunch" : "Dinner"}
          </button>
        ))}
      </div>
      <div className="split">
        <label className="small">
          <input
            type="checkbox"
            checked={draft.isBatchCook}
            onChange={(event) => setDraft({ ...draft, isBatchCook: event.target.checked })}
          />{" "}
          Batch cook
        </label>
        {draft.isBatchCook ? (
          <label className="small">
            Scale{" "}
            <input
              className="field"
              style={{ width: 72, display: "inline-block" }}
              type="number"
              min={1}
              max={6}
              step={0.5}
              value={draft.batchMultiplier}
              onChange={(event) => setDraft({ ...draft, batchMultiplier: Number(event.target.value) })}
            />
            ×
          </label>
        ) : null}
      </div>
      <div className="stack">
        <span className="section-label">Ingredients · 2 adults, 2 small kids</span>
        {draft.ingredients.map((ingredient, index) => (
          <div className="ing-row" key={index}>
            <input
              className="field"
              inputMode="decimal"
              placeholder="Qty"
              value={ingredient.quantity ?? ""}
              onChange={(event) => updateIngredient(index, { quantity: event.target.value === "" ? null : Number(event.target.value) })}
            />
            <input className="field" placeholder="Carrots" value={ingredient.name} onChange={(event) => updateIngredient(index, { name: event.target.value })} />
            <input className="field" placeholder="g" value={ingredient.unit ?? ""} onChange={(event) => updateIngredient(index, { unit: event.target.value || null })} />
            <select
              className="field"
              value={ingredient.section ?? "Other"}
              onChange={(event) => updateIngredient(index, { section: event.target.value as Section })}
              aria-label="Shop section"
            >
              {SECTIONS.map((section) => (
                <option key={section}>{section}</option>
              ))}
            </select>
          </div>
        ))}
        <button
          className="button quiet"
          type="button"
          onClick={() => setDraft({ ...draft, ingredients: [...draft.ingredients, { name: "", quantity: null, unit: null, section: "Produce" }] })}
        >
          Add ingredient
        </button>
      </div>
      <div className="stack">
        <span className="section-label">Steps</span>
        {draft.steps.map((step, index) => (
          <textarea
            key={index}
            className="field"
            value={step}
            onChange={(event) => {
              const steps = [...draft.steps];
              steps[index] = event.target.value;
              setDraft({ ...draft, steps });
            }}
          />
        ))}
        <button className="button quiet" type="button" onClick={() => setDraft({ ...draft, steps: [...draft.steps, ""] })}>
          Add step
        </button>
      </div>
      {error ? <p>{error}</p> : null}
      <button className="button primary full" type="button" disabled={pending || !draft.title.trim()} onClick={save}>
        {pending ? "Saving…" : recipe ? "Save changes" : "Save recipe"}
      </button>
    </div>
  );

  function updateIngredient(index: number, patch: Partial<Ingredient>) {
    const ingredients = draft.ingredients.map((ingredient, itemIndex) => (itemIndex === index ? { ...ingredient, ...patch } : ingredient));
    setDraft({ ...draft, ingredients });
  }
}
