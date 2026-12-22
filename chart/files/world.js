'use strict';
// ---------------------------------------------------------------- the land
// One long map, 96 x 18 tiles. Five barriers split it into six stops; each opens when its stop is done.
const W = 96, H = 18, T = 16;
const BEND = [[4, 10], [16, 10], [16, 7], [27, 7], [27, 11], [40, 11], [40, 8], [54, 8], [54, 12], [67, 12], [67, 9], [88, 9]];
const BARRIERS = [21, 35, 48, 61, 74];
const stopAt = (x) => { const i = BARRIERS.findIndex((b) => x <= b); return i < 0 ? 5 : i; };
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

const road = []; // the path's tiles, in walking order
for (let i = 1; i < BEND.length; i++) {
  let [x, y] = BEND[i - 1]; const [a, b] = BEND[i];
  while (x !== a || y !== b) { road.push([x, y]); x += Math.sign(a - x); y += Math.sign(b - y); }
}
road.push(BEND[BEND.length - 1]);
const roadIndex = new Map(road.map(([x, y], i) => [x + y * W, i]));

const PEOPLE = [
  { id: 'dana', stop: 0, x: 9, y: 9, coat: '#3ea6a0', hair: '#5a2f1c', skin: '#e0a27c' },
  { id: 'bo', stop: 1, x: 27, y: 6, coat: '#a8552e', hair: '#d8d2e4', skin: '#f0c3a0' },
  { id: 'ines', stop: 2, x: 46, y: 7, coat: '#5b6bd6', hair: '#1c1626', skin: '#c98d66' },
  { id: 'ravi', stop: 3, x: 55, y: 11, coat: '#b03a6a', hair: '#2b1b12', skin: '#a8714b' },
  { id: 'mina', stop: 4, x: 69, y: 8, coat: '#3c8c57', hair: '#b5542b', skin: '#8d5a3b' },
  { id: 'sol', stop: 5, x: 83, y: 8, coat: '#2f4a7a', hair: '#efe7d2', skin: '#6f4630' },
  { id: 'clerk', x: 13, y: 12, coat: '#6b6478', hair: '#8a849e', skin: '#d9b08c' },
  { id: 'elder', x: 5, y: 12, coat: '#7a5c2e', hair: '#f4f0fb', skin: '#e6b795' },
  { id: 'tess', x: 78, y: 12, coat: '#8c3cc4', hair: '#e8b04a', skin: '#c98d66' },
];
const CHESTS = [
  { id: 'c1', x: 31, y: 13 },
  { id: 'c2', x: 51, y: 12 },
  { id: 'c3', x: 80, y: 6 },
];
const BUILDINGS = [
  { kind: 'house', x: 3, y: 6, w: 3, h: 3, roof: '#7a3f8f' }, { kind: 'house', x: 11, y: 5, w: 3, h: 3, roof: '#8f4a3f' }, { kind: 'office', x: 12, y: 13, w: 4, h: 3 },
  { kind: 'forge', x: 23, y: 3, w: 5, h: 3 }, { kind: 'tower', x: 56, y: 6, w: 3, h: 5 }, { kind: 'vault', x: 69, y: 5, w: 4, h: 3 }, { kind: 'light', x: 84, y: 4, w: 2, h: 4 },
];

const solid = new Uint8Array(W * H), look = new Array(W * H).fill('grass');
const put = (x, y, kind, block = 1) => { if (x >= 0 && y >= 0 && x < W && y < H) { look[x + y * W] = kind; solid[x + y * W] = block; } };
for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
  if (y <= 1 || (y === 2 && hash(x, 9) > .45)) put(x, y, 'rock');
  else if (y >= 16) put(x, y, 'water');
  else if (x >= 86 && !(y === 9 && x <= 88)) put(x, y, 'water');
  else if (x < 2) put(x, y, 'tree');
}
BARRIERS.forEach((b, i) => { for (let y = 0; y < H; y++) put(b, y, ['rock', 'water', 'wall', 'water', 'rock'][i]); });
for (const b of BUILDINGS) for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) put(x, y, 'floor');
const busy = new Set([...PEOPLE, ...CHESTS].flatMap((p) => [-1, 0, 1].flatMap((a) => [-2, -1, 0, 1].map((b) => p.x + a + (p.y + b) * W))));
for (let x = 2; x < 86; x++) for (let y = 3; y < 16; y++) {
  const i = x + y * W, near = [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => roadIndex.has(x + a + (y + b) * W)));
  if (look[i] === 'grass' && !near && !busy.has(i) && hash(x, y) > .8) put(x, y, hash(y, x) > .25 ? 'tree' : 'stone');
}
for (const [x, y] of road) put(x, y, 'road', BARRIERS.includes(x) ? 1 : 0);
const GOLEM = [84, 11]; for (const x of [84, 85]) put(x, 11, 'grass'); // where the Controller stands once it has joined
const openBarrier = (n) => { const b = BARRIERS[n]; for (const [x, y] of road) if (x === b) solid[x + y * W] = 0; };

const personAt = (x, y) => PEOPLE.find((p) => p.x === x && p.y === y), chestAt = (x, y) => CHESTS.find((c) => c.x === x && c.y === y);
const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !solid[x + y * W] && !personAt(x, y) && !chestAt(x, y);
/** Shortest walk to a tile. If somebody stands there, it ends beside them, and only in front or behind when there's no room. */
function route(x, y, a, b) {
  const from = new Map([[x + y * W, -1]]), queue = [[x, y]], far = new Map([[x + y * W, 0]]);
  while (queue.length) {
    const [p, q] = queue.shift();
    for (const [d, e] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i = p + d + (q + e) * W; if (free(p + d, q + e) && !from.has(i)) { from.set(i, p + q * W); far.set(i, far.get(p + q * W) + 1); queue.push([p + d, q + e]); } }
  }
  const ends = free(a, b) ? [[a, b, 0]] : [[a - 1, b, 0], [a + 1, b, 0], [a, b + 1, 6], [a, b - 1, 6]];
  const [end] = ends.filter(([p, q]) => far.has(p + q * W)).sort((m, n) => far.get(m[0] + m[1] * W) + m[2] - far.get(n[0] + n[1] * W) - n[2]); if (!end) return null;
  const out = []; for (let i = end[0] + end[1] * W; i !== x + y * W; i = from.get(i)) out.unshift([i % W, (i / W) | 0]); return out;
}
