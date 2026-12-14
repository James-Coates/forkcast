import { randomUUID } from "crypto";
import { describe, expect, it } from "vitest";
import { canonicalName } from "@/lib/domain/names";
import { defaultStapleSeeds } from "@/lib/domain/week";
import { MemoryRepository } from "@/lib/data/memory-repository";
import { createBotToken } from "@/lib/services/household";
import { addRecipeToWeek } from "@/lib/services/planning";
import { createRecipe } from "@/lib/services/recipes";
import { addListItem, decideStaple, finishWeek, removeListItem, setItemChecked } from "@/lib/services/shopping";
import { ServiceError } from "@/lib/services/errors";
import type { Actor, Staple } from "@/lib/types";

const householdId = "house-1";

function staples(): Staple[] {
  return defaultStapleSeeds().map((seed) => ({ ...seed, id: randomUUID(), householdId }));
}

async function kitchen() {
  const repo = new MemoryRepository();
  await repo.createHousehold({
    household: { id: householdId, name: "Our kitchen", inviteCode: "MALTA1", createdAt: new Date().toISOString() },
    profile: { id: "alex", householdId, displayName: "Alex", createdAt: new Date().toISOString() },
    staples: staples(),
  });
  const butler: Actor = { kind: "bot", householdId, label: "Butler", userId: null, tokenId: "bot" };
  const alex: Actor = { kind: "member", householdId, label: "Alex", userId: "alex", tokenId: null };
  return { repo, butler: { repo, actor: butler }, alex: { repo, actor: alex } };
}

describe("shopping list service", () => {
  it("builds one list from a bot's one-off, staples, a batch recipe, ticks, and rollover", async () => {
    const { butler, alex } = await kitchen();

    let list = await addListItem(butler, { name: "nappies" });
    const nappies = list.items.find((item) => canonicalName(item.name) === "nappy");
    expect(nappies?.addedByLabel).toBe("Butler");
    expect(nappies?.detail).toContain("Butler");
    expect(nappies?.section).toBe("Household");
    expect(list.items.find((item) => canonicalName(item.name) === "milk")?.quantity).toBe(2);
    expect(list.items.find((item) => canonicalName(item.name) === "egg")?.quantity).toBe(12);
    expect(list.items.some((item) => canonicalName(item.name) === "butter")).toBe(false);
    expect(list.pendingStaples.map((staple) => staple.name)).toContain("Butter");

    list = await decideStaple(butler, "Butter", true);
    expect(list.items.find((item) => canonicalName(item.name) === "butter")?.detail).toBe("Asked for this shop");
    expect(list.pendingStaples).toHaveLength(0);

    const pie = await createRecipe(alex, {
      title: "Hidden-veg cottage pie",
      isBatchCook: true,
      batchMultiplier: 2,
      ingredients: [{ name: "Beef mince", quantity: 600, unit: "g", section: "Meat & fish" }],
      steps: ["Brown the mince and cover it with mash."],
      hiddenVegNotes: "Carrot grated in.",
    });
    list = await addRecipeToWeek(alex, pie.id);
    const mince = list.items.find((item) => canonicalName(item.name) === "beef mince");
    expect(mince?.quantity).toBe(1.2);
    expect(mince?.unit).toBe("kg");
    expect(list.meals.map((meal) => meal.title)).toEqual(["Hidden-veg cottage pie"]);

    const milk = list.items.find((item) => canonicalName(item.name) === "milk");
    expect(milk).toBeTruthy();
    list = await setItemChecked(butler, milk!.id, true);
    const milks = list.items.filter((item) => canonicalName(item.name) === "milk");
    expect(milks).toHaveLength(1);
    expect(milks[0]?.checked).toBe(true);
    expect(milks[0]?.checkedByLabel).toBe("Butler");

    list = await finishWeek(alex);
    expect(list.meals).toHaveLength(0);
    expect(list.items.filter((item) => canonicalName(item.name) === "milk")).toHaveLength(1);
    expect(list.items.find((item) => canonicalName(item.name) === "milk")?.checked).toBe(false);
    expect(list.items.filter((item) => canonicalName(item.name) === "egg")).toHaveLength(1);
    expect(list.items.find((item) => canonicalName(item.name) === "nappy")?.addedByLabel).toBe("Butler");
    expect(list.items.find((item) => canonicalName(item.name) === "beef mince")?.quantity).toBe(1.2);
    expect(list.pendingStaples.map((staple) => staple.name)).toContain("Butter");
    expect(list.items.some((item) => canonicalName(item.name) === "butter")).toBe(false);

    list = await addRecipeToWeek(alex, pie.id);
    const minceAgain = list.items.filter((item) => canonicalName(item.name) === "beef mince");
    expect(minceAgain).toHaveLength(1);
    expect(minceAgain[0]?.quantity).toBe(1.2);

    const carrotList = await addListItem(butler, { name: "2 carrots" });
    const carrots = carrotList.items.find((item) => canonicalName(item.name) === "carrot");
    expect(carrots?.quantity).toBe(2);
    const without = await removeListItem(butler, carrots!.id);
    expect(without.items.some((item) => canonicalName(item.name) === "carrot")).toBe(false);
    const back = await addListItem(butler, { name: "carrots" });
    expect(back.items.some((item) => canonicalName(item.name) === "carrot")).toBe(true);
  });

  it("refuses to let the bot mint an API token", async () => {
    const { butler, alex } = await kitchen();
    await expect(createBotToken(butler, "Butler")).rejects.toBeInstanceOf(ServiceError);
    const minted = await createBotToken(alex, "Butler");
    expect(minted.token.startsWith("fc_")).toBe(true);
    expect(minted.name).toBe("Butler");
    expect(JSON.stringify(minted)).not.toContain("tokenHash");
  });
});
