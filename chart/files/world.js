'use strict';
// ---------------------------------------------------------------- the building
// Six floors of 24 x 15 tiles lie side by side in one map. A lift joins each floor to the next; its door opens when the
// floor's stop is done. The path is a line on the ground: it enters each floor at one lift and leaves at the other.
const FW = 24, FH = 15, FLOORS = 6, W = FW * FLOORS, H = FH, T = 16;
const floorOf = (x) => Math.max(0, Math.min(FLOORS - 1, Math.floor(x / FW)));
const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const START = [3, 12];
const LINES = [ // corners of the path, floor by floor, in the floor's own tiles
  [[3, 11], [3, 9], [11, 9], [11, 6], [20, 6], [20, 2]],
  [[20, 2], [20, 8], [12, 8], [12, 5], [3, 5], [3, 2]],
  [[3, 2], [3, 8], [10, 8], [10, 10], [20, 10], [20, 2]],
  [[20, 2], [20, 6], [13, 6], [13, 10], [3, 10], [3, 2]],
  [[3, 2], [3, 7], [12, 7], [12, 9], [20, 9], [20, 2]],
  [[20, 2], [20, 8], [5, 8]],
];
const road = []; // the path's tiles, in walking order
LINES.forEach((corners, f) => {
  for (let i = 1; i < corners.length; i++) { let [x, y] = corners[i - 1]; const [a, b] = corners[i]; while (x !== a || y !== b) { road.push([x + f * FW, y]); x += Math.sign(a - x); y += Math.sign(b - y); } }
  const [x, y] = corners[corners.length - 1]; road.push([x + f * FW, y]);
});
const roadIndex = new Map(road.map(([x, y], i) => [x + y * W, i]));
/** LIFTS[n] joins the way up from floor n to the arrival on floor n + 1. */
const LIFTS = LINES.slice(0, -1).map((line, f) => { const [a, b] = line[line.length - 1], [c, d] = LINES[f + 1][0]; return { up: [a + f * FW, b], down: [c + (f + 1) * FW, d] }; });

const on = (floor, x, y, more) => ({ x: x + floor * FW, y, ...more });
const PEOPLE = [
  on(0, 8, 8, { id: 'dana', stop: 0, coat: '#3ea6a0', hair: '#5a2f1c', skin: '#e0a27c' }),
  on(1, 8, 4, { id: 'bo', stop: 1, coat: '#a8552e', hair: '#d8d2e4', skin: '#f0c3a0' }),
  on(2, 15, 9, { id: 'ines', stop: 2, coat: '#5b6bd6', hair: '#1c1626', skin: '#c98d66' }),
  on(3, 8, 9, { id: 'ravi', stop: 3, coat: '#b03a6a', hair: '#2b1b12', skin: '#a8714b' }),
  on(4, 15, 8, { id: 'mina', stop: 4, coat: '#3c8c57', hair: '#b5542b', skin: '#8d5a3b' }),
  on(5, 9, 7, { id: 'sol', stop: 5, coat: '#2f4a7a', hair: '#efe7d2', skin: '#6f4630' }),
  on(0, 14, 11, { id: 'clerk', coat: '#6b6478', hair: '#8a849e', skin: '#d9b08c' }),
  on(0, 7, 12, { id: 'elder', coat: '#7a5c2e', hair: '#f4f0fb', skin: '#e6b795' }),
  on(5, 14, 11, { id: 'tess', coat: '#8c3cc4', hair: '#e8b04a', skin: '#c98d66' }),
  on(1, 15, 10, { id: 'mate1', coat: '#4c8fb5', hair: '#3a2417', skin: '#c98d66' }),
  on(2, 6, 11, { id: 'mate2', coat: '#7d8a3c', hair: '#141018', skin: '#8d5a3b' }),
  on(3, 17, 9, { id: 'mate3', coat: '#b57a3c', hair: '#8c5a2e', skin: '#f0c3a0' }),
  on(4, 7, 10, { id: 'mate4', coat: '#8a5bb0', hair: '#2a1a12', skin: '#d9a07a' }),
];
const CHESTS = [on(1, 17, 12, { id: 'c1' }), on(3, 5, 6, { id: 'c2' }), on(5, 16, 5, { id: 'c3' })];
const SCREEN = [12 + 5 * FW, 11]; // where the controller's screen stands once the shop is live

// Furniture: kind, floor, x, y, width, height. Everything here blocks the way.
const FURNITURE = [
  ['sofa', 0, 5, 13, 3, 1], ['plant', 0, 1, 6, 1, 1], ['plant', 0, 22, 13, 1, 1], ['counter', 0, 15, 12, 5, 1], ['numbers', 0, 14, 1, 4, 1], ['coffee', 0, 13, 3, 2, 1], ['desk', 0, 5, 4, 3, 1], ['door', 0, 2, 14, 3, 1], ['plant', 0, 17, 3, 1, 1],
  ['board', 1, 6, 1, 5, 1], ['rack', 1, 15, 3, 1, 2], ['rack', 1, 16, 3, 1, 2], ['plotter', 1, 5, 7, 3, 2], ['desk', 1, 14, 12, 2, 1], ['desk', 1, 8, 11, 3, 1], ['desk', 1, 3, 11, 3, 1], ['plant', 1, 22, 12, 1, 1], ['plant', 1, 1, 8, 1, 1], ['desk', 1, 15, 6, 3, 1],
  ['lockers', 2, 7, 3, 5, 1], ['gate', 2, 17, 9, 1, 1], ['gate', 2, 17, 11, 1, 1], ['desk', 2, 13, 5, 3, 1], ['desk', 2, 2, 12, 3, 1], ['oldDesk', 2, 11, 12, 3, 1], ['camera', 2, 14, 1, 1, 1], ['plant', 2, 22, 5, 1, 1], ['desk', 2, 7, 6, 2, 1], ['plant', 2, 1, 10, 1, 1],
  ['files', 3, 6, 3, 6, 1], ['desk', 3, 15, 12, 3, 1], ['desk', 3, 9, 12, 3, 1], ['stamps', 3, 9, 8, 2, 1], ['board', 3, 14, 1, 4, 1], ['plant', 3, 22, 9, 1, 1], ['desk', 3, 15, 8, 3, 1], ['desk', 3, 7, 6, 3, 1], ['plant', 3, 1, 13, 1, 1],
  ['chart', 4, 7, 1, 6, 1], ['safe', 4, 16, 3, 2, 2], ['desk', 4, 5, 4, 3, 1], ['desk', 4, 9, 11, 3, 1], ['desk', 4, 4, 12, 3, 1], ['desk', 4, 14, 12, 4, 1], ['plant', 4, 22, 12, 1, 1], ['plant', 4, 1, 5, 1, 1], ['desk', 4, 14, 5, 1, 1],
  ['site', 5, 1, 3, 4, 3], ['site', 5, 1, 7, 4, 3], ['site', 5, 1, 11, 4, 3], ['desk', 5, 8, 4, 4, 1], ['desk', 5, 13, 4, 3, 1], ['desk', 5, 16, 12, 4, 1], ['plant', 5, 22, 5, 1, 1], ['plant', 5, 22, 13, 1, 1], ['desk', 5, 7, 11, 2, 1],
].map(([kind, f, x, y, w, h]) => ({ kind, floor: f, x: x + f * FW, y, w, h }));

const solid = new Uint8Array(W * H), look = new Array(W * H).fill('floor');
const put = (x, y, kind, block = 1) => { look[x + y * W] = kind; solid[x + y * W] = block; };
for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const i = x % FW; if (y < 2) put(x, y, y === 0 ? 'wall' : i % 4 === 0 || i === FW - 1 ? 'wall' : 'window'); else if (i === 0 || i === FW - 1 || y === H - 1) put(x, y, floorOf(x) === 5 ? 'rail' : 'wall'); else if (y === 2) put(x, y, floorOf(x) === 5 ? 'rail' : 'wall'); }
for (const f of FURNITURE) for (let x = f.x; x < f.x + f.w; x++) for (let y = f.y; y < f.y + f.h; y++) solid[x + y * W] = 1;
for (const [x, y] of road) put(x, y, 'road', 0);
for (const { up, down } of LIFTS) { put(...up, 'lift'); put(...down, 'lift', 0); }
const openLift = (n) => { const [x, y] = LIFTS[n].up; solid[x + y * W] = 0; }, closeLifts = () => { for (const { up: [x, y] } of LIFTS) solid[x + y * W] = 1; };

const personAt = (x, y) => PEOPLE.find((p) => p.x === x && p.y === y), chestAt = (x, y) => CHESTS.find((c) => c.x === x && c.y === y);
const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !solid[x + y * W] && !personAt(x, y) && !chestAt(x, y);
/** The next tiles from here: the four neighbors on this floor, and the other end of an open lift. */
function steps(x, y) {
  const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([d, e]) => [x + d, y + e]).filter(([a, b]) => a >= 0 && floorOf(a) === floorOf(x) && free(a, b));
  for (const { up, down } of LIFTS) if (free(...up)) { if (up[0] === x && up[1] === y) out.push(down); if (down[0] === x && down[1] === y) out.push(up); }
  return out;
}
/** Shortest walk to a tile. If somebody stands there, it ends beside them, and only in front or behind when there's no room. */
function route(x, y, a, b) {
  const from = new Map([[x + y * W, -1]]), queue = [[x, y]], far = new Map([[x + y * W, 0]]);
  while (queue.length) { const [p, q] = queue.shift(); for (const [c, d] of steps(p, q)) { const i = c + d * W; if (!from.has(i)) { from.set(i, p + q * W); far.set(i, far.get(p + q * W) + 1); queue.push([c, d]); } } }
  const ends = free(a, b) ? [[a, b, 0]] : [[a - 1, b, 0], [a + 1, b, 0], [a, b + 1, 6], [a, b - 1, 6]];
  const [end] = ends.filter(([p, q]) => far.has(p + q * W)).sort((m, n) => far.get(m[0] + m[1] * W) + m[2] - far.get(n[0] + n[1] * W) - n[2]); if (!end) return null;
  const out = []; for (let i = end[0] + end[1] * W; i !== x + y * W; i = from.get(i)) out.unshift([i % W, (i / W) | 0]); return out;
}
