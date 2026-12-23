// Every person and field note must be reachable, every lift must stay shut until its floor is done, and no furniture may
// stand on the path or on anybody: node tests/map.mjs [-v]
import fs from 'node:fs';
const w = new Function(`${fs.readFileSync(new URL('../chart/files/world.js', import.meta.url), 'utf8')}; return { PEOPLE, CHESTS, FURNITURE, LIFTS, START, SCREEN, FLOORS, route, floorOf, openLift, closeLifts, solid, free, road, roadIndex, look, W, FW, FH };`)();
const problems = [], stops = w.PEOPLE.filter((p) => p.stop !== undefined), others = [...w.CHESTS, ...w.PEOPLE.filter((p) => p.stop === undefined)];
let at = w.START; w.closeLifts(); if (!w.free(...at)) problems.push('the hero starts inside something');
stops.forEach((p, i) => {
  if (w.floorOf(p.x) !== i) problems.push(`${p.id} is on floor ${w.floorOf(p.x)}, not ${i}`);
  const next = stops[i + 1], way = w.route(...at, p.x, p.y); if (!way) problems.push(`${p.id} can't be reached`); else if (way.length) at = way[way.length - 1];
  if (way && Math.abs(at[1] - p.y) === 1) problems.push(`the hero can't stand beside ${p.id}`);
  if (next && w.route(...at, next.x, next.y)) problems.push(`${next.id} can be reached before ${p.id} is done`);
  for (const o of others) if (w.floorOf(o.x) === i && !w.route(...at, o.x, o.y)) problems.push(`${o.id} can't be reached`);
  if (i < w.LIFTS.length) w.openLift(i);
});
const taken = new Map(); for (const f of w.FURNITURE) for (let x = f.x; x < f.x + f.w; x++) for (let y = f.y; y < f.y + f.h; y++) { const k = x + y * w.W; if (w.floorOf(x) !== f.floor) problems.push(`${f.kind} leaves floor ${f.floor}`); if (w.roadIndex.has(k)) problems.push(`${f.kind} stands on the path at ${x % w.FW},${y} on floor ${f.floor}`); if (taken.has(k)) problems.push(`${f.kind} stands in ${taken.get(k)} at ${x % w.FW},${y} on floor ${f.floor}`); taken.set(k, f.kind); }
for (const o of [...w.PEOPLE, ...w.CHESTS, { id: 'the screen', x: w.SCREEN[0], y: w.SCREEN[1] }]) { if (w.solid[o.x + o.y * w.W]) problems.push(`${o.id} stands inside something`); if (w.roadIndex.has(o.x + o.y * w.W)) problems.push(`${o.id} stands on the path`); }
if (process.argv.includes('-v')) for (let f = 0; f < w.FLOORS; f++) { console.log(`floor ${f}`); for (let y = 0; y < w.FH; y++) console.log(Array.from({ length: w.FW }, (_, i) => { const x = i + f * w.FW, p = w.PEOPLE.find((o) => o.x === x && o.y === y), c = w.CHESTS.find((o) => o.x === x && o.y === y); return p ? p.id[0].toUpperCase() : c ? '?' : w.look[x + y * w.W] === 'lift' ? 'L' : w.roadIndex.has(x + y * w.W) ? '=' : taken.has(x + y * w.W) ? taken.get(x + y * w.W)[0] : w.solid[x + y * w.W] ? '#' : '.'; }).join('')); }
console.log(problems.length ? problems.join('\n') : `the whole building can be walked (${w.road.length} steps of path)`); process.exit(problems.length ? 1 : 0);
