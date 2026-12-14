import { describe, expect, it } from "vitest";
import { composeShoppingList, rolloverFromLines, scaledIngredients } from "@/lib/domain/list-builder";
import { canonicalName, itemKey, parseQuickAdd } from "@/lib/domain/names";
import type { Ingredient } from "@/lib/types";

const mince = (quantity: number, unit = "g"): Ingredient => ({
  name: "beef mince",
  quantity,
  unit,
  section: "Meat & fish",
});

describe("composeShoppingList", () => {
  it("merges duplicate ingredients and converts weight units", () => {
    const { lines } = composeShoppingList({
      meals: [
        {
          recipeId: "pie",
          title: "Cottage pie",
          ingredients: [mince(500), { name: "tinned chickpeas", quantity: 1, unit: "tin" }],
          isBatchCook: false,
          batchMultiplier: 2,
        },
        {
          recipeId: "lasagne",
          title: "Lasagne",
          ingredients: [mince(1, "kg"), { name: "chickpeas", quantity: 200, unit: "g" }],
          isBatchCook: false,
          batchMultiplier: 2,
        },
      ],
      manuals: [],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });

    const beef = lines.find((line) => line.key === itemKey("mince", "g"));
    expect(beef?.quantity).toBe(1.5);
    expect(beef?.unit).toBe("kg");
    expect(beef?.detail).toContain("Cottage pie");
    expect(beef?.detail).toContain("Lasagne");
    expect(lines.filter((line) => line.key.startsWith("chickpea|"))).toHaveLength(2);
  });

  it("counts tinned goods in tins and merges them with a tin one-off", () => {
    const { lines } = composeShoppingList({
      meals: [
        {
          recipeId: "tuna",
          title: "Tuna pittas",
          ingredients: [
            { name: "tinned tuna", quantity: 4, unit: "piece" },
            { name: "onion", quantity: 2, unit: "piece" },
          ],
          isBatchCook: true,
          batchMultiplier: 1,
        },
      ],
      manuals: [
        { name: "tuna", quantity: 2, unit: "tin", source: "one_off", addedByLabel: "Alex" },
        { name: "onion", quantity: 1, unit: null, source: "one_off", addedByLabel: "Alex" },
      ],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });
    const tuna = lines.find((line) => line.key === itemKey("tinned tuna", "piece"));
    expect(tuna?.quantity).toBe(6);
    expect(tuna?.unit).toBe("tin");
    const onion = lines.find((line) => line.key === itemKey("onion", null));
    expect(onion?.quantity).toBe(3);
    expect(onion?.unit).toBeNull();
    expect(onion?.name).toBe("Onions");

    const { lines: sticks } = composeShoppingList({
      meals: [
        {
          recipeId: "sticks",
          title: "Sticks",
          ingredients: [{ name: "celery", quantity: 3, unit: "piece" }],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });
    expect(sticks.find((line) => line.key.startsWith("celery"))?.name).toBe("Celery");
  });

  it("does not merge different units", () => {
    const { lines } = composeShoppingList({
      meals: [
        {
          recipeId: "a",
          title: "A",
          ingredients: [
            { name: "paprika", quantity: 1, unit: "tbsp" },
            { name: "paprika", quantity: 10, unit: "g" },
          ],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });
    expect(lines).toHaveLength(2);
  });

  it("scales batch-cook recipes and leaves ordinary recipes alone", () => {
    const batch = scaledIngredients({
      recipeId: "pie",
      title: "Cottage pie",
      ingredients: [mince(600), { name: "onion", quantity: 1, unit: null }],
      isBatchCook: true,
      batchMultiplier: 2,
    });
    expect(batch[0]?.quantity).toBe(1200);
    expect(batch[1]?.quantity).toBe(2);

    const plain = scaledIngredients({
      recipeId: "salad",
      title: "Salad",
      ingredients: [mince(600)],
      isBatchCook: false,
      batchMultiplier: 2,
    });
    expect(plain[0]?.quantity).toBe(600);
  });

  it("treats staples as a minimum, asks before adding butter, and skips off staples", () => {
    const staples = [
      { name: "Milk", quantity: 2, unit: "L", section: "Dairy & eggs" as const, mode: "always" as const },
      { name: "Butter", quantity: 250, unit: "g", section: "Dairy & eggs" as const, mode: "ask" as const },
      { name: "Biscuits", quantity: 1, unit: "pack", section: "Pantry" as const, mode: "off" as const },
    ];
    const base = {
      meals: [
        {
          recipeId: "pie",
          title: "Cottage pie",
          ingredients: [{ name: "milk", quantity: 100, unit: "ml" }],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [{ name: "milk", quantity: 1, unit: "L", source: "one_off" as const, addedByLabel: "Alex" }],
      dismissals: [],
      satisfied: [],
    };

    const pending = composeShoppingList({ ...base, staples, stapleDecisions: {} });
    const milk = pending.lines.find((line) => line.key === itemKey("milk", "ml"));
    expect(milk?.quantity).toBe(2);
    expect(milk?.unit).toBe("l");
    expect(milk?.detail).toContain("Every shop");
    expect(pending.pendingStaples.map((staple) => staple.name)).toEqual(["Butter"]);
    expect(pending.lines.some((line) => canonicalName(line.name) === "butter")).toBe(false);
    expect(pending.lines.some((line) => canonicalName(line.name) === "biscuit")).toBe(false);

    const yes = composeShoppingList({
      ...base,
      staples,
      stapleDecisions: { butter: true },
    });
    expect(yes.pendingStaples).toHaveLength(0);
    expect(yes.lines.find((line) => line.key === itemKey("butter", "g"))?.detail).toBe("Asked for this shop");

    const no = composeShoppingList({
      ...base,
      staples,
      stapleDecisions: { butter: false },
    });
    expect(no.lines.some((line) => line.key === itemKey("butter", "g"))).toBe(false);
  });

  it("lets a large recipe raise the staple amount", () => {
    const { lines } = composeShoppingList({
      meals: [
        {
          recipeId: "custard",
          title: "Custard",
          ingredients: [{ name: "milk", quantity: 3, unit: "L" }],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [],
      staples: [{ name: "Milk", quantity: 2, unit: "L", section: "Dairy & eggs", mode: "always" }],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });
    expect(lines.find((line) => line.key === itemKey("milk", "l"))?.quantity).toBe(3);
  });

  it("subtracts what is already bought, including partial amounts", () => {
    const input = {
      meals: [
        {
          recipeId: "pie",
          title: "Cottage pie",
          ingredients: [mince(500)],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [{ name: "nappies", quantity: null, unit: null, source: "one_off" as const, addedByLabel: "Butler" }],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
    };

    const partial = composeShoppingList({
      ...input,
      satisfied: [{ name: "beef mince", quantity: 200, unit: "g" }],
    });
    expect(partial.lines.find((line) => line.key === itemKey("mince", "g"))?.quantity).toBe(300);
    expect(partial.lines.find((line) => line.key === itemKey("nappies", null))?.addedByLabel).toBe("Butler");
    expect(partial.lines.find((line) => line.key === itemKey("nappies", null))?.section).toBe("Household");

    const done = composeShoppingList({
      ...input,
      satisfied: [{ name: "beef mince", quantity: 500, unit: "g" }],
    });
    expect(done.lines.some((line) => line.key === itemKey("mince", "g"))).toBe(false);

    const unspecifiedBought = composeShoppingList({
      ...input,
      satisfied: [{ name: "nappies", quantity: null, unit: null }],
    });
    expect(unspecifiedBought.lines.some((line) => line.key === itemKey("nappies", null))).toBe(false);
  });

  it("drops dismissed recipe lines but keeps a later one-off of the same thing", () => {
    const { lines } = composeShoppingList({
      meals: [
        {
          recipeId: "pie",
          title: "Cottage pie",
          ingredients: [{ name: "carrot", quantity: 3, unit: null }],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [{ name: "carrots", quantity: 2, unit: null, source: "one_off", addedByLabel: "Sam" }],
      staples: [{ name: "Carrots", quantity: 1, unit: "bag", section: "Produce", mode: "always" }],
      stapleDecisions: {},
      dismissals: [itemKey("carrot", null)],
      satisfied: [],
    });
    const carrots = lines.find((line) => line.key === itemKey("carrot", null));
    expect(carrots?.quantity).toBe(2);
    expect(carrots?.addedByLabel).toBe("Sam");
    expect(carrots?.sources.every((source) => source.type === "one_off")).toBe(true);
  });

  it("skips rolled-over ingredients when that recipe is planned again", () => {
    const again = composeShoppingList({
      meals: [
        {
          recipeId: "pie",
          title: "Cottage pie",
          ingredients: [mince(500)],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [
        {
          name: "Beef mince",
          quantity: 500,
          unit: "g",
          source: "rollover",
          recipeId: "pie",
          addedByLabel: "Alex",
        },
      ],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });
    expect(again.lines.find((line) => line.key === itemKey("mince", "g"))?.quantity).toBe(500);

    const notPlanned = composeShoppingList({
      ...again,
      meals: [],
      manuals: [
        {
          name: "Beef mince",
          quantity: 500,
          unit: "g",
          source: "rollover",
          recipeId: "pie",
          addedByLabel: "Alex",
        },
      ],
      staples: [],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });
    expect(notPlanned.lines.find((line) => line.key === itemKey("mince", "g"))?.quantity).toBe(500);
    expect(notPlanned.lines[0]?.detail).toContain("last shop");
  });

  it("puts a quick-added household item next to merged food", () => {
    expect(parseQuickAdd("nappies")).toEqual({ name: "nappies", quantity: null, unit: null });
    expect(parseQuickAdd("2 avocados")).toEqual({ name: "avocados", quantity: 2, unit: null });
    expect(parseQuickAdd("500g beef mince")).toEqual({ name: "beef mince", quantity: 500, unit: "g" });
    expect(parseQuickAdd("2 L milk")).toEqual({ name: "milk", quantity: 2, unit: "l" });
  });
});

describe("rolloverFromLines", () => {
  it("keeps unmet one-offs and recipe amounts and drops staple-only lines", () => {
    const { lines } = composeShoppingList({
      meals: [
        {
          recipeId: "pie",
          title: "Cottage pie",
          ingredients: [mince(500), { name: "milk", quantity: 100, unit: "ml" }],
          isBatchCook: false,
          batchMultiplier: 1,
        },
      ],
      manuals: [{ name: "nappies", quantity: null, unit: null, source: "one_off", addedByLabel: "Butler" }],
      staples: [
        { name: "Milk", quantity: 2, unit: "L", section: "Dairy & eggs", mode: "always" },
        { name: "Eggs", quantity: 12, unit: null, section: "Dairy & eggs", mode: "always" },
      ],
      stapleDecisions: {},
      dismissals: [],
      satisfied: [],
    });

    const drafts = rolloverFromLines(lines);
    expect(drafts.find((draft) => canonicalName(draft.name) === "nappy")?.addedByLabel).toBe("Butler");
    expect(drafts.find((draft) => canonicalName(draft.name) === "beef mince")?.quantity).toBe(500);
    expect(drafts.some((draft) => canonicalName(draft.name) === "egg")).toBe(false);
    const milk = drafts.find((draft) => canonicalName(draft.name) === "milk");
    expect(milk?.quantity).toBe(100);
    expect(milk?.unit).toBe("ml");
    expect(milk?.recipeId).toBe("pie");
  });
});
