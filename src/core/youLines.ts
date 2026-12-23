/**
 * What the player did, in one line (design code-lines.json, month rules 4.3): a "You ..." line
 * beside each answer of the generated crises, the openings and the meetings, one per order type,
 * and the line when a minister took a meeting. Generated from the design's code-lines.json; the
 * month report carries the line (report.decisions[].you, report.orders[].you) and the screen
 * falls back to "You chose: {label}." where a line is missing. Placeholders ({rival}, {leader},
 * ...) are filled by the caller; a line with a placeholder left unfilled is not used.
 */
import type { DecisionOption } from "./types.js";

/** Answer lines by template id or meeting key, with role (occupier) and era (before1994) variants. */
export const YOU_LINES: Record<string, Record<string, string>> = {
  gaza_flare: {
    targeted: "You ordered targeted strikes in Gaza.",
    offensive: "You resumed the offensive in Gaza.",
    mediators: "You complained to the mediators.",
  },
  gaza_world_reacts: {
    truce: "You agreed to a new truce.",
    finish: "You pressed on with the offensive.",
    pauses: "You allowed humanitarian pauses in Gaza.",
  },
  "gaza_crossings:occupier": {
    open: "You opened the Gaza crossings.",
    conditional: "You tied aid to disarmament.",
    restrict: "You kept the restrictions on Gaza.",
  },
  "gaza_crossings:EGY": {
    open: "You opened Rafah wide.",
    controlled: "You let a controlled flow through Rafah.",
    press: "You pressed Washington to lean on Israel.",
  },
  "gaza_crossings:USA": {
    lean: "You leaned on Israel to let aid in.",
    airlift: "You funded an airlift and a sea corridor.",
    leave: "You left the crossings to Israel.",
  },
  "gaza_isf:occupier": {
    pullback: "You pulled back and let the force in.",
    disarm_first: "You demanded disarmament first.",
    hold: "You held the line in Rafah.",
  },
  "gaza_isf:USA": {
    commit: "You put logistics and money into the force.",
    pressure: "You leaned on the contributors.",
    hands_off: "You left the force to the region.",
  },
  "gaza_isf:contributor": {
    send: "You sent a battalion to Gaza.",
    money: "You sent police trainers and money.",
    decline: "You declined to join the force.",
  },
  gaza_isf_casualties: {
    stay: "You kept your peacekeepers in Gaza.",
    withdraw: "You brought your peacekeepers home.",
  },
  "gaza_disarm:occupier": {
    deadline: "You set Hamas a deadline to disarm.",
    buyback: "You backed the amnesty and buy-back.",
    wait: "You left disarmament to the stabilization force.",
  },
  "gaza_disarm:USA": {
    green: "You gave Israel the green light.",
    deal: "You pushed a phased deal.",
    restrain: "You restrained Israel.",
  },
  gaza_reconstruction: {
    pledge: "You made a large pledge for Gaza.",
    token: "You made a token pledge for Gaza.",
    conditions: "You pledged only if Hamas disarms.",
  },
  westbank_settlers: {
    arrest: "You arrested the ringleaders.",
    condemn: "You condemned the attack and moved on.",
    legalise: "You legalised the outposts.",
  },
  westbank_annexation: {
    pass: "You passed the annexation bill.",
    valley: "You annexed only the Jordan Valley.",
    shelve: "You shelved the annexation bill.",
  },
  westbank_raid: {
    suspend: "You suspended security coordination with Israel.",
    keep: "You kept coordinating quietly with Israel.",
    un: "You took the raids to the UN.",
  },
  "westbank_raid:before1994": {
    suspend: "You called a general strike.",
    keep: "You signalled you are ready to talk.",
    un: "You took the raids to the UN.",
  },
  pa_gaza_role: {
    reform: "You accepted the reforms.",
    unity: "You sought a unity deal with Hamas.",
    refuse: "You refused the conditions.",
  },
  gaza_un_vote: {
    yes: "You voted yes on Gaza.",
    abstain: "You abstained on Gaza.",
    no: "You voted no on Gaza.",
  },
  military_incident: {
    deescalate: "You called {rival} quietly.",
    condemn: "You condemned {rival} publicly.",
    reinforce: "You reinforced and shadowed {rival}'s forces.",
  },
  standoff_escalates: {
    hotline: "You proposed a hotline to {rival}.",
    hold: "You held the line against {rival}.",
    pullback: "You pulled back with a face-saving statement.",
  },
  corruption_scandal: {
    purge: "You fired and prosecuted the accused.",
    deny: "You called the leak a foreign forgery.",
    commission: "You launched an independent commission.",
  },
  scandal_second_leak: {
    sacrifice: "You sacrificed your chief of staff.",
    apologize: "You apologized on television.",
    crackdown: "You shut down the outlets that published.",
  },
  ouster_vote: {
    whip: "You whipped the votes.",
    inquiry: "You conceded an independent inquiry.",
    rally: "You took it to the country.",
  },
  coup_plot: {
    purge: "You purged the plotters.",
    buyoff: "You bought the generals' loyalty.",
    concede: "You addressed the nation and conceded reforms.",
  },
  streets_boiling: {
    concessions: "You announced concessions.",
    crackdown: "You cleared the squares.",
    unity: "You formed a national unity government.",
  },
  crackdown_aftermath: {
    inquiry: "You ordered an inquiry and punished officers.",
    doubledown: "You blamed foreign agitators.",
  },
  rival_ultimatum: {
    reject: "You rejected {rival}'s ultimatum in public.",
    negotiate: "You countered {rival} behind closed doors.",
    allies: "You rallied your allies against {rival}.",
  },
  ultimatum_expires: {
    mobilize: "You ordered full mobilization.",
    summit: "You requested an emergency summit.",
    preempt: "You struck {rival} first.",
  },
  ally_plea: {
    arms: "You sent {ally} weapons and money.",
    join: "You joined {ally}'s war against {enemy}.",
    statement: "You issued a strongly worded statement.",
  },
  nuclear_threshold: {
    strike: "You struck {rival}'s nuclear facilities.",
    sabotage: "You ordered sabotage of {rival}'s program.",
    diplomacy: "You rallied sanctions and talks against {rival}.",
  },
  refugee_wave: {
    open: "You opened your borders to the refugees.",
    close: "You sealed the border.",
    deal: "You built camps with UN help.",
  },
  energy_shock: {
    subsidize: "You subsidized fuel.",
    producers: "You courted the oil producers.",
    ride: "You waited for prices to settle.",
  },
  hostage_crisis: {
    negotiate: "You negotiated through intermediaries.",
    rescue: "You sent in special forces.",
    sanction: "You imposed sanctions and kept silent.",
  },
  sanctions_vote: {
    yes: "You voted for sanctions on {target}.",
    abstain: "You abstained on sanctions against {target}.",
    no: "You voted against sanctions on {target}.",
  },
  assassination_attempt: {
    unity: "You called for national unity.",
    security: "You took emergency security powers.",
    blame: "You blamed {rival} for the attack.",
  },
  general_strike: {
    concede: "You met the strikers' demands.",
    break: "You broke the strike.",
    mediate: "You mediated the strike yourself.",
  },
  pact_offer: {
    sign: "You signed the treaty with {partner}.",
    talks: "You kept talking with {partner}.",
    decline: "You declined {partner}'s pact.",
  },
  trade_offer: {
    accept: "You signed {partner}'s trade deal.",
    negotiate: "You renegotiated the terms with {partner}.",
    decline: "You politely declined {partner}'s offer.",
  },
  deal_strings: {
    grant: "You granted {partner} access to your port.",
    refuse: "You refused {partner} a naval base.",
  },
  cyberattack: {
    retaliate: "You hacked back at {rival}.",
    attribute: "You named and shamed {rival}.",
    harden: "You hardened your defenses.",
  },
  foreign_interference: {
    sweep: "You ran a counter-intelligence sweep.",
    expose: "You exposed the interference in public.",
    retaliate: "You paid {rival} back in kind.",
  },
  shock_market_crash: {
    bailout: "You bailed out the banks.",
    stimulus: "You gave families a massive stimulus.",
    austerity: "You chose austerity to calm the markets.",
  },
  shock_pandemic: {
    lockdown: "You locked the country down.",
    open: "You kept the country open.",
    global: "You led a global vaccine effort.",
  },
  "shock_pandemic:before2000": {
    lockdown: "You closed schools and quarantined the sick.",
    open: "You kept the country open.",
    global: "You led an international medical relief effort.",
  },
  shock_terror: {
    unity: "You mourned with the nation.",
    powers: "You took emergency powers.",
    retaliate: "You struck the network's sponsors in {rival}.",
  },
  shock_disaster: {
    relief: "You ordered an all-out relief effort.",
    aid: "You accepted foreign aid.",
    minimize: "You played the disaster down.",
  },
  election_campaign: {
    giveaway: "You promised tax cuts.",
    security: "You ran on security.",
    record: "You ran on your record.",
  },
  "opening:side_internal": {
    surge: "You sent more troops.",
    talks: "You opened talks.",
    contain: "You held the ground you have.",
  },
  "opening:side_at_war": {
    press: "You pressed the offensive against {foe}.",
    hold: "You held the line against {foe}.",
    ceasefire: "You offered {foe} a ceasefire.",
  },
  "opening:side_standoff": {
    strength: "You showed {foe} your strength.",
    channel: "You opened a quiet channel to {foe}.",
    allies: "You rallied your allies against {foe}.",
  },
  "opening:outsider_far": {
    speak: "You spoke up for a settlement.",
    home: "You kept your focus at home.",
  },
  "opening:outsider_two_sides": {
    back: "You backed {friend}.",
    talks: "You offered to broker talks.",
    "talks:noWar": "You offered to mediate.",
    out: "You stayed out of it.",
  },
  "opening:outsider_civil_war": {
    aid: "You sent humanitarian aid.",
    talks: "You pushed for talks.",
    out: "You stayed out of it.",
  },
  "opening:outsider_upheaval": {
    speak: "You spoke out.",
    engage: "You engaged quietly.",
    out: "You stayed out of it.",
  },
  "staff:front": {
    mobilize: "You called up more reservists.",
    allies: "You asked the allies for help.",
    hold: "You held the lines as they are.",
  },
  "staff:polls": {
    reshuffle: "You reshuffled the cabinet.",
    tour: "You went on a national tour.",
    course: "You held your course.",
  },
  "staff:economy": {
    stimulus: "You announced a stimulus.",
    austerity: "You tightened the budget.",
    wait: "You waited for the next figures.",
  },
  "staff:unrest": {
    dialogue: "You opened a dialogue with the protesters.",
    crackdown: "You cleared the squares.",
    wait: "You let the protests burn out.",
  },
  "staff:intel": {
    sweep: "You swept the ministries for spies.",
    double: "You turned one of their agents.",
    ignore: "You watched and waited.",
  },
  "staff:backchannel": {
    open: "You opened a back channel.",
    allies: "You briefed the allies first.",
    refuse: "You refused the back channel.",
  },
  "staff:leak": {
    fire: "You fired the minister.",
    spin: "You got ahead of the story.",
    ignore: "You let the story run.",
  },
  "staff:hotzone:occupier": {
    tighten: "You tightened the lines in {where}.",
    crossings: "You eased the Gaza crossings.",
    settlers: "You reined in the settlers.",
  },
  "staff:hotzone:people": {
    police: "You paid the police first.",
    strike: "You called a general strike.",
    donors: "You appealed to the donors.",
  },
  "staff:hotzone:people:before1994": {
    police: "You funded the popular committees.",
    strike: "You called a general strike.",
    donors: "You appealed to the Arab states.",
  },
  "staff:hotzone:outsider": {
    aid: "You pushed more aid into {where}.",
    force: "You backed the stabilization force.",
    hold: "You kept the current line.",
  },
  "staff:hotzone:outsider:before2025": {
    aid: "You pushed more aid into {where}.",
    force: "You funded the UN relief agency.",
    hold: "You kept the current line.",
  },
  visit: {
    state: "You gave {leader} a full state visit.",
    working: "You hosted {leader} for a working lunch.",
    decline: "You declined {leader}'s visit this month.",
  },
  press: {
    confident: "You projected confidence on the evening news.",
    candid: "You were candid about the risks.",
    attack: "You blamed your opponents on air.",
  },
  "war_cabinet:day_one": {
    total: "You ordered full mobilization.",
    limited: "You set limited aims and kept talks open.",
    allies: "You called in the allies.",
  },
  "call:war_power:attacking": {
    assure: "You assured {leader} the war has limited aims.",
    brush: "You told {leader} it is not their business.",
  },
  "call:war_power:attacked": {
    ask: "You asked {leader} for weapons and sanctions.",
    restraint: "You promised restraint for {leader}'s support.",
  },
  "emergency:ally_lost": {
    reassure: "You reassured your remaining allies.",
    partner: "You courted {partner} as a new partner.",
    alone: "You chose to stand on your own.",
  },
  "call:ally_lost": {
    open: "You kept the door open to {leader}.",
    blame: "You told {leader} they will regret it.",
  },
  "emergency:collapse": {
    border: "You sealed the border.",
    "border:far": "You raised readiness.",
    corridor: "You opened a humanitarian corridor.",
    secure: "You sent a team to secure the weapons.",
  },
  "emergency:regime_change": {
    recognise: "You recognised {otherLeader}.",
    condemn: "You condemned the takeover and suspended aid.",
    channel: "You opened a quiet channel to {other}.",
  },
  "emergency:day_after": {
    pledge: "You pledged no further nuclear use.",
    aid: "You sent humanitarian aid to {target}.",
    open: "You kept every option open.",
  },
  "call:after_nuclear": {
    ceasefire: "You agreed to a ceasefire and inspectors.",
    talks: "You offered talks without inspectors.",
    defy: "You refused a ceasefire.",
  },
  "emergency:hit": {
    evacuate: "You evacuated and appealed for aid.",
    rally: "You told the nation it will endure.",
    peace: "You sued for peace with {by}.",
  },
  "emergency:nuclear_used": {
    alert: "You raised the alert level.",
    sanctions: "You led the call for sanctions on {by}.",
    aid: "You sent aid to {target}.",
  },
};

/** One line per order, by the order registry's id (orders.ts) or its action type. */
export const ORDER_YOU: Record<string, string> = {
  court: "You reached out to {target}.",
  denounce: "You denounced {target}.",
  "offer-pact": "You offered {target} a defense pact.",
  ceasefire: "You proposed a ceasefire to {target}.",
  mediate: "You offered to mediate peace for {target}.",
  "break-pact": "You broke your pact with {target}.",
  "declare-war": "You declared war on {target}.",
  mobilize: "You mobilized your forces.",
  demobilize: "You stood down your forces.",
  procure: "You ordered new weapons.",
  "deploy-border": "You massed troops facing {target}.",
  "withdraw-border": "You pulled your troops back from {target}.",
  "airstrike-military": "You ordered strikes on military targets in {target}.",
  "airstrike-nuclear": "You ordered strikes on nuclear sites in {target}.",
  "fund-nuclear": "You funded your nuclear program.",
  "nuclear-strike": "You ordered a nuclear strike on {target}.",
  spy: "You sent spies into {target}.",
  "counter-intel": "You ordered a hunt for foreign spies.",
  sabotage: "You ordered sabotage in {target}.",
  destabilize: "You ordered a campaign to destabilize {target}.",
  "arm-rebels": "You sent arms to rebels in {target}.",
  disinformation: "You fed disinformation to {target}.",
  assassinate: "You ordered the killing of {target}'s leader.",
  coup: "You backed a coup in {target}.",
  address: "You addressed the nation.",
  reform: "You launched a reform program.",
  "policing-soft": "You ordered the police to go gently.",
  "policing-hard": "You ordered a hard crackdown.",
  ECONOMY_ADJUST_MILITARY_BUDGET: "You set a new defense budget.",
  INTEL_PROPAGANDA: "You ran covert propaganda in {target}.",
};

/** The line when a minister took the meeting, by meeting kind or emergency key. */
export const MINISTER_YOU: Record<string, string> = {
  CALL: "Your foreign ministry took the call.",
  STAFF: "Your {speaker} kept the course.",
  VISIT: "Your foreign minister hosted {leader}.",
  PRESS: "Your spokesperson gave the interview.",
  "war_cabinet:day_one": "Your generals ran the war's first day.",
  "call:war_power": "Your foreign minister called {leader} back.",
  "emergency:ally_lost": "Your ministry put out a statement.",
  "call:ally_lost": "You did not take {leader}'s call.",
  "emergency:collapse": "You watched {other} and waited.",
  "emergency:regime_change": "You waited for the dust to settle.",
  "emergency:day_after": "Your spokesperson spoke for you.",
  "call:after_nuclear": "You did not take {leader}'s call.",
  "emergency:hit": "Your ministries coped without you.",
  "emergency:nuclear_used": "You waited and watched.",
};

/**
 * The lines for a decision: its key itself or one of its variants (`key:role`, `key:beforeYYYY`),
 * the one whose answers cover the decision's, an era variant only before its year, the most
 * specific first.
 */
export function linesFor(key: string, ids: string[], year: number): Record<string, string> | null {
  const fits = Object.keys(YOU_LINES)
    .filter((k) => k === key || k.startsWith(`${key}:`))
    .filter((k) => {
      const have = new Set(Object.keys(YOU_LINES[k]).map((x) => x.split(":")[0]));
      if (!ids.every((id) => id === "deputy" || have.has(id))) return false;
      const era = k.match(/:before(\d{4})$/);
      return !era || year < Number(era[1]);
    })
    .sort((a, b) => b.length - a.length);
  return fits[0] ? YOU_LINES[fits[0]] : null;
}

/** A line with its placeholders filled; undefined when one is left without a value. */
export function fillYou(
  line: string | undefined,
  vars: Record<string, string | undefined>,
): string | undefined {
  if (!line) return undefined;
  let missing = false;
  const out = line.replace(/\{(\w+)\}/g, (_m, k: string) => {
    const v = vars[k];
    if (!v) missing = true;
    return v ?? "";
  });
  return missing ? undefined : out;
}

/**
 * Put the "You ..." line on every answer that has none: `lines[id:flag]` first for a flag the
 * caller names (`talks:noWar`), then `lines[id]`; the deputy takes `deputy` when given.
 */
export function applyYou(
  options: DecisionOption[],
  lines: Record<string, string> | null,
  vars: Record<string, string | undefined> = {},
  flags: string[] = [],
  deputy?: string,
): void {
  for (const o of options) {
    if (o.you) continue;
    const flagged = flags.map((f) => lines?.[`${o.id}:${f}`]).find(Boolean);
    const line = o.id === "deputy" ? (deputy ?? lines?.deputy) : (flagged ?? lines?.[o.id]);
    const you = fillYou(line, vars);
    if (you) o.you = you;
  }
}
