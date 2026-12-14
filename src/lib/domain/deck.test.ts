import { describe, expect, it } from "vitest";
import { buildDeck } from "@/lib/domain/deck";
import type { Idea } from "@/lib/types";
import type { SavedRecipe } from "@/lib/domain/deck";

const ideas: Idea[] = ([
  {
    title: "Hidden-veg cottage pie",
    blurb: "A tray of veg disappears into the mince.",
    tags: ["beef", "batch"],
    isBatchCook: true,
    hiddenVeg: "Carrot and courgette",
    freshness: "classic",
  },
  {
    title: "Tuscan chicken",
    blurb: "Creamy chicken, spinach stirred in late.",
    tags: ["chicken"],
    isBatchCook: false,
    hiddenVeg: "Spinach",
    freshness: "classic",
  },
  {
    title: "Lemon baked fish",
    blurb: "Mild fish, greens on the side.",
    tags: ["fish"],
    isBatchCook: false,
    hiddenVeg: "Broccoli",
    freshness: "classic",
  },
  {
    title: "Sneaky turkey meatballs",
    blurb: "New to you. Carrot vanishes into the balls.",
    tags: ["turkey"],
    isBatchCook: true,
    hiddenVeg: "Carrot",
    freshness: "new",
  },
  {
    title: "Cauliflower mac",
    blurb: "Cheese sauce with cauliflower blended in.",
    tags: ["pasta"],
    isBatchCook: false,
    hiddenVeg: "Cauliflower",
    freshness: "new",
  },
  {
    title: "Mild coconut fish curry",
    blurb: "A gentle curry the kids can eat.",
    tags: ["fish"],
    isBatchCook: false,
    hiddenVeg: "Sweet potato",
    freshness: "new",
  },
  {
    title: "Hidden-carrot chicken nuggets",
    blurb: "Homemade nuggets with carrot in the mix.",
    tags: ["chicken"],
    isBatchCook: false,
    hiddenVeg: "Carrot",
    freshness: "new",
  },
] satisfies Array<Omit<Idea, "mealType">>).map((idea) => ({ ...idea, mealType: "dinner" as const }));

function saved(partial: Partial<SavedRecipe> & Pick<SavedRecipe, "id" | "title">): SavedRecipe {
  return {
    summary: "A family favourite.",
    tags: [],
    isBatchCook: false,
    hiddenVegNotes: "Veg tucked in.",
    feedback: null,
    mealType: "dinner",
    favourite: true,
    ...partial,
  };
}

describe("buildDeck", () => {
  it("mixes saved meals, a batch option, and new ideas", () => {
    const deck = buildDeck({
      saved: [saved({ id: "1", title: "Tomato chickpea salad", tags: ["salad"], feedback: "loved" })],
      ideas,
      steer: {},
    });
    expect(deck.length).toBeGreaterThanOrEqual(5);
    expect(deck.some((card) => card.isBatchCook)).toBe(true);
    expect(deck.filter((card) => card.freshness === "new").length).toBeGreaterThanOrEqual(2);
    expect(new Set(deck.map((card) => card.title)).size).toBe(deck.length);
  });

  it("steers toward chicken and batch cooking", () => {
    const chicken = buildDeck({ saved: [], ideas, steer: { chicken: true } });
    expect(chicken.filter((card) => /chicken/i.test(card.title)).length).toBeGreaterThanOrEqual(2);

    const batch = buildDeck({ saved: [], ideas, steer: { batch: true } });
    expect(batch[0]?.isBatchCook).toBe(true);
  });

  it("drops meals the kids refused and favours ones they loved", () => {
    const deck = buildDeck({
      saved: [
        saved({ id: "no", title: "Plain boiled fish", tags: ["fish"], feedback: "refused" }),
        saved({ id: "yes", title: "Cheesy pasta", tags: ["pasta"], feedback: "loved" }),
        saved({ id: "ok", title: "Rice bowls", feedback: null }),
      ],
      ideas,
      steer: {},
    });
    expect(deck.some((card) => card.title === "Plain boiled fish")).toBe(false);
    const lovedIndex = deck.findIndex((card) => card.title === "Cheesy pasta");
    const plainIndex = deck.findIndex((card) => card.title === "Rice bowls");
    expect(lovedIndex).toBeGreaterThanOrEqual(0);
    if (plainIndex >= 0) expect(lovedIndex).toBeLessThan(plainIndex);
  });

  it("excludes meals already on the week and titles just skipped", () => {
    const deck = buildDeck({
      saved: [],
      ideas,
      steer: {},
      excludeTitles: ["Tuscan chicken", "Sneaky turkey meatballs"],
    });
    expect(deck.some((card) => card.title === "Tuscan chicken")).toBe(false);
    expect(deck.some((card) => card.title === "Sneaky turkey meatballs")).toBe(false);
  });

  it("keeps a lunch or two beside the dinners", () => {
    const deck = buildDeck({
      saved: [saved({ id: "lunch", title: "Bulk tuna salad pitta filling", mealType: "lunch", isBatchCook: true, favourite: true })],
      ideas,
      steer: {},
    });
    expect(deck.some((card) => card.mealType === "lunch")).toBe(true);
    expect(deck.filter((card) => card.mealType === "dinner").length).toBeGreaterThanOrEqual(3);
  });

  it("puts lunches first when asked", () => {
    const deck = buildDeck({
      saved: [saved({ id: "lunch", title: "Bulk tuna salad pitta filling", mealType: "lunch", favourite: true })],
      ideas,
      steer: { lunch: true },
    });
    expect(deck[0]?.mealType).toBe("lunch");
  });
});
