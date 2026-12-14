export const SECTIONS = [
  "Produce",
  "Bakery",
  "Dairy & eggs",
  "Meat & fish",
  "Pantry",
  "Frozen",
  "Household",
  "Other",
] as const;

export type Section = (typeof SECTIONS)[number];

export type StapleMode = "always" | "ask" | "off";
export type Sentiment = "loved" | "mixed" | "refused";
export type InputSource = "one_off" | "rollover";
export type SourceType = "recipe" | "one_off" | "staple" | "rollover";
export type WeekStatus = "active" | "done";
export type ActorKind = "member" | "bot";
export type MealType = "dinner" | "lunch";

export type HiddenVeg = {
  vegetable: string;
  howHidden: string;
};

export type Ingredient = {
  name: string;
  quantity: number | null;
  unit: string | null;
  section?: Section | null;
};

export type Household = {
  id: string;
  name: string;
  inviteCode: string;
  createdAt: string;
};

export type Profile = {
  id: string;
  householdId: string;
  displayName: string;
  createdAt: string;
};

export type ApiToken = {
  id: string;
  householdId: string;
  name: string;
  tokenHash: string;
  tokenPrefix: string;
  createdAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
};

export type Actor = {
  kind: ActorKind;
  householdId: string;
  label: string;
  userId: string | null;
  tokenId: string | null;
};

export type Recipe = {
  id: string;
  householdId: string;
  title: string;
  summary: string;
  ingredients: Ingredient[];
  steps: string[];
  hiddenVegNotes: string;
  hiddenVeg: HiddenVeg[];
  isBatchCook: boolean;
  batchMultiplier: number;
  mealType: MealType;
  favourite: boolean;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  imageUrl: string | null;
  tags: string[];
  source: "manual" | "suggestion";
  createdByLabel: string;
  createdAt: string;
  updatedAt: string;
  lastCookedOn: string | null;
};

export type RecipeFeedback = {
  id: string;
  recipeId: string;
  householdId: string;
  sentiment: Sentiment;
  note: string;
  createdByLabel: string;
  createdAt: string;
};

export type Staple = {
  id: string;
  householdId: string;
  name: string;
  section: Section;
  quantity: number | null;
  unit: string | null;
  mode: StapleMode;
};

export type Dismissal = {
  key: string;
};

export type Week = {
  id: string;
  householdId: string;
  startsOn: string;
  status: WeekStatus;
  stapleDecisions: Record<string, boolean>;
  dismissals: Dismissal[];
  createdAt: string;
};

export type WeekMeal = {
  id: string;
  weekId: string;
  recipeId: string;
  householdId: string;
  position: number;
  createdByLabel: string;
  createdAt: string;
};

export type Contribution = {
  type: SourceType;
  quantity: number | null;
  unit: string | null;
  recipeId?: string | null;
  recipeTitle?: string | null;
  label?: string | null;
  inputId?: string | null;
  stapleMode?: StapleMode | null;
};

export type ListInput = {
  id: string;
  householdId: string;
  weekId: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  section: Section | null;
  source: InputSource;
  recipeId: string | null;
  addedByLabel: string;
  createdAt: string;
};

export type ListItem = {
  id: string;
  householdId: string;
  weekId: string;
  key: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  baseQuantity: number | null;
  baseUnit: string | null;
  section: Section;
  sources: Contribution[];
  detail: string;
  addedByLabel: string;
  checked: boolean;
  checkedAt: string | null;
  checkedByLabel: string | null;
  createdAt: string;
};

export type Idea = {
  title: string;
  blurb: string;
  tags: string[];
  isBatchCook: boolean;
  hiddenVeg: string;
  freshness: "classic" | "new";
  mealType: MealType;
};

export type DeckCard = {
  key: string;
  origin: "saved" | "idea";
  recipeId?: string;
  title: string;
  blurb: string;
  tags: string[];
  isBatchCook: boolean;
  hiddenVeg: string;
  freshness: "classic" | "new" | "saved";
  feedback: Sentiment | null;
  mealType: MealType;
  imageUrl?: string | null;
};

export type Steer = {
  chicken?: boolean;
  fish?: boolean;
  batch?: boolean;
  fresh?: boolean;
  lunch?: boolean;
};
