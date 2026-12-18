"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MealPhoto } from "@/components/meal-photo";
import { useShoppingList } from "@/components/use-shopping-list";
import { displayName } from "@/lib/domain/names";
import { groceryFallbackSrc, groceryIconSrc } from "@/lib/domain/grocery-icons";
import { SECTIONS, type Section } from "@/lib/types";
import type { ListView } from "@/lib/services/shopping";

const SECTION_LABEL: Record<Section, string> = {
  Produce: "Fruit & veg",
  Bakery: "Bakery",
  "Dairy & eggs": "Dairy & eggs",
  "Meat & fish": "Meat & fish",
  Pantry: "Cupboard",
  Frozen: "Frozen",
  Household: "Household",
  Other: "Other",
};

export type CookMeal = {
  recipeId: string;
  title: string;
  mealType: "dinner" | "lunch";
  imageUrl: string | null;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  hiddenVegNotes: string;
  ingredients: Array<{ name: string; quantity: string }>;
  steps: string[];
};

function cookMeta(meal: CookMeal) {
  const total = (meal.prepMinutes ?? 0) + (meal.cookMinutes ?? 0);
  const parts = [
    total > 0 ? `${total} min` : "",
    meal.servings ? `Serves ${meal.servings}` : "",
    meal.mealType === "lunch" ? "Lunch" : "",
  ].filter(Boolean);
  return parts.join(" · ");
}

function TileImage({ name }: { name: string }) {
  const preferred = groceryIconSrc(name);
  const fallback = groceryFallbackSrc(name);
  const [src, setSrc] = useState(preferred);
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      onError={() => {
        if (src !== fallback) setSrc(fallback);
        else if (src !== "/groceries/bag.webp") setSrc("/groceries/bag.webp");
      }}
    />
  );
}

export function ShopCook({ initial, meals }: { initial: ListView; meals: CookMeal[] }) {
  const { list, pending, flip, run, decideStapleAction, finishShopAction } = useShoppingList(initial);
  const [recipeId, setRecipeId] = useState(meals[0]?.recipeId ?? "");
  const [confirmFinish, setConfirmFinish] = useState(false);
  useEffect(() => {
    if (meals.length === 0) return;
    if (!meals.some((meal) => meal.recipeId === recipeId)) setRecipeId(meals[0].recipeId);
  }, [meals, recipeId]);

  const groups = SECTIONS.map((section) => ({
    section,
    items: list.items
      .filter((item) => item.section === section)
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name)),
  })).filter((group) => group.items.length > 0);
  const countLabel = list.items.length === 1 ? "1 item" : `${list.items.length} items`;
  const meal = meals.find((item) => item.recipeId === recipeId) ?? meals[0] ?? null;

  return (
    <div className="shop-cook">
      <div className="jump-bar">
        <nav className="jump-nav" aria-label="Shop and cook">
          <a href="#shop">Shop</a>
          <a href="#cook">Cook ↓</a>
        </nav>
      </div>
      <div className="shop-columns">
        <section className="panel" id="shop">
          <header className="panel-head">
            <h1>Groceries</h1>
            <div className="panel-meta">
              <small aria-live="polite">{countLabel}</small>
              <Link href="/kitchen">Kitchen</Link>
            </div>
          </header>

          {list.pendingStaples.map((staple) => (
            <div className="ask" key={staple.name}>
              <strong>{staple.name} this week?</strong>
              <div className="ask-actions">
                <button className="button sage" type="button" disabled={pending} onClick={() => run(() => decideStapleAction(staple.name, true))}>
                  Yes
                </button>
                <button className="button quiet" type="button" disabled={pending} onClick={() => run(() => decideStapleAction(staple.name, false))}>
                  Not this time
                </button>
              </div>
            </div>
          ))}

          {groups.length === 0 ? (
            <p className="empty-copy">
              Nothing to buy yet. <Link href="/kitchen">Add something</Link>
              {meals.length === 0 ? (
                <>
                  , or <Link href="/plan">pick a recipe</Link>
                </>
              ) : null}
              .
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.section}>
                <h2>{SECTION_LABEL[group.section]}</h2>
                <div className="grid">
                  {group.items.map((item) => {
                    const label = displayName(item.name, item.quantity, item.unit);
                    return (
                      <label className="tile" key={item.id}>
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => flip(item.id, !item.checked)}
                        />
                        <span>
                          <TileImage name={item.name} />
                          {label}
                          <small>{item.quantityLabel || "\u00a0"}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))
          )}

          {list.week && list.items.length > 0 ? (
            confirmFinish ? (
              <div className="finish-confirm">
                <p>Finish this shop? Anything still unticked comes back next time.</p>
                <button
                  className="button primary"
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(async () => {
                      const next = await finishShopAction();
                      setConfirmFinish(false);
                      return next;
                    })
                  }
                >
                  That’s the shop
                </button>
                <button className="button quiet" type="button" onClick={() => setConfirmFinish(false)}>
                  Not yet
                </button>
              </div>
            ) : (
              <button className="finish" type="button" onClick={() => setConfirmFinish(true)}>
                Finish this shop
              </button>
            )
          ) : null}
        </section>

        <section className="panel" id="cook">
          {meal ? (
            <>
              <MealPhoto key={meal.recipeId} title={meal.title} imageUrl={meal.imageUrl} priority className="cook-hero" showFallbackTitle={false} />
              {meals.length > 1 ? (
                <div className="meal-switch" role="tablist" aria-label="This week’s recipes">
                  {meals.map((item) => (
                    <button
                      key={item.recipeId}
                      type="button"
                      role="tab"
                      aria-selected={item.recipeId === meal.recipeId}
                      onClick={() => setRecipeId(item.recipeId)}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              ) : null}
              <h1>{meal.title}</h1>
              {cookMeta(meal) ? <p className="cook-meta">{cookMeta(meal)}</p> : null}
              {meal.hiddenVegNotes ? <p className="cook-note">{meal.hiddenVegNotes}</p> : null}
              <details className="cook-ingredients">
                <summary>Ingredients</summary>
                <ul>
                  {meal.ingredients.map((ingredient, index) => (
                    <li key={`${ingredient.name}-${index}`}>
                      {ingredient.quantity ? `${ingredient.quantity} ${ingredient.name}` : ingredient.name}
                    </li>
                  ))}
                </ul>
              </details>
              <ol className="cook-steps">
                {meal.steps.map((step, index) => (
                  <li key={`${meal.recipeId}-${index}`}>
                    <p>{step}</p>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <div className="empty-cook">
              <h1>Cook</h1>
              <p>Nothing planned this week.</p>
              <Link className="button quiet" href="/plan">
                Review recipes
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
