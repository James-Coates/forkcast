import {
  canonicalName,
  canonicalUnit,
  shoppingUnit,
  tidyIngredientName,
  unitForIngredient,
  displayName,
  inferSection,
  itemKey,
  prettifyQuantity,
  scaleQuantity,
  toBase,
} from "@/lib/domain/names";
import type { Contribution, Ingredient, Section, StapleMode } from "@/lib/types";

export type ComposeMeal = {
  recipeId: string;
  title: string;
  ingredients: Ingredient[];
  isBatchCook: boolean;
  batchMultiplier: number;
  addedByLabel?: string;
};

export type ComposeManual = {
  id?: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  section?: Section | null;
  source: "one_off" | "rollover";
  recipeId?: string | null;
  addedByLabel: string;
};

export type ComposeStaple = {
  name: string;
  quantity: number | null;
  unit: string | null;
  section: Section;
  mode: StapleMode;
};

export type Satisfaction = {
  name: string;
  quantity: number | null;
  unit: string | null;
};

export type NeedLine = {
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
};

export type ComposeInput = {
  meals: ComposeMeal[];
  manuals: ComposeManual[];
  staples: ComposeStaple[];
  stapleDecisions: Record<string, boolean | undefined>;
  dismissals: string[];
  satisfied: Satisfaction[];
};

export type PendingStaple = {
  name: string;
  section: Section;
  quantity: number | null;
  unit: string | null;
};

export type ComposeResult = {
  lines: NeedLine[];
  pendingStaples: PendingStaple[];
};

type Bucket = {
  key: string;
  preferredName: string;
  preferLocked: boolean;
  baseQuantity: number;
  numeric: boolean;
  unspecified: boolean;
  baseUnit: string | null;
  section: Section;
  sectionRank: number;
  sources: Contribution[];
};

const SECTION_ORDER: Section[] = [
  "Produce",
  "Bakery",
  "Dairy & eggs",
  "Meat & fish",
  "Pantry",
  "Frozen",
  "Household",
  "Other",
];

function emptyBucket(key: string, name: string): Bucket {
  return {
    key,
    preferredName: name,
    preferLocked: false,
    baseQuantity: 0,
    numeric: false,
    unspecified: false,
    baseUnit: null,
    section: "Other",
    sectionRank: 0,
    sources: [],
  };
}

function addAmount(bucket: Bucket, quantity: number | null, unit: string | null) {
  const base = toBase(quantity, canonicalUnit(unit));
  if (!bucket.baseUnit && base.unit) bucket.baseUnit = base.unit;
  if (base.quantity == null) {
    bucket.unspecified = true;
    return;
  }
  bucket.numeric = true;
  bucket.baseQuantity += base.quantity;
}

function setSection(bucket: Bucket, section: Section, rank: number) {
  if (rank >= bucket.sectionRank) {
    bucket.section = section;
    bucket.sectionRank = rank;
  }
}

function noteName(bucket: Bucket, name: string, lock: boolean) {
  if (lock || !bucket.preferLocked) {
    bucket.preferredName = name;
    if (lock) bucket.preferLocked = true;
  }
}

export function scaledIngredients(meal: ComposeMeal): Ingredient[] {
  const multiplier = meal.isBatchCook ? Math.min(6, Math.max(1, meal.batchMultiplier || 2)) : 1;
  return meal.ingredients.map((ingredient) => {
    const measured = unitForIngredient(ingredient.name, ingredient.unit);
    const unit = measured === "piece" ? null : measured;
    return {
      ...ingredient,
      name: tidyIngredientName(ingredient.name, unit),
      unit,
      quantity: multiplier === 1 ? ingredient.quantity : scaleQuantity(ingredient.quantity, multiplier, measured),
    };
  });
}

function detailFor(sources: Contribution[], baseQuantity: number | null): string {
  const recipes = [...new Set(sources.map((source) => source.recipeTitle).filter(Boolean))] as string[];
  const people = [
    ...new Set(sources.filter((source) => source.type === "one_off" && source.label).map((source) => source.label!)),
  ];
  const parts: string[] = [];
  if (recipes.length) parts.push(recipes.join(" · "));
  if (people.length) parts.push(people.map((person) => `Added by ${person}`).join(" · "));
  const staple = sources.find((source) => source.type === "staple");
  const others = sources.filter((source) => source.type !== "staple");
  const otherQty = others.reduce((sum, source) => sum + (source.quantity ?? 0), 0);
  const stapleSetsAmount =
    !!staple &&
    staple.quantity != null &&
    (otherQty <= 0.01 || (baseQuantity != null && staple.quantity >= baseQuantity - 0.01));
  if (staple && (stapleSetsAmount || parts.length === 0)) {
    parts.push(staple.stapleMode === "ask" ? "Asked for this shop" : "Every shop");
  }
  const onlyRollover = sources.length > 0 && sources.every((source) => source.type === "rollover");
  if (onlyRollover) parts.push("Still needed from last shop");
  return parts.join(" · ");
}

function addedBy(sources: Contribution[]): string {
  const person = sources.find((source) => source.type === "one_off" && source.label);
  if (person?.label) return person.label;
  const cooks = [...new Set(sources.filter((source) => source.type === "recipe" && source.label).map((source) => source.label!))];
  if (cooks.length === 1) return cooks[0];
  if (sources.some((source) => source.type === "rollover")) return "Rolled over";
  return "Forkcast";
}

function bucketToLine(bucket: Bucket): NeedLine | null {
  if (bucket.sources.length === 0) return null;
  const baseQuantity = bucket.numeric ? bucket.baseQuantity : null;
  if (bucket.numeric && baseQuantity != null && baseQuantity <= 0.01) return null;
  const pretty = prettifyQuantity(baseQuantity, bucket.baseUnit);
  const name = displayName(bucket.preferredName, pretty.quantity, pretty.unit);
  return {
    key: bucket.key,
    name,
    quantity: pretty.quantity,
    unit: pretty.unit,
    baseQuantity,
    baseUnit: bucket.baseUnit,
    section: bucket.section,
    sources: bucket.sources,
    detail: detailFor(bucket.sources, baseQuantity),
    addedByLabel: addedBy(bucket.sources),
  };
}

function recompute(bucket: Bucket, sources: Contribution[]) {
  bucket.sources = sources;
  bucket.baseQuantity = 0;
  bucket.numeric = false;
  bucket.unspecified = false;
  for (const source of sources) {
    if (source.quantity == null) bucket.unspecified = true;
    else {
      bucket.numeric = true;
      bucket.baseQuantity += source.quantity;
    }
  }
}

export function composeShoppingList(input: ComposeInput): ComposeResult {
  const plannedRecipeIds = new Set(input.meals.map((meal) => meal.recipeId));
  const buckets = new Map<string, Bucket>();
  const pendingStaples: PendingStaple[] = [];

  const ensure = (name: string, unit: string | null) => {
    const key = itemKey(name, unit);
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = emptyBucket(key, name);
      buckets.set(key, bucket);
    }
    return bucket;
  };

  for (const manual of input.manuals) {
    if (manual.source === "rollover" && manual.recipeId && plannedRecipeIds.has(manual.recipeId)) continue;
    const unit = shoppingUnit(manual.name, manual.unit);
    const name = tidyIngredientName(manual.name, unit);
    const bucket = ensure(name, unit);
    const base = toBase(manual.quantity, unit);
    addAmount(bucket, manual.quantity, unit);
    noteName(bucket, name, false);
    setSection(bucket, manual.section ?? inferSection(name), manual.section ? 2 : 1);
    bucket.sources.push({
      type: manual.source,
      quantity: base.quantity,
      unit: base.unit,
      recipeId: manual.recipeId ?? null,
      label: manual.addedByLabel,
      inputId: manual.id ?? null,
    });
  }

  for (const meal of input.meals) {
    for (const ingredient of scaledIngredients(meal)) {
      const unit = shoppingUnit(ingredient.name, ingredient.unit);
      const name = tidyIngredientName(ingredient.name, unit);
      const bucket = ensure(name, unit);
      const base = toBase(ingredient.quantity, unit);
      addAmount(bucket, ingredient.quantity, unit);
      noteName(bucket, name, false);
      const explicit = ingredient.section ?? null;
      setSection(bucket, explicit ?? inferSection(name), explicit ? 2 : 1);
      bucket.sources.push({
        type: "recipe",
        quantity: base.quantity,
        unit: base.unit,
        recipeId: meal.recipeId,
        recipeTitle: meal.title,
        label: meal.addedByLabel ?? null,
      });
    }
  }

  for (const staple of input.staples) {
    const keyName = canonicalName(staple.name);
    if (staple.mode === "off") continue;
    if (staple.mode === "ask" && input.stapleDecisions[keyName] == null) {
      pendingStaples.push({
        name: staple.name,
        section: staple.section,
        quantity: staple.quantity,
        unit: staple.unit,
      });
      continue;
    }
    if (staple.mode === "ask" && input.stapleDecisions[keyName] === false) continue;

    const unit = shoppingUnit(staple.name, staple.unit);
    const bucket = ensure(staple.name, unit);
    const base = toBase(staple.quantity, unit);
    noteName(bucket, staple.name, true);
    setSection(bucket, staple.section, 3);
    if (base.quantity == null) {
      if (!bucket.numeric) bucket.unspecified = true;
    } else if (!bucket.numeric || bucket.baseQuantity < base.quantity) {
      bucket.baseQuantity = base.quantity;
      bucket.numeric = true;
      bucket.baseUnit = base.unit;
    }
    bucket.sources.push({
      type: "staple",
      quantity: base.quantity,
      unit: base.unit,
      label: "Forkcast",
      stapleMode: staple.mode,
    });
  }

  const dismissed = new Set(input.dismissals);
  for (const [key, bucket] of buckets) {
    if (!dismissed.has(key)) continue;
    const kept = bucket.sources.filter((source) => source.type === "one_off" || source.type === "rollover");
    recompute(bucket, kept);
  }

  const satisfied = new Map<string, { quantity: number; infinite: boolean; unit: string | null }>();
  for (const row of input.satisfied) {
    const unit = shoppingUnit(row.name, row.unit);
    const key = itemKey(row.name, unit);
    const base = toBase(row.quantity, unit);
    const current = satisfied.get(key) ?? { quantity: 0, infinite: false, unit: base.unit };
    if (base.quantity == null) current.infinite = true;
    else current.quantity += base.quantity;
    satisfied.set(key, current);
  }

  const lines: NeedLine[] = [];
  for (const bucket of buckets.values()) {
    const sat = satisfied.get(bucket.key);
    if (sat?.infinite) continue;
    if (sat && bucket.numeric) {
      bucket.baseQuantity -= sat.quantity;
      if (bucket.baseQuantity <= 0.01) continue;
    } else if (sat && !bucket.numeric) {
      continue;
    }
    const line = bucketToLine(bucket);
    if (line) lines.push(line);
  }

  lines.sort((a, b) => {
    const sectionDiff = SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section);
    if (sectionDiff !== 0) return sectionDiff;
    return a.name.localeCompare(b.name);
  });

  return { lines, pendingStaples };
}

export type RolloverDraft = {
  name: string;
  quantity: number | null;
  unit: string | null;
  section: Section;
  source: "one_off" | "rollover";
  recipeId: string | null;
  addedByLabel: string;
};

/** Unticked rows become next week's inputs. Staple portions are left behind — the next list adds them again. */
export function rolloverFromLines(lines: NeedLine[]): RolloverDraft[] {
  const drafts: RolloverDraft[] = [];
  for (const line of lines) {
    for (const source of line.sources) {
      if (source.type === "staple") continue;
      const pretty = prettifyQuantity(source.quantity, source.unit);
      drafts.push({
        name: line.name,
        quantity: pretty.quantity,
        unit: pretty.unit,
        section: line.section,
        source: source.type === "one_off" ? "one_off" : "rollover",
        recipeId: source.type === "recipe" || source.type === "rollover" ? source.recipeId ?? null : null,
        addedByLabel: source.label || (source.type === "one_off" ? "Someone" : "Rolled over"),
      });
    }
  }
  return drafts;
}
