// Every person and field note must be reachable, and every barrier must hold until its stop is done: node tests/map.mjs
import fs from 'node:fs';
const { PEOPLE, CHESTS, BARRIERS, route, stopAt, openBarrier, solid, W, free } = new Function(`${fs.readFileSync(new URL('../chart/files/world.js', import.meta.url), 'utf8')}; return { PEOPLE, CHESTS, BARRIERS, route, stopAt, openBarrier, solid, W, free };`)();
const problems = [], stops = PEOPLE.filter((p) => p.stop !== undefined), others = [...CHESTS, ...PEOPLE.filter((p) => p.stop === undefined)];
let at = [6, 11];
if (!free(...at)) problems.push('the hero starts inside something');
stops.forEach((p, i) => {
  const next = stops[i + 1], way = route(...at, p.x, p.y);
  if (!way) problems.push(`${p.id} can't be reached`); else if (way.length) at = way[way.length - 1];
  if (next && route(...at, next.x, next.y)) problems.push(`${next.id} can be reached before ${p.id} is done`);
  for (const o of others) if (stopAt(o.x) === i && !route(...at, o.x, o.y)) problems.push(`${o.id} can't be reached`);
  if (i < BARRIERS.length) openBarrier(i);
});
for (const o of [...PEOPLE, ...CHESTS]) if (solid[o.x + o.y * W]) problems.push(`${o.id} stands inside something`);
console.log(problems.length ? problems.join('\n') : 'the whole map can be walked'); process.exit(problems.length ? 1 : 0);
