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

export type HouseholdBundle = {
  household: Household;
  profile: Profile;
  staples: Staple[];
};

export type UncheckedDraft = Omit<ListItem, "id" | "createdAt" | "checked" | "checkedAt" | "checkedByLabel">;

export interface Repository {
  getProfile(userId: string): Promise<Profile | null>;
  getHousehold(householdId: string): Promise<Household | null>;
  listMembers(householdId: string): Promise<Profile[]>;
  createHousehold(input: HouseholdBundle): Promise<HouseholdBundle>;
  joinHousehold(input: { inviteCode: string; profile: Profile }): Promise<HouseholdBundle>;
  renameHousehold(householdId: string, name: string): Promise<Household>;

  createToken(token: ApiToken): Promise<ApiToken>;
  listTokens(householdId: string): Promise<ApiToken[]>;
  revokeToken(householdId: string, tokenId: string): Promise<void>;
  authenticateToken(tokenHash: string): Promise<{ token: ApiToken; household: Household } | null>;
  touchToken(tokenId: string): Promise<void>;

  listRecipes(householdId: string): Promise<Recipe[]>;
  getRecipe(householdId: string, recipeId: string): Promise<Recipe | null>;
  createRecipe(recipe: Recipe): Promise<Recipe>;
  updateRecipe(householdId: string, recipeId: string, patch: Partial<Recipe>): Promise<Recipe>;
  deleteRecipe(householdId: string, recipeId: string): Promise<void>;
  listFeedback(householdId: string): Promise<RecipeFeedback[]>;
  addFeedback(feedback: RecipeFeedback): Promise<RecipeFeedback>;

  listStaples(householdId: string): Promise<Staple[]>;
  replaceStaples(householdId: string, staples: Staple[]): Promise<Staple[]>;

  getActiveWeek(householdId: string): Promise<Week | null>;
  getWeek(householdId: string, weekId: string): Promise<Week | null>;
  createWeek(week: Week): Promise<Week>;
  updateWeek(householdId: string, weekId: string, patch: Partial<Week>): Promise<Week>;
  listMeals(weekId: string): Promise<WeekMeal[]>;
  addMeal(meal: WeekMeal): Promise<WeekMeal>;
  removeMeal(weekId: string, recipeId: string): Promise<void>;

  listItems(weekId: string): Promise<ListItem[]>;
  getItem(householdId: string, itemId: string): Promise<ListItem | null>;
  syncUncheckedItems(householdId: string, weekId: string, desired: UncheckedDraft[]): Promise<ListItem[]>;
  setItemChecked(
    householdId: string,
    itemId: string,
    patch: { checked: boolean; checkedAt: string | null; checkedByLabel: string | null },
  ): Promise<ListItem>;
  deleteItem(householdId: string, itemId: string): Promise<void>;

  listInputs(weekId: string): Promise<ListInput[]>;
  insertInput(input: ListInput): Promise<ListInput>;
  deleteInputs(householdId: string, ids: string[]): Promise<void>;
}
