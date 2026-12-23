'use strict';
// ---------------------------------------------------------------- the numbers of the game, without any drawing or text
// The goal: ship the shop before the change freeze. The only resource is time: every mistake costs days.
// tests/rules.mjs solves the puzzles, so that a change here can't quietly make them trivial or impossible.
const RULES = {
  days: { easy: 30, normal: 20, hard: 14 },
  start: (role, difficulty) => RULES.days[difficulty] + (role === 'developer' ? 4 : 0),
  helpdesk: 42, // what the ticket would still take
  note: 1, // a field note saves a day
  mistake: { easy: 1, normal: 2, hard: 2 },

  // The old server. Five parts; after every turn some of them break. Three broken parts at once bring it down.
  // `fix` repairs everything for now and costs a day. `write` puts one part into the blueprint: it's repaired for good.
  server: {
    parts: 5, limit: 3, fix: 1, crash: { easy: 3, normal: 4, hard: 6 }, plan: { easy: [1], normal: [2, 1], hard: [2, 1] },
    begin: (role) => ({ broken: [0, 1], safe: role === 'engineer' ? [4] : [], turn: 0 }),
    /** What breaks at the end of turn `turn`, if the parts in `safe` and `broken` are as given. */
    next({ broken, safe, turn }, difficulty) { const plan = RULES.server.plan[difficulty], n = plan[turn % plan.length], open = [2, 3, 0, 4, 1].map((i) => (i + turn * 2) % 5).filter((i) => !safe.includes(i) && !broken.includes(i)); return open.slice(0, n); },
    turn(s, move, difficulty) {
      let { broken, safe } = s, cost = 0; if (move === 'fix') { broken = []; cost += RULES.server.fix; } else { broken = broken.filter((i) => i !== move); safe = [...safe, move]; }
      if (safe.length === RULES.server.parts) return { broken: [], safe, turn: s.turn + 1, cost, crashed: false, won: true };
      broken = [...broken, ...RULES.server.next({ broken, safe, turn: s.turn }, difficulty)]; const crashed = broken.length >= RULES.server.limit; if (crashed) { cost += RULES.server.crash[difficulty]; broken = []; }
      return { broken, safe, turn: s.turn + 1, cost, crashed, won: false };
    },
  },

  // Finance: what each choice costs in euros a month, and what the shop needs. Two orders are right.
  costs: [[150, 350, 900], [200, 400, 850], [0, 150, 250]], budget: 1000,
  wrong(at) { const cost = RULES.costs.reduce((s, r, i) => s + r[at[i]], 0); return cost > RULES.budget ? 0 : at[0] < 1 ? 1 : at[1] < 1 ? 2 : at[2] < 1 ? 3 : -1; },

  /** At night, one thing changes at a time on easy, and two otherwise. Nobody can keep up by hand, and that is the point. */
  strikes: { easy: 1, normal: 2, hard: 2 },
  /** 2 is the best: at least two thirds of the days are left, and no floor had to be repeated. */
  grade: ({ days, first, again }) => (again ? 0 : days >= first * .6 ? 2 : 1),
};
