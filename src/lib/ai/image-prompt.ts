export function foodPhotoPrompt(title: string, summary: string) {
  const dish = summary.trim() ? `${title.trim()}. ${summary.trim()}` : title.trim();
  return `A realistic photograph of ${dish}. Natural light, overhead or a 45 degree angle, home-cooked, appetising. No text, no hands, no logos, no watermark.`;
}

export function resolveImageModel(input: { imageModel?: string; llmModel?: string; baseUrl?: string }) {
  const explicit = input.imageModel?.trim();
  if (explicit) return explicit;
  const llm = input.llmModel?.trim() ?? "";
  if (/image/i.test(llm)) return llm;
  if ((input.baseUrl ?? "").includes("x.ai")) return "grok-2-image";
  return "gpt-image-1";
}

export function imageSettings(env: NodeJS.ProcessEnv = process.env) {
  const apiKey = env.IMAGE_API_KEY || env.LLM_API_KEY || "";
  const baseUrl = (env.IMAGE_BASE_URL || env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = resolveImageModel({ imageModel: env.IMAGE_MODEL, llmModel: env.LLM_MODEL, baseUrl });
  return { apiKey, baseUrl, model, enabled: Boolean(apiKey) };
}

export function readGeneratedImage(payload: unknown): { b64?: string; url?: string } {
  if (!payload || typeof payload !== "object") return {};
  const data = (payload as { data?: unknown }).data;
  const first = Array.isArray(data) ? data[0] : null;
  if (!first || typeof first !== "object") return {};
  const row = first as { b64_json?: unknown; url?: unknown };
  return {
    b64: typeof row.b64_json === "string" ? row.b64_json : undefined,
    url: typeof row.url === "string" ? row.url : undefined,
  };
}
