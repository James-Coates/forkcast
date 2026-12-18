import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import recipes from "../../../data/recipes.json";
import { GROCERY_ICONS, groceryIconName } from "@/lib/domain/grocery-icons";

const samples: Array<[string, string]> = [
  ["garlic clove", "garlic"],
  ["onion", "onion"],
  ["ginger", "ginger"],
  ["lime", "lime"],
  ["coriander", "coriander"],
  ["carrot", "carrot"],
  ["coconut milk", "coconut-milk"],
  ["rice", "rice"],
  ["spaghetti", "spaghetti"],
  ["black pepper", "pepper-mill"],
  ["red pepper", "pepper"],
  ["chopped tomatoes", "tomato-tin"],
  ["tomato purée", "tomato-tin"],
  ["sweet potato", "sweet-potato"],
  ["nappies", "nappies"],
  ["toilet paper", "toilet-paper"],
  ["fruit for the kids", "apple"],
  ["breadcrumbs", "flour"],
  ["chicken stock cube", "stock-cube"],
  ["goat's cheese", "cheese"],
  ["washing-up liquid", "box"],
];

describe("grocery icons", () => {
  it("maps the pilot items and the awkward names", () => {
    for (const [name, icon] of samples) expect(groceryIconName(name), name).toBe(icon);
  });

  it("gives every starter ingredient a real icon file", () => {
    const files = new Set(
      readdirSync(path.join(process.cwd(), "public/groceries"))
        .filter((file) => file.endsWith(".webp"))
        .map((file) => file.replace(/\.webp$/, "")),
    );
    for (const icon of GROCERY_ICONS) expect(files.has(icon), icon).toBe(true);
    const names = new Set<string>();
    for (const recipe of recipes) {
      for (const ingredient of recipe.ingredients) names.add(ingredient.name);
    }
    for (const name of names) {
      const icon = groceryIconName(name);
      expect(GROCERY_ICONS, name).toContain(icon);
      expect(files.has(icon), `${name} → ${icon}`).toBe(true);
    }
  });
});
