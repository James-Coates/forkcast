import { randomUUID } from "crypto";
import { rolloverFromLines, composeShoppingList } from "@/lib/domain/list-builder";
import { canonicalName, formatQuantity, inferSection, parseQuickAdd } from "@/lib/domain/names";
import { currentWeekStart } from "@/lib/domain/week";
import type { Ctx } from "@/lib/services/context";
import { ServiceError } from "@/lib/services/errors";
import { SECTIONS, type ListItem, type Section, type Week } from "@/lib/types";

export type ListView = {
  week: { id: string; startsOn: string; status: Week["status"] } | null;
  meals: Array<{
    id: string;
    recipeId: string;
    title: string;
    isBatchCook: boolean;
    mealType: "dinner" | "lunch";
    addedByLabel: string;
  }>;
  items: Array<
    ListItem & {
      quantityLabel: string;
    }
  >;
  pendingStaples: Array<{ name: string; quantity: number | null; unit: string | null; section: Section }>;
  progress: { checked: number; total: number };
};

function present(item: ListItem) {
  return { ...item, quantityLabel: formatQuantity(item.quantity, item.unit) };
}

function sortItems(items: ListItem[]) {
  return [...items].sort((a, b) => {
    if (a.checked !== b.checked) return a.checked ? 1 : -1;
    const section = SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section);
    if (section !== 0) return section;
    return a.name.localeCompare(b.name);
  });
}

export async function rebuildWeek(ctx: Ctx, weekId: string): Promise<void> {
  const week = await ctx.repo.getWeek(ctx.actor.householdId, weekId);
  if (!week || week.status !== "active") return;
  const [meals, staples, inputs, items, recipes] = await Promise.all([
    ctx.repo.listMeals(week.id),
    ctx.repo.listStaples(ctx.actor.householdId),
    ctx.repo.listInputs(week.id),
    ctx.repo.listItems(week.id),
    ctx.repo.listRecipes(ctx.actor.householdId),
  ]);
  const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const { lines } = composeShoppingList({
    meals: meals.flatMap((meal) => {
      const recipe = recipeById.get(meal.recipeId);
      if (!recipe) return [];
      return [
        {
          recipeId: recipe.id,
          title: recipe.title,
          ingredients: recipe.ingredients,
          isBatchCook: recipe.isBatchCook,
          batchMultiplier: recipe.batchMultiplier,
          addedByLabel: meal.createdByLabel,
        },
      ];
    }),
    manuals: inputs.map((input) => ({
      id: input.id,
      name: input.name,
      quantity: input.quantity,
      unit: input.unit,
      section: input.section,
      source: input.source,
      recipeId: input.recipeId,
      addedByLabel: input.addedByLabel,
    })),
    staples,
    stapleDecisions: week.stapleDecisions,
    dismissals: week.dismissals.map((dismissal) => dismissal.key),
    satisfied: items
      .filter((item) => item.checked)
      .map((item) => ({ name: item.name, quantity: item.baseQuantity, unit: item.baseUnit })),
  });

  await ctx.repo.syncUncheckedItems(
    ctx.actor.householdId,
    week.id,
    lines.map((line) => ({
      householdId: ctx.actor.householdId,
      weekId: week.id,
      key: line.key,
      name: line.name,
      quantity: line.quantity,
      unit: line.unit,
      baseQuantity: line.baseQuantity,
      baseUnit: line.baseUnit,
      section: line.section,
      sources: line.sources,
      detail: line.detail,
      addedByLabel: line.addedByLabel,
    })),
  );
}

export async function ensureActiveWeek(ctx: Ctx): Promise<Week> {
  const existing = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (existing) return existing;
  const week: Week = {
    id: randomUUID(),
    householdId: ctx.actor.householdId,
    startsOn: currentWeekStart(),
    status: "active",
    stapleDecisions: {},
    dismissals: [],
    createdAt: new Date().toISOString(),
  };
  await ctx.repo.createWeek(week);
  await rebuildWeek(ctx, week.id);
  return week;
}

export async function getList(ctx: Ctx): Promise<ListView> {
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (!week) {
    return { week: null, meals: [], items: [], pendingStaples: [], progress: { checked: 0, total: 0 } };
  }
  const [items, meals, recipes, staples] = await Promise.all([
    ctx.repo.listItems(week.id),
    ctx.repo.listMeals(week.id),
    ctx.repo.listRecipes(ctx.actor.householdId),
    ctx.repo.listStaples(ctx.actor.householdId),
  ]);
  const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const pendingStaples = staples
    .filter((staple) => staple.mode === "ask" && week.stapleDecisions[canonicalName(staple.name)] == null)
    .map((staple) => ({
      name: staple.name,
      quantity: staple.quantity,
      unit: staple.unit,
      section: staple.section,
    }));
  const sorted = sortItems(items);
  return {
    week: { id: week.id, startsOn: week.startsOn, status: week.status },
    meals: meals.flatMap((meal) => {
      const recipe = recipeById.get(meal.recipeId);
      if (!recipe) return [];
      return [
        {
          id: meal.id,
          recipeId: recipe.id,
          title: recipe.title,
          isBatchCook: recipe.isBatchCook,
          mealType: recipe.mealType === "lunch" ? "lunch" : "dinner",
          addedByLabel: meal.createdByLabel,
        },
      ];
    }),
    items: sorted.map(present),
    pendingStaples,
    progress: { checked: sorted.filter((item) => item.checked).length, total: sorted.length },
  };
}

export async function addListItem(
  ctx: Ctx,
  input: { name: string; quantity?: number | null; unit?: string | null; section?: Section | null },
): Promise<ListView> {
  const parsed =
    input.quantity == null && (input.unit == null || input.unit === "")
      ? parseQuickAdd(input.name)
      : { name: input.name.trim(), quantity: input.quantity ?? null, unit: input.unit ?? null };
  if (!parsed.name) throw new ServiceError(400, "Name an item");
  const week = await ensureActiveWeek(ctx);
  await ctx.repo.insertInput({
    id: randomUUID(),
    householdId: ctx.actor.householdId,
    weekId: week.id,
    name: parsed.name,
    quantity: parsed.quantity,
    unit: parsed.unit,
    section: input.section ?? inferSection(parsed.name),
    source: "one_off",
    recipeId: null,
    addedByLabel: ctx.actor.label,
    createdAt: new Date().toISOString(),
  });
  await rebuildWeek(ctx, week.id);
  return getList(ctx);
}

export async function setItemChecked(ctx: Ctx, itemId: string, checked: boolean): Promise<ListView> {
  const item = await ctx.repo.getItem(ctx.actor.householdId, itemId);
  if (!item) throw new ServiceError(404, "Item not found");
  await ctx.repo.setItemChecked(ctx.actor.householdId, itemId, {
    checked,
    checkedAt: checked ? new Date().toISOString() : null,
    checkedByLabel: checked ? ctx.actor.label : null,
  });
  await rebuildWeek(ctx, item.weekId);
  return getList(ctx);
}

export async function removeListItem(ctx: Ctx, itemId: string): Promise<ListView> {
  const item = await ctx.repo.getItem(ctx.actor.householdId, itemId);
  if (!item) throw new ServiceError(404, "Item not found");
  const inputIds = item.sources.map((source) => source.inputId).filter((id): id is string => Boolean(id));
  if (inputIds.length) await ctx.repo.deleteInputs(ctx.actor.householdId, inputIds);
  const generated = item.sources.some((source) => source.type === "recipe" || source.type === "staple");
  if (generated) {
    const week = await ctx.repo.getWeek(ctx.actor.householdId, item.weekId);
    if (week && !week.dismissals.some((dismissal) => dismissal.key === item.key)) {
      await ctx.repo.updateWeek(ctx.actor.householdId, week.id, {
        dismissals: [...week.dismissals, { key: item.key }],
      });
    }
  }
  await ctx.repo.deleteItem(ctx.actor.householdId, item.id);
  await rebuildWeek(ctx, item.weekId);
  return getList(ctx);
}

export async function decideStaple(ctx: Ctx, name: string, include: boolean): Promise<ListView> {
  const week = await ensureActiveWeek(ctx);
  const key = canonicalName(name);
  await ctx.repo.updateWeek(ctx.actor.householdId, week.id, {
    stapleDecisions: { ...week.stapleDecisions, [key]: include },
  });
  await rebuildWeek(ctx, week.id);
  return getList(ctx);
}

export async function finishWeek(ctx: Ctx): Promise<ListView> {
  const week = await ctx.repo.getActiveWeek(ctx.actor.householdId);
  if (!week) throw new ServiceError(400, "There's no shop to finish");
  const items = await ctx.repo.listItems(week.id);
  const drafts = rolloverFromLines(items.filter((item) => !item.checked));
  await ctx.repo.updateWeek(ctx.actor.householdId, week.id, { status: "done" });
  const next: Week = {
    id: randomUUID(),
    householdId: ctx.actor.householdId,
    startsOn: currentWeekStart(),
    status: "active",
    stapleDecisions: {},
    dismissals: [],
    createdAt: new Date().toISOString(),
  };
  await ctx.repo.createWeek(next);
  const now = new Date().toISOString();
  for (const draft of drafts) {
    await ctx.repo.insertInput({
      id: randomUUID(),
      householdId: ctx.actor.householdId,
      weekId: next.id,
      name: draft.name,
      quantity: draft.quantity,
      unit: draft.unit,
      section: draft.section,
      source: draft.source,
      recipeId: draft.recipeId,
      addedByLabel: draft.addedByLabel,
      createdAt: now,
    });
  }
  await rebuildWeek(ctx, next.id);
  return getList(ctx);
}
