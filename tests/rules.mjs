// The game must reward thinking: plays both fights in a row with several strategies: node tests/rules.mjs
import fs from 'node:fs';
const RULES = new Function(`${fs.readFileSync(new URL('../chart/files/rules.js', import.meta.url), 'utf8')}; return RULES;`)();
const problems = [], check = (ok, what) => { if (!ok) problems.push(what); };
// think: brace for a storm, find what hides, and use the right skill the rest of the time
const PLAYS = {
  think: (s) => { const i = RULES.intent(s.foe, s.step); return !s.focus && i !== 'hit' ? 'observe' : RULES.foes[s.foe].weak; },
  careful: (s) => (RULES.intent(s.foe, s.step) !== 'hit' ? 'observe' : RULES.foes[s.foe].weak),
  mash: (s) => RULES.foes[s.foe].weak, observe: () => 'observe', fix: () => 'fix', first: (s) => RULES.foes[s.foe].skills[0],
};
function fight(foe, role, difficulty, trust, play) {
  let s = { foe, role, difficulty, trust, hp: RULES.foes[foe].hp, step: 0, focus: false }, turns = 0; const max = trust;
  while (s.hp > 0 && s.trust > 0 && turns < 60) { s = { ...s, ...RULES.turn(s, play(s)) }; s.trust = Math.min(max, s.trust); turns++; check(Number.isInteger(s.hp) && s.hp >= 0 && s.hp <= RULES.foes[foe].hp, `${foe}: impossible strength ${s.hp}`); }
  return { won: s.hp <= 0, turns, lost: max - s.trust, trust: s.trust };
}
const rows = [];
for (const role of ['engineer', 'developer', 'operator']) for (const difficulty of ['easy', 'normal', 'hard']) for (const [name, play] of Object.entries(PLAYS)) {
  const max = RULES.maxTrust(role, 2), a = fight('server', role, difficulty, max, play), next = RULES.maxTrust(role, 3), b = fight('ghost', role, difficulty, Math.min(next, Math.max(1, a.trust) + RULES.rest), play);
  rows.push([role, difficulty, name, a, b]);
  if (name === 'careful') { check(a.won && b.won, `${role} on ${difficulty}: a careful player must win`); check(a.turns <= 8 && b.turns <= 9, `${role} on ${difficulty}: too long (${a.turns}, ${b.turns} turns)`); }
  if (name === 'mash' && difficulty === 'hard') check(!a.won || !b.won, `${role} on hard: pressing one button must not win both fights`);
  if (['fix', 'observe'].includes(name)) check(!a.won && !b.won, `${name} must never win`);
}
const valid = []; for (const a of [0, 1, 2]) for (const b of [0, 1, 2]) for (const c of [0, 1, 2]) if (RULES.wrong([a, b, c]) < 0) valid.push([a, b, c].join('')); check(valid.length > 1, `the treasury has only ${valid.length} right answer`);
if (process.argv.includes('-v')) for (const [r, d, n, a, b] of rows) console.log(r.padEnd(10), d.padEnd(7), n.padEnd(8), `server ${a.won ? 'won ' : 'LOST'} ${a.turns} turns, -${a.lost}`.padEnd(30), `ghost ${b.won ? 'won ' : 'LOST'} ${b.turns} turns, -${b.lost}`);
console.log(problems.length ? problems.join('\n') : `the fights reward thinking, and the treasury has ${valid.length} right answers`); process.exit(problems.length ? 1 : 0);
