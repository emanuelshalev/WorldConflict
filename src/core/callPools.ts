/**
 * The call pools (the month's rules S3): what a calling leader asks for, the three answers with
 * the effects the engine applies, and the lines each kind of call can open on. Copied from the
 * game designer's call-pools.json (devloop/instances/world-conflict/runs/iter-05/design), words
 * checked by the content consultant; meetings.ts builds every call from here. Placeholders:
 * {Country}/{country} the caller, {Enemy}/{enemy}, {Rival}/{rival}, {zone}; in effect keys
 * @caller, @enemy, @rival, @zone. A line is used once a game (director.lastUsed meet:line:*).
 */

export type CallKind = "terms" | "side" | "move" | "rival" | "zone" | "trade";
export type CallNews = "front_his" | "front_yours" | "warmer" | "colder" | "any";

export interface PoolAnswer {
  id: string;
  label: string;
  description: string;
  /** The result's line when this answer is taken, past tense. */
  you: string;
  effects: Record<string, number>;
  tension: number;
  actions?: Array<{ type: string; targetCountryId?: string }>;
}

export interface PoolLine {
  n: number;
  /** For a second or later call: what changed since the last call ("any" fits every change). */
  news?: CallNews;
  /** The caller's sentence, shown in quotes. */
  says: string;
  /** The card's first line. */
  ask: string;
}

/** About your move: one family per kind of order the player gave on the caller last month. */
export interface PoolFamily {
  family: "strike" | "border" | "pressed" | "courted";
  orders: string[];
  /** Any covert order on the caller that was exposed counts too. */
  covertExposed: boolean;
  answers: PoolAnswer[];
  lines: PoolLine[];
  again: PoolLine[];
}

export interface CallAsk {
  kind: CallKind;
  answers?: PoolAnswer[];
  lines?: PoolLine[];
  again?: PoolLine[];
  families?: PoolFamily[];
}

export const CALL_POOLS: CallAsk[] = [
  {
    kind: "terms",
    answers: [
      {
        id: "talks",
        label: "Offer talks on a ceasefire",
        description: "Opens a channel. Some at home will call it weakness.",
        you: "You offered {country} talks on a ceasefire.",
        effects: {
          "relations:@caller": 4,
          approval: -0.5,
        },
        tension: -2,
      },
      {
        id: "firm",
        label: "Demand they stop first",
        description: "No talks until their attacks on you stop.",
        you: "You refused talks until the attacks stop.",
        effects: {
          "relations:@caller": -8,
          approval: 0.5,
        },
        tension: 1,
      },
      {
        id: "hangup",
        label: "Hang up",
        description: "Ends the call. Your hardliners cheer.",
        you: "You hung up on {country}.",
        effects: {
          "relations:@caller": -12,
          approval: 1,
        },
        tension: 2,
      },
    ],
    lines: [
      {
        n: 1,
        says: "Every week of this war costs both our countries. Name your terms, and let us see if there is a deal.",
        ask: "{Country} asks for your terms to end the war: do you talk?",
      },
      {
        n: 2,
        says: "My generals tell me we can fight on for years. Can you? Let us talk before more of our people die.",
        ask: "{Country} says both sides are bleeding: will you open talks?",
      },
      {
        n: 3,
        says: "Neither of us is winning this quickly. I am ready to hear what it would take to stop.",
        ask: "{Country} offers to hear your price for peace: do you name it?",
      },
      {
        n: 4,
        says: "The world is tired of this war, and so are my people. I am calling to see if you are too.",
        ask: "{Country} asks if you are ready to talk peace: are you?",
      },
      {
        n: 5,
        says: "Wars end at a table sooner or later. I would rather it were sooner. Would you?",
        ask: "{Country} wants peace talks sooner rather than later: do you agree?",
      },
      {
        n: 6,
        says: "The losses on both sides grow every month. I am calling to ask what you would accept.",
        ask: "{Country} wants to know your conditions for peace: do you give them?",
      },
    ],
    again: [
      {
        n: 1,
        news: "front_his",
        says: "The war has turned our way since we last spoke. You are in no position to refuse a conversation now.",
        ask: "{Country} says the war has turned its way: will you talk now?",
      },
      {
        n: 2,
        news: "front_his",
        says: "Since our last call the fighting has gone badly for you. My offer is smaller now, but it is still there.",
        ask: "{Country} offers smaller terms after its gains: do you listen?",
      },
      {
        n: 3,
        news: "front_yours",
        says: "The war has moved since we last spoke, and not our way. Let us talk terms while there is something to talk about.",
        ask: "With the war going your way, will you talk to {country}?",
      },
      {
        n: 4,
        news: "front_yours",
        says: "You have pushed us hard since our last call. I am not calling to surrender, but to see if we can stop.",
        ask: "{Country} is under pressure and wants to stop: will you talk?",
      },
      {
        n: 5,
        news: "colder",
        says: "A lot has been said about us in your country since our last call. Before the guns decide, let us see if that changes anything.",
        ask: "{Country} calls again after harsh words from you: do you talk?",
      },
      {
        n: 6,
        news: "warmer",
        says: "Our people see your country differently than they did when we last spoke. Maybe now we can find a way out of this war.",
        ask: "{Country} sees a new opening for peace: do you take it?",
      },
      {
        n: 7,
        news: "any",
        says: "We spoke before, and nothing came of it. The war has only grown more costly since. Let us try again.",
        ask: "{Country} calls again about ending the war: will you talk this time?",
      },
      {
        n: 8,
        news: "any",
        says: "I said last time that my offer of talks was open. It still is, but not for ever.",
        ask: "{Country} says its offer of talks will expire: do you take it?",
      },
    ],
  },
  {
    kind: "side",
    answers: [
      {
        id: "back",
        label: "Take their side openly",
        description: "{Country} will remember it. So will {enemy}.",
        you: "You sided with {country} against {enemy}.",
        effects: {
          "relations:@caller": 5,
          "relations:@enemy": -5,
        },
        tension: 1,
      },
      {
        id: "quiet",
        label: "Help them quietly",
        description: "Some help, out of sight. Costs political capital.",
        you: "You quietly helped {country}.",
        effects: {
          "relations:@caller": 3,
          "relations:@enemy": -1,
          pc: -1,
        },
        tension: 0,
      },
      {
        id: "restraint",
        label: "Urge them to stop",
        description: "You push for peace. {Country} feels let down.",
        you: "You urged {country} to stop the fighting.",
        effects: {
          "relations:@caller": -6,
          "relations:@enemy": 2,
        },
        tension: -1,
      },
    ],
    lines: [
      {
        n: 1,
        says: "We are fighting for our future against {enemy}. I need to know where you stand.",
        ask: "{Country} asks for help against {enemy}: do you give it?",
      },
      {
        n: 2,
        says: "This war will decide who we can count on. I am asking you now, while it matters.",
        ask: "{Country} wants your support while its war is undecided: will you?",
      },
      {
        n: 3,
        says: "My people are asking who our friends are in this war. I would like to give them your name.",
        ask: "Will you let {country} name you as a friend in its war?",
      },
      {
        n: 4,
        says: "A word from you would change how this war is seen. Will you say it?",
        ask: "{Country} asks you to speak out against {enemy}: do you?",
      },
      {
        n: 5,
        says: "We are not asking you to fight. We are asking you not to stand in the middle.",
        ask: "{Country} asks you to stop being neutral in its war: will you?",
      },
      {
        n: 6,
        says: "Others are waiting to see what you do before they choose a side. Choose ours.",
        ask: "{Country} asks you to take its side and lead others: do you?",
      },
    ],
    again: [
      {
        n: 1,
        news: "any",
        says: "When we last spoke you kept your distance. The war has not waited. Where do you stand now?",
        ask: "{Country} asks again where you stand on its war: do you choose?",
      },
      {
        n: 2,
        news: "warmer",
        says: "You have been a better friend to us lately. I hope that reaches this war too.",
        ask: "{Country} hopes your warmer ties mean support in its war: do they?",
      },
      {
        n: 3,
        news: "colder",
        says: "Since we last spoke, your ministers have been cold to us. Is that your answer on the war?",
        ask: "{Country} asks whether you have turned against it: have you?",
      },
    ],
  },
  {
    kind: "move",
    families: [
      {
        family: "strike",
        orders: ["MILITARY_AIRSTRIKE"],
        covertExposed: false,
        answers: [
          {
            id: "stand",
            label: "Stand by the strike",
            description: "Your voters approve. Their government will not forget.",
            you: "You stood by your strike on {country}.",
            effects: {
              "relations:@caller": -6,
              approval: 0.5,
            },
            tension: 1,
          },
          {
            id: "explain",
            label: "Explain the strike",
            description: "Calmer, and it gives a little ground.",
            you: "You explained your strike to {country}.",
            effects: {
              "relations:@caller": 1,
            },
            tension: -1,
          },
          {
            id: "compensate",
            label: "Offer compensation",
            description: "Money for the damage. Some at home call it weakness.",
            you: "You offered {country} compensation for the strike.",
            effects: {
              "relations:@caller": 4,
              approval: -1,
              gdp: -0.1,
            },
            tension: -2,
          },
        ],
        lines: [
          {
            n: 1,
            says: "Your strike hit my country last month. My people are asking me what I will do about it.",
            ask: "{Country} demands an answer for your strike: what do you say?",
          },
          {
            n: 2,
            says: "My people want an answer for your strike. I am calling before my generals decide it for me.",
            ask: "{Country} calls before its generals answer your strike: what do you say?",
          },
          {
            n: 3,
            says: "You struck us without a declaration of war. Tell me this was one strike and not the start of more.",
            ask: "{Country} asks if your strike starts a war: does it?",
          },
          {
            n: 4,
            says: "The whole world saw your strike. I want to hear from you, not from the news, what comes next.",
            ask: "{Country} asks what comes after your strike: how do you answer?",
          },
        ],
        again: [
          {
            n: 1,
            news: "any",
            says: "Since your strike we have both been counting the cost. I am calling to ask whether there will be more.",
            ask: "{Country} asks if more strikes are coming: are they?",
          },
          {
            n: 2,
            news: "colder",
            says: "Your strike and what followed have poisoned everything between us. Is there anything left to save?",
            ask: "{Country} asks if anything can be saved after your strike: can it?",
          },
        ],
      },
      {
        family: "border",
        orders: ["MILITARY_DEPLOY_BORDER"],
        covertExposed: false,
        answers: [
          {
            id: "stand",
            label: "Keep the troops there",
            description: "Your voters approve. Their generals take note.",
            you: "You kept your troops facing {country}.",
            effects: {
              "relations:@caller": -6,
              approval: 0.5,
            },
            tension: 2,
          },
          {
            id: "explain",
            label: "Explain they are defensive",
            description: "Calmer, and nothing moves.",
            you: "You said your troops are there to defend.",
            effects: {
              "relations:@caller": 1,
            },
            tension: -1,
          },
          {
            id: "withdraw",
            label: "Pull the troops back",
            description: "Trust grows. Some at home call it weakness.",
            you: "You pulled your troops back from {country}.",
            effects: {
              "relations:@caller": 4,
              approval: -1.5,
            },
            tension: -2,
            actions: [
              {
                type: "MILITARY_WITHDRAW_BORDER",
                targetCountryId: "@caller",
              },
            ],
          },
        ],
        lines: [
          {
            n: 1,
            says: "Your troops on our border are a provocation. Pull them back, or we will be forced to answer.",
            ask: "{Country} demands you pull your troops from its border: do you?",
          },
          {
            n: 2,
            says: "My generals count your soldiers at our border every morning. Tell me why they are there.",
            ask: "{Country} asks why your troops face its border: what do you say?",
          },
          {
            n: 3,
            says: "Troops at a border are a message. I am calling to find out what yours is saying.",
            ask: "{Country} asks what message your troops send: how do you answer?",
          },
          {
            n: 4,
            says: "We can both move troops to a border. I would rather we both moved them back.",
            ask: "{Country} offers to pull back if you do: do you agree?",
          },
        ],
        again: [
          {
            n: 1,
            news: "any",
            says: "I asked you once about your troops on our border. They are still there, and so is my question.",
            ask: "{Country} asks again about your troops at its border: what now?",
          },
          {
            n: 2,
            news: "colder",
            says: "Since we last spoke, every week at the border has been worse. One mistake and we are at war.",
            ask: "{Country} warns your troops could start a war: do you act?",
          },
        ],
      },
      {
        family: "pressed",
        orders: [
          "DIPLOMACY_DENOUNCE",
          "DIPLOMACY_BREAK_ALLIANCE",
          "INTEL_PROPAGANDA",
          "INTEL_MISINFORMATION",
        ],
        covertExposed: true,
        answers: [
          {
            id: "stand",
            label: "Stand by it",
            description: "Your voters like it. Their government will remember.",
            you: "You stood by your move against {country}.",
            effects: {
              "relations:@caller": -6,
              approval: 0.5,
            },
            tension: 1,
          },
          {
            id: "explain",
            label: "Explain your reasons",
            description: "Calmer, and it gives a little ground.",
            you: "You explained your reasons to {country}.",
            effects: {
              "relations:@caller": 2,
            },
            tension: -1,
          },
          {
            id: "amends",
            label: "Offer to make amends",
            description: "Rebuilds trust. Costs political capital and some pride.",
            you: "You offered to make amends with {country}.",
            effects: {
              "relations:@caller": 5,
              approval: -0.5,
              pc: -1,
            },
            tension: -1,
          },
        ],
        lines: [
          {
            n: 1,
            says: "What you did last month was aimed at us. I want to hear from you why.",
            ask: "{Country} protests your move against it: how do you answer?",
          },
          {
            n: 2,
            says: "My ministers want me to answer what you did. I am calling first, to give you a chance.",
            ask: "{Country} calls before it hits back: what do you say?",
          },
          {
            n: 3,
            says: "We read what your government did to us last month. Do you stand behind it, or should I stop listening?",
            ask: "{Country} asks if you stand behind your move against it: do you?",
          },
          {
            n: 4,
            says: "I have kept my people calm after what you did. I cannot do it for long without a word from you.",
            ask: "{Country} asks for a word after your move: what do you say?",
          },
          {
            n: 5,
            says: "Governments that want peace do not do what you did last month. Do you want peace with us?",
            ask: "{Country} asks if you still want peace with it: do you?",
          },
        ],
        again: [
          {
            n: 1,
            news: "any",
            says: "This is the second time I have had to call you about your actions. There may not be a third call.",
            ask: "{Country} calls again over your moves against it: how do you answer?",
          },
          {
            n: 2,
            news: "colder",
            says: "Since we last spoke, things between us have only got worse. Is this what you want?",
            ask: "{Country} asks if worse relations are what you want: are they?",
          },
        ],
      },
      {
        family: "courted",
        orders: ["DIPLOMACY_IMPROVE_RELATIONS", "DIPLOMACY_PROPOSE_ALLIANCE", "DIPLOMACY_MEDIATE"],
        covertExposed: false,
        answers: [
          {
            id: "closer",
            label: "Offer closer ties",
            description: "Visits, deals and a joint statement. Your rivals notice.",
            you: "You offered {country} closer ties.",
            effects: {
              "relations:@caller": 4,
              relationsRivals: -1,
            },
            tension: 0,
          },
          {
            id: "steady",
            label: "Keep it friendly",
            description: "Goodwill kept, nothing promised.",
            you: "You kept things friendly with {country}.",
            effects: {
              "relations:@caller": 1,
            },
            tension: 0,
          },
          {
            id: "favour",
            label: "Ask a favour in return",
            description: "Something for your country. They may think you cheap.",
            you: "You asked {country} for a favour in return.",
            effects: {
              "relations:@caller": -4,
              growth: 0.05,
            },
            tension: 0,
          },
        ],
        lines: [
          {
            n: 1,
            says: "Your gesture last month was noticed here. My government wants to know what you hope to build.",
            ask: "{Country} welcomed your move: do you go further?",
          },
          {
            n: 2,
            says: "What you did last month opened a door between us. I am calling to see how far it opens.",
            ask: "{Country} sees an opening after your move: do you build on it?",
          },
          {
            n: 3,
            says: "My advisers were surprised by your friendliness. I was not. Let us make it count.",
            ask: "{Country} wants to make your friendly move count: do you agree?",
          },
          {
            n: 4,
            says: "You reached out to us, and I am reaching back. Tell me how close you want to be.",
            ask: "{Country} answers your friendly move: how close do you want to be?",
          },
          {
            n: 5,
            says: "Not every government would have done what you did. My people noticed. So did our neighbours.",
            ask: "{Country} and its neighbours noticed your move: do you go further?",
          },
        ],
        again: [
          {
            n: 1,
            news: "any",
            says: "This is the second time you have reached out to us. I take that seriously. Do you?",
            ask: "{Country} asks if your friendly moves mean real change: do they?",
          },
          {
            n: 2,
            news: "warmer",
            says: "Things between us are better than when we last spoke. Let us not waste it.",
            ask: "{Country} wants to build on warmer ties: do you?",
          },
        ],
      },
    ],
  },
  {
    kind: "rival",
    answers: [
      {
        id: "side",
        label: "Side with them",
        description: "{Country} is reassured. {Rival} will hear of it.",
        you: "You sided with {country} over {rival}.",
        effects: {
          "relations:@caller": 5,
          "relations:@rival": -5,
        },
        tension: 1,
      },
      {
        id: "both",
        label: "Keep both friendships",
        description: "Calls to both sides. Costs political capital.",
        you: "You kept both {country} and {rival} close.",
        effects: {
          "relations:@caller": 1,
          "relations:@rival": 1,
          pc: -1,
        },
        tension: 0,
      },
      {
        id: "yours",
        label: "Say it is your business",
        description: "Your independence is clear. {Country} is hurt.",
        you: "You told {country} your friendships are your business.",
        effects: {
          "relations:@caller": -6,
          approval: 0.5,
        },
        tension: 0,
      },
    ],
    lines: [
      {
        n: 1,
        says: "There is talk in your country of a deal with {rival}. Tell me it is just talk.",
        ask: "{Country} asks: will you rule out a deal with {rival}?",
      },
      {
        n: 2,
        says: "You cannot be close to us and to {rival} at the same time. Sooner or later you will have to choose.",
        ask: "{Country} asks you to choose it over {rival}: do you?",
      },
      {
        n: 3,
        says: "Our friendship has cost us something with {rival}. I hope it has cost you something too.",
        ask: "{Country} wants you to keep away from {rival}: will you?",
      },
      {
        n: 4,
        says: "My people ask why our friend talks so warmly to {rival}. What should I tell them?",
        ask: "{Country} asks: why are you so warm to {rival}?",
      },
      {
        n: 5,
        says: "{Rival} tells everyone that you listen to it more than to us. Is that true?",
        ask: "{Country} asks if you now favour {rival}: do you?",
      },
    ],
    again: [
      {
        n: 1,
        news: "any",
        says: "When we last spoke about {rival} you gave me an answer. I am calling because I am not sure it still holds.",
        ask: "{Country} asks again whether you favour {rival}: do you?",
      },
      {
        n: 2,
        news: "colder",
        says: "Since our last call you have grown cooler to us and warmer to {rival}. I want to know why.",
        ask: "{Country} asks why you have cooled toward it: how do you answer?",
      },
    ],
  },
  {
    kind: "zone",
    answers: [
      {
        id: "aid",
        label: "Send aid",
        description: "Food and medicine, paid from your budget.",
        you: "You sent aid to {zone}.",
        effects: {
          "relations:@caller": 3,
          "hot:@zone:aid": 6,
          "hot:@zone:humanitarian": -2,
          gdp: -0.05,
        },
        tension: 0,
      },
      {
        id: "mediate",
        label: "Offer to mediate",
        description: "Your envoys work both sides. Costs political capital.",
        you: "You offered to mediate over {zone}.",
        effects: {
          "relations:@caller": 2,
          "hot:@zone:violence": -3,
          pc: -1,
        },
        tension: -1,
      },
      {
        id: "out",
        label: "Stay out of it",
        description: "No new commitments. {Country} is disappointed.",
        you: "You stayed out of {zone}.",
        effects: {
          "relations:@caller": -2,
        },
        tension: 0,
      },
    ],
    lines: [
      {
        n: 1,
        says: "People in {zone} need help that my country cannot give alone. Will yours share the load?",
        ask: "{Country} asks you to help people in {zone}: will you?",
      },
      {
        n: 2,
        says: "Every week of violence in {zone} makes my region less safe. We need outside help to calm it.",
        ask: "{Country} wants help to calm {zone}: will you give it?",
      },
      {
        n: 3,
        says: "Nobody listens to the neighbours of {zone}. Perhaps they will listen to you.",
        ask: "{Country} asks you to speak up on {zone}: will you?",
      },
      {
        n: 4,
        says: "Aid for {zone} needs more countries behind it. A word from a country like yours would help.",
        ask: "{Country} asks you to help aid reach {zone}: will you?",
      },
      {
        n: 5,
        says: "If the violence in {zone} grows, the whole region pays. I am calling every government that can help.",
        ask: "{Country} fears {zone} will spread: will you help?",
      },
    ],
    again: [
      {
        n: 1,
        news: "any",
        says: "When we last spoke about {zone}, little changed afterwards. People there are still waiting.",
        ask: "{Country} calls again about {zone}: will you act this time?",
      },
      {
        n: 2,
        news: "warmer",
        says: "You have been a better friend to my country lately. I hope that reaches {zone} too.",
        ask: "{Country} hopes you will now help on {zone}: will you?",
      },
    ],
  },
  {
    kind: "trade",
    answers: [
      {
        id: "deal",
        label: "Sign the trade deal",
        description: "Growth and goodwill, at a small political price at home.",
        you: "You signed a trade deal with {country}.",
        effects: {
          "relations:@caller": 3,
          growth: 0.1,
          approval: -0.5,
        },
        tension: 0,
      },
      {
        id: "bargain",
        label: "Hold out for better terms",
        description: "A smaller deal now, and a partner who feels pushed.",
        you: "You held out for better terms from {country}.",
        effects: {
          "relations:@caller": -2,
          growth: 0.05,
        },
        tension: 0,
      },
      {
        id: "decline",
        label: "Politely decline",
        description: "Your own producers are relieved. {Country} is not.",
        you: "You declined a trade offer from {country}.",
        effects: {
          "relations:@caller": -4,
          approval: 0.5,
        },
        tension: 0,
      },
    ],
    lines: [
      {
        n: 1,
        says: "Our companies want a bigger share of your market. In return, we can open ours to yours.",
        ask: "{Country} offers its market for a share of yours: do you agree?",
      },
      {
        n: 2,
        says: "Trade between our countries could double. All it takes is a signature from each of us.",
        ask: "{Country} proposes to double trade between you: do you sign?",
      },
      {
        n: 3,
        says: "My government is ready to invest in your country, if your rules allow it. Will they?",
        ask: "{Country} wants to invest in your country: do you allow it?",
      },
      {
        n: 4,
        says: "We buy a lot from your neighbours. We could buy from you instead. What would you offer?",
        ask: "{Country} offers to shift its buying to you: do you agree?",
      },
      {
        n: 5,
        says: "I would like our next meeting to end with a deal our people can feel. Shall we start now?",
        ask: "{Country} wants a trade deal people will feel: do you start talks?",
      },
      {
        n: 6,
        says: "Our economies fit together: what we make, you need, and the other way round. Let us write it down.",
        ask: "{Country} proposes a trade agreement that suits you both: do you sign?",
      },
      {
        n: 7,
        says: "We have long contracts to offer, at good prices, for years. I want an answer this month.",
        ask: "{Country} offers long contracts at good prices: do you sign?",
      },
      {
        n: 8,
        says: "Your producers and ours could both do well from a deal. I am calling to make one.",
        ask: "{Country} calls to make a trade deal: do you agree?",
      },
    ],
    again: [
      {
        n: 1,
        news: "any",
        says: "When we last spoke about trade, nothing came of it. My offer has changed. Has yours?",
        ask: "{Country} brings a new trade offer: do you sign this time?",
      },
      {
        n: 2,
        news: "warmer",
        says: "Relations between us are better than when we last talked trade. Let that show in a deal.",
        ask: "{Country} wants a trade deal to match warmer ties: do you agree?",
      },
      {
        n: 3,
        news: "colder",
        says: "Things between us have cooled since we last spoke, but business need not. Shall we keep trading?",
        ask: "{Country} wants trade to go on despite colder ties: do you agree?",
      },
    ],
  },
];
