import { readFileSync } from "fs";
import path from "path";
import { inferSection, normalizeSection, shoppingUnit, tidyIngredientName } from "@/lib/domain/names";
import type { RecipeInput } from "@/lib/services/recipes";
import { ServiceError } from "@/lib/services/errors";
import type { HiddenVeg, Ingredient, MealType, Section } from "@/lib/types";

export type SeedRecipe = RecipeInput & { mealType: MealType };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function pick(record: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const value = record[key];
    if (value != null && value !== "") return value;
  }
  return undefined;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(",", ".").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") return /^(true|yes|1)$/i.test(value.trim());
  return false;
}

function mealTypeOf(record: Record<string, unknown>, tags: string[]): MealType {
  const raw = asText(pick(record, ["mealType", "meal_type", "type", "meal"])).toLowerCase();
  if (raw.includes("lunch")) return "lunch";
  if (raw.includes("dinner")) return "dinner";
  if (tags.some((tag) => tag.toLowerCase() === "lunch")) return "lunch";
  return "dinner";
}

function sectionOf(name: string, value: unknown): Section | null {
  const explicit = normalizeSection(asText(value) || null);
  return explicit ?? inferSection(name);
}

function hiddenVegOf(value: unknown): HiddenVeg[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string" && item.trim()) return [{ vegetable: item.trim(), howHidden: "" }];
    const record = asRecord(item);
    if (!record) return [];
    const vegetable = asText(pick(record, ["vegetable", "veg", "name"]));
    const howHidden = asText(pick(record, ["howHidden", "how_hidden", "how", "note"]));
    if (!vegetable) return [];
    return [{ vegetable, howHidden }];
  });
}

function notesFromHidden(items: HiddenVeg[], fallback: string): string {
  if (fallback) return fallback;
  return items
    .map((item) => {
      const named = item.vegetable.charAt(0).toUpperCase() + item.vegetable.slice(1);
      const how = item.howHidden.replace(/\.$/, "");
      return how ? `${named} — ${how}.` : `${named}.`;
    })
    .join(" ");
}

function ingredientsOf(value: unknown): Ingredient[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item === "string") {
      const name = item.trim();
      return name ? [{ name, quantity: null, unit: null, section: inferSection(name) }] : [];
    }
    const record = asRecord(item);
    if (!record) return [];
    const rawName = asText(pick(record, ["name", "ingredient"]));
    if (!rawName) return [];
    const unit = shoppingUnit(rawName, asText(pick(record, ["unit"])) || null);
    const name = tidyIngredientName(rawName, unit);
    return [
      {
        name,
        quantity: asNumber(pick(record, ["quantity", "qty", "amount"])),
        unit,
        section: sectionOf(name, pick(record, ["section", "aisle"])),
      },
    ];
  });
}

function stepsOf(value: unknown): string[] {
  if (typeof value === "string") return value.split(/\n+/).map((step) => step.trim()).filter(Boolean);
  if (!Array.isArray(value)) return [];
  return value.flatMap((step) => {
    if (typeof step === "string") return step.trim() ? [step.trim()] : [];
    const record = asRecord(step);
    const text = record ? asText(pick(record, ["text", "step"])) : "";
    return text ? [text] : [];
  });
}

function tagsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((tag) => asText(tag)).filter(Boolean).slice(0, 12);
}

const SEED_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function starterImageUrl(seedId: string, supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL): string | null {
  if (!SEED_ID.test(seedId)) return null;
  const base = supabaseUrl?.trim().replace(/\/$/, "");
  if (!base) return null;
  return `${base}/storage/v1/object/public/recipe-images/starter/${seedId}.webp`;
}

function parseOne(value: unknown, index: number): SeedRecipe {
  const record = asRecord(value);
  if (!record) throw new ServiceError(400, `Recipe ${index + 1} is not an object`);
  const title = asText(pick(record, ["title", "name"]));
  if (title.length < 2) throw new ServiceError(400, `Recipe ${index + 1} needs a title`);
  const tags = tagsOf(pick(record, ["tags"]));
  const mealType = mealTypeOf(record, tags);
  const hiddenVeg = hiddenVegOf(pick(record, ["hiddenVeg", "hidden_veg", "hiddenVegNotes"]));
  const notes = asText(pick(record, ["hiddenVegNotes", "hidden_veg_notes"]));
  const batch = asBool(pick(record, ["batchCook", "batch_cook", "isBatchCook", "is_batch_cook", "batch"]));
  const multiplier = asNumber(pick(record, ["batchMultiplier", "batch_multiplier"]));
  const favourite = pick(record, ["favourite", "favorite", "isFavourite"]);
  const source = favourite === false || asText(pick(record, ["source"])) === "suggestion" ? "suggestion" : "manual";
  const seedId = asText(pick(record, ["id"]));
  const explicitImage = asText(pick(record, ["imageUrl", "image_url"]));
  const imageUrl = explicitImage || starterImageUrl(seedId) || "";
  return {
    title,
    summary: asText(pick(record, ["description", "summary", "blurb"])),
    ingredients: ingredientsOf(pick(record, ["ingredients"])),
    steps: stepsOf(pick(record, ["steps"])),
    hiddenVeg,
    hiddenVegNotes: notesFromHidden(hiddenVeg, notes),
    isBatchCook: batch,
    // Seed quantities are already the full batch (see servings). A multiplier of 1 keeps them as written.
    batchMultiplier: batch ? Math.min(6, Math.max(1, multiplier ?? 1)) : 1,
    tags,
    mealType,
    favourite: favourite == null ? source !== "suggestion" : asBool(favourite),
    servings: asNumber(pick(record, ["servings", "serves"])),
    prepMinutes: asNumber(pick(record, ["prepMinutes", "prep_minutes"])),
    cookMinutes: asNumber(pick(record, ["cookMinutes", "cook_minutes"])),
    imageUrl,
    source,
  };
}

export function parseSeedDocument(raw: unknown): SeedRecipe[] {
  const wrapped = asRecord(raw);
  const list = Array.isArray(raw) ? raw : wrapped ? pick(wrapped, ["recipes", "items"]) : undefined;
  if (!Array.isArray(list) || list.length === 0) throw new ServiceError(400, "The file needs a recipes array");
  if (list.length > 80) throw new ServiceError(400, "Too many recipes in one file");
  return list.map((item, index) => parseOne(item, index));
}

export function loadStarterRecipes(): SeedRecipe[] {
  const file = path.join(process.cwd(), "data", "recipes.json");
  return parseSeedDocument(JSON.parse(readFileSync(file, "utf8")) as unknown);
}
