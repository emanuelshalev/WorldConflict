import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The Atlas tokens (ui/src/styles/v5.css, design review 8.3 B2-f): every colour pair used for text
 * meets WCAG AA (4.5:1), computed from the stylesheet's own values. The step badge's blue and the
 * stack's grey badge were 3.8:1 and 4.1:1 under white figures in the prototype; they must stay at
 * 4.5:1 or more. Every colour token is either in a text pair below or named as a line or a surface,
 * so a new token cannot skip the check. Translucent tokens are composited over the ocean first.
 */
const css = readFileSync(join(__dirname, "..", "ui/src/styles/v5.css"), "utf8");

type RGB = [number, number, number];
const TOKENS = new Map<string, { rgb: RGB; a: number }>();
for (const m of css.matchAll(/--v5-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6}|rgba?\([^)]*\))\s*;/g)) {
  const v = m[2];
  if (v.startsWith("#")) {
    TOKENS.set(m[1], { rgb: [1, 3, 5].map((i) => Number.parseInt(v.slice(i, i + 2), 16)) as RGB, a: 1 });
  } else {
    const p = v.replace(/rgba?\(|\)/g, "").split(",").map((x) => Number(x.trim()));
    TOKENS.set(m[1], { rgb: [p[0], p[1], p[2]], a: p[3] ?? 1 });
  }
}

function solid(name: string, over = "ocean"): RGB {
  const t = TOKENS.get(name);
  if (!t) throw new Error(`token --v5-${name} not found`);
  if (t.a >= 1) return t.rgb;
  const base = solid(over);
  return t.rgb.map((c, i) => c * t.a + base[i] * (1 - t.a)) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(fg: string, bg: string): number {
  const [x, y] = [luminance(solid(fg)), luminance(solid(bg))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** [text, background, what it is]: every pair a screen of the Atlas sets text in. */
const TEXT_PAIRS: Array<[string, string, string]> = [
  // The chart: labels, chips, the band, the strip, the legend
  ...["ink", "ink-2", "ink-3", "up", "dn", "blue", "war", "amber"].flatMap((fg) => [
    [fg, "ocean", "on the chart"] as [string, string, string],
    [fg, "glass", "on a callout or the band"] as [string, string, string],
  ]),
  ["amber-ink", "amber", "Execute, Next month and brass buttons"],
  ["white", "blue-2", "the numbered step badge"],
  ["white", "grey-2", "the stack's + badge"],
  // The paper: the sheet, the slip, the sheets, the plate
  ...["p-ink", "p-ink-2", "p-ink-3", "stamp", "help", "hurt", "brass", "navy", "leave"].flatMap((fg) => [
    [fg, "paper", "on the paper"] as [string, string, string],
    [fg, "paper-2", "on the paper's lit top and card faces"] as [string, string, string],
  ]),
  ["p-ink", "paper-3", "on the folded stack"],
  ["p-ink-2", "paper-3", "on the folded stack"],
  ["white", "navy", "the fix button"],
];

/** Tokens that never carry text: lines, fills and grounds (checked by eye in the design review). */
const NOT_TEXT = new Set(["ocean-2", "land", "land-subj", "land-home", "land-war", "coast", "grid", "line", "line-2", "p-line", "p-line-2"]);

describe("the Atlas colour tokens", () => {
  it("parses the tokens", () => {
    expect(TOKENS.size).toBeGreaterThan(30);
  });

  it.each(TEXT_PAIRS)("%s on %s (%s) reads at least 4.5:1", (fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("darkens the step badge and the stack badge to 4.5:1 under white (the prototype read 3.8 and 4.1)", () => {
    expect(solid("blue-2")).not.toEqual([0x2f, 0x86, 0xd6]);
    expect(solid("grey-2")).not.toEqual([0x6c, 0x7f, 0x90]);
    // The badges are also marks on the chart: 3:1 against the ocean as a graphic
    expect(contrast("blue-2", "ocean")).toBeGreaterThanOrEqual(3);
  });

  it("checks every colour token, or names it as a line or a surface", () => {
    const covered = new Set(TEXT_PAIRS.flatMap(([fg, bg]) => [fg, bg]));
    const missing = [...TOKENS.keys()].filter((k) => !covered.has(k) && !NOT_TEXT.has(k));
    expect(missing).toEqual([]);
  });
});
