import { describe, expect, it } from "vitest";
import { foodPhotoPrompt, imageSettings, readGeneratedImage, resolveImageModel } from "@/lib/ai/image-prompt";

describe("meal photos", () => {
  it("asks for a home-cooked photograph with no text or hands", () => {
    const prompt = foodPhotoPrompt("Cottage pie", "Mince under mash");
    expect(prompt).toContain("Cottage pie");
    expect(prompt).toContain("Natural light");
    expect(prompt).toContain("45 degree");
    expect(prompt).toContain("home-cooked");
    expect(prompt).toContain("No text, no hands");
  });

  it("picks an image model the endpoint can actually draw with", () => {
    expect(resolveImageModel({ imageModel: "grok-2-image", llmModel: "grok-4-fast", baseUrl: "https://api.x.ai/v1" })).toBe(
      "grok-2-image",
    );
    expect(resolveImageModel({ llmModel: "grok-4-fast", baseUrl: "https://api.x.ai/v1" })).toBe("grok-2-image");
    expect(resolveImageModel({ llmModel: "gpt-4o-mini", baseUrl: "https://api.openai.com/v1" })).toBe("gpt-image-1");
    expect(resolveImageModel({ llmModel: "gpt-image-1" })).toBe("gpt-image-1");
  });

  it("falls back to the LLM key and base URL", () => {
    const settings = imageSettings({
      LLM_API_KEY: "sk-test",
      LLM_BASE_URL: "https://api.x.ai/v1",
      LLM_MODEL: "grok-4-fast",
    } as unknown as NodeJS.ProcessEnv);
    expect(settings.enabled).toBe(true);
    expect(settings.baseUrl).toBe("https://api.x.ai/v1");
    expect(settings.model).toBe("grok-2-image");
  });

  it("reads either a base64 picture or a remote URL", () => {
    expect(readGeneratedImage({ data: [{ b64_json: "abc" }] })).toEqual({ b64: "abc", url: undefined });
    expect(readGeneratedImage({ data: [{ url: "https://cdn.example/pie.png" }] }).url).toBe("https://cdn.example/pie.png");
    expect(readGeneratedImage({})).toEqual({});
  });
});
