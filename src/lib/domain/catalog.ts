import { canonicalName } from "@/lib/domain/names";
import type { Idea, Ingredient, MealType, Steer } from "@/lib/types";

export type RecipeDraft = {
  title: string;
  summary: string;
  ingredients: Ingredient[];
  steps: string[];
  hiddenVegNotes: string;
  tags: string[];
  isBatchCook: boolean;
  batchMultiplier: number;
  mealType: MealType;
};

type Entry = Idea & { draft: RecipeDraft };

function entry(
  idea: Omit<Idea, "mealType"> & { mealType?: MealType },
  draft: Omit<RecipeDraft, "title" | "tags" | "isBatchCook" | "hiddenVegNotes" | "batchMultiplier" | "mealType"> & {
    hiddenVegNotes?: string;
  },
): Entry {
  const mealType = idea.mealType ?? "dinner";
  return {
    ...idea,
    mealType,
    draft: {
      title: idea.title,
      tags: idea.tags,
      isBatchCook: idea.isBatchCook,
      hiddenVegNotes: draft.hiddenVegNotes ?? idea.hiddenVeg,
      mealType,
      summary: draft.summary,
      ingredients: draft.ingredients,
      steps: draft.steps,
      batchMultiplier: idea.isBatchCook ? 2 : 1,
    },
  };
}

const P = "Produce" as const;
const M = "Meat & fish" as const;
const D = "Dairy & eggs" as const;
const N = "Pantry" as const;
const B = "Bakery" as const;

const CATALOG: Entry[] = [
  entry(
    {
      title: "Hidden-veg cottage pie",
      blurb: "The mince hides a whole tray of vegetables. Makes a second night with almost no work.",
      tags: ["beef", "batch", "pie"],
      isBatchCook: true,
      hiddenVeg: "Carrot, courgette and spinach grated into the mince.",
      freshness: "classic",
    },
    {
      summary: "A deep pie for two adults and two small kids, with enough for another night if you batch it.",
      ingredients: [
        { name: "Beef mince", quantity: 600, unit: "g", section: M },
        { name: "Onion", quantity: 1, unit: null, section: P },
        { name: "Carrot", quantity: 2, unit: null, section: P },
        { name: "Courgette", quantity: 1, unit: null, section: P },
        { name: "Spinach", quantity: 80, unit: "g", section: P },
        { name: "Chopped tomatoes", quantity: 400, unit: "g", section: N },
        { name: "Tomato puree", quantity: 1, unit: "tbsp", section: N },
        { name: "Beef stock cube", quantity: 1, unit: null, section: N },
        { name: "Potatoes", quantity: 900, unit: "g", section: P },
        { name: "Butter", quantity: 30, unit: "g", section: D },
        { name: "Milk", quantity: 80, unit: "ml", section: D },
        { name: "Cheddar", quantity: 40, unit: "g", section: D },
      ],
      steps: [
        "Heat the oven to 200°C. Peel and chop the potatoes and boil them until soft.",
        "Grate the carrot and courgette. Chop the onion. Wilt the spinach and chop it small.",
        "Brown the mince with the onion. Stir in the grated veg, spinach, tomatoes, puree and stock. Simmer 15 minutes.",
        "Mash the potatoes with the butter and milk. Spread over the mince, scatter the cheddar, and bake 25 minutes.",
      ],
    },
  ),
  entry(
    {
      title: "Hidden-veg lasagne",
      blurb: "A proper tray of lasagne. The sauce is where the vegetables go to hide.",
      tags: ["beef", "batch", "pasta"],
      isBatchCook: true,
      hiddenVeg: "Carrot, courgette and spinach cooked into the ragù.",
      freshness: "classic",
    },
    {
      summary: "One tray for dinner tonight and lunch tomorrow. Seasoned mildly for the kids.",
      ingredients: [
        { name: "Beef mince", quantity: 500, unit: "g", section: M },
        { name: "Lasagne sheets", quantity: 250, unit: "g", section: N },
        { name: "Onion", quantity: 1, unit: null, section: P },
        { name: "Carrot", quantity: 2, unit: null, section: P },
        { name: "Courgette", quantity: 1, unit: null, section: P },
        { name: "Spinach", quantity: 80, unit: "g", section: P },
        { name: "Chopped tomatoes", quantity: 400, unit: "g", section: N },
        { name: "Butter", quantity: 40, unit: "g", section: D },
        { name: "Plain flour", quantity: 40, unit: "g", section: N },
        { name: "Milk", quantity: 500, unit: "ml", section: D },
        { name: "Cheddar", quantity: 120, unit: "g", section: D },
      ],
      steps: [
        "Grate the carrot and courgette. Brown the mince and onion, then stir the veg, spinach and tomatoes through. Simmer 15 minutes.",
        "Melt the butter, stir in the flour, then whisk in the milk until it thickens. Take it off the heat and stir in most of the cheddar.",
        "Layer ragù, lasagne sheets and cheese sauce in a dish. Finish with sauce and the rest of the cheddar.",
        "Bake at 190°C for 35 minutes, until bubbling. Rest 10 minutes so it cuts cleanly.",
      ],
    },
  ),
  entry(
    {
      title: "Tuscan chicken",
      blurb: "Creamy chicken with tomatoes. Spinach goes in at the end and wilts away.",
      tags: ["chicken"],
      isBatchCook: false,
      hiddenVeg: "A handful of spinach wilted into the sauce.",
      freshness: "classic",
    },
    {
      summary: "Weeknight chicken in a mild cream sauce. Serve with potatoes so the kids have something familiar.",
      ingredients: [
        { name: "Chicken breast", quantity: 4, unit: null, section: M },
        { name: "Cherry tomatoes", quantity: 250, unit: "g", section: P },
        { name: "Spinach", quantity: 100, unit: "g", section: P },
        { name: "Garlic", quantity: 2, unit: "clove", section: P },
        { name: "Double cream", quantity: 150, unit: "ml", section: D },
        { name: "Parmesan", quantity: 30, unit: "g", section: D },
        { name: "Olive oil", quantity: 1, unit: "tbsp", section: N },
        { name: "Potatoes", quantity: 700, unit: "g", section: P },
      ],
      steps: [
        "Boil or roast the potatoes. Season the chicken lightly and brown it in the oil. Set it aside.",
        "In the same pan, soften the garlic and tomatoes until they slump.",
        "Pour in the cream, return the chicken, and simmer 10 minutes until cooked through.",
        "Stir in the spinach and parmesan until the leaves wilt. Serve with the potatoes.",
      ],
    },
  ),
  entry(
    {
      title: "Fried chicken with sweet potato fries",
      blurb: "Crispy chicken, sweet potato fries, and a little grated carrot in the crumb.",
      tags: ["chicken"],
      isBatchCook: false,
      hiddenVeg: "Finely grated carrot mixed into the breadcrumb coating.",
      freshness: "classic",
    },
    {
      summary: "The dinner they ask for. The carrot in the coating is invisible once it's golden.",
      ingredients: [
        { name: "Chicken thigh", quantity: 700, unit: "g", section: M },
        { name: "Sweet potato", quantity: 800, unit: "g", section: P },
        { name: "Carrot", quantity: 1, unit: null, section: P },
        { name: "Egg", quantity: 1, unit: null, section: D },
        { name: "Plain flour", quantity: 50, unit: "g", section: N },
        { name: "Breadcrumbs", quantity: 80, unit: "g", section: N },
        { name: "Paprika", quantity: 1, unit: "tsp", section: N },
        { name: "Oil", quantity: 3, unit: "tbsp", section: N },
      ],
      steps: [
        "Heat the oven to 220°C. Cut the sweet potatoes into fries, toss with a spoon of oil and salt, and bake 25 minutes.",
        "Grate the carrot very finely and mix it into the breadcrumbs with the paprika.",
        "Dust the chicken in flour, dip in beaten egg, then press into the crumbs.",
        "Fry or oven-bake the chicken until the coating is deep gold and the meat is cooked. Serve with the fries.",
      ],
    },
  ),
  entry(
    {
      title: "Lemon baked fish",
      blurb: "Mild white fish, lemon, and broccoli. Quietly reliable.",
      tags: ["fish"],
      isBatchCook: false,
      hiddenVeg: "Broccoli chopped small and roasted beside the fish.",
      freshness: "classic",
    },
    {
      summary: "A gentle fish dinner. Nothing spicy, nothing surprising except how fast it is.",
      ingredients: [
        { name: "White fish fillet", quantity: 500, unit: "g", section: M },
        { name: "Lemon", quantity: 1, unit: null, section: P },
        { name: "Broccoli", quantity: 300, unit: "g", section: P },
        { name: "Potatoes", quantity: 700, unit: "g", section: P },
        { name: "Butter", quantity: 20, unit: "g", section: D },
        { name: "Olive oil", quantity: 1, unit: "tbsp", section: N },
      ],
      steps: [
        "Heat the oven to 200°C. Cut the potatoes into chunks and start them roasting with oil.",
        "Put the fish in a small dish with butter and lemon slices. Bake 12–15 minutes.",
        "Chop the broccoli into small florets and roast or steam it until just tender.",
        "Serve the fish with potatoes, broccoli and an extra squeeze of lemon for the adults.",
      ],
    },
  ),
  entry(
    {
      title: "Tomato, chickpea and spinach salad",
      blurb: "A bright lunch. Pitta on the side so nobody is left hungry.",
      tags: ["salad", "vegetarian", "lunch"],
      isBatchCook: false,
      hiddenVeg: "Spinach chopped and tossed through so it's not a pile of leaves.",
      freshness: "classic",
      mealType: "lunch",
    },
    {
      summary: "The salad that still feels like dinner, with pitta so nobody is left hungry.",
      ingredients: [
        { name: "Chickpeas", quantity: 400, unit: "g", section: N },
        { name: "Tomatoes", quantity: 400, unit: "g", section: P },
        { name: "Spinach", quantity: 80, unit: "g", section: P },
        { name: "Cucumber", quantity: 1, unit: null, section: P },
        { name: "Lemon", quantity: 1, unit: null, section: P },
        { name: "Olive oil", quantity: 2, unit: "tbsp", section: N },
        { name: "Feta", quantity: 80, unit: "g", section: D },
        { name: "Pitta", quantity: 4, unit: null, section: B },
      ],
      steps: [
        "Drain the chickpeas. Chop the tomatoes and cucumber.",
        "Chop the spinach small and toss it with the chickpeas, tomatoes and cucumber.",
        "Dress with olive oil and lemon. Crumble the feta on top.",
        "Warm the pittas and let the kids scoop.",
      ],
    },
  ),
  entry(
    {
      title: "Sneaky turkey meatballs",
      blurb: "A new one. Turkey balls with carrot inside, and a tomato sauce everyone already likes.",
      tags: ["turkey", "batch"],
      isBatchCook: true,
      hiddenVeg: "Grated carrot and courgette mixed into the meatballs.",
      freshness: "new",
    },
    {
      summary: "Batch them. Half for tonight's pasta, half for the freezer or tomorrow.",
      ingredients: [
        { name: "Turkey mince", quantity: 500, unit: "g", section: M },
        { name: "Carrot", quantity: 2, unit: null, section: P },
        { name: "Courgette", quantity: 1, unit: null, section: P },
        { name: "Onion", quantity: 1, unit: null, section: P },
        { name: "Breadcrumbs", quantity: 40, unit: "g", section: N },
        { name: "Egg", quantity: 1, unit: null, section: D },
        { name: "Passata", quantity: 500, unit: "g", section: N },
        { name: "Pasta", quantity: 400, unit: "g", section: N },
      ],
      steps: [
        "Grate the carrot, courgette and onion. Squeeze out a bit of water.",
        "Mix with the turkey, breadcrumbs and egg. Roll into small balls.",
        "Brown the balls, pour over the passata and simmer 15 minutes.",
        "Boil the pasta and toss it with the sauce. The batch multiplier covers a second meal.",
      ],
    },
  ),
  entry(
    {
      title: "Cauliflower mac",
      blurb: "Macaroni cheese, with the cauliflower blended into the sauce.",
      tags: ["pasta", "vegetarian"],
      isBatchCook: false,
      hiddenVeg: "Cauliflower blended smooth into the cheese sauce.",
      freshness: "new",
    },
    {
      summary: "Tastes like the mac they already love. The cauliflower never appears as a floret.",
      ingredients: [
        { name: "Macaroni", quantity: 350, unit: "g", section: N },
        { name: "Cauliflower", quantity: 1, unit: null, section: P },
        { name: "Milk", quantity: 400, unit: "ml", section: D },
        { name: "Cheddar", quantity: 150, unit: "g", section: D },
        { name: "Butter", quantity: 20, unit: "g", section: D },
        { name: "Plain flour", quantity: 20, unit: "g", section: N },
      ],
      steps: [
        "Boil the macaroni. Steam the cauliflower until very soft.",
        "Melt the butter, stir in the flour and milk, and simmer until thick.",
        "Blend the cauliflower into the sauce with most of the cheddar until smooth.",
        "Fold through the pasta, top with the rest of the cheese, and grill until patched with gold.",
      ],
    },
  ),
  entry(
    {
      title: "Mild coconut fish curry",
      blurb: "A gentle coconut curry. Sweet potato does the hiding.",
      tags: ["fish"],
      isBatchCook: false,
      hiddenVeg: "Sweet potato and spinach simmered into the sauce.",
      freshness: "new",
    },
    {
      summary: "Coconut, not chilli. Sweet potato makes it soft and familiar.",
      ingredients: [
        { name: "White fish fillet", quantity: 500, unit: "g", section: M },
        { name: "Sweet potato", quantity: 400, unit: "g", section: P },
        { name: "Spinach", quantity: 80, unit: "g", section: P },
        { name: "Coconut milk", quantity: 400, unit: "ml", section: N },
        { name: "Mild curry powder", quantity: 1, unit: "tbsp", section: N },
        { name: "Garlic", quantity: 1, unit: "clove", section: P },
        { name: "Rice", quantity: 300, unit: "g", section: N },
        { name: "Lemon", quantity: 1, unit: null, section: P },
      ],
      steps: [
        "Start the rice. Cube the sweet potato and simmer it in the coconut milk with garlic and curry powder.",
        "When the potato is soft, add the fish in chunks and cook 6 minutes.",
        "Stir in the spinach until it wilts. Taste, and stop there — no extra chilli.",
        "Serve over rice with lemon.",
      ],
    },
  ),
  entry(
    {
      title: "Veg-packed pitta pizzas",
      blurb: "Pittas, passata, cheese, and a grated veg layer they won't clock.",
      tags: ["vegetarian"],
      isBatchCook: false,
      hiddenVeg: "Grated courgette and carrot under the cheese.",
      freshness: "new",
    },
    {
      summary: "Hands-on dinner. Useful on a night when nobody wants to wait.",
      ingredients: [
        { name: "Pitta", quantity: 4, unit: null, section: B },
        { name: "Passata", quantity: 200, unit: "g", section: N },
        { name: "Courgette", quantity: 1, unit: null, section: P },
        { name: "Carrot", quantity: 1, unit: null, section: P },
        { name: "Mozzarella", quantity: 150, unit: "g", section: D },
        { name: "Sweetcorn", quantity: 100, unit: "g", section: P },
      ],
      steps: [
        "Heat the oven to 220°C. Grate the courgette and carrot and squeeze them dry.",
        "Spread passata on the pittas, then a thin layer of the grated veg.",
        "Add sweetcorn and mozzarella.",
        "Bake 8–10 minutes until the cheese melts and the pitta crisps.",
      ],
    },
  ),
  entry(
    {
      title: "Hidden-carrot chicken nuggets",
      blurb: "Homemade nuggets. Carrot is blended into the chicken before the crumb.",
      tags: ["chicken"],
      isBatchCook: false,
      hiddenVeg: "Carrot blended into the chicken mixture.",
      freshness: "new",
    },
    {
      summary: "A softer, milder nugget than the shop ones, with fries on the side.",
      ingredients: [
        { name: "Chicken breast", quantity: 500, unit: "g", section: M },
        { name: "Carrot", quantity: 1, unit: null, section: P },
        { name: "Egg", quantity: 1, unit: null, section: D },
        { name: "Breadcrumbs", quantity: 80, unit: "g", section: N },
        { name: "Sweet potato", quantity: 700, unit: "g", section: P },
        { name: "Oil", quantity: 2, unit: "tbsp", section: N },
      ],
      steps: [
        "Heat the oven to 220°C and start the sweet potato fries.",
        "Blend or very finely mince the chicken with the grated carrot.",
        "Shape nuggets, dip in egg and breadcrumbs.",
        "Bake on an oiled tray for 15–18 minutes, turning once, until cooked through.",
      ],
    },
  ),
  entry(
    {
      title: "Spinach pesto pasta",
      blurb: "Green pasta that is mostly cheese and spinach, not a pile of leaves.",
      tags: ["pasta", "vegetarian"],
      isBatchCook: false,
      hiddenVeg: "Spinach blended into the pesto with cheese.",
      freshness: "new",
    },
    {
      summary: "The green is the sauce. Cherry tomatoes on top for colour.",
      ingredients: [
        { name: "Pasta", quantity: 400, unit: "g", section: N },
        { name: "Spinach", quantity: 120, unit: "g", section: P },
        { name: "Parmesan", quantity: 40, unit: "g", section: D },
        { name: "Olive oil", quantity: 3, unit: "tbsp", section: N },
        { name: "Garlic", quantity: 1, unit: "clove", section: P },
        { name: "Lemon", quantity: 1, unit: null, section: P },
        { name: "Cherry tomatoes", quantity: 200, unit: "g", section: P },
      ],
      steps: [
        "Boil the pasta. Wilt the spinach in a splash of water, then squeeze it.",
        "Blend the spinach with parmesan, garlic, olive oil and a squeeze of lemon.",
        "Toss the pasta with the sauce, loosening it with a spoon of pasta water.",
        "Halve the tomatoes and fold them through. Serve straight away.",
      ],
    },
  ),
];

export function catalogIdeas(): Idea[] {
  return CATALOG.map(({ draft: _draft, ...idea }) => idea);
}

export function findCatalogDraft(title: string): RecipeDraft | null {
  const key = canonicalName(title);
  const found = CATALOG.find((entry) => canonicalName(entry.title) === key);
  return found ? structuredClone(found.draft) : null;
}

export function fallbackIdeas(input: { steer: Steer; excludeTitles: string[]; count: number }): Idea[] {
  const excluded = new Set(input.excludeTitles.map((title) => canonicalName(title)));
  const pool = catalogIdeas().filter((idea) => idea.freshness === "new" && !excluded.has(canonicalName(idea.title)));
  const scored = pool
    .map((idea) => {
      let score = 0;
      const text = `${idea.title} ${idea.tags.join(" ")}`;
      if (input.steer.chicken) score += /chicken/i.test(text) ? 3 : -1;
      if (input.steer.fish) score += /fish/i.test(text) ? 3 : -1;
      if (input.steer.batch) score += idea.isBatchCook ? 3 : 0;
      return { idea, score };
    })
    .sort((a, b) => b.score - a.score);
  const picked = scored.slice(0, input.count).map((row) => row.idea);
  if (picked.length >= input.count) return picked;
  const classics = catalogIdeas().filter(
    (idea) => idea.freshness === "classic" && !excluded.has(canonicalName(idea.title)) && !picked.includes(idea),
  );
  return [...picked, ...classics].slice(0, input.count);
}

export function draftUnknown(idea: Idea): RecipeDraft {
  const title = idea.title.trim();
  const text = `${title} ${idea.tags.join(" ")}`;
  const ingredients: Ingredient[] = [];
  if (/chicken/i.test(text)) ingredients.push({ name: "Chicken breast", quantity: 500, unit: "g", section: M });
  else if (/fish|salmon|cod|prawn/i.test(text)) ingredients.push({ name: "White fish fillet", quantity: 500, unit: "g", section: M });
  else if (/salad/i.test(text)) ingredients.push({ name: "Tomatoes", quantity: 400, unit: "g", section: P });
  else ingredients.push({ name: "Turkey mince", quantity: 500, unit: "g", section: M });
  ingredients.push(
    { name: "Carrot", quantity: 2, unit: null, section: P },
    { name: "Courgette", quantity: 1, unit: null, section: P },
    { name: "Onion", quantity: 1, unit: null, section: P },
    { name: "Passata", quantity: 400, unit: "g", section: N },
  );
  if (/pasta|spaghetti|lasagne/i.test(text)) ingredients.push({ name: "Pasta", quantity: 400, unit: "g", section: N });
  else if (!/salad/i.test(text)) ingredients.push({ name: "Potatoes", quantity: 700, unit: "g", section: P });

  return {
    title,
    summary: idea.blurb || `A mild dinner for two adults and two small kids.`,
    ingredients,
    steps: [
      "Grate the carrot and courgette finely so they cook away.",
      "Soften the onion, then cook the main ingredient through.",
      "Stir in the grated vegetables and passata and simmer until soft and mild.",
      "Serve with the potatoes or pasta. Give the recipe a once-over — this is a starting draft.",
    ],
    hiddenVegNotes: idea.hiddenVeg || "Carrot and courgette grated in.",
    tags: idea.tags,
    isBatchCook: idea.isBatchCook,
    batchMultiplier: idea.isBatchCook ? 2 : 1,
    mealType: idea.mealType === "lunch" ? "lunch" : "dinner",
  };
}

export const HOUSEHOLD_BRIEF = {
  place: "Malta",
  diners: "2 adults and 2 small children",
  mealsPerWeek: "3 or 4 dinners, plus a lunch or two",
  style: "Hide vegetables inside food the kids will actually eat. Mild seasoning, no chilli, no alcohol.",
  favourites: [
    "hidden-veg cottage pie",
    "hidden-veg lasagne",
    "Tuscan chicken",
    "fried chicken with sweet potato fries",
    "fish",
    "tomato, chickpea and spinach salad",
  ],
};
