import { ServiceError } from "@/lib/services/errors";
import type {
  ApiToken,
  Household,
  ListInput,
  ListItem,
  Profile,
  Recipe,
  RecipeFeedback,
  Staple,
  Week,
  WeekMeal,
} from "@/lib/types";
import type { HouseholdBundle, Repository, UncheckedDraft } from "@/lib/data/repository";

export type DatabaseState = {
  households: Household[];
  profiles: Profile[];
  tokens: ApiToken[];
  recipes: Recipe[];
  feedback: RecipeFeedback[];
  staples: Staple[];
  weeks: Week[];
  meals: WeekMeal[];
  items: ListItem[];
  inputs: ListInput[];
};

export function emptyState(): DatabaseState {
  return {
    households: [],
    profiles: [],
    tokens: [],
    recipes: [],
    feedback: [],
    staples: [],
    weeks: [],
    meals: [],
    items: [],
    inputs: [],
  };
}

function presentRecipe(recipe: Recipe): Recipe {
  return {
    ...structuredClone(recipe),
    mealType: recipe.mealType === "lunch" ? "lunch" : "dinner",
    favourite: recipe.favourite !== false,
    hiddenVeg: recipe.hiddenVeg ?? [],
    servings: recipe.servings ?? null,
    prepMinutes: recipe.prepMinutes ?? null,
    cookMinutes: recipe.cookMinutes ?? null,
    imageUrl: recipe.imageUrl ?? null,
  };
}

export class MemoryRepository implements Repository {
  protected state: DatabaseState;
  private queue: Promise<void> = Promise.resolve();

  constructor(initial?: DatabaseState) {
    this.state = initial ?? emptyState();
  }

  protected async persist(): Promise<void> {}

  protected snapshot(): DatabaseState {
    return structuredClone(this.state);
  }

  private async run<T>(write: boolean, fn: () => T | Promise<T>): Promise<T> {
    const job = this.queue.then(async () => {
      const result = await fn();
      if (write) await this.persist();
      return result;
    });
    this.queue = job.then(
      () => undefined,
      () => undefined,
    );
    return job;
  }

  getProfile(userId: string) {
    return this.run(false, () => this.state.profiles.find((profile) => profile.id === userId) ?? null);
  }

  getHousehold(householdId: string) {
    return this.run(false, () => this.state.households.find((household) => household.id === householdId) ?? null);
  }

  listMembers(householdId: string) {
    return this.run(false, () => this.state.profiles.filter((profile) => profile.householdId === householdId));
  }

  createHousehold(input: HouseholdBundle) {
    return this.run(true, () => {
      if (this.state.profiles.some((profile) => profile.id === input.profile.id)) {
        throw new ServiceError(409, "You already belong to a kitchen");
      }
      if (this.state.households.some((household) => household.inviteCode === input.household.inviteCode)) {
        throw new ServiceError(409, "Invite code already in use");
      }
      this.state.households.push(structuredClone(input.household));
      this.state.profiles.push(structuredClone(input.profile));
      this.state.staples.push(...structuredClone(input.staples));
      return structuredClone(input);
    });
  }

  joinHousehold(input: { inviteCode: string; profile: Profile }) {
    return this.run(true, () => {
      if (this.state.profiles.some((profile) => profile.id === input.profile.id)) {
        throw new ServiceError(409, "You already belong to a kitchen");
      }
      const household = this.state.households.find(
        (row) => row.inviteCode.toLowerCase() === input.inviteCode.trim().toLowerCase(),
      );
      if (!household) throw new ServiceError(404, "That invite code doesn't match a kitchen");
      const profile = { ...input.profile, householdId: household.id };
      this.state.profiles.push(profile);
      const staples = this.state.staples.filter((staple) => staple.householdId === household.id);
      return { household: structuredClone(household), profile: structuredClone(profile), staples: structuredClone(staples) };
    });
  }

  renameHousehold(householdId: string, name: string) {
    return this.run(true, () => {
      const household = this.requireHousehold(householdId);
      household.name = name;
      return structuredClone(household);
    });
  }

  createToken(token: ApiToken) {
    return this.run(true, () => {
      this.state.tokens.push(structuredClone(token));
      return structuredClone(token);
    });
  }

  listTokens(householdId: string) {
    return this.run(false, () =>
      this.state.tokens.filter((token) => token.householdId === householdId).map((token) => structuredClone(token)),
    );
  }

  revokeToken(householdId: string, tokenId: string) {
    return this.run(true, () => {
      const token = this.state.tokens.find((row) => row.id === tokenId && row.householdId === householdId);
      if (!token) throw new ServiceError(404, "Token not found");
      token.revokedAt = new Date().toISOString();
    });
  }

  authenticateToken(tokenHash: string) {
    return this.run(false, () => {
      const token = this.state.tokens.find((row) => row.tokenHash === tokenHash && !row.revokedAt);
      if (!token) return null;
      const household = this.state.households.find((row) => row.id === token.householdId);
      if (!household) return null;
      return { token: structuredClone(token), household: structuredClone(household) };
    });
  }

  touchToken(tokenId: string) {
    return this.run(true, () => {
      const token = this.state.tokens.find((row) => row.id === tokenId);
      if (token) token.lastUsedAt = new Date().toISOString();
    });
  }

  exportState(): DatabaseState {
    return this.snapshot();
  }

  listRecipes(householdId: string) {
    return this.run(false, () =>
      this.state.recipes
        .filter((recipe) => recipe.householdId === householdId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((recipe) => presentRecipe(recipe)),
    );
  }

  getRecipe(householdId: string, recipeId: string) {
    return this.run(false, () => {
      const recipe = this.state.recipes.find((row) => row.id === recipeId && row.householdId === householdId);
      return recipe ? presentRecipe(recipe) : null;
    });
  }

  createRecipe(recipe: Recipe) {
    return this.run(true, () => {
      this.state.recipes.push(structuredClone(recipe));
      return presentRecipe(recipe);
    });
  }

  updateRecipe(householdId: string, recipeId: string, patch: Partial<Recipe>) {
    return this.run(true, () => {
      const recipe = this.state.recipes.find((row) => row.id === recipeId && row.householdId === householdId);
      if (!recipe) throw new ServiceError(404, "Recipe not found");
      Object.assign(recipe, patch, { id: recipe.id, householdId: recipe.householdId, updatedAt: new Date().toISOString() });
      return presentRecipe(recipe);
    });
  }

  deleteRecipe(householdId: string, recipeId: string) {
    return this.run(true, () => {
      const before = this.state.recipes.length;
      this.state.recipes = this.state.recipes.filter((row) => !(row.id === recipeId && row.householdId === householdId));
      if (this.state.recipes.length === before) throw new ServiceError(404, "Recipe not found");
      this.state.feedback = this.state.feedback.filter((row) => row.recipeId !== recipeId);
      const weekIds = new Set(this.state.weeks.filter((week) => week.householdId === householdId).map((week) => week.id));
      this.state.meals = this.state.meals.filter((meal) => !(meal.recipeId === recipeId && weekIds.has(meal.weekId)));
    });
  }

  listFeedback(householdId: string) {
    return this.run(false, () =>
      this.state.feedback.filter((row) => row.householdId === householdId).map((row) => structuredClone(row)),
    );
  }

  addFeedback(feedback: RecipeFeedback) {
    return this.run(true, () => {
      this.state.feedback.push(structuredClone(feedback));
      return structuredClone(feedback);
    });
  }

  listStaples(householdId: string) {
    return this.run(false, () =>
      this.state.staples.filter((staple) => staple.householdId === householdId).map((staple) => structuredClone(staple)),
    );
  }

  replaceStaples(householdId: string, staples: Staple[]) {
    return this.run(true, () => {
      this.state.staples = this.state.staples.filter((staple) => staple.householdId !== householdId);
      this.state.staples.push(...structuredClone(staples));
      return structuredClone(staples);
    });
  }

  getActiveWeek(householdId: string) {
    return this.run(false, () => {
      const week = this.state.weeks.find((row) => row.householdId === householdId && row.status === "active");
      return week ? structuredClone(week) : null;
    });
  }

  getWeek(householdId: string, weekId: string) {
    return this.run(false, () => {
      const week = this.state.weeks.find((row) => row.id === weekId && row.householdId === householdId);
      return week ? structuredClone(week) : null;
    });
  }

  createWeek(week: Week) {
    return this.run(true, () => {
      if (week.status === "active" && this.state.weeks.some((row) => row.householdId === week.householdId && row.status === "active")) {
        throw new ServiceError(409, "There's already a list open");
      }
      this.state.weeks.push(structuredClone(week));
      return structuredClone(week);
    });
  }

  updateWeek(householdId: string, weekId: string, patch: Partial<Week>) {
    return this.run(true, () => {
      const week = this.state.weeks.find((row) => row.id === weekId && row.householdId === householdId);
      if (!week) throw new ServiceError(404, "Week not found");
      Object.assign(week, patch, { id: week.id, householdId: week.householdId });
      return structuredClone(week);
    });
  }

  listMeals(weekId: string) {
    return this.run(false, () =>
      this.state.meals
        .filter((meal) => meal.weekId === weekId)
        .sort((a, b) => a.position - b.position)
        .map((meal) => structuredClone(meal)),
    );
  }

  addMeal(meal: WeekMeal) {
    return this.run(true, () => {
      if (this.state.meals.some((row) => row.weekId === meal.weekId && row.recipeId === meal.recipeId)) {
        const existing = this.state.meals.find((row) => row.weekId === meal.weekId && row.recipeId === meal.recipeId)!;
        return structuredClone(existing);
      }
      this.state.meals.push(structuredClone(meal));
      return structuredClone(meal);
    });
  }

  removeMeal(weekId: string, recipeId: string) {
    return this.run(true, () => {
      this.state.meals = this.state.meals.filter((meal) => !(meal.weekId === weekId && meal.recipeId === recipeId));
    });
  }

  listItems(weekId: string) {
    return this.run(false, () =>
      this.state.items
        .filter((item) => item.weekId === weekId)
        .sort((a, b) => a.section.localeCompare(b.section) || a.name.localeCompare(b.name))
        .map((item) => structuredClone(item)),
    );
  }

  getItem(householdId: string, itemId: string) {
    return this.run(false, () => {
      const item = this.state.items.find((row) => row.id === itemId && row.householdId === householdId);
      return item ? structuredClone(item) : null;
    });
  }

  syncUncheckedItems(householdId: string, weekId: string, desired: UncheckedDraft[]) {
    return this.run(true, () => {
      const existing = this.state.items.filter((item) => item.weekId === weekId && item.householdId === householdId);
      const checked = existing.filter((item) => item.checked);
      const unchecked = existing.filter((item) => !item.checked);
      const now = new Date().toISOString();
      const nextUnchecked: ListItem[] = desired.map((line) => {
        const match = unchecked.find((item) => item.key === line.key);
        if (match) {
          return {
            ...match,
            ...line,
            id: match.id,
            createdAt: match.createdAt,
            checked: false,
            checkedAt: null,
            checkedByLabel: null,
          };
        }
        return {
          ...line,
          id: crypto.randomUUID(),
          createdAt: now,
          checked: false,
          checkedAt: null,
          checkedByLabel: null,
        };
      });
      this.state.items = [
        ...this.state.items.filter((item) => item.weekId !== weekId || item.householdId !== householdId),
        ...checked,
        ...nextUnchecked,
      ];
      return structuredClone(nextUnchecked);
    });
  }

  setItemChecked(
    householdId: string,
    itemId: string,
    patch: { checked: boolean; checkedAt: string | null; checkedByLabel: string | null },
  ) {
    return this.run(true, () => {
      const item = this.state.items.find((row) => row.id === itemId && row.householdId === householdId);
      if (!item) throw new ServiceError(404, "Item not found");
      item.checked = patch.checked;
      item.checkedAt = patch.checkedAt;
      item.checkedByLabel = patch.checkedByLabel;
      return structuredClone(item);
    });
  }

  deleteItem(householdId: string, itemId: string) {
    return this.run(true, () => {
      this.state.items = this.state.items.filter((item) => !(item.id === itemId && item.householdId === householdId));
    });
  }

  listInputs(weekId: string) {
    return this.run(false, () =>
      this.state.inputs.filter((input) => input.weekId === weekId).map((input) => structuredClone(input)),
    );
  }

  insertInput(input: ListInput) {
    return this.run(true, () => {
      this.state.inputs.push(structuredClone(input));
      return structuredClone(input);
    });
  }

  deleteInputs(householdId: string, ids: string[]) {
    return this.run(true, () => {
      const idSet = new Set(ids);
      this.state.inputs = this.state.inputs.filter((input) => !(input.householdId === householdId && idSet.has(input.id)));
    });
  }

  private requireHousehold(householdId: string) {
    const household = this.state.households.find((row) => row.id === householdId);
    if (!household) throw new ServiceError(404, "Kitchen not found");
    return household;
  }
}
