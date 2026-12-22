'use strict';
// ---------------------------------------------------------------- the numbers of the game, without any drawing or text
// tests/rules.mjs plays them with good and bad strategies, so that a change here can't quietly make the game trivial or unfair.
const RULES = {
  bite: { easy: 1, normal: 2, hard: 3 },
  maxTrust: (role, level) => (role === 'developer' ? 14 : 10) + level * 2,
  rest: 5, // trust that comes back at the end of a stop
  // What a foe does next is always announced: `hit` is normal, `storm` hurts a lot, `hide` makes attacks miss.
  foes: {
    server: { hp: 15, weak: 'blueprint', skills: ['blueprint', 'observe', 'fix'], plan: ['hit', 'storm'] },
    ghost: { hp: 15, weak: 'access', skills: ['blueprint', 'access', 'observe', 'fix'], plan: ['hit', 'hide', 'storm'] },
  },
  /** One turn. `focus` means that the player observed last turn: the next attack counts double and can't miss. */
  turn({ foe, role, difficulty, hp, trust, step, focus }, move) {
    const F = RULES.foes[foe], intent = F.plan[step % F.plan.length], bite = RULES.bite[difficulty]; let dealt = 0, healed = 0, taken = 0, gained = 0, missed = false;
    if (move === 'observe') { if (role === 'operator') gained = 2; }
    else if (intent === 'hide' && !focus) missed = true;
    else if (move === 'fix') { dealt = Math.min(2, hp); healed = dealt; } // it always comes back, so a quick fix never wins
    else dealt = (move === F.weak ? 3 + (move === 'blueprint' && role === 'engineer' ? 1 : 0) : 1) * (focus ? 2 : 1);
    dealt = Math.min(dealt, hp); const left = hp - dealt + healed;
    if (left > 0 && move !== 'observe') taken = intent === 'storm' ? bite * 2 + 1 : bite;
    return { intent, dealt, healed, taken, gained, missed, hp: left, trust: trust + gained - taken, step: step + 1, focus: move === 'observe' };
  },
  intent: (foe, step) => RULES.foes[foe].plan[step % RULES.foes[foe].plan.length],
  // The treasury: what each choice costs, and what the shop needs. Two orders are right.
  costs: [[15, 35, 90], [20, 40, 85], [0, 15, 25]], budget: 100,
  wrong(at) { const cost = RULES.costs.reduce((s, r, i) => s + r[at[i]], 0); return cost > RULES.budget ? 0 : at[0] < 1 ? 1 : at[1] < 1 ? 2 : at[2] < 1 ? 3 : -1; },
  /** The dragon breaks one thing on easy and two otherwise. Nobody can keep up by hand, and that is the point. */
  strikes: { easy: 1, normal: 2, hard: 2 },
  // 2 is the best: no break, and little more trust lost than a careful player loses on that difficulty
  grade: ({ breaks, lost, order }) => (breaks ? 0 : lost <= { easy: 11, normal: 18, hard: 34 }[order.difficulty] ? 2 : 1),
};
