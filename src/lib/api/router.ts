import { ZodError, z } from "zod";
import { NextResponse } from "next/server";
import { resolveActor } from "@/lib/auth/actor";
import { getSessionActor } from "@/lib/auth/session";
import { scheduleRecipeImage } from "@/lib/ai/images";
import { imageSettings } from "@/lib/ai/image-prompt";
import { draftRecipeForIdea } from "@/lib/ai/provider";
import { getRepository } from "@/lib/data/get-repository";
import { isSupabaseConfigured } from "@/lib/supabase/clients";
import {
  createBotToken,
  getHouseholdView,
  listBotTokens,
  renameHousehold,
  replaceStaples,
  revokeBotToken,
} from "@/lib/services/household";
import { addRecipeToWeek, generateDeck, removeRecipeFromWeek, saveIdea } from "@/lib/services/planning";
import {
  addRecipeFeedback,
  createRecipe,
  deleteRecipe,
  getRecipeDetail,
  listRecipes,
  updateRecipe,
} from "@/lib/services/recipes";
import { ServiceError } from "@/lib/services/errors";
import { importSeedRecipes } from "@/lib/seed/import";
import { loadStarterRecipes, parseSeedDocument } from "@/lib/seed/parse";
import { addListItem, decideStaple, finishWeek, getList, removeListItem, setItemChecked, ensureActiveWeek } from "@/lib/services/shopping";
import type { Ctx } from "@/lib/services/context";
import { SECTIONS, type Idea, type Section, type Sentiment } from "@/lib/types";

const sectionSchema = z.enum(SECTIONS);
const ingredientSchema = z.object({
  name: z.string().min(1).max(80),
  quantity: z.number().nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  section: sectionSchema.nullable().optional(),
});
const ideaSchema = z.object({
  title: z.string().min(2).max(80),
  blurb: z.string().max(200).optional().default(""),
  tags: z.array(z.string().max(30)).max(8).optional().default([]),
  isBatchCook: z.boolean().optional().default(false),
  hiddenVeg: z.string().max(200).optional().default(""),
  freshness: z.enum(["classic", "new"]).optional().default("new"),
  mealType: z.enum(["dinner", "lunch"]).optional().default("dinner"),
});
const steerSchema = z
  .object({
    chicken: z.boolean().optional(),
    fish: z.boolean().optional(),
    batch: z.boolean().optional(),
    fresh: z.boolean().optional(),
    lunch: z.boolean().optional(),
  })
  .optional();
const recipeBody = z.object({
  title: z.string().min(1).max(80),
  summary: z.string().max(400).optional(),
  ingredients: z.array(ingredientSchema).max(40).optional().default([]),
  steps: z.array(z.string().max(500)).max(30).optional().default([]),
  hiddenVegNotes: z.string().max(800).optional(),
  isBatchCook: z.boolean().optional(),
  batchMultiplier: z.number().min(1).max(6).optional(),
  tags: z.array(z.string().max(30)).max(12).optional(),
  mealType: z.enum(["dinner", "lunch"]).optional(),
  favourite: z.boolean().optional(),
  servings: z.number().int().min(1).max(40).nullable().optional(),
  prepMinutes: z.number().int().min(0).max(600).nullable().optional(),
  cookMinutes: z.number().int().min(0).max(600).nullable().optional(),
  imageUrl: z.string().max(500).nullable().optional(),
});
const stapleBody = z.object({
  name: z.string().min(1).max(60),
  section: sectionSchema.optional(),
  quantity: z.number().nullable().optional(),
  unit: z.string().max(20).nullable().optional(),
  mode: z.enum(["always", "ask", "off"]),
});

function toIdea(input: z.infer<typeof ideaSchema>): Idea {
  return {
    title: input.title,
    blurb: input.blurb,
    tags: input.tags,
    isBatchCook: input.isBatchCook,
    hiddenVeg: input.hiddenVeg,
    freshness: input.freshness,
    mealType: input.mealType,
  };
}

async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    throw new ServiceError(400, "Expected a JSON body");
  }
}

async function readOptionalJson(request: Request) {
  const text = await request.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ServiceError(400, "Expected a JSON body");
  }
}

async function route(request: Request, path: string[], ctx: Ctx): Promise<unknown> {
  const method = request.method;

  if (method === "GET" && path.length === 1 && path[0] === "household") return getHouseholdView(ctx);
  if (method === "PATCH" && path.length === 1 && path[0] === "household") {
    const body = z.object({ name: z.string().min(1).max(60) }).parse(await readJson(request));
    return renameHousehold(ctx, body.name);
  }

  if (method === "GET" && path.length === 1 && path[0] === "list") return getList(ctx);
  if (method === "GET" && path[0] === "weeks" && path[1] === "current" && path.length === 2) return getList(ctx);
  if (method === "POST" && path.length === 1 && path[0] === "weeks") {
    await ensureActiveWeek(ctx);
    return getList(ctx);
  }
  if (method === "POST" && path[0] === "weeks" && path[1] === "current" && path[2] === "finish") return finishWeek(ctx);

  if (method === "POST" && path[0] === "list" && path[1] === "items" && path.length === 2) {
    const body = z
      .object({
        name: z.string().min(1).max(80),
        quantity: z.number().positive().nullable().optional(),
        unit: z.string().max(20).nullable().optional(),
        section: sectionSchema.nullable().optional(),
      })
      .parse(await readJson(request));
    return addListItem(ctx, body);
  }
  if (path[0] === "list" && path[1] === "items" && path[2] && path.length === 3) {
    if (method === "PATCH") {
      const body = z.object({ checked: z.boolean() }).parse(await readJson(request));
      return setItemChecked(ctx, path[2], body.checked);
    }
    if (method === "DELETE") return removeListItem(ctx, path[2]);
  }

  if (method === "POST" && path[0] === "weeks" && path[1] === "current" && path[2] === "meals" && path.length === 3) {
    const body = z
      .object({ recipeId: z.string().min(1).optional(), idea: ideaSchema.optional() })
      .parse(await readJson(request));
    if (body.recipeId) return addRecipeToWeek(ctx, body.recipeId);
    if (body.idea) {
      const saved = await saveIdea(ctx, toIdea(body.idea), true);
      return saved.list;
    }
    throw new ServiceError(400, "Send a recipeId or an idea");
  }
  if (method === "DELETE" && path[0] === "weeks" && path[1] === "current" && path[2] === "meals" && path[3]) {
    return removeRecipeFromWeek(ctx, path[3]);
  }

  if (method === "POST" && path[0] === "recipes" && path[1] === "import" && path.length === 2) {
    const body = await readJson(request);
    const starter = Boolean(body && typeof body === "object" && !Array.isArray(body) && (body as { starter?: boolean }).starter);
    const recipes = starter ? loadStarterRecipes() : parseSeedDocument(body);
    const result = await importSeedRecipes(ctx, recipes);
    const saved = await ctx.repo.listRecipes(ctx.actor.householdId);
    for (const recipe of saved) scheduleRecipeImage(ctx, recipe);
    return result;
  }
  if (method === "GET" && path.length === 1 && path[0] === "recipes") return listRecipes(ctx);
  if (method === "POST" && path.length === 1 && path[0] === "recipes") {
    const body = recipeBody.parse(await readJson(request));
    const recipe = await createRecipe(ctx, { ...body, ingredients: body.ingredients.map(asIngredient) });
    scheduleRecipeImage(ctx, recipe);
    return recipe;
  }
  if (method === "POST" && path[0] === "recipes" && path[1] === "from-idea") {
    const body = z.object({ idea: ideaSchema, addToWeek: z.boolean().optional() }).parse(await readJson(request));
    const saved = await saveIdea(ctx, toIdea(body.idea), Boolean(body.addToWeek));
    scheduleRecipeImage(ctx, saved.recipe);
    return saved;
  }
  if (method === "POST" && path[0] === "recipes" && path[1] && path[2] === "image" && path.length === 3) {
    const body = z.object({ imageUrl: z.string().max(500).optional() }).parse(await readOptionalJson(request));
    if (body.imageUrl) return updateRecipe(ctx, path[1], { imageUrl: body.imageUrl });
    const recipe = await ctx.repo.getRecipe(ctx.actor.householdId, path[1]);
    if (!recipe) throw new ServiceError(404, "Recipe not found");
    return { id: recipe.id, pending: scheduleRecipeImage(ctx, recipe, { force: true }) };
  }
  if (path[0] === "recipes" && path[1] && path[1] !== "from-idea" && path[1] !== "import" && path.length === 2) {
    if (method === "GET") return getRecipeDetail(ctx, path[1]);
    if (method === "PATCH") {
      const body = recipeBody.partial().parse(await readJson(request));
      return updateRecipe(ctx, path[1], {
        ...body,
        ingredients: body.ingredients?.map(asIngredient),
      });
    }
    if (method === "DELETE") {
      await deleteRecipe(ctx, path[1]);
      return { ok: true };
    }
  }
  if (method === "POST" && path[0] === "recipes" && path[1] && path[2] === "feedback") {
    const body = z
      .object({ sentiment: z.enum(["loved", "mixed", "refused"]), note: z.string().max(240).optional() })
      .parse(await readJson(request));
    return addRecipeFeedback(ctx, path[1], { sentiment: body.sentiment as Sentiment, note: body.note });
  }

  if (method === "POST" && path[0] === "suggestions" && path[1] === "deck") {
    const body = z.object({ steer: steerSchema, skipTitles: z.array(z.string()).max(40).optional() }).parse(await readJson(request));
    return generateDeck(ctx, { steer: body.steer ?? {}, skipTitles: body.skipTitles });
  }
  if (method === "POST" && path[0] === "suggestions" && path[1] === "draft") {
    const body = z.object({ idea: ideaSchema }).parse(await readJson(request));
    return draftRecipeForIdea(toIdea(body.idea));
  }

  if (method === "GET" && path.length === 1 && path[0] === "staples") return ctx.repo.listStaples(ctx.actor.householdId);
  if (method === "PUT" && path.length === 1 && path[0] === "staples") {
    const body = z.object({ staples: z.array(stapleBody).max(30) }).parse(await readJson(request));
    return replaceStaples(ctx, body.staples);
  }
  if (method === "POST" && path[0] === "staples" && path[1] === "decisions") {
    const body = z.object({ name: z.string().min(1).max(60), include: z.boolean() }).parse(await readJson(request));
    return decideStaple(ctx, body.name, body.include);
  }

  if (method === "GET" && path.length === 1 && path[0] === "tokens") return listBotTokens(ctx);
  if (method === "POST" && path.length === 1 && path[0] === "tokens") {
    const body = z.object({ name: z.string().min(1).max(40) }).parse(await readJson(request));
    return createBotToken(ctx, body.name);
  }
  if (method === "DELETE" && path[0] === "tokens" && path[1]) {
    await revokeBotToken(ctx, path[1]);
    return { ok: true };
  }

  throw new ServiceError(404, "No such API route");
}

function asIngredient(input: z.infer<typeof ingredientSchema>) {
  return {
    name: input.name,
    quantity: input.quantity ?? null,
    unit: input.unit ?? null,
    section: (input.section ?? null) as Section | null,
  };
}

export async function dispatch(request: Request, path: string[]) {
  try {
    if (request.method === "GET" && path.length === 1 && path[0] === "health") {
      return NextResponse.json({
        ok: true,
        data: isSupabaseConfigured() ? "supabase" : "local",
        ai: Boolean(process.env.LLM_API_KEY),
        images: imageSettings().enabled,
      });
    }
    const repo = getRepository();
    const actor = await resolveActor(request.headers.get("authorization"), repo, () => getSessionActor(repo));
    const result = await route(request, path, { repo, actor });
    return NextResponse.json(result ?? { ok: true });
  } catch (error) {
    if (error instanceof ServiceError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Check the fields and try again", details: error.flatten() }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}
