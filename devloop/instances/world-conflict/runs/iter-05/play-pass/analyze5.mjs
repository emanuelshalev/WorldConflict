// Summarises play5.jsonl: real-decision share of months 2 to 12 per habit, control seeds and all
// seeds, per seat and per month, and each habit's wins. node analyze5.mjs play5.jsonl
import fs from "node:fs";

const rows = fs.readFileSync(process.argv[2] ?? "play5.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
const months = rows.filter((r) => !r.end);
const ends = rows.filter((r) => r.end);
const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "-");
const share = (rs, k) => pct(rs.filter((r) => r[k]).length, rs.length);
const policies = [...new Set(months.map((r) => r.policy))];
const m212 = (r) => r.month >= 2 && r.month <= 12;

console.log("== Real decision, months 2 to 12 (calls only, iteration 4 test) / with the staged meeting card / engine trade flag");
for (const p of policies) {
  const ctl = months.filter((r) => r.policy === p && r.control && m212(r));
  const all = months.filter((r) => r.policy === p && m212(r));
  console.log(`${p.padEnd(8)} control(10 games, ${ctl.length} months): ${share(ctl, "real")} / ${share(ctl, "realStaged")} / trade ${share(ctl, "trade")}   all(${all.length}): ${share(all, "real")} / ${share(all, "realStaged")} / trade ${share(all, "trade")}`);
}

console.log("\n== chief, control seeds, per game (months 2 to 12): real months, staged, month 1 real");
for (const r of months.filter((x) => x.policy === "chief" && x.control && x.month === 1)) {
  const g = months.filter((x) => x.policy === "chief" && x.control && x.who === r.who && m212(x));
  const flags = g.map((x) => (x.real ? "R" : x.realStaged ? "m" : ".")).join("");
  console.log(`${r.who.padEnd(7)} ${r.fp}:${r.seat} ${flags.padEnd(12)} ${g.filter((x) => x.real).length}/${g.length} calls, ${g.filter((x) => x.realStaged).length}/${g.length} with the meeting card; month 1 ${r.real ? "real" : "not real"}`);
}

console.log("\n== chief, all seeds, per seat (months 2 to 12)");
const seats = [...new Set(months.map((r) => `${r.fp}:${r.seat}`))];
for (const s of seats) {
  const g = months.filter((r) => r.policy === "chief" && `${r.fp}:${r.seat}` === s && m212(r));
  console.log(`${s.padEnd(32)} ${share(g, "real").padStart(6)} calls, ${share(g, "realStaged").padStart(6)} staged (${g.length} months)`);
}

console.log("\n== chief, all seeds, by month");
for (let m = 1; m <= 12; m++) {
  const g = months.filter((r) => r.policy === "chief" && r.month === m);
  console.log(`month ${String(m).padStart(2)}: ${share(g, "real").padStart(6)} calls, ${share(g, "realStaged").padStart(6)} staged, staged cards ${(g.reduce((s, r) => s + r.staged, 0) / g.length).toFixed(2)}, stack ${(g.reduce((s, r) => s + r.stack, 0) / g.length).toFixed(2)}, bank ${(g.reduce((s, r) => s + r.bank, 0) / g.length).toFixed(1)}`);
}

console.log("\n== Why empty months are empty (chief, all seeds, months 2 to 12, no real call)");
const empty = months.filter((r) => r.policy === "chief" && m212(r) && !r.real);
const noCall = empty.filter((r) => r.calls.length === 0).length;
const onlyMove = empty.filter((r) => r.calls.length && r.calls.every((c) => c.kind === "move")).length;
console.log(`${empty.length} empty months: ${noCall} with no call at all, ${onlyMove} with only a mission move that fails, ${empty.length - noCall - onlyMove} with a crisis call that fails`);
const reasons = {};
for (const r of empty) for (const c of r.calls) for (const x of c.reasons) {
  const k = `${c.kind}: ${x.replace(/:.*/, "")}`;
  reasons[k] = (reasons[k] ?? 0) + 1;
}
console.log(reasons);
const unmet = months.filter((r) => r.policy === "chief" && m212(r));
const onTrack = unmet.filter((r) => r.unmet === 0);
const behind = unmet.filter((r) => r.unmet > 0);
console.log(`all primary goals on track: ${onTrack.length} months, ${share(onTrack, "real")} real; a goal behind: ${behind.length} months, ${share(behind, "real")} real`);
const titles = {};
for (const r of empty) for (const c of r.calls) if (c.kind === "crisis") titles[c.title] = (titles[c.title] ?? 0) + 1;
console.log("failing crisis calls, most common:", Object.entries(titles).sort((a, b) => b[1] - a[1]).slice(0, 8));

console.log("\n== Habits: wins and stars (all seeds; control seeds in brackets)");
for (const p of policies) {
  const e = ends.filter((r) => r.policy === p);
  const c = e.filter((r) => r.control);
  const perSeat = seats.map((s) => {
    const g = e.filter((r) => `${r.fp}:${r.seat}` === s);
    return `${s.split(":")[1]}@${s.split("-")[0]}:${Math.round((100 * g.filter((r) => r.victory).length) / g.length)}`;
  });
  console.log(`${p.padEnd(8)} wins ${pct(e.filter((r) => r.victory).length, e.length)} (${e.length} games), stars ${(e.reduce((s, r) => s + r.stars, 0) / e.length).toFixed(2)}, deposed ${e.filter((r) => r.reason && /DEPOSED|IMPEACH|HOLOCAUST/.test(r.reason)).length} [control ${c.filter((r) => r.victory).length}/${c.length}]  ${perSeat.join(" ")}`);
}
const reasonsEnd = {};
for (const r of ends) reasonsEnd[`${r.policy}:${r.reason}`] = (reasonsEnd[`${r.policy}:${r.reason}`] ?? 0) + 1;
console.log(reasonsEnd);
