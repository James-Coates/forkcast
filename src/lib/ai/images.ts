import "server-only";
import { after } from "next/server";
import { foodPhotoPrompt, imageSettings, readGeneratedImage } from "@/lib/ai/image-prompt";
import { isSupabaseConfigured, createServiceClient } from "@/lib/supabase/clients";
import { updateRecipe } from "@/lib/services/recipes";
import type { Ctx } from "@/lib/services/context";

const MAX_BYTES = 5 * 1024 * 1024;

export function scheduleRecipeImage(
  ctx: Ctx,
  recipe: { id: string; imageUrl?: string | null },
  options?: { force?: boolean },
) {
  if (!isSupabaseConfigured()) return false;
  if (!options?.force && recipe.imageUrl) return false;
  if (!imageSettings().enabled) return false;
  const recipeId = recipe.id;
  after(async () => {
    try {
      await generateAndStoreRecipeImage(ctx, recipeId);
    } catch (error) {
      console.error("recipe image failed", error);
    }
  });
  return true;
}

export async function generateAndStoreRecipeImage(ctx: Ctx, recipeId: string) {
  const recipe = await ctx.repo.getRecipe(ctx.actor.householdId, recipeId);
  if (!recipe) return null;
  if (!isSupabaseConfigured()) return null;
  const settings = imageSettings();
  if (!settings.apiKey) return null;
  const generated = await requestImage(foodPhotoPrompt(recipe.title, recipe.summary), settings);
  const file = "bytes" in generated ? generated : await downloadImage(generated.url);
  const imageUrl = await persistImage(ctx.actor.householdId, recipeId, file.bytes, file.contentType);
  if (!imageUrl) return null;
  return updateRecipe(ctx, recipeId, { imageUrl });
}

async function requestImage(
  prompt: string,
  settings: ReturnType<typeof imageSettings>,
): Promise<{ bytes: Buffer; contentType: string } | { url: string }> {
  let response = await postImage(settings, { model: settings.model, prompt, n: 1, size: "1024x1024" });
  if (response.status === 400) response = await postImage(settings, { model: settings.model, prompt, n: 1 });
  if (!response.ok) throw new Error(`Image request failed (${response.status})`);
  const image = readGeneratedImage(await response.json());
  if (image.b64) return { bytes: Buffer.from(image.b64, "base64"), contentType: "image/png" };
  if (image.url) return { url: image.url };
  throw new Error("Image response had no picture");
}

function postImage(settings: ReturnType<typeof imageSettings>, body: Record<string, unknown>) {
  return fetch(`${settings.baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(40_000),
  });
}

async function downloadImage(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Image download failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > MAX_BYTES) throw new Error("Image is too large");
  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim() || "image/png";
  return { bytes, contentType };
}

async function persistImage(householdId: string, recipeId: string, bytes: Buffer, contentType: string) {
  if (!isSupabaseConfigured()) return null;
  if (bytes.byteLength > MAX_BYTES) throw new Error("Image is too large");
  const db = createServiceClient();
  const objectPath = `${householdId}/${recipeId}.webp`;
  const { error } = await db.storage.from("recipe-images").upload(objectPath, bytes, {
    contentType: contentType.includes("webp") ? "image/webp" : contentType,
    upsert: true,
  });
  if (error) throw new Error(error.message);
  return db.storage.from("recipe-images").getPublicUrl(objectPath).data.publicUrl;
}
