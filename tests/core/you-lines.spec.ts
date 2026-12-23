/**
 * What the player did, in one line (month rules 4.3, design code-lines.json): every answer of a
 * generated crisis, an opening and a meeting carries a "You ..." line, every order one, and the
 * month report carries them. The lines keep the words rules: past tense from You or Your, at most
 * 8 words before a name is filled, a full stop, no placeholder left, no dash.
 */
import { describe, expect, it } from "vitest";
import { CRISIS_TEMPLATE_IDS } from "../../src/core/crises.js";
import { createDataLoader } from "../../src/core/data-loader.js";
import { openingChoices } from "../../src/core/opening.js";
import { ENGINE_ORDERS } from "../../src/core/orders.js";
import { MINISTER_YOU, ORDER_YOU, YOU_LINES } from "../../src/core/youLines.js";
import { CONTROL_SEEDS, playControl } from "../fixtures/control.js";

const SEEDS = [...CONTROL_SEEDS, "L2026-DEU-ANNA1", "L1990-USA-MARC2"];
const games = (["none", "guided"] as const).flatMap((p) => SEEDS.map((code) => ({ code, p, g: playControl(code, p, 24) })));

const rule = (line: string, where: string) => {
  expect(line, where).toMatch(/^Your? [^{}]+\.$/);
  expect(line, where).not.toMatch(/[\u2013\u2014]/);
};

describe("the You lines: words rules", () => {
  it("every line in the tables starts with You or Your, has 8 words at most and ends with a full stop", () => {
    const all = [
      ...Object.entries(YOU_LINES).flatMap(([k, v]) => Object.entries(v).map(([o, l]) => [`${k} ${o}`, l])),
      ...Object.entries(ORDER_YOU).map(([k, l]) => [`order ${k}`, l]),
      ...Object.entries(MINISTER_YOU).map(([k, l]) => [`minister ${k}`, l]),
    ];
    expect(all.length).toBeGreaterThan(250);
    for (const [where, line] of all) {
      expect(line, where).toMatch(/^Your? .+\.$/);
      expect(line.split(/\s+/).length, where).toBeLessThanOrEqual(8);
      expect(line, where).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it("every order of the registry has its line", () => {
    for (const o of ENGINE_ORDERS) expect(ORDER_YOU[o.id] ?? ORDER_YOU[o.type], o.id).toBeTruthy();
  });
});

describe("the You lines in play: 24 months, three modes, none and guided", () => {
  it("every answer of a generated crisis and of a meeting carries its line, every name filled", () => {
    const seen = new Set<string>();
    for (const { code, p, g } of games)
      for (const m of g.months) {
        const w = m.before;
        const at = `${p} ${code} m${w.turn + 1}`;
        for (const d of w.pendingDecisions) {
          if (!CRISIS_TEMPLATE_IDS.includes(d.templateId) && !d.templateId.startsWith("opening_")) continue;
          seen.add(d.templateId);
          for (const o of d.options) {
            expect(o.you, `${at} ${d.templateId} ${o.id}`).toBeTruthy();
            rule(o.you ?? "", `${at} ${d.templateId} ${o.id}`);
          }
        }
        for (const x of w.agenda) {
          seen.add(x.kind);
          for (const o of x.options) {
            expect(o.you, `${at} ${x.kind} ${x.title} ${o.id}`).toBeTruthy();
            rule(o.you ?? "", `${at} ${x.title} ${o.id}`);
          }
        }
      }
    expect(seen.size).toBeGreaterThan(15);
  });

  it("the month report carries the line of each answer and each order", () => {
    let orders = 0;
    let decisions = 0;
    for (const { code, p, g } of games)
      for (const m of g.months) {
        const r = m.after.turnReport;
        for (const o of r?.orders ?? []) {
          expect(o.you, `${p} ${code} m${m.before.turn + 1} ${o.label}`).toBeTruthy();
          rule(o.you ?? "", o.label);
          orders++;
        }
        for (const d of r?.decisions ?? []) {
          const item = [...m.before.pendingDecisions, ...m.before.agenda].find((x) => x.title === d.title);
          const option = item?.options.find((o) => o.id === d.optionId);
          if (option?.you) {
            expect(d.you, `${p} ${code} ${d.title}`).toBe(option.you);
            decisions++;
          }
        }
      }
    expect(orders).toBeGreaterThan(50);
    expect(decisions).toBeGreaterThan(100);
  });

  it("every opening of 1960, 1990 and 2026 has a line on each answer, a side's and an outsider's", () => {
    const loader = createDataLoader();
    let checked = 0;
    for (const scenarioId of ["1960", "1990", "2026"]) {
      const sc = loader.loadScenario(scenarioId);
      for (const s of openingChoices(sc.situations))
        for (const seat of [...s.countries.slice(0, 2), "USA", "BRA"]) {
          let w: ReturnType<typeof loader.newGame>;
          try {
            w = loader.newGame({ scenarioId, playerCountryId: seat, seed: 5, mode: "TERM", opening: s.id });
          } catch {
            continue; // a seat that is not a state in that era
          }
          const d = w.pendingDecisions[0];
          if (!d?.templateId.startsWith("opening_")) continue;
          for (const o of d.options) {
            expect(o.you, `${scenarioId} ${s.id} ${seat} ${o.id}`).toBeTruthy();
            rule(o.you ?? "", `${scenarioId} ${s.id} ${seat} ${o.id}`);
          }
          checked++;
        }
    }
    expect(checked).toBeGreaterThan(20);
  }, 60_000);
});
