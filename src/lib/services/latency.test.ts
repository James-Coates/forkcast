import { randomUUID } from "crypto";
import { describe, expect, it } from "vitest";
import { MemoryRepository } from "@/lib/data/memory-repository";
import type { Repository } from "@/lib/data/repository";
import { addListItem, getList, rebuildWeek, setItemChecked } from "@/lib/services/shopping";
import type { Ctx } from "@/lib/services/context";
import type { Actor, Staple } from "@/lib/types";
import { defaultStapleSeeds } from "@/lib/domain/week";

const householdId = "house-latency";

function delayRepo(repo: MemoryRepository, ms: number, calls: { n: number }): Repository {
  return new Proxy(repo, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        calls.n += 1;
        await new Promise((resolve) => setTimeout(resolve, ms));
        return (value as (...inner: unknown[]) => unknown).apply(target, args);
      };
    },
  }) as Repository;
}

async function kitchen(ms: number) {
  const repo = new MemoryRepository();
  const staples: Staple[] = defaultStapleSeeds().map((seed) => ({ ...seed, id: randomUUID(), householdId }));
  await repo.createHousehold({
    household: { id: householdId, name: "Our kitchen", inviteCode: "MALTA1", createdAt: new Date().toISOString() },
    profile: { id: "alex", householdId, displayName: "Alex", createdAt: new Date().toISOString() },
    staples,
  });
  const calls = { n: 0 };
  const actor: Actor = { kind: "member", householdId, label: "Alex", userId: "alex", tokenId: null };
  const ctx: Ctx = { repo: delayRepo(repo, ms, calls), actor };
  return { ctx, calls };
}

async function oldTick(ctx: Ctx, itemId: string, checked: boolean) {
  const item = await ctx.repo.getItem(ctx.actor.householdId, itemId);
  if (!item) throw new Error("missing");
  await ctx.repo.setItemChecked(ctx.actor.householdId, itemId, {
    checked,
    checkedAt: checked ? new Date().toISOString() : null,
    checkedByLabel: checked ? ctx.actor.label : null,
  });
  await rebuildWeek(ctx, item.weekId);
  return getList(ctx);
}

describe("action latency", () => {
  it("ticks a list item with fewer database round trips", async () => {
    const delay = 8;
    const atlantic = 90;
    const frankfurt = 12;
    const before = await kitchen(delay);
    const seeded = await addListItem(before.ctx, { name: "lemons" });
    const item = seeded.items.find((row) => row.name.toLowerCase().includes("lemon"));
    expect(item).toBeTruthy();
    before.calls.n = 0;
    const beforeStart = performance.now();
    await oldTick(before.ctx, item!.id, true);
    const beforeMs = performance.now() - beforeStart;
    const beforeCalls = before.calls.n;

    const after = await kitchen(delay);
    const seededAgain = await addListItem(after.ctx, { name: "lemons" });
    const again = seededAgain.items.find((row) => row.name.toLowerCase().includes("lemon"));
    after.calls.n = 0;
    const afterStart = performance.now();
    const checked = await setItemChecked(after.ctx, again!.id, true);
    const afterMs = performance.now() - afterStart;

    const scale = (ms: number, rtt: number) => Math.round((ms / delay) * rtt);
    const report = {
      tickCallsBefore: beforeCalls,
      tickCallsAfter: after.calls.n,
      simulatedMs: {
        delay,
        before: Math.round(beforeMs),
        after: Math.round(afterMs),
        atlanticBefore: scale(beforeMs, atlantic),
        atlanticAfter: scale(afterMs, atlantic),
        frankfurtBefore: scale(beforeMs, frankfurt),
        frankfurtAfter: scale(afterMs, frankfurt),
      },
    };
    console.log(`LATENCY ${JSON.stringify(report)}`);
    expect(after.calls.n).toBeLessThan(beforeCalls);
    expect(afterMs).toBeLessThan(beforeMs);
    expect(checked.items.find((row) => row.id === again!.id)?.checked).toBe(true);
  }, 20000);
});
