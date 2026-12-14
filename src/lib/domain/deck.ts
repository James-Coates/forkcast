import { canonicalName } from "@/lib/domain/names";
import type { DeckCard, Idea, Recipe, Sentiment, Steer } from "@/lib/types";

export type SavedRecipe = Pick<
  Recipe,
  "id" | "title" | "summary" | "tags" | "isBatchCook" | "hiddenVegNotes" | "mealType" | "favourite"
> & {
  feedback: Sentiment | null;
  imageUrl?: string | null;
};

const CHICKEN = /\b(chicken|nugget)\b/i;
const FISH = /\b(fish|salmon|cod|prawn|tuna)\b/i;

function matchesChicken(title: string, tags: string[]) {
  return CHICKEN.test(title) || tags.some((tag) => CHICKEN.test(tag));
}

function matchesFish(title: string, tags: string[]) {
  return FISH.test(title) || tags.some((tag) => FISH.test(tag));
}

function scoreSaved(recipe: SavedRecipe, steer: Steer): number {
  if (recipe.feedback === "refused") return -100;
  let score = recipe.feedback === "loved" ? 6 : recipe.feedback === "mixed" ? 2 : 1;
  const chicken = matchesChicken(recipe.title, recipe.tags);
  const fish = matchesFish(recipe.title, recipe.tags);
  if (steer.chicken) score += chicken ? 5 : -2;
  if (steer.fish) score += fish ? 5 : -2;
  if (steer.batch) score += recipe.isBatchCook ? 5 : -1;
  if (steer.lunch) score += recipe.mealType === "lunch" ? 6 : -1;
  if (steer.fresh) score -= 3;
  return score;
}

function scoreIdea(idea: Idea, steer: Steer): number {
  let score = idea.freshness === "new" ? 2 : 1;
  const chicken = matchesChicken(idea.title, idea.tags);
  const fish = matchesFish(idea.title, idea.tags);
  if (steer.chicken) score += chicken ? 5 : -2;
  if (steer.fish) score += fish ? 5 : -2;
  if (steer.batch) score += idea.isBatchCook ? 5 : -1;
  if (steer.lunch) score += idea.mealType === "lunch" ? 6 : -1;
  if (steer.fresh && idea.freshness === "new") score += 4;
  return score;
}

function cardFromSaved(recipe: SavedRecipe): DeckCard {
  return {
    key: `saved:${recipe.id}`,
    origin: "saved",
    recipeId: recipe.id,
    title: recipe.title,
    blurb: recipe.summary,
    tags: recipe.tags,
    isBatchCook: recipe.isBatchCook,
    hiddenVeg: recipe.hiddenVegNotes,
    freshness: recipe.favourite === false ? "new" : "saved",
    feedback: recipe.feedback,
    mealType: recipe.mealType === "lunch" ? "lunch" : "dinner",
    imageUrl: recipe.imageUrl ?? null,
  };
}

function cardFromIdea(idea: Idea): DeckCard {
  return {
    key: `idea:${canonicalName(idea.title)}`,
    origin: "idea",
    title: idea.title,
    blurb: idea.blurb,
    tags: idea.tags,
    isBatchCook: idea.isBatchCook,
    hiddenVeg: idea.hiddenVeg,
    freshness: idea.freshness,
    feedback: null,
    mealType: idea.mealType === "lunch" ? "lunch" : "dinner",
    imageUrl: null,
  };
}

export function buildDeck(input: {
  saved: SavedRecipe[];
  ideas: Idea[];
  steer: Steer;
  excludeTitles?: string[];
  limit?: number;
}): DeckCard[] {
  const limit = input.limit ?? 8;
  const excluded = new Set((input.excludeTitles ?? []).map((title) => canonicalName(title)));
  const seen = new Set<string>(excluded);

  const saved = input.saved
    .filter((recipe) => !seen.has(canonicalName(recipe.title)) && recipe.feedback !== "refused")
    .map((recipe) => ({ recipe, score: scoreSaved(recipe, input.steer) }))
    .filter((entry) => entry.score > -20)
    .sort((a, b) => b.score - a.score);

  const ideas = input.ideas
    .filter((idea) => !seen.has(canonicalName(idea.title)))
    .map((idea) => ({ idea, score: scoreIdea(idea, input.steer) }))
    .filter((entry) => entry.score > -10)
    .sort((a, b) => b.score - a.score);

  const savedCap = input.steer.fresh ? 2 : 4;
  const favourites = saved.filter((entry) => entry.recipe.favourite !== false);
  const suggestions = saved.filter((entry) => entry.recipe.favourite === false);
  const chosenSaved = favourites.slice(0, savedCap).map((entry) => cardFromSaved(entry.recipe));
  for (const card of chosenSaved) seen.add(canonicalName(card.title));

  const newIdeas = ideas.filter((entry) => entry.idea.freshness === "new" && !seen.has(canonicalName(entry.idea.title)));
  const classicIdeas = ideas.filter(
    (entry) => entry.idea.freshness !== "new" && !seen.has(canonicalName(entry.idea.title)),
  );

  const chosen: DeckCard[] = [];
  const takeIdea = (pool: Array<{ idea: Idea }>) => {
    const next = pool.find((entry) => !seen.has(canonicalName(entry.idea.title)));
    if (!next) return false;
    seen.add(canonicalName(next.idea.title));
    chosen.push(cardFromIdea(next.idea));
    return true;
  };

  const newTarget = Math.min(3, Math.max(2, newIdeas.length + suggestions.length));
  let addedNew = 0;
  for (const entry of suggestions) {
    if (addedNew >= newTarget) break;
    const title = canonicalName(entry.recipe.title);
    if (seen.has(title)) continue;
    seen.add(title);
    chosen.push(cardFromSaved(entry.recipe));
    addedNew += 1;
  }
  while (addedNew < newTarget && takeIdea(newIdeas)) addedNew += 1;

  for (const card of chosenSaved) {
    if (!seen.has(canonicalName(card.title)) || !chosen.some((item) => item.key === card.key)) {
      if (!chosen.some((item) => item.key === card.key)) chosen.push(card);
    }
  }
  while (chosen.filter((card) => card.freshness === "classic").length < 2 && takeIdea(classicIdeas)) {
    // fill with household classics they have not saved yet
  }

  const pool = [...chosen];
  const hasBatch = pool.some((card) => card.isBatchCook);
  if (!hasBatch) {
    const batch =
      saved.find((entry) => entry.recipe.isBatchCook && !seen.has(canonicalName(entry.recipe.title))) ??
      ideas.find((entry) => entry.idea.isBatchCook && !seen.has(canonicalName(entry.idea.title)));
    if (batch && "recipe" in batch) {
      seen.add(canonicalName(batch.recipe.title));
      pool.push(cardFromSaved(batch.recipe));
    } else if (batch && "idea" in batch) {
      seen.add(canonicalName(batch.idea.title));
      pool.push(cardFromIdea(batch.idea));
    }
  }

  while (pool.length < limit) {
    if (!takeIdea(newIdeas) && !takeIdea(classicIdeas) && !takeIdea(ideas)) break;
    const last = chosen[chosen.length - 1];
    if (last && !pool.includes(last)) pool.push(last);
  }

  const unique: DeckCard[] = [];
  const keys = new Set<string>();
  for (const card of pool) {
    const title = canonicalName(card.title);
    if (keys.has(title)) continue;
    keys.add(title);
    unique.push(card);
  }

  let ordered: DeckCard[];
  if (input.steer.batch && !input.steer.lunch) {
    const batch = unique.filter((card) => card.isBatchCook);
    const rest = unique.filter((card) => !card.isBatchCook);
    ordered = [...batch, ...rest];
  } else {
    const interleaved: DeckCard[] = [];
    const groups = [
      unique.filter((card) => card.freshness === "new"),
      unique.filter((card) => card.freshness === "saved"),
      unique.filter((card) => card.freshness === "classic"),
    ];
    while (interleaved.length < unique.length) {
      let progressed = false;
      for (const group of groups) {
        const next = group.shift();
        if (next) {
          interleaved.push(next);
          progressed = true;
        }
      }
      if (!progressed) break;
    }
    ordered = interleaved;
  }

  const titles = new Set(ordered.map((card) => canonicalName(card.title)));
  const lunchPool = [
    ...input.saved
      .filter((recipe) => recipe.mealType === "lunch" && recipe.feedback !== "refused" && !excluded.has(canonicalName(recipe.title)))
      .map((recipe) => cardFromSaved(recipe)),
    ...input.ideas
      .filter((idea) => idea.mealType === "lunch" && !excluded.has(canonicalName(idea.title)))
      .map((idea) => cardFromIdea(idea)),
  ];
  const available = new Set(lunchPool.map((card) => canonicalName(card.title)));
  const want = Math.min(input.steer.lunch ? 3 : 2, available.size);
  for (const lunch of lunchPool) {
    if (ordered.filter((card) => card.mealType === "lunch").length >= want) break;
    const key = canonicalName(lunch.title);
    if (titles.has(key)) continue;
    ordered.splice(Math.min(ordered.length, 1), 0, lunch);
    titles.add(key);
  }
  if (input.steer.lunch) {
    const lunches = ordered.filter((card) => card.mealType === "lunch");
    const rest = ordered.filter((card) => card.mealType !== "lunch");
    ordered = [...lunches, ...rest];
  }
  return ordered.slice(0, limit);
}
