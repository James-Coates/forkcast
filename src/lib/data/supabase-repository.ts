import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ApiToken,
  Contribution,
  Dismissal,
  Household,
  Ingredient,
  ListInput,
  ListItem,
  Profile,
  Recipe,
  RecipeFeedback,
  Section,
  Staple,
  StapleMode,
  Week,
  WeekMeal,
} from "@/lib/types";
import type { HouseholdBundle, Repository, UncheckedDraft } from "@/lib/data/repository";
import { ServiceError } from "@/lib/services/errors";

type Row = Record<string, unknown>;

function num(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function fail(error: { message: string; code?: string }, notFound?: string): never {
  if (error.code === "23505") throw new ServiceError(409, "That clashes with something already saved");
  console.error(error.message);
  throw new ServiceError(500, notFound ?? "The kitchen book couldn't be reached");
}

function household(row: Row): Household {
  return { id: str(row.id), name: str(row.name), inviteCode: str(row.invite_code), createdAt: str(row.created_at) };
}

function profile(row: Row): Profile {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    displayName: str(row.display_name),
    createdAt: str(row.created_at),
  };
}

function token(row: Row): ApiToken {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    name: str(row.name),
    tokenHash: str(row.token_hash),
    tokenPrefix: str(row.token_prefix),
    createdAt: str(row.created_at),
    revokedAt: row.revoked_at ? str(row.revoked_at) : null,
    lastUsedAt: row.last_used_at ? str(row.last_used_at) : null,
  };
}

function recipe(row: Row): Recipe {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    title: str(row.title),
    summary: str(row.summary),
    ingredients: (row.ingredients as Ingredient[]) ?? [],
    steps: (row.steps as string[]) ?? [],
    hiddenVegNotes: str(row.hidden_veg_notes),
    hiddenVeg: Array.isArray(row.hidden_veg) ? (row.hidden_veg as Recipe["hiddenVeg"]) : [],
    isBatchCook: Boolean(row.is_batch_cook),
    batchMultiplier: num(row.batch_multiplier) ?? 2,
    mealType: row.meal_type === "lunch" ? "lunch" : "dinner",
    favourite: row.favourite !== false,
    servings: num(row.servings) == null ? null : Math.round(num(row.servings) as number),
    prepMinutes: num(row.prep_minutes) == null ? null : Math.round(num(row.prep_minutes) as number),
    cookMinutes: num(row.cook_minutes) == null ? null : Math.round(num(row.cook_minutes) as number),
    imageUrl: row.image_url ? str(row.image_url) : null,
    tags: (row.tags as string[]) ?? [],
    source: row.source === "suggestion" ? "suggestion" : "manual",
    createdByLabel: str(row.created_by_label),
    createdAt: str(row.created_at),
    updatedAt: str(row.updated_at),
    lastCookedOn: row.last_cooked_on ? str(row.last_cooked_on) : null,
  };
}

function feedback(row: Row): RecipeFeedback {
  return {
    id: str(row.id),
    recipeId: str(row.recipe_id),
    householdId: str(row.household_id),
    sentiment: row.sentiment as RecipeFeedback["sentiment"],
    note: str(row.note),
    createdByLabel: str(row.created_by_label),
    createdAt: str(row.created_at),
  };
}

function staple(row: Row): Staple {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    name: str(row.name),
    section: str(row.section) as Section,
    quantity: num(row.quantity),
    unit: row.unit ? str(row.unit) : null,
    mode: str(row.mode) as StapleMode,
  };
}

function week(row: Row): Week {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    startsOn: str(row.starts_on),
    status: row.status === "done" ? "done" : "active",
    stapleDecisions: (row.staple_decisions as Record<string, boolean>) ?? {},
    dismissals: (row.dismissals as Dismissal[]) ?? [],
    createdAt: str(row.created_at),
  };
}

function meal(row: Row): WeekMeal {
  return {
    id: str(row.id),
    weekId: str(row.week_id),
    recipeId: str(row.recipe_id),
    householdId: str(row.household_id),
    position: num(row.position) ?? 0,
    createdByLabel: str(row.created_by_label),
    createdAt: str(row.created_at),
  };
}

function listInput(row: Row): ListInput {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    weekId: str(row.week_id),
    name: str(row.name),
    quantity: num(row.quantity),
    unit: row.unit ? str(row.unit) : null,
    section: row.section ? (str(row.section) as Section) : null,
    source: row.source === "rollover" ? "rollover" : "one_off",
    recipeId: row.recipe_id ? str(row.recipe_id) : null,
    addedByLabel: str(row.added_by_label),
    createdAt: str(row.created_at),
  };
}

function listItem(row: Row): ListItem {
  return {
    id: str(row.id),
    householdId: str(row.household_id),
    weekId: str(row.week_id),
    key: str(row.item_key),
    name: str(row.name),
    quantity: num(row.quantity),
    unit: row.unit ? str(row.unit) : null,
    baseQuantity: num(row.base_quantity),
    baseUnit: row.base_unit ? str(row.base_unit) : null,
    section: str(row.section) as Section,
    sources: (row.sources as Contribution[]) ?? [],
    detail: str(row.detail),
    addedByLabel: str(row.added_by_label),
    checked: Boolean(row.checked),
    checkedAt: row.checked_at ? str(row.checked_at) : null,
    checkedByLabel: row.checked_by_label ? str(row.checked_by_label) : null,
    createdAt: str(row.created_at),
  };
}

function recipeRow(recipe: Recipe) {
  return {
    id: recipe.id,
    household_id: recipe.householdId,
    title: recipe.title,
    summary: recipe.summary,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    hidden_veg_notes: recipe.hiddenVegNotes,
    hidden_veg: recipe.hiddenVeg ?? [],
    is_batch_cook: recipe.isBatchCook,
    batch_multiplier: recipe.batchMultiplier,
    meal_type: recipe.mealType === "lunch" ? "lunch" : "dinner",
    favourite: recipe.favourite !== false,
    servings: recipe.servings,
    prep_minutes: recipe.prepMinutes,
    cook_minutes: recipe.cookMinutes,
    image_url: recipe.imageUrl ?? null,
    tags: recipe.tags,
    source: recipe.source,
    created_by_label: recipe.createdByLabel,
    created_at: recipe.createdAt,
    updated_at: recipe.updatedAt,
    last_cooked_on: recipe.lastCookedOn,
  };
}

function itemRow(item: ListItem) {
  return {
    id: item.id,
    household_id: item.householdId,
    week_id: item.weekId,
    item_key: item.key,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    base_quantity: item.baseQuantity,
    base_unit: item.baseUnit,
    section: item.section,
    sources: item.sources,
    detail: item.detail,
    added_by_label: item.addedByLabel,
    checked: item.checked,
    checked_at: item.checkedAt,
    checked_by_label: item.checkedByLabel,
    created_at: item.createdAt,
  };
}

export class SupabaseRepository implements Repository {
  private db: SupabaseClient;

  constructor(db: SupabaseClient) {
    this.db = db;
  }

  async getProfile(userId: string) {
    const { data, error } = await this.db.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (error) fail(error);
    return data ? profile(data) : null;
  }

  async getHousehold(householdId: string) {
    const { data, error } = await this.db.from("households").select("*").eq("id", householdId).maybeSingle();
    if (error) fail(error);
    return data ? household(data) : null;
  }

  async listMembers(householdId: string) {
    const { data, error } = await this.db.from("profiles").select("*").eq("household_id", householdId);
    if (error) fail(error);
    return (data ?? []).map(profile);
  }

  async createHousehold(input: HouseholdBundle) {
    const { error: householdError } = await this.db.from("households").insert({
      id: input.household.id,
      name: input.household.name,
      invite_code: input.household.inviteCode,
      created_at: input.household.createdAt,
    });
    if (householdError) fail(householdError);
    const { error: profileError } = await this.db.from("profiles").insert({
      id: input.profile.id,
      household_id: input.profile.householdId,
      display_name: input.profile.displayName,
      created_at: input.profile.createdAt,
    });
    if (profileError) fail(profileError);
    if (input.staples.length) {
      const { error } = await this.db.from("staples").insert(
        input.staples.map((staple) => ({
          id: staple.id,
          household_id: staple.householdId,
          name: staple.name,
          section: staple.section,
          quantity: staple.quantity,
          unit: staple.unit,
          mode: staple.mode,
        })),
      );
      if (error) fail(error);
    }
    return input;
  }

  async joinHousehold(input: { inviteCode: string; profile: Profile }) {
    const { data, error } = await this.db.from("households").select("*").ilike("invite_code", input.inviteCode.trim()).maybeSingle();
    if (error) fail(error);
    if (!data) throw new ServiceError(404, "That invite code doesn't match a kitchen");
    const found = household(data);
    const { error: profileError } = await this.db.from("profiles").insert({
      id: input.profile.id,
      household_id: found.id,
      display_name: input.profile.displayName,
      created_at: input.profile.createdAt,
    });
    if (profileError) fail(profileError);
    const staples = await this.listStaples(found.id);
    return {
      household: found,
      profile: { ...input.profile, householdId: found.id },
      staples,
    };
  }

  async renameHousehold(householdId: string, name: string) {
    const { data, error } = await this.db.from("households").update({ name }).eq("id", householdId).select("*").single();
    if (error) fail(error);
    return household(data);
  }

  async createToken(row: ApiToken) {
    const { data, error } = await this.db
      .from("api_tokens")
      .insert({
        id: row.id,
        household_id: row.householdId,
        name: row.name,
        token_hash: row.tokenHash,
        token_prefix: row.tokenPrefix,
        created_at: row.createdAt,
        revoked_at: row.revokedAt,
        last_used_at: row.lastUsedAt,
      })
      .select("*")
      .single();
    if (error) fail(error);
    return token(data);
  }

  async listTokens(householdId: string) {
    const { data, error } = await this.db.from("api_tokens").select("*").eq("household_id", householdId).order("created_at");
    if (error) fail(error);
    return (data ?? []).map(token);
  }

  async revokeToken(householdId: string, tokenId: string) {
    const { data, error } = await this.db
      .from("api_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", tokenId)
      .eq("household_id", householdId)
      .select("id");
    if (error) fail(error);
    if (!data?.length) throw new ServiceError(404, "Token not found");
  }

  async authenticateToken(tokenHash: string) {
    const { data, error } = await this.db.from("api_tokens").select("*").eq("token_hash", tokenHash).is("revoked_at", null).maybeSingle();
    if (error) fail(error);
    if (!data) return null;
    const found = token(data);
    const kitchen = await this.getHousehold(found.householdId);
    if (!kitchen) return null;
    return { token: found, household: kitchen };
  }

  async touchToken(tokenId: string) {
    const { error } = await this.db.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tokenId);
    if (error) fail(error);
  }

  async listRecipes(householdId: string) {
    const { data, error } = await this.db.from("recipes").select("*").eq("household_id", householdId).order("updated_at", { ascending: false });
    if (error) fail(error);
    return (data ?? []).map(recipe);
  }

  async getRecipe(householdId: string, recipeId: string) {
    const { data, error } = await this.db.from("recipes").select("*").eq("id", recipeId).eq("household_id", householdId).maybeSingle();
    if (error) fail(error);
    return data ? recipe(data) : null;
  }

  async createRecipe(row: Recipe) {
    const { data, error } = await this.db.from("recipes").insert(recipeRow(row)).select("*").single();
    if (error) fail(error);
    return recipe(data);
  }

  async updateRecipe(householdId: string, recipeId: string, patch: Partial<Recipe>) {
    const existing = await this.getRecipe(householdId, recipeId);
    if (!existing) throw new ServiceError(404, "Recipe not found");
    const next = { ...existing, ...patch, id: existing.id, householdId, updatedAt: new Date().toISOString() };
    const { data, error } = await this.db.from("recipes").update(recipeRow(next)).eq("id", recipeId).select("*").single();
    if (error) fail(error);
    return recipe(data);
  }

  async deleteRecipe(householdId: string, recipeId: string) {
    const { data, error } = await this.db.from("recipes").delete().eq("id", recipeId).eq("household_id", householdId).select("id");
    if (error) fail(error);
    if (!data?.length) throw new ServiceError(404, "Recipe not found");
  }

  async listFeedback(householdId: string) {
    const { data, error } = await this.db.from("recipe_feedback").select("*").eq("household_id", householdId);
    if (error) fail(error);
    return (data ?? []).map(feedback);
  }

  async addFeedback(row: RecipeFeedback) {
    const { data, error } = await this.db
      .from("recipe_feedback")
      .insert({
        id: row.id,
        recipe_id: row.recipeId,
        household_id: row.householdId,
        sentiment: row.sentiment,
        note: row.note,
        created_by_label: row.createdByLabel,
        created_at: row.createdAt,
      })
      .select("*")
      .single();
    if (error) fail(error);
    return feedback(data);
  }

  async listStaples(householdId: string) {
    const { data, error } = await this.db.from("staples").select("*").eq("household_id", householdId);
    if (error) fail(error);
    return (data ?? []).map(staple);
  }

  async replaceStaples(householdId: string, rows: Staple[]) {
    const { error: deleteError } = await this.db.from("staples").delete().eq("household_id", householdId);
    if (deleteError) fail(deleteError);
    if (!rows.length) return [];
    const { data, error } = await this.db
      .from("staples")
      .insert(
        rows.map((row) => ({
          id: row.id,
          household_id: row.householdId,
          name: row.name,
          section: row.section,
          quantity: row.quantity,
          unit: row.unit,
          mode: row.mode,
        })),
      )
      .select("*");
    if (error) fail(error);
    return (data ?? []).map(staple);
  }

  async getActiveWeek(householdId: string) {
    const { data, error } = await this.db.from("weeks").select("*").eq("household_id", householdId).eq("status", "active").maybeSingle();
    if (error) fail(error);
    return data ? week(data) : null;
  }

  async getWeek(householdId: string, weekId: string) {
    const { data, error } = await this.db.from("weeks").select("*").eq("id", weekId).eq("household_id", householdId).maybeSingle();
    if (error) fail(error);
    return data ? week(data) : null;
  }

  async createWeek(row: Week) {
    const { data, error } = await this.db
      .from("weeks")
      .insert({
        id: row.id,
        household_id: row.householdId,
        starts_on: row.startsOn,
        status: row.status,
        staple_decisions: row.stapleDecisions,
        dismissals: row.dismissals,
        created_at: row.createdAt,
      })
      .select("*")
      .single();
    if (error) fail(error);
    return week(data);
  }

  async updateWeek(householdId: string, weekId: string, patch: Partial<Week>) {
    const existing = await this.getWeek(householdId, weekId);
    if (!existing) throw new ServiceError(404, "Week not found");
    const next = { ...existing, ...patch };
    const { data, error } = await this.db
      .from("weeks")
      .update({
        starts_on: next.startsOn,
        status: next.status,
        staple_decisions: next.stapleDecisions,
        dismissals: next.dismissals,
      })
      .eq("id", weekId)
      .select("*")
      .single();
    if (error) fail(error);
    return week(data);
  }

  async listMeals(weekId: string) {
    const { data, error } = await this.db.from("week_meals").select("*").eq("week_id", weekId).order("position");
    if (error) fail(error);
    return (data ?? []).map(meal);
  }

  async addMeal(row: WeekMeal) {
    const existing = (await this.listMeals(row.weekId)).find((item) => item.recipeId === row.recipeId);
    if (existing) return existing;
    const { data, error } = await this.db
      .from("week_meals")
      .insert({
        id: row.id,
        week_id: row.weekId,
        recipe_id: row.recipeId,
        household_id: row.householdId,
        position: row.position,
        created_by_label: row.createdByLabel,
        created_at: row.createdAt,
      })
      .select("*")
      .single();
    if (error) fail(error);
    return meal(data);
  }

  async removeMeal(weekId: string, recipeId: string) {
    const { error } = await this.db.from("week_meals").delete().eq("week_id", weekId).eq("recipe_id", recipeId);
    if (error) fail(error);
  }

  async listItems(weekId: string) {
    const { data, error } = await this.db.from("list_items").select("*").eq("week_id", weekId);
    if (error) fail(error);
    return (data ?? []).map(listItem);
  }

  async getItem(householdId: string, itemId: string) {
    const { data, error } = await this.db.from("list_items").select("*").eq("id", itemId).eq("household_id", householdId).maybeSingle();
    if (error) fail(error);
    return data ? listItem(data) : null;
  }

  async syncUncheckedItems(householdId: string, weekId: string, desired: UncheckedDraft[]) {
    const existing = await this.listItems(weekId);
    const unchecked = existing.filter((item) => !item.checked && item.householdId === householdId);
    const keep = new Set<string>();
    const now = new Date().toISOString();
    for (const line of desired) {
      const match = unchecked.find((item) => item.key === line.key);
      if (match) {
        keep.add(match.id);
        const { error } = await this.db
          .from("list_items")
          .update({
            name: line.name,
            quantity: line.quantity,
            unit: line.unit,
            base_quantity: line.baseQuantity,
            base_unit: line.baseUnit,
            section: line.section,
            sources: line.sources,
            detail: line.detail,
            added_by_label: line.addedByLabel,
            item_key: line.key,
            checked: false,
            checked_at: null,
            checked_by_label: null,
          })
          .eq("id", match.id);
        if (error) fail(error);
      } else {
        const created: ListItem = {
          ...line,
          id: crypto.randomUUID(),
          createdAt: now,
          checked: false,
          checkedAt: null,
          checkedByLabel: null,
        };
        const { error } = await this.db.from("list_items").insert(itemRow(created));
        if (error) fail(error);
      }
    }
    const remove = unchecked.filter((item) => !keep.has(item.id)).map((item) => item.id);
    if (remove.length) {
      const { error } = await this.db.from("list_items").delete().in("id", remove);
      if (error) fail(error);
    }
    return this.listItems(weekId);
  }

  async setItemChecked(
    householdId: string,
    itemId: string,
    patch: { checked: boolean; checkedAt: string | null; checkedByLabel: string | null },
  ) {
    const { data, error } = await this.db
      .from("list_items")
      .update({ checked: patch.checked, checked_at: patch.checkedAt, checked_by_label: patch.checkedByLabel })
      .eq("id", itemId)
      .eq("household_id", householdId)
      .select("*")
      .maybeSingle();
    if (error) fail(error);
    if (!data) throw new ServiceError(404, "Item not found");
    return listItem(data);
  }

  async deleteItem(householdId: string, itemId: string) {
    const { error } = await this.db.from("list_items").delete().eq("id", itemId).eq("household_id", householdId);
    if (error) fail(error);
  }

  async listInputs(weekId: string) {
    const { data, error } = await this.db.from("list_inputs").select("*").eq("week_id", weekId);
    if (error) fail(error);
    return (data ?? []).map(listInput);
  }

  async insertInput(row: ListInput) {
    const { data, error } = await this.db
      .from("list_inputs")
      .insert({
        id: row.id,
        household_id: row.householdId,
        week_id: row.weekId,
        name: row.name,
        quantity: row.quantity,
        unit: row.unit,
        section: row.section,
        source: row.source,
        recipe_id: row.recipeId,
        added_by_label: row.addedByLabel,
        created_at: row.createdAt,
      })
      .select("*")
      .single();
    if (error) fail(error);
    return listInput(data);
  }

  async deleteInputs(householdId: string, ids: string[]) {
    if (!ids.length) return;
    const { error } = await this.db.from("list_inputs").delete().eq("household_id", householdId).in("id", ids);
    if (error) fail(error);
  }
}
