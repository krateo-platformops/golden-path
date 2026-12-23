'use strict';
// ---------------------------------------------------------------- drawing
// Everything is drawn by code, at the full resolution of the screen. The office is seen at an angle: P() turns a place in
// the building (tiles, and a height) into a point on the canvas. Only the back walls are drawn, like in a model.
const $ = (id) => document.getElementById(id);
const world = $('world'), wx = world.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const parts = (hex) => hex.slice(1).match(/../g).map((v) => parseInt(v, 16)), join = (list) => `#${list.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const mixed = new Map();
/** From one color to another, by 0 to 1. */
function mix(a, b, f) { const k = `${a}${b}${f = Math.round(f * 50) / 50}`; let c = mixed.get(k); if (!c) { const x = parts(a), y = parts(b); c = join(x.map((v, i) => v + (y[i] - v) * f)); if (mixed.size > 4000) mixed.clear(); mixed.set(k, c); } return c; }
const pale = (c, f) => mix(c, '#ffffff', f), dark = (c, f) => mix(c, '#0b0714', f), glass = (c, a) => `${c}${Math.round(a * 255).toString(16).padStart(2, '0')}`;
const light1 = (hex) => { const [r, g, b] = parts(hex).map((v) => v / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [light1(a), light1(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };

let U = 36, ratio = 1, ox = 0, oy = 0, lit = 1, here = 0; // size of a tile, pixels per point, origin, light on this floor, floor in view
const screen = { w: 0, h: 0 }, hero = { x: 3, y: 12, fx: 3, fy: 12, face: 'down', walk: [], stride: 0, then: null }, pet = { x: 3, y: 12, fx: 3, fy: 12, face: 'down', trail: [] };
let gold = 0, lights = [0, 0, 0, 0, 0, 0], last = 0, finale = false, ride = null, arena = null, floats = [], camera = null;
function resize() {
  ratio = Math.min(2, devicePixelRatio || 1); screen.w = Math.max(1, innerWidth); screen.h = Math.max(1, innerHeight);
  world.width = Math.ceil(screen.w * ratio); world.height = Math.ceil(screen.h * ratio); U = Math.max(23, Math.min(screen.w / 37, screen.h / 21)); camera = null;
}
const P = (x, y, z = 0) => [ox + (x - y) * U, oy + (x + y) * U / 2 - z * U];
/** Colors of things fade towards night while the lights of a floor are off. Screens and the path keep theirs. */
const T_ = (c) => mix('#1a1430', c, .3 + .7 * lit);
function poly(c, points, color) { c.fillStyle = color; c.beginPath(); points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); }
/** A box on the floor: place, size (width along x, depth along y, height) and color. */
function box(x, y, z, w, d, h, color, raw = false) {
  const k = raw ? color : T_(color);
  poly(wx, [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)], dark(k, .16));
  poly(wx, [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)], dark(k, .36));
  poly(wx, [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], pale(k, .1));
}
const flat = (x, y, w, d, color, z = 0) => poly(wx, [P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], color);
const front = (x, y, z, w, h, color) => poly(wx, [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y, z), P(x, y, z)], color); // stands along x, faces the viewer
const side = (x, y, z, d, h, color) => poly(wx, [P(x, y, z + h), P(x, y + d, z + h), P(x, y + d, z), P(x, y, z)], color);
function round(c, x, y, w, h, r, color) { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
function oval(c, x, y, a, b, color) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }
const shadow = (x, y, a = .4) => { const [p, q] = P(x, y); oval(wx, p, q, a * U, a * U / 2, '#05030a55'); };
const glow = (c, x, y, r, color, a = .5) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, glass(color, a)); g.addColorStop(1, glass(color, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
/** Text painted on the back wall, so that it follows the angle. */
function onWall(text, x, z, size, color, weight = 700) { const [p, q] = P(x, 3, z); wx.save(); wx.transform(1, .5, 0, 1, p, q); wx.fillStyle = color; wx.font = `${weight} ${size * U}px 'JetBrains Mono', monospace`; wx.textBaseline = 'middle'; wx.fillText(text, 0, 0); wx.restore(); }

// ---- people: drawn around their feet at (0, 0), one unit is about a tile
function person(c, x, y, s, p, { face = 'down', stride = 0, scroll, sit = 0 } = {}) {
  const L_ = c === wx ? T_ : (v) => v, back = face === 'up' || face === 'left', flip = face === 'left' || face === 'down' ? -1 : 1, swing = Math.sin(stride) * .16, bob = Math.abs(Math.sin(stride)) * .04;
  c.save(); c.translate(x, y); c.scale(s * flip, s); c.lineCap = 'round'; c.lineJoin = 'round';
  const limb = (a, b, d, e, w, color) => { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
  limb(-.1, -.5, -.1 - swing, -.06, .17, L_('#2b2440')); limb(.1, -.5, .1 + swing, -.06, .17, L_('#352c4e')); limb(-.1 - swing, -.05, -.04 - swing, -.05, .15, L_('#15101f')); limb(.1 + swing, -.05, .16 + swing, -.05, .15, L_('#15101f'));
  c.translate(0, -bob); limb(-.25, -.98, -.29 + swing, -.6, .14, L_(dark(p.coat, .25)));
  const g = c.createLinearGradient(-.28, 0, .28, 0); g.addColorStop(0, L_(pale(p.coat, .16))); g.addColorStop(1, L_(dark(p.coat, .14))); round(c, -.27, -1.12, .54, .68, .2, g);
  if (!back) { c.fillStyle = L_('#f4f0fb'); c.beginPath(); c.moveTo(-.03, -1.12); c.lineTo(.19, -1.12); c.lineTo(.09, -.88); c.closePath(); c.fill(); limb(.03, -.86, .03, -.6, .025, L_(dark(p.coat, .4))); }
  limb(.25, -.98, .28 - swing, -.62, .14, L_(p.coat)); oval(c, .28 - swing, -.57, .075, .075, L_(p.skin)); if (scroll) { c.save(); c.translate(.3 - swing, -.62); c.rotate(-.25); round(c, -.05, -.17, .26, .32, .03, '#fdfaff'); round(c, -.05, -.17, .26, .07, .02, scroll); limb(0, -.03, .15, -.03, .02, '#a39db5'); limb(0, .05, .12, .05, .02, '#a39db5'); c.restore(); }
  round(c, -.08, -1.22, .16, .16, .05, L_(dark(p.skin, .15))); oval(c, 0, -1.4, .235, .25, L_(p.skin));
  c.fillStyle = L_(p.hair); c.beginPath(); if (back) c.ellipse(0, -1.43, .25, .26, 0, 0, 7); else { c.moveTo(-.25, -1.3); c.bezierCurveTo(-.33, -1.78, .3, -1.8, .25, -1.45); c.bezierCurveTo(.12, -1.52, -.02, -1.55, -.1, -1.5); c.bezierCurveTo(-.13, -1.42, -.15, -1.36, -.16, -1.28); c.closePath(); } c.fill();
  if (!back) { oval(c, .03, -1.39, .026, .036, L_('#1a1523')); oval(c, .16, -1.39, .026, .036, L_('#1a1523')); limb(.06, -1.27, .13, -1.275, .024, L_(dark(p.skin, .45))); oval(c, -.15, -1.36, .045, .06, L_(p.skin)); }
  c.restore();
}
/** The ring that turns: the controller compares and repairs, again and again. */
function ring(c, x, y, r, t) { glow(c, x, y, r * 2.4, '#c27aff', .3); c.lineCap = 'round'; c.strokeStyle = '#7a4fb0'; c.lineWidth = r * .3; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.strokeStyle = '#f0ddff'; c.beginPath(); c.arc(x, y, r, t / 500, t / 500 + 1.4); c.stroke(); }
/** The controller's screen on a stand, in the operations room. */
function stand1(c, x, y, s, t, L_ = (v) => v) { c.save(); c.translate(x, y); c.scale(s, s); round(c, -.3, -.08, .6, .1, .05, L_('#4d4563')); round(c, -.05, -.7, .1, .66, .03, L_('#857b9f')); round(c, -.55, -1.55, 1.1, .9, .09, L_('#d8d2e4')); round(c, -.48, -1.48, .96, .76, .05, '#150f24'); ring(c, 0, -1.1, .22, t); c.restore(); }
const PETS = {
  cat(c, L_, t, go) { const f = L_('#e39a4b'), d = L_('#b8702a'), tail = Math.sin(t / 300) * .1; c.strokeStyle = f; c.lineWidth = .08; c.beginPath(); c.moveTo(-.24, -.2); c.quadraticCurveTo(-.46, -.3, -.4 + tail, -.58); c.stroke(); round(c, -.28, -.34, .5, .24, .12, f); for (const [i, x] of [[0, -.2], [1, -.08], [2, .06], [3, .16]]) round(c, x + Math.sin(go + i * 2) * .04, -.16, .07, .16, .03, i % 2 ? f : d); oval(c, .24, -.42, .16, .145, f); c.fillStyle = f; for (const x of [.12, .26]) { c.beginPath(); c.moveTo(x, -.48); c.lineTo(x + .03, -.65); c.lineTo(x + .12, -.52); c.fill(); } oval(c, .24, -.43, .02, .03, '#1a1523'); oval(c, .35, -.43, .02, .03, '#1a1523'); oval(c, .31, -.38, .02, .014, '#f7b7a8'); },
  dog(c, L_, t, go) { const f = L_('#c9a27c'), d = L_('#7a4f33'), tail = Math.sin(t / 110) * .12; c.strokeStyle = f; c.lineWidth = .08; c.beginPath(); c.moveTo(-.27, -.3); c.lineTo(-.42, -.48 + tail); c.stroke(); round(c, -.3, -.42, .54, .27, .12, f); for (const [i, x] of [[0, -.24], [1, -.12], [2, .06], [3, .16]]) round(c, x + Math.sin(go + i * 2) * .05, -.2, .08, .2, .03, i % 2 ? f : d); oval(c, .27, -.5, .17, .155, f); round(c, .3, -.5, .2, .12, .05, f); oval(c, .49, -.47, .03, .025, '#1a1523'); round(c, .12, -.6, .1, .22, .05, d); oval(c, .3, -.54, .022, .03, '#1a1523'); round(c, .14, -.38, .22, .05, .02, '#f0503c'); },
  robot(c, L_, t, go) { round(c, -.24, -.26, .46, .18, .09, L_('#d8d2e4')); for (const x of [-.16, .12]) oval(c, x, -.07, .075, .075, L_('#3a3350')); round(c, -.12, -.48, .3, .22, .08, L_('#f4f0fb')); round(c, -.07, -.44, .2, .12, .05, '#1a1228'); oval(c, -.01, -.38, .022, .026, '#3ee0a6'); oval(c, .08, -.38, .022, .026, '#3ee0a6'); c.strokeStyle = L_('#a39db5'); c.lineWidth = .02; c.beginPath(); c.moveTo(.03, -.48); c.lineTo(.03, -.6); c.stroke(); oval(c, .03, -.62, .03, .03, (t / 500 | 0) % 2 ? '#3ee0a6' : '#1f7a5b'); },
};

// ---- furniture, each drawn into its own tiles
const leaf = (x, y, z, a, b, turn, color) => { const [p, q] = P(x, y, z); wx.save(); wx.translate(p, q); wx.rotate(turn); oval(wx, 0, -b * U, a * U, b * U, color); wx.restore(); };
const screenOn = (x, y, z, w, h, n, t) => { front(x, y, z, w, h, '#1b2540'); const [p, q] = P(x + w / 2, y, z + h / 2); glow(wx, p, q, U * .7, '#5fa8ff', .16 * (1.4 - lit)); const lines = ['#7cc4ff', '#c27aff', '#3ee0a6', '#ffd38a']; for (let i = 0; i < 4; i++) front(x + w * .1, y + .001, z + h * (.76 - i * .2), w * (.25 + hash(n * 7 + i, i) * .5), h * .08, glass(lines[(n + i) % 4], .85)); };
function desk(f, t, { old = false } = {}) {
  const wood = old ? '#6f6476' : '#d9c3a3', n = f.x * 3 + f.y; box(f.x + .06, f.y + .12, 0, .07, .7, .66, '#5b5370'); box(f.x + f.w - .13, f.y + .12, 0, .07, .7, .66, '#5b5370'); box(f.x + .02, f.y + .06, .66, f.w - .04, .84, .07, wood);
  const seats = Math.max(1, Math.round(f.w / 1.4)), gap = f.w / seats;
  for (let i = 0; i < seats; i++) { const x = f.x + gap * (i + .5); box(x - .05, f.y + .3, .73, .1, .08, .12, '#3a3350'); box(x - .37, f.y + .28, .83, .74, .06, .46, '#2a2438'); if (old) { front(x - .33, f.y + .345, .87, .66, .38, '#241f33'); } else screenOn(x - .33, f.y + .345, .87, .66, .38, n + i, t); flat(x - .24, f.y + .56, .48, .18, T_('#f4f0fb'), .735); if (hash(n, i) > .4) { box(x + .42, f.y + .5, .73, .1, .1, .13, ['#ff8a5c', '#5cc8ff', '#ffd25c'][(n + i) % 3]); } }
  if (old) { for (let i = 0; i < 5; i++) box(f.x + .2 + (i % 2) * .08, f.y + .52, .73 + i * .05, .4, .28, .045, i % 2 ? '#cfc8dd' : '#b8aecb'); }
}
const chair = (x, y) => { shadow(x + .5, y + .5, .3); box(x + .46, y + .46, .1, .08, .08, .3, '#5b5370'); box(x + .28, y + .28, .4, .44, .44, .08, '#6a5f8a'); box(x + .28, y + .68, .48, .44, .06, .42, '#7a6ea0'); };
const THINGS = {
  desk: (f, t) => desk(f, t), oldDesk: (f, t) => { desk(f, t, { old: true }); const [p, q] = P(f.x + f.w - .5, f.y + .5, 1.2); glow(wx, p, q, U * 1.1, '#cdb8ff', .16 + Math.sin(t / 700) * .05); },
  plant(f) { box(f.x + .28, f.y + .28, 0, .44, .44, .4, '#e8e2f2'); const c = [f.x + .5, f.y + .5]; for (const [r, a, b, k] of [[-1, .1, .42, '#2f7a57'], [1, .1, .42, '#2f7a57'], [-.55, .12, .5, '#3f9a6c'], [.55, .12, .5, '#3f9a6c'], [0, .13, .58, '#56b985']]) leaf(...c, .38, a, b, r, T_(k)); },
  sofa(f) { box(f.x + .05, f.y + .1, 0, f.w - .1, .85, .34, '#7455a8'); box(f.x + .05, f.y + .1, .34, f.w - .1, .22, .42, '#8464bb'); for (let i = 0; i < f.w; i++) box(f.x + i + .12, f.y + .34, .34, .8, .56, .1, '#9a7bd0'); },
  counter(f, t) { box(f.x, f.y + .1, 0, f.w, .7, .95, '#efe9f7'); box(f.x - .05, f.y + .02, .95, f.w + .1, .86, .07, '#8464bb'); front(f.x + .2, f.y + .805, .2, f.w - .4, .5, T_('#dcd2ee')); wx.save(); const [p, q] = P(f.x + .4, f.y + .81, .45); wx.transform(1, .5, 0, 1, p, q); wx.fillStyle = T_('#4a2f86'); wx.font = `700 ${.38 * U}px 'JetBrains Mono', monospace`; wx.textBaseline = 'middle'; wx.fillText(L.helpdesk, 0, 0); wx.restore(); box(f.x + 3.4, f.y + .3, 1.02, .7, .06, .44, '#2a2438'); screenOn(f.x + 3.45, f.y + .365, 1.06, .6, .36, 3, t); },
  coffee(f, t) { box(f.x, f.y + .1, 0, f.w, .8, .8, '#cdbfa8'); box(f.x + .2, f.y + .22, .8, .55, .5, .62, '#3a3350'); front(f.x + .28, f.y + .725, .95, .38, .2, '#ff9d5c'); box(f.x + 1.1, f.y + .4, .8, .14, .14, .16, '#ffffff'); box(f.x + 1.4, f.y + .5, .8, .14, .14, .16, '#ff8a5c'); for (let i = 0; i < 2; i++) { const [p, q] = P(f.x + 1.17, f.y + .47, 1.05 + ((t / 1500 + i / 2) % 1) * .5); oval(wx, p + Math.sin(t / 300 + i) * 3, q, U * .06, U * .06, '#ffffff33'); } },
  rack(f, t) { box(f.x + .06, f.y + .06, 0, .88, f.h - .12, 2, '#39324d'); for (let i = 0; i < 8; i++) { front(f.x + .14, f.y + f.h - .055, .16 + i * .22, .72, .15, '#1a1528'); for (let j = 0; j < 3; j++) { const [p, q] = P(f.x + .24 + j * .16, f.y + f.h - .05, .235 + i * .22); oval(wx, p, q, U * .035, U * .035, (t / 260 + i * 3 + j * 5 + f.x | 0) % 4 ? '#3ee0a6' : '#2b4a44'); } } },
  plotter(f) { box(f.x + .1, f.y + .3, 0, f.w - .2, 1.2, .72, '#e8e2f2'); box(f.x, f.y + .2, .72, f.w, 1.35, .24, '#8464bb'); const [a, b] = [f.x + .4, f.w - .8]; front(a, f.y + 1.56, .12, b, .62, '#2f6fd6'); for (let i = 0; i < 3; i++) front(a + .15 + i * .62, f.y + 1.565, .28, .4, .26, '#9cc3ff66'); front(a + .1, f.y + 1.565, .2, b - .2, .02, '#cfe2ff'); },
  lockers(f) { for (let i = 0; i < f.w; i++) { box(f.x + i + .02, f.y + .1, 0, .96, .7, 1.7, i % 2 ? '#5b6bd6' : '#6b7ae0'); for (let k = 0; k < 3; k++) front(f.x + i + .3, f.y + .805, 1.3 + k * .09, .4, .03, T_('#2f3a86')); box(f.x + i + .74, f.y + .8, .8, .06, .03, .16, '#e8e2f2'); } },
  files(f) { for (let i = 0; i < f.w; i++) { box(f.x + i + .02, f.y + .1, 0, .96, .75, 1.5, i % 3 ? '#a89cc0' : '#bcb1d2'); for (let k = 0; k < 3; k++) { front(f.x + i + .08, f.y + .855, .1 + k * .47, .82, .4, T_(i % 3 ? '#94879f' : '#a89cc0')); front(f.x + i + .36, f.y + .86, .3 + k * .47, .26, .06, T_('#4d4563')); } } },
  stamps(f) { box(f.x + .02, f.y + .06, 0, f.w - .04, .86, .72, '#b03a6a'); for (let i = 0; i < 7; i++) box(f.x + .2 + (i % 2) * .05, f.y + .22, .72 + i * .05, .55, .42, .045, i % 2 ? '#ffffff' : '#e6dff2'); box(f.x + 1.25, f.y + .4, .72, .22, .22, .12, '#3a3350'); box(f.x + 1.31, f.y + .46, .84, .1, .1, .22, '#d9a07a'); },
  gate(f, t) { box(f.x + .1, f.y + .1, 0, .8, .26, 1, '#d8d2e4'); front(f.x + .2, f.y + .365, .72, .6, .12, '#3ee0a6'); wx.globalAlpha = .45; box(f.x + .3, f.y + .36, .25, .06, .56, .62, '#8fd0ff', true); wx.globalAlpha = 1; },
  safe(f) { box(f.x + .1, f.y + .1, 0, f.w - .2, f.h - .3, 1.5, '#7d8798'); const y = f.y + f.h - .195, [p, q] = P(f.x + f.w / 2, y, .78); front(f.x + .3, y, .2, f.w - .6, 1.1, T_('#97a2b5')); wx.save(); wx.transform(1, .5, 0, 1, p, q); wx.strokeStyle = T_('#eef2f8'); wx.lineWidth = U * .06; wx.beginPath(); wx.arc(0, 0, U * .26, 0, 7); wx.stroke(); wx.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.09; wx.moveTo(0, 0); wx.lineTo(Math.cos(a) * U * .34, Math.sin(a) * U * .34); } wx.stroke(); wx.restore(); },
};
/** A model of one place where the shop can run: a public cloud, the company's own data center, or machines without virtual ones. */
function site(f, i, t) {
  const on = S.done > 5 && S.cloud === i, x = f.x + .15, y = f.y + .35, c = ['#5cc8ff', '#c27aff', '#ff9d5c'][i]; box(x, y, 0, 3.7, 2.3, .5, '#cfc6e2'); box(x + .12, y + .12, .5, 3.46, 2.06, .05, on ? mix('#3a3350', S.order.color, .35) : '#3a3350');
  wx.save(); { const [p, q] = P(x + .25, y + 2.305, .26); wx.transform(1, .5, 0, 1, p, q); wx.fillStyle = T_('#3a2468'); wx.font = `700 ${.3 * U}px 'JetBrains Mono', monospace`; wx.textBaseline = 'middle'; wx.fillText(L.clouds[i], 0, 0, 3.3 * U); } wx.restore();
  const led = (a, b, z, n) => { for (let k = 0; k < n; k++) { const [p, q] = P(a + k * .16, b, z); oval(wx, p, q, U * .032, U * .032, (t / 260 + k * 5 + z * 9 | 0) % 4 ? '#3ee0a6' : '#2b4a44'); } };
  if (i === 0) { const [p, q] = P(x + 1.85, y + 1.15, 1.55 + Math.sin(t / 900) * .05); glow(wx, p, q, U * 1.7, c, .25); for (const [a, b, r, k] of [[-.62, .14, .4, '#bfe6ff'], [.66, .16, .42, '#bfe6ff'], [0, -.1, .62, '#eaf7ff'], [-.3, .22, .42, '#d8f0ff'], [.32, .24, .42, '#d8f0ff']]) oval(wx, p + a * U, q + b * U, r * U, r * U * .8, T_(k)); }
  if (i === 1) for (const [a, b] of [[.35, .3], [1.4, .3], [2.45, .3]]) { box(x + a, y + b, .55, .8, 1.3, 1.5, '#4b4168'); for (let k = 0; k < 5; k++) { front(x + a + .07, y + b + 1.305, .68 + k * .26, .66, .18, '#1a1528'); led(x + a + .16, y + b + 1.31, .77 + k * .26, 3); } }
  if (i === 2) for (const [a, b] of [[.4, .25], [2, .25], [.4, 1.2], [2, 1.2]]) { box(x + a, y + b, .55, 1.3, .7, .5, '#7d8798'); front(x + a + .08, y + b + .705, .64, 1.14, .3, '#1a1528'); led(x + a + .2, y + b + .71, .79, 5); }
  if (on) { const [p, q] = P(x + 1.85, y + 1.15, .5); wx.save(); wx.translate(p, q); wx.scale(1, .5); glow(wx, 0, 0, U * 3.2, S.order.color, .4); wx.restore(); }
}

// ---- one floor of the building
const SKY = { evening: ['#1a1038', '#51307c', '#e0718a', '#ffb37a'], day: ['#3f86d9', '#7db8f0', '#bfe0fb', '#eaf6ff'] }, GROUND = ['#6b5a86', '#4f6690', '#4a5a8c', '#7a5674', '#4e7a70', '#6d7484'];
const isDay = () => S.order.time === 'day';
function sky(c, w, h, t) {
  const g = c.createLinearGradient(0, 0, 0, h); SKY[isDay() ? 'day' : 'evening'].forEach((k, i) => g.addColorStop(i / 3, k)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  if (isDay()) glow(c, w * .82, h * .16, h * .4, '#fff3c4', .9); else { for (let i = 0; i < 70; i++) { c.fillStyle = glass('#ffffff', .25 + hash(i, 5) * .5); const s = (1 + hash(i, 6) * 1.4) * Math.max(.3, Math.min(1, w / 900)); c.fillRect(hash(i, 1) * w, hash(i, 2) * h * .5, s, s); } oval(c, w * .83, h * .15, h * .045, h * .045, '#fff3dc'); }
  for (let i = 0; i < 5; i++) { const x = ((hash(i, 8) + t / (240000 + i * 60000)) % 1.3 - .15) * w, y = h * (.1 + hash(i, 9) * .3), s = h * (.03 + hash(i, 4) * .03), k = isDay() ? '#ffffffb0' : '#f3c2d822'; for (const [a, b, r] of [[0, 0, 1], [1.1, .1, .8], [-1.1, .15, .7], [.4, -.5, .8]]) oval(c, x + a * s, y + b * s, r * s * 1.2, r * s * .7, k); }
  // the city below
  for (let row = 0; row < 2; row++) for (let i = 0; i < 26; i++) { const bw = w / 22, x = i * w / 24 - bw / 2 + row * bw / 2, bh = h * (.12 + hash(i, row + 20) * .24) * (row ? .8 : 1.15), y = h - bh, k = isDay() ? (row ? '#7fa3cf' : '#a5c2e3') : (row ? '#1c1236' : '#33205a'); c.fillStyle = k; c.fillRect(x, y, bw * .92, bh); for (let a = 0; a < 4; a++) for (let b = 0; b < bh / 14; b++) if (hash(i * 9 + a, b + row * 50) > .62) { c.fillStyle = isDay() ? '#ffffff55' : '#ffd38a99'; c.fillRect(x + bw * (.14 + a * .19), y + 8 + b * 14, bw * .1, 6); } }
}
function lift(x, open, up) {
  front(x - .12, 3, 0, 1.24, 2.35, T_('#cfc6e2')); const o = open ? .5 : .02; front(x, 3.001, 0, 1, 2.1, open ? '#fff1cf' : '#1a1528'); if (open) { const [p, q] = P(x + .5, 3.2, .8); glow(wx, p, q, U * 1.7, S.order.color, .32); }
  front(x, 3.002, 0, .5 - o * .8, 2.1, T_('#a99fc2')); front(x + .5 + o * .8, 3.002, 0, .5 - o * .8, 2.1, T_('#978cb3')); front(x + .3, 3.002, 2.16, .4, .14, '#1a1528'); const [p, q] = P(x + .5, 3, 2.23), s = U * .06 * (up ? -1 : 1); poly(wx, [[p - U * .08, q - s], [p + U * .08, q - s + U * .04], [p, q + s]], open ? '#3ee0a6' : '#f98a8a');
}
function walls(f, t) {
  const c = ['#8d7bb0', '#6f86b8', '#6877b3', '#a87a9a', '#6fa396', '#5f7ba6'][f], x0 = 1, h = 3; poly(wx, [P(x0, 3, h), P(x0, 14, h), P(x0, 14, 0), P(x0, 3, 0)], T_(dark(c, .3))); front(x0, 3, 0, 22, h, T_(c)); poly(wx, [P(x0 - .14, 2.86, h), P(23, 2.86, h), P(23, 3, h), P(x0, 3, h), P(x0, 14, h), P(x0 - .14, 14, h)], T_(pale(c, .3)));
  const day = isDay(); for (let i = 0; i < 6; i++) { const x = [1.6, 4.9, 8.1, 11.6, 15.1, 21.4][i], w = [1, 2.4, 2.7, 2.7, 3.6, 1.2][i]; if (WALLS[f].some(([k, a, b]) => a < x + w && a + b > x)) continue; front(x, 3.001, .95, w, 1.55, T_('#efe9f7')); const [p, q] = P(x + w / 2, 3, 1.7), g = wx.createLinearGradient(p, q - U, p, q + U); g.addColorStop(0, day ? '#8cc4f5' : '#3a2466'); g.addColorStop(1, day ? '#e2f2ff' : '#d8708f'); front(x + .08, 3.002, 1.03, w - .16, 1.39, g); for (let k = 0; k < w * 3; k++) { const b = hash(k + i * 9, f + 3) * .6; front(x + .1 + k * .32, 3.003, 1.03, .27, .2 + b, day ? '#7fa3cf' : '#26184a'); } front(x + w / 2 - .03, 3.004, 1.03, .06, 1.39, T_('#efe9f7')); }
  for (let i = 0; i < 3; i++) { const y = 4 + i * 3.4; side(1.001, y, .95, 2.4, 1.55, T_('#d8cfe8')); side(1.002, y + .08, 1.03, 2.24, 1.39, day ? '#a9d3f8' : '#6a3f80'); }
  for (const [k, x, w] of WALLS[f]) ({
    board() { front(x, 3.005, .85, w, 1.6, T_('#5b5370')); front(x + .08, 3.006, .93, w - .16, 1.44, f === 1 ? '#2456b0' : T_('#fbf9ff')); if (f === 1) { wx.lineWidth = 1.4; for (const [a, b, d, e] of [[.4, 1.1, 1, .8], [1.8, 1.4, .9, .5], [3.2, 1.05, 1.2, 1]]) { front(x + a, 3.007, b, d, e, '#6fa4ff55'); front(x + a, 3.008, b, d, .03, '#dce9ff'); front(x + a, 3.008, b + e, d, .03, '#dce9ff'); front(x + a, 3.008, b, .03, e, '#dce9ff'); front(x + a + d, 3.008, b, .03, e + .03, '#dce9ff'); } } else for (let i = 0; i < 3; i++) { front(x + .3, 3.007, 2 - i * .4, .2, .2, '#3ee0a6'); front(x + .7, 3.007, 2.06 - i * .4, w - 1.3 - i * .3, .08, T_('#8a849e')); } },
    numbers() { front(x, 3.005, 1.2, w, 1.15, T_('#2a2438')); front(x + .1, 3.006, 1.3, w - .2, .95, '#0e0a18'); onWall(S.done > 5 ? '4,812 \u2713' : '4,812', x + .4, 1.78, .62, S.done > 5 ? '#3ee0a6' : '#ff6b5c'); }, // the ticket
    status() { front(x, 3.005, .75, w, 1.85, T_('#2a2438')); front(x + .1, 3.006, .85, w - .2, 1.65, '#0e1526'); const live = S.done > 5; L.layers.forEach((n, i) => { const a = x + .5 + i * 3.1; front(a, 3.007, 1.25, 2.5, .85, live ? '#164a3c' : '#2a3350'); onWall(n, a + .14, 1.67, .3, live ? '#5ff0bc' : '#a9b6d6'); if (i) front(a - .6, 3.007, 1.64, .6, .06, live ? '#3ee0a6' : '#4a5a80'); }); for (let i = 0; i < 14; i++) front(x + 9.7 + i * .15, 3.007, 1.2, .1, live ? .25 + Math.abs(Math.sin(t / 900 + i * .6)) * .75 : .06, '#5cc8ff'); },
    chart() { front(x, 3.005, .8, w, 1.7, T_('#2a2438')); front(x + .1, 3.006, .9, w - .2, 1.5, '#12203a'); for (let i = 0; i < 9; i++) front(x + .4 + i * .6, 3.007, 1, .36, .25 + hash(i, 77) * .5 + i * .07, i === 8 ? '#3ee0a6' : '#5cc8ff'); },
    camera() { box(x + .3, 3, 2.3, .3, .5, .2, '#d8d2e4'); const [p, q] = P(x + .45, 3.52, 2.4); oval(wx, p, q, U * .07, U * .07, (t / 900 | 0) % 2 ? '#ff5c5c' : '#5a2030'); },
    company() { onWall(S.order.company, x, 2.05, Math.min(.72, w / Math.max(4, S.order.company.length) * 1.5), T_('#ffffff')); },
  })[k]();
}
const WALLS = [[['company', 4.6, 8.8], ['numbers', 14, 4]], [['board', 6, 5]], [['camera', 14, 1]], [['board', 14, 4]], [['chart', 7, 6]], [['status', 6, 12]]];
/** The path: a line on the floor. The finished part glows in the color of the order. */
function line(f) {
  const seg = road.map((r, i) => [r, i]).filter(([[x]]) => floorOf(x) === f), draw = (from, to, w, color) => { const list = seg.filter(([, i]) => i >= from && i <= to); if (list.length < 2) return; wx.strokeStyle = color; wx.lineWidth = w * U; wx.lineCap = 'round'; wx.lineJoin = 'round'; wx.beginPath(); list.forEach(([[x, y]], i) => { const [p, q] = P(x - f * FW + .5, Math.max(3.05, y + .5)); i ? wx.lineTo(p, q) : wx.moveTo(p, q); }); wx.stroke(); };
  const g = Math.floor(gold); draw(0, 1e9, .34, T_('#2c2540')); draw(0, 1e9, .2, T_('#8f86a8')); if (g < 1) return;
  wx.save(); wx.shadowColor = S.order.color; wx.shadowBlur = U * .55 * ratio; draw(0, g, .3, S.order.color); wx.restore(); draw(0, g, .09, pale(S.order.color, .6));
}
function plate(f) {
  const c = GROUND[f], z = -.45; poly(wx, [P(1, 14, 0), P(23, 14, 0), P(23, 14, z), P(1, 14, z)], T_(dark(c, .55))); poly(wx, [P(23, 3, 0), P(23, 14, 0), P(23, 14, z), P(23, 3, z)], T_(dark(c, .68)));
  flat(1, 3, 22, 11, T_(c)); wx.strokeStyle = glass(T_(pale(c, .3)), .22); wx.lineWidth = 1; wx.beginPath(); for (let i = 1; i <= 23; i += 2) { wx.moveTo(...P(i, 3)); wx.lineTo(...P(i, 14)); } for (let i = 3; i <= 14; i += 2) { wx.moveTo(...P(1, Math.min(14, i))); wx.lineTo(...P(23, Math.min(14, i))); } wx.stroke();
  for (const [x, y, w, d, k] of RUGS[f]) { flat(x, y, w, d, T_(mix(c, k, .55))); flat(x + .15, y + .15, w - .3, d - .3, T_(mix(c, k, .35))); }
  if (lit > .6) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const [p, q] = P(4.5 + i * 7, 6 + j * 5); wx.save(); wx.translate(p, q); wx.scale(1, .5); glow(wx, 0, 0, U * 3.6, '#fff4dc', .2 * (lit - .6) / .4); wx.restore(); }
}
const RUGS = [[[4, 10.6, 5, 3.2, '#c27aff'], [13, 10.4, 8, 3.4, '#5cc8ff']], [[13.4, 5.6, 5.4, 5.8, '#5cc8ff'], [2, 6.4, 8, 6, '#ffd25c']], [[12.4, 8.6, 6, 3.6, '#f98a8a']], [[6, 7.6, 6.4, 1.9, '#ff7ab8'], [14, 7.4, 6, 6, '#c27aff']], [[13.4, 10.6, 6, 3, '#3ee0a6'], [2.6, 10.4, 9, 3.2, '#ffd25c']], [[7.4, 3.8, 10, 2.8, '#5cc8ff'], [6.4, 10.4, 14, 3, '#c27aff']]];
/** Back to front: a thing is behind another if it ends before the other begins, along x or along y. */
function order(list) {
  const out = [], state = new Map(), behind = (a, b) => (a.x + a.w <= b.x + .01 || a.y + a.h <= b.y + .01) && !(b.x + b.w <= a.x + .01 || b.y + b.h <= a.y + .01) || (a.x + a.w <= b.x + .01 || a.y + a.h <= b.y + .01) && (b.x + b.w <= a.x + .01 || b.y + b.h <= a.y + .01) && a.x + a.y + (a.w + a.h) / 2 < b.x + b.y + (b.w + b.h) / 2;
  const visit = (a) => { if (state.get(a)) return; state.set(a, 1); for (const b of list) if (b !== a && !state.get(b) && behind(b, a)) visit(b); out.push(a); }; [...list].sort((a, b) => a.x + a.y + (a.w + a.h) / 2 - b.x - b.y - (b.w + b.h) / 2).forEach(visit); return out;
}
function floor(f, t) {
  const L0 = f * FW, dx = (x) => x - L0; lit = lights[f]; plate(f); walls(f, t);
  LIFTS.forEach(({ up, down }, i) => { if (floorOf(up[0]) === f) { lift(dx(up[0]), !solid[up[0] + up[1] * W], true); } if (floorOf(down[0]) === f) { lift(dx(down[0]), true, false); } });
  line(f); const things = [];
  for (const g of FURNITURE) if (g.floor === f && (THINGS[g.kind] || g.kind === 'site' || g.kind === 'door')) {
    const l = { ...g, x: dx(g.x) }; if (g.kind === 'door') { flat(l.x, 13.2, 3, .8, T_('#3a3350')); continue; }
    if (g.kind === 'site') { things.push({ ...l, draw: () => site(l, [3, 7, 11].indexOf(g.y), t) }); continue; }
    things.push({ ...l, draw: () => { flat(l.x - .1, l.y - .02, l.w + .26, l.h + .2, '#05030a2e'); flat(l.x, l.y + .05, l.w + .12, l.h + .06, '#05030a2e'); THINGS[g.kind](l, t); } });
    if (/desk/i.test(g.kind)) for (let i = 0; i < Math.max(1, Math.round(g.w / 1.4)); i++) { const x = l.x + g.w / Math.max(1, Math.round(g.w / 1.4)) * (i + .5) - .5; const k = Math.round(x) + L0; if (free(k, g.y + 1) && !roadIndex.has(k + (g.y + 1) * W) && !PEOPLE.some((p) => Math.abs(p.x - k) < 2 && Math.abs(p.y - g.y - 1) < 2)) things.push({ x, y: l.y + 1, w: 1, h: 1, draw: () => chair(x, l.y + .9) }); }
  }
  const stand = (x, y, draw) => things.push({ x: x + .25, y: y + .25, w: .5, h: .5, draw: () => { shadow(x + .5, y + .5, .33); const [p, q] = P(x + .5, y + .5); draw(p, q + U * .08); } });
  for (const p of PEOPLE) if (floorOf(p.x) === f) stand(dx(p.x), p.y, (a, b) => { const face = floorOf(hero.x) === f && Math.hypot(hero.fx - p.x, hero.fy - p.y) < 3 ? (Math.abs(hero.fx - p.x) > Math.abs(hero.fy - p.y) ? (hero.fx > p.x ? 'right' : 'left') : hero.fy > p.y ? 'down' : 'up') : p.x % 2 ? 'down' : 'right'; person(wx, a, b + Math.sin(t / 700 + p.x) * U * .012, U * 1.02, p, { face: { up: 'right', left: 'down' }[face] ?? face }); if (p.stop === S.done) mark(a, b - U * 2 + Math.sin(t / 240) * U * .08); });
  for (const c of CHESTS) if (floorOf(c.x) === f) { const got = S.found.includes(c.id); stand(dx(c.x), c.y, (a, b) => { const z = got ? 0 : Math.sin(t / 380) * U * .06; box(dx(c.x) + .28, c.y + .28, 0, .44, .44, .5, '#efe9f7'); if (!got) glow(wx, a, b - U * .85, U * .9, '#ffd25c', .5); wx.save(); wx.translate(a, b - U * .85 + z); wx.rotate(-.12); round(wx, -U * .24, -U * .2, U * .48, U * .4, 3, got ? T_('#b9b1cb') : '#ffe08a'); wx.fillStyle = got ? '#6b647899' : '#a8791f'; for (let i = 0; i < 3; i++) wx.fillRect(-U * .16, -U * .1 + i * U * .09, U * (.3 - i * .06), U * .03); wx.restore(); }); }
  if (S.done > 5 && floorOf(SCREEN[0]) === f) stand(dx(SCREEN[0]), SCREEN[1], (a, b) => stand1(wx, a, b, U * 1.05, t, T_));
  if (floorOf(hero.x) === f && !(ride && ride.t > .12)) {
    if (PETS[S.order.pet]) { const x = dx(pet.fx), y = pet.fy; if (Math.hypot(pet.fx - hero.fx, pet.fy - hero.fy) > .35) stand(x, y, (a, b) => { wx.save(); wx.translate(a, b); wx.scale(U * .95 * (pet.face === 'left' || pet.face === 'down' ? -1 : 1), U * .95); PETS[S.order.pet](wx, T_, t, pet.moving ? t / 60 : 0); wx.restore(); }); }
    stand(dx(hero.fx), hero.fy, (a, b) => { glow(wx, a, b - U * .7, U * 2.4, '#fff0d0', .2 * (1.35 - lit)); person(wx, a, b, U * 1.06, LOOKS[S.role], { face: hero.face, stride: hero.walk.length ? hero.stride : 0, scroll: S.met || S.done ? S.order.color : null }); });
  }
  order(things).forEach((o) => o.draw()); lit = 1;
}
const mark = (x, y) => { glow(wx, x, y, U * .7, S.order.color, .5); round(wx, x - U * .09, y - U * .32, U * .18, U * .34, U * .08, pale(S.order.color, .15)); oval(wx, x, y + U * .14, U * .1, U * .1, pale(S.order.color, .15)); };

// ---- the lift: a look at the whole building, with every finished floor lit
function building(t) {
  const w = screen.w, h = screen.h, k = ride.t, fade = Math.min(1, Math.min(k, 1 - k) * 7), bw = Math.min(w * .78, 560), fh = Math.min(h * .115, 86), x = (w - bw) / 2, y0 = h * .52 + fh * 3, at = ride.from + (ride.to - ride.from) * Math.max(0, Math.min(1, (k - .22) / .5)) ** 1;
  wx.save(); wx.globalAlpha = fade; sky(wx, w, h, t);
  for (let f = 0; f < 6; f++) { const y = y0 - (f + 1) * fh, on = S.done > f, c = on ? mix('#fff0cf', S.order.color, .25) : '#2c2148'; round(wx, x, y, bw, fh - 5, 4, isDay() ? '#dfe6f2' : '#1b1230'); for (let i = 0; i < 9; i++) { const a = x + bw * (.03 + i * .1 + (i > 6 ? .075 : 0)); if (i > 7) continue; round(wx, a, y + fh * .2, bw * .075, fh * .5, 3, c); if (on) glow(wx, a + bw * .037, y + fh * .45, bw * .07, S.order.color, .25); } wx.fillStyle = on ? pale(S.order.color, .3) : '#a99fc2'; wx.font = `700 ${Math.max(11, fh * .17)}px 'JetBrains Mono', monospace`; wx.textBaseline = 'middle'; wx.fillStyle = isDay() ? '#241c33' : wx.fillStyle; wx.fillText(L.floors[f], x + bw * .03, y + fh * .83); }
  const sx = x + bw * .725; round(wx, sx, y0 - fh * 6 - 6, bw * .085, fh * 6 + 4, 5, '#0e0a18'); const y = y0 - (at + 1) * fh; glow(wx, sx + bw * .042, y + fh * .45, fh, '#fff0cf', .6); round(wx, sx + 3, y + 3, bw * .085 - 6, fh - 11, 4, '#fff1cf'); person(wx, sx + bw * .042, y + fh - 9, (fh - 14) / 1.75, LOOKS[S.role], { face: 'right', scroll: S.order.color });
  wx.fillStyle = isDay() ? '#241c33' : '#ffffff'; wx.font = `700 ${Math.max(15, fh * .3)}px 'JetBrains Mono', monospace`; wx.textAlign = 'center'; wx.fillText(S.order.company, w / 2, y0 - fh * 6 - fh * .35); wx.restore();
}
function draw(t) {
  requestAnimationFrame(draw); // first, so that one bad frame never freezes the game
  const a = calm ? 0 : t, dt = Math.max(0, Math.min(50, t - last)); last = t; move(dt); if (S.playing && S.done < 6) S.played += dt;
  const goal = S.done > 5 ? road.length : S.done ? road.findIndex(([x]) => floorOf(x) === S.done) : 0; gold = calm ? goal : gold + Math.sign(goal - gold) * Math.min(Math.abs(goal - gold), dt / 45);
  lights = lights.map((v, i) => { const to = S.done > i ? 1 : i === S.done ? .42 : .2; return calm ? to : v + (to - v) * Math.min(1, dt / 600); });
  here = floorOf(hero.x); wx.setTransform(ratio, 0, 0, ratio, 0, 0); sky(wx, screen.w, screen.h, a);
  // On a wide screen the whole floor fits; on a small one the view follows the hero.
  const fx = hero.fx - here * FW + .5, fy = hero.fy + .5, spanX = 37 * U, cx = spanX <= screen.w + 60 ? 3.5 : fx - fy - (finale ? 4 : 0), spanY = 20 * U, cy = spanY <= screen.h * 1.04 ? 9.1 : (fx + fy) / 2, target = [screen.w / 2 - cx * U, screen.h * (screen.h < 600 ? .4 : .46) - (cy - .6) * U];
  camera ??= [here, ...target]; if (camera[0] !== here || calm) camera = [here, ...target]; for (const i of [1, 2]) camera[i] += (target[i - 1] - camera[i]) * Math.min(1, dt / 140); [, ox, oy] = camera;
  floor(here, a); if (ride) building(a); if (arena) arena(t, a);
}
function facing(from, x, y) { return x > from.fx ? 'right' : x < from.fx ? 'left' : y < from.fy ? 'up' : y > from.fy ? 'down' : from.face; }
function walkTo(who, x, y, d) { who.face = facing(who, x, y); who.fx += Math.sign(x - who.fx) * Math.min(d, Math.abs(x - who.fx)); who.fy += Math.sign(y - who.fy) * Math.min(d, Math.abs(y - who.fy)); return who.fx === x && who.fy === y; }
function move(dt) {
  if (ride) { ride.t += dt / (calm ? 1 : 1900); if (!ride.moved && ride.t > .5) { ride.moved = true; const [x, y] = hero.walk.shift() ?? ride.at; Object.assign(hero, { x, y, fx: x, fy: y, face: 'down' }); Object.assign(pet, { x, y, fx: x, fy: y, trail: [] }); } if (ride.t >= 1) ride = null; return; }
  const d = dt / 135; pet.moving = false; if (pet.trail.length > 1) { const [x, y] = pet.trail[0]; pet.moving = true; if (walkTo(pet, x, y, d * 1.05)) { pet.x = x; pet.y = y; pet.trail.shift(); } }
  if (!hero.walk.length) { const k = S.playing && !busyNow && keyStep(); if (k) hero.walk = [k]; else { if (hero.then) { const f = hero.then; hero.then = null; f(); } return; } }
  const [x, y] = hero.walk[0]; if (Math.abs(x - hero.x) + Math.abs(y - hero.y) > 1) { beep(392, 523); ride = { t: 0, from: floorOf(hero.x), to: floorOf(x), at: [x, y] }; return; }
  hero.stride += dt / 95; if (walkTo(hero, x, y, d)) { pet.trail.push([hero.x, hero.y]); hero.x = x; hero.y = y; hero.walk.shift(); }
}
const held = new Set(), STEPS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
function keyStep() { for (const k of [...held].reverse()) { const [a, b] = STEPS[k], next = steps(hero.x, hero.y), to = next.find(([x, y]) => x === hero.x + a && y === hero.y + b); hero.face = a > 0 ? 'right' : a < 0 ? 'left' : b < 0 ? 'up' : 'down'; if (to) return to; if (b < 0) { const far = next.find(([x]) => floorOf(x) !== floorOf(hero.x)); if (far) return far; } } return null; }
/** The tile under a point of the window. */
const tileAt = (px, py) => { const a = (px - ox) / U, b = (py - oy) / U * 2; return [Math.floor((a + b) / 2) + here * FW, Math.floor((b - a) / 2)]; };

// ---- the arena: a stage above the buttons of a fight, 240 x 104 units, drawn in full resolution
const AW = 240, AH = 104;
function stage(c, t, night) {
  const k = c.canvas.width / AW; c.setTransform(k, 0, 0, k, 0, 0);
  if (night) { // at home, in the middle of the night: the laptop and a lamp are the only light
    const g = c.createLinearGradient(0, 0, 0, AH); g.addColorStop(0, '#0d0a1c'); g.addColorStop(1, '#1b1533'); c.fillStyle = g; c.fillRect(0, 0, AW, AH); round(c, 8, 8, 44, 40, 2, '#05040c'); round(c, 10, 10, 40, 36, 1, '#141033'); oval(c, 40, 18, 4.4, 4.4, '#f6efdc'); oval(c, 38, 17, 4, 4, '#141033'); for (let i = 0; i < 7; i++) round(c, 11 + i * 5.6, 46 - 6 - hash(i, 3) * 12, 4.8, 6 + hash(i, 3) * 12, 0, '#0a0819'); for (const [x, y] of [[14, 38], [31, 40], [43, 36]]) round(c, x, y, 1.4, 1.4, 0, '#ffd38a'); round(c, 29.4, 10, 1.2, 36, 0, '#05040c');
    round(c, -5, 86, AW + 10, 24, 0, '#2c2038'); round(c, -5, 86, AW + 10, 1.4, 0, '#5a4468'); return;
  }
  const g = c.createLinearGradient(0, 0, 0, AH); g.addColorStop(0, '#2b2150'); g.addColorStop(1, '#4a3a78'); c.fillStyle = g; c.fillRect(0, 0, AW, AH); for (let i = 0; i < 5; i++) { round(c, 8 + i * 47, 10, 36, 40, 2, '#1b1436'); round(c, 10 + i * 47, 12, 32, 36, 1, isDay() ? '#7fb4e8' : '#6a3f80'); for (let j = 0; j < 6; j++) round(c, 11 + i * 47 + j * 5.2, 48 - 5 - hash(i, j) * 16, 4.4, 5 + hash(i, j) * 16, 0, isDay() ? '#5d87b8' : '#26184a'); round(c, 25.4 + i * 47, 12, 1.2, 36, 0, '#1b1436'); }
  round(c, -5, 74, AW + 10, 40, 0, '#3a2f5c'); round(c, -5, 74, AW + 10, 1.5, 0, '#6b5a9a'); for (let i = 0; i < 9; i++) round(c, i * 30 - 6, 82 + (i % 3) * 6, 14, 1, .5, '#ffffff14');
}
const big = (c, x, y, p, t) => { oval(c, x, y + 1, 13, 2.6, '#05030a66'); person(c, x, y, 34, p, { face: 'right', stride: 0, scroll: S.order.color }); };
const SCENES = {
  server(c, x, y, t) { // set up by hand, nine years ago: nobody else can build it again
    c.save(); c.translate(x, y); oval(c, 0, 1, 29, 3.4, '#05030a66'); const g = c.createLinearGradient(-24, 0, 24, 0); g.addColorStop(0, '#7d8798'); g.addColorStop(1, '#434c5e'); round(c, -24, -70, 48, 70, 3, g); round(c, -20.5, -66.5, 41, 63, 2, '#161c28');
    for (let i = 0; i < 7; i++) { const b = -64 + i * 8.7; round(c, -18.5, b, 37, 7.2, 1.2, i % 3 ? '#2a3448' : '#35415a'); for (let j = 0; j < 4; j++) { const bad = (i * 7 + j * 5) % 9 === 0; oval(c, -15 + j * 3.6, b + 3.6, .95, .95, bad ? ((t / 420 | 0) % 2 ? '#ffb347' : '#6b4a20') : (t / 230 + i * 3 + j * 7 | 0) % 4 ? '#3ee0a6' : '#234a40'); } for (let j = 0; j < 5; j++) round(c, 1.5 + j * 3.2, b + 1.8, 1.7, 3.6, .5, '#1a2130'); }
    c.strokeStyle = '#5cc8ff'; c.lineWidth = 1.2; c.lineCap = 'round'; for (const [a, b, d] of [[13, -56, 5], [15, -39, -3], [11, -21, 4]]) { c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a + 15, b + 4, a + 14 + d, b + 22, a + 7, b + 18); c.stroke(); }
    c.translate(-9, -41); c.rotate(-.09); round(c, -11, -7, 22, 15, .8, '#ffe27a'); c.fillStyle = '#3a2c10'; c.font = "700 4.1px 'JetBrains Mono', monospace"; c.textAlign = 'center'; c.textBaseline = 'middle'; L.server.sticky.forEach((w, i) => c.fillText(w, 0, -1.8 + i * 5)); c.restore();
  },
  accounts(c, x, y, n, t) { // the list of everybody who can get in; three of them shouldn't be on it
    c.save(); c.translate(x, y); oval(c, 0, 1, 40, 3, '#05030a66'); round(c, -4, -12, 8, 12, 1, '#4d4563'); round(c, -18, -1.8, 36, 2.6, 1.3, '#4d4563'); round(c, -50, -72, 100, 62, 3, '#cfc6e2'); round(c, -47.5, -69.5, 95, 57, 1.6, '#101a2e'); round(c, -44, -66.5, 40, 3, 1.5, '#5c7bb0');
    for (let i = 0; i < 12; i++) { const a = i % 2 ? 2.5 : -44, b = -60 + (i >> 1) * 7.8, k = [1, 6, 9].indexOf(i), gone = k >= 0 && k < n, odd = k >= 0 && !gone; round(c, a, b, 41, 6.2, 1.2, gone ? '#161f33' : odd ? '#4a2636' : '#1d2b48'); oval(c, a + 4, b + 3.1, 1.9, 1.9, gone ? '#33415f' : odd ? '#ff9a9a' : '#8fb4ea'); round(c, a + 8, b + 1.6, 12 + hash(i, 4) * 12, 1.2, .6, gone ? '#33415f' : '#c9d9f5'); round(c, a + 8, b + 3.7, 8 + hash(i, 8) * 12, 1, .5, gone ? '#28344f' : '#6f86b4'); if (gone) { c.strokeStyle = '#5ff0bc'; c.lineWidth = 1.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(a + 34, b + 3.2); c.lineTo(a + 35.6, b + 4.6); c.lineTo(a + 38.2, b + 1.6); c.stroke(); } }
    glow(c, 0, -40, 62, '#5fa8ff', .1 + Math.sin(t / 900) * .02); c.restore();
  },
  /** The laptop at night: three layers of the shop, a clock, and the ring once the controller is on. */
  laptop(c, x, y, { clock, names, broken, on }, t) {
    c.save(); c.translate(x, y); glow(c, 0, -36, 92, '#6fa8ff', .2); round(c, -66, -72, 132, 70, 3, '#8d86a5'); round(c, -63.5, -69.5, 127, 65, 1.6, '#0e1526'); poly(c, [[-66, -2], [66, -2], [76, 4], [-76, 4]], '#a9a2be'); poly(c, [[-76, 4], [76, 4], [74, 6], [-74, 6]], '#6f6888'); round(c, -13, .2, 26, 2.2, .8, '#8d86a5');
    c.fillStyle = '#e9f1ff'; c.font = "700 9px 'JetBrains Mono', monospace"; c.textBaseline = 'middle'; c.textAlign = 'start'; c.fillText(clock, -59, -61); if (on) ring(c, 54, -60.5, 4.4, t); round(c, -59, -54, 118, .7, 0, '#2c3a5c');
    names.forEach((n, i) => { const a = -59 + i * 40.5, off = broken.has(i); if (i) round(c, a - 4, -29.5, 4, 1.4, 0, '#4a5a80'); round(c, a, -48, 36.5, 38, 2, off ? '#4a2032' : '#133d34'); c.strokeStyle = off ? '#ff9a9a' : '#5ff0bc'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); if (off) { c.moveTo(a + 14, -39); c.lineTo(a + 22.5, -30.5); c.moveTo(a + 22.5, -39); c.lineTo(a + 14, -30.5); } else { c.moveTo(a + 13, -34.5); c.lineTo(a + 17, -30.5); c.lineTo(a + 24, -39); } c.stroke(); c.fillStyle = off ? '#ffd0d0' : '#c8ffe9'; c.font = "700 5px 'JetBrains Mono', monospace"; c.textAlign = 'center'; c.fillText(n, a + 18.2, -18, 34); }); c.restore();
  },
};
/** A number that rises from a hit and fades. */
const pop = (text, x, y, color) => { floats.push({ text, x, y, color, at: performance.now() }); floats = floats.slice(-6); };
const drawFloats = (c, t) => floats.forEach((f) => { const age = t - f.at; if (age < 0 || age > 1300) return; c.globalAlpha = Math.min(1, (1300 - age) / 350); c.font = "700 15px 'JetBrains Mono', monospace"; c.textAlign = 'center'; c.lineWidth = 3.4; c.strokeStyle = '#150e20'; c.lineJoin = 'round'; const y = f.y - (calm ? 6 : age / 70); c.strokeText(f.text, f.x, y); c.fillStyle = f.color; c.fillText(f.text, f.x, y); c.globalAlpha = 1; c.textAlign = 'start'; });
/** A part of the old server: broken, working, or safe in the blueprint. Each has its own shape. */
function lamp(c, x, y, state) { round(c, x - 5, y - 5, 10, 10, 3, ['#7a2c3c', '#2c4a5c', '#1f5fd0'][state]); c.strokeStyle = ['#ffb3b3', '#9fd8ff', '#ffffff'][state]; c.fillStyle = '#ffffff'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); if (state === 0) { c.moveTo(x - 2, y - 2); c.lineTo(x + 2, y + 2); c.moveTo(x + 2, y - 2); c.lineTo(x - 2, y + 2); c.stroke(); } else if (state === 1) { c.moveTo(x - 2.4, y); c.lineTo(x - .6, y + 2); c.lineTo(x + 2.6, y - 2); c.stroke(); } else { for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.5 : 3.6, k = i * Math.PI / 5 - Math.PI / 2; i ? c.lineTo(x + Math.cos(k) * r, y + Math.sin(k) * r) : c.moveTo(x + Math.cos(k) * r, y + Math.sin(k) * r); } c.closePath(); c.fill(); } }
