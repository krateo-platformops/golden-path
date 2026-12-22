// Solves the puzzles: there must be something to think about, and always a way: node tests/rules.mjs [-v]
import fs from 'node:fs';
const RULES = new Function(`${fs.readFileSync(new URL('../chart/files/rules.js', import.meta.url), 'utf8')}; return RULES;`)();
const problems = [], check = (ok, what) => { if (!ok) problems.push(what); }, R = RULES.server;
const moves = (s) => ['fix', ...[0, 1, 2, 3, 4].filter((i) => !s.safe.includes(i))];
function best(role, difficulty) { // cheapest way to win, by breadth-first search over costs
  let front = [{ s: R.begin(role), cost: 0, path: [] }]; const seen = new Map(); let win = null;
  while (front.length) { front.sort((a, b) => a.cost - b.cost || a.path.length - b.path.length); const n = front.shift(); if (win && n.cost >= win.cost) break; const k = JSON.stringify([[...n.s.broken].sort(), [...n.s.safe].sort(), n.s.turn % 12]); if (seen.has(k) && seen.get(k) <= n.cost) continue; seen.set(k, n.cost); if (n.path.length > 12) continue;
    for (const m of moves(n.s)) { const r = R.turn(n.s, m, difficulty), next = { s: r, cost: n.cost + r.cost, path: [...n.path, m] }; if (r.won) { if (!win || next.cost < win.cost) win = next; } else front.push(next); } }
  return win;
}
const PLAYS = {
  'always write the first broken part': (s) => s.broken.find((i) => !s.safe.includes(i)) ?? [0, 1, 2, 3, 4].find((i) => !s.safe.includes(i)),
  'always write the first part': (s) => [0, 1, 2, 3, 4].find((i) => !s.safe.includes(i)),
  'always fix': () => 'fix',
};
for (const role of ['engineer', 'developer', 'operator']) for (const difficulty of ['easy', 'normal', 'hard']) {
  const b = best(role, difficulty); check(b && b.cost <= 3, `${role} on ${difficulty}: the best way costs ${b?.cost} days`); check(b.path.length <= 8, `${role} on ${difficulty}: the best way takes ${b.path.length} turns`); let line = `${role} ${difficulty}: best ${b.cost} days (${b.path.join(' ')})`;
  for (const [name, play] of Object.entries(PLAYS)) { let s = R.begin(role), cost = 0, turns = 0; while (!s.won && turns < 30) { s = R.turn(s, play(s), difficulty); cost += s.cost; turns++; } line += ` | ${name}: ${s.won ? `${cost} days` : 'never'}`; if (name === 'always fix') check(!s.won, `${role} on ${difficulty}: fixing by hand must never be enough`); else if (difficulty !== 'easy') check(cost > b.cost, `${role} on ${difficulty}: "${name}" is as good as thinking`); check(!s.won || cost < RULES.start(role, difficulty), `${role} on ${difficulty}: "${name}" loses the whole game`); }
  if (process.argv.includes('-v')) console.log(line);
}
const valid = []; for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) for (const c of [0, 1, 2]) if (RULES.wrong([a, b, c]) < 0) valid.push([a, b, c].join('')); check(valid.length > 1, `the budget has only ${valid.length} right answer`);
console.log(problems.length ? problems.join('\n') : `the old server rewards thinking, and the budget has ${valid.length} right answers`); process.exit(problems.length ? 1 : 0);
