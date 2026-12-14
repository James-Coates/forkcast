import { draftUnknown, fallbackIdeas, findCatalogDraft, HOUSEHOLD_BRIEF, type RecipeDraft } from "@/lib/domain/catalog";
import { inferSection, normalizeSection } from "@/lib/domain/names";
import type { Idea, Ingredient, Section, Sentiment, Steer } from "@/lib/types";
import { z } from "zod";

const ideaSchema = z.object({
  title: z.string().min(2).max(80),
  blurb: z.string().min(2).max(200),
  tags: z.array(z.string()).max(6).optional().default([]),
  isBatchCook: z.boolean().optional().default(false),
  hiddenVeg: z.string().max(200).optional().default(""),
  mealType: z.enum(["dinner", "lunch"]).optional().default("dinner"),
});

const draftSchema = z.object({
  title: z.string().min(2).max(80),
  summary: z.string().min(2).max(300),
  hiddenVegNotes: z.string().max(300).optional().default(""),
  tags: z.array(z.string()).max(8).optional().default([]),
  isBatchCook: z.boolean().optional().default(false),
  mealType: z.enum(["dinner", "lunch"]).optional(),
  steps: z.array(z.string()).min(1).max(10),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        quantity: z.number().nullable().optional(),
        unit: z.string().nullable().optional(),
        section: z.string().nullable().optional(),
      }),
    )
    .min(2)
    .max(20),
});

export type SuggestRequest = {
  count: number;
  steer: Steer;
  savedTitles: string[];
  feedback: Array<{ title: string; sentiment: Sentiment }>;
  excludeTitles: string[];
};

function endpoint() {
  const base = (process.env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  return `${base}/chat/completions`;
}

function model() {
  return process.env.LLM_MODEL || "gpt-4o-mini";
}

async function complete(prompt: string, maxTokens: number): Promise<string> {
  const response = await fetch(endpoint(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: model(),
      temperature: 0.6,
      max_tokens: maxTokens,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You plan dinners and packed lunches for one household. Reply with a single JSON object and nothing else. Metric units. Mild food for small children.",
        },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`LLM request failed (${response.status})`);
  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = payload.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM returned an empty reply");
  return content;
}

function steerLine(steer: Steer) {
  const bits = [
    steer.chicken ? "Prefer chicken." : "",
    steer.fish ? "Prefer fish." : "",
    steer.batch ? "Prefer something that batches well." : "",
    steer.lunch ? "Prefer packed lunches: pittas, salads and fillings that can be made ahead." : "",
    steer.fresh ? "Avoid anything too similar to meals they already cook." : "",
  ].filter(Boolean);
  return bits.join(" ") || "No extra steer.";
}

export async function suggestFreshIdeas(request: SuggestRequest): Promise<Idea[]> {
  if (!process.env.LLM_API_KEY) return fallbackIdeas(request);
  try {
    const raw = await complete(
      [
        `Household: ${HOUSEHOLD_BRIEF.diners} in ${HOUSEHOLD_BRIEF.place}. ${HOUSEHOLD_BRIEF.style}`,
        `They cook ${HOUSEHOLD_BRIEF.mealsPerWeek}. Favourites they may already know: ${HOUSEHOLD_BRIEF.favourites.join(", ")}.`,
        `Already saved, do not repeat: ${request.savedTitles.join(", ") || "none"}.`,
        `Also skip: ${request.excludeTitles.join(", ") || "none"}.`,
        `Reactions: ${request.feedback.map((row) => `${row.title}=${row.sentiment}`).join(", ") || "none"}.`,
        steerLine(request.steer),
        request.steer.lunch
          ? `Suggest ${request.count} NEW kid-friendly lunches with vegetables hidden in the food. Set mealType to lunch.`
          : `Suggest ${request.count} NEW kid-friendly dinners with vegetables hidden in the food. Set mealType to dinner.`,
        `JSON shape: {"ideas":[{"title":"","blurb":"","tags":[""],"isBatchCook":false,"hiddenVeg":"","mealType":"dinner"}]}`,
      ].join("\n"),
      500,
    );
    const parsed = z.object({ ideas: z.array(ideaSchema).min(1) }).parse(JSON.parse(raw));
    return parsed.ideas.slice(0, request.count).map((idea) => ({ ...idea, freshness: "new" as const }));
  } catch (error) {
    console.error("Suggestion fallback:", error instanceof Error ? error.message : error);
    return fallbackIdeas(request);
  }
}

function toIngredient(input: { name: string; quantity?: number | null; unit?: string | null; section?: string | null }): Ingredient {
  const section = normalizeSection(input.section ?? null) ?? inferSection(input.name);
  return {
    name: input.name.trim(),
    quantity: input.quantity ?? null,
    unit: input.unit?.trim() || null,
    section: section as Section,
  };
}

export async function draftRecipeForIdea(idea: Idea): Promise<RecipeDraft> {
  const known = findCatalogDraft(idea.title);
  if (known) return known;
  if (!process.env.LLM_API_KEY) return draftUnknown(idea);
  try {
    const raw = await complete(
      [
        `Write a full recipe for "${idea.title}" for ${HOUSEHOLD_BRIEF.diners}.`,
        idea.blurb ? `Angle: ${idea.blurb}` : "",
        `Hidden vegetables: ${idea.hiddenVeg || "grate vegetables into the sauce or mince"}.`,
        `Meal type: ${idea.mealType === "lunch" ? "lunch" : "dinner"}.`,
        `Batch cook: ${idea.isBatchCook ? "yes, quantities are for one sitting; the app will scale them" : "no"}.`,
        "Quantities for one meal (2 adults + 2 small kids), metric, supermarket ingredients, mild, no alcohol.",
        "4 to 6 short steps.",
        `JSON: {"title":"","summary":"","hiddenVegNotes":"","tags":[],"isBatchCook":false,"steps":[""],"ingredients":[{"name":"","quantity":1,"unit":"g","section":"Produce"}]}`,
        `section is one of: Produce, Bakery, Dairy & eggs, Meat & fish, Pantry, Frozen, Household, Other.`,
      ]
        .filter(Boolean)
        .join("\n"),
      900,
    );
    const parsed = draftSchema.parse(JSON.parse(raw));
    return {
      title: parsed.title,
      summary: parsed.summary,
      hiddenVegNotes: parsed.hiddenVegNotes || idea.hiddenVeg,
      tags: parsed.tags,
      isBatchCook: parsed.isBatchCook || idea.isBatchCook,
      batchMultiplier: parsed.isBatchCook || idea.isBatchCook ? 2 : 1,
      mealType: idea.mealType === "lunch" || parsed.mealType === "lunch" ? "lunch" : "dinner",
      steps: parsed.steps.map((step) => step.trim()).filter(Boolean),
      ingredients: parsed.ingredients.map(toIngredient),
    };
  } catch (error) {
    console.error("Draft fallback:", error instanceof Error ? error.message : error);
    return draftUnknown(idea);
  }
}
