// The seal flight keeps the motion budget (the integrated design review: every motion at or under
// 300 ms, off with reduced motion): from the press to the last seal's landing, for every count a
// scene or an order card passes, and no flight at all under reduced motion.
import { afterEach, describe, expect, it, vi } from "vitest";

const plays: string[] = [];
vi.mock("../../ui/src/lib/sound", () => ({ sound: { play: (n: string) => plays.push(n) } }));

const { SEAL_BUDGET, refundSeals, sealSchedule, spendSeals } = await import("../../ui/src/components/game/SealFlight");

afterEach(() => {
  vi.unstubAllGlobals();
  plays.length = 0;
});

describe("seal flight timing", () => {
  it("lands every seal within 300 ms of the press, for one to six seals", () => {
    expect(SEAL_BUDGET).toBeLessThanOrEqual(300);
    for (let n = 1; n <= 6; n++) {
      const s = sealSchedule(n);
      expect(s).toHaveLength(n);
      for (const f of s) expect(f.delay + f.duration, `${n} seals`).toBeLessThanOrEqual(300);
      expect(s[0].delay, "the first leaves at the press").toBe(0);
      expect(s.map((f) => f.delay)).toEqual([...s.map((f) => f.delay)].sort((a, b) => a - b));
    }
  });

  it("keeps the budget whatever stagger a caller asks for", () => {
    for (const stagger of [0, 40, 80, 200]) for (const f of sealSchedule(4, stagger)) expect(f.delay + f.duration).toBeLessThanOrEqual(300);
  });

  it("flies nothing under reduced motion: each landing at once, with its sound", async () => {
    const animate = vi.fn();
    const el = { isConnected: true, getBoundingClientRect: () => ({ left: 0, top: 0, width: 30, height: 30 }), querySelector: () => null, querySelectorAll: () => [], animate };
    vi.stubGlobal("window", { matchMedia: (q: string) => ({ matches: q.includes("reduce") }), setTimeout: () => { throw new Error("no timer under reduced motion"); } });
    const landed: number[] = [];
    await spendSeals(el as unknown as Element, el as unknown as Element, { count: 3, onLand: (i) => landed.push(i) });
    expect(landed).toEqual([0, 1, 2]);
    expect(plays).toEqual(["spend", "spend", "spend"]);
    await refundSeals(el as unknown as Element, el as unknown as Element, { count: 2 });
    expect(plays.slice(3)).toEqual(["refund"]);
    expect(animate).not.toHaveBeenCalled();
  });
});
