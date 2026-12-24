import { describe, expect, it } from "vitest";
import { type EasingMap, holdForEase } from "../../ui/src/lib/globeFit";

/** A map stand-in: a camera ease on or off, and the moveend listeners registered once. */
function fakeMap(easing: boolean) {
  const listeners: Array<() => void> = [];
  const map: EasingMap & { easing: boolean; end: () => void; listeners: Array<() => void> } = {
    easing,
    listeners,
    isEasing: () => map.easing,
    once: (_type, listener) => {
      listeners.push(listener);
      return map;
    },
    end: () => {
      map.easing = false;
      for (const l of listeners.splice(0)) l();
    },
  };
  return map;
}

describe("the globe's fit during a camera ease", () => {
  it("a resize during Map mode's turn fits when the turn ends, not halfway", () => {
    const map = fakeMap(true);
    const hold = { held: false };
    let fits = 0;
    const afterEase = () => {
      hold.held = false;
      fits++;
    };
    // the phone's band gives way twice during the 700 ms turn: one fit, after it
    expect(holdForEase(map, hold, afterEase)).toBe(true);
    expect(holdForEase(map, hold, afterEase)).toBe(true);
    expect(map.listeners.length).toBe(1);
    expect(fits).toBe(0);
    map.end();
    expect(fits).toBe(1);
    expect(hold.held).toBe(false);
  });

  it("with no ease running the fit is not held", () => {
    const map = fakeMap(false);
    const hold = { held: false };
    expect(holdForEase(map, hold, () => {})).toBe(false);
    expect(map.listeners.length).toBe(0);
    expect(hold.held).toBe(false);
  });
});
