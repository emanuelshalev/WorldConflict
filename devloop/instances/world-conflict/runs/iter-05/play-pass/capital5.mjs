// Capital-aware re-check of play5.jsonl (approximate: bonus goals and odds are not in the compact card
// data). A month's call is re-judged with every card's capital set to 0 when the bank overflows anyway:
// in a Flashpoint the bank refills by 3 to a cap of 6, so capital spent up to (bank - 3) costs nothing.
// node capital5.mjs play5.jsonl [policy]
import fs from "node:fs";
const rows = fs.readFileSync(process.argv[2], "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((r) => !r.end);
const policy = process.argv[3] ?? "chief";
const geq = (a, b) => a.every((x, i) => x >= b[i]);
function real(call, bank) {
  const maxpc = Math.max(0, ...call.cards.map((c) => c.pc));
  const free = bank - maxpc >= 3;
  const cards = call.cards.filter((c) => !c.b).map((c) => ({ ...c, pc: free ? 0 : c.pc }));
  if (call.free && call.kind === "crisis") cards.push({ l: "leave", h: [], x: [], pc: 0, home: 0, a: [] });
  const vec = (c) => [3 * c.h.length - 4 * c.x.length, -c.pc, c.home];
  const sig = (c) => JSON.stringify([[...c.h].sort(), [...c.x].sort()]);
  const material = new Set(cards.map(sig)).size >= 2 || Math.max(...cards.map((c) => c.home)) - Math.min(...cards.map((c) => c.home)) >= 6;
  const dom = cards.find((a) => cards.every((b) => a === b || geq(vec(a), vec(b))));
  const backed = call.cards.filter((c) => c.a.length);
  const domG = cards.find((a) => cards.every((b) => a === b || vec(a)[0] >= vec(b)[0]));
  const agree = backed.length === 1 && domG && domG.l === backed[0].l;
  return material && !dom && !agree;
}
const m = rows.filter((r) => r.policy === policy && r.month >= 2 && r.month <= 12);
const asBefore = m.filter((r) => r.calls.some((c) => real({ ...c }, -99))).length;
const aware = m.filter((r) => r.calls.some((c) => real(c, r.bank))).length;
const ctl = m.filter((r) => r.control);
const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
console.log(`${policy}: months 2-12 ${m.length}; approximate test without the overflow rule ${pct(asBefore, m.length)}; with it ${pct(aware, m.length)}`);
console.log(`control games: without ${pct(ctl.filter((r) => r.calls.some((c) => real(c, -99))).length, ctl.length)}, with ${pct(ctl.filter((r) => r.calls.some((c) => real(c, r.bank))).length, ctl.length)}`);
const overflow = m.filter((r) => r.bank >= 5).length;
console.log(`months starting with 5 or 6 capital: ${pct(overflow, m.length)}`);
