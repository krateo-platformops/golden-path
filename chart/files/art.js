
// ---------------------------------------------------------------- drawing
const $ = (id) => document.getElementById(id);
const world = $('world'), wx = world.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const light = document.createElement('canvas'), lx = light.getContext('2d');
let view = { w: 0, h: 0, x: 0, y: 0 };
const shade = (hex, f) => '#' + hex.slice(1).match(/../g).map((v) => Math.max(0, Math.min(255, Math.round(parseInt(v, 16) * f))).toString(16).padStart(2, '0')).join('');
/** Mixes a color with white. Brightening alone would turn gold into the yellow Krateo reserves for running agents. */
const pale = (hex, f) => '#' + hex.slice(1).match(/../g).map((v) => Math.round(parseInt(v, 16) + (255 - parseInt(v, 16)) * f).toString(16).padStart(2, '0')).join('');
const light1 = (hex) => { const [r, g, b] = hex.slice(1).match(/../g).map((v) => parseInt(v, 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [light1(a), light1(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
const rect = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };
const blob = (c, x, y, a, b, color) => { c.fillStyle = color; for (let i = -b; i <= b; i++) { const s = Math.round(a * Math.sqrt(1 - (i * i) / (b * b + .01))); c.fillRect(Math.round(x - s), Math.round(y + i), s * 2, 1); } };

function resize() {
  const k = Math.max(2, Math.round(Math.min(innerHeight / (13 * T), innerWidth / (13 * T))));
  world.width = light.width = view.w = Math.max(1, Math.ceil(innerWidth / k)); world.height = light.height = view.h = Math.max(1, Math.ceil(innerHeight / k));
}

function person(c, x, y, p, step = 0, face = 'down') {
  const bob = step % 2, leg = step % 2 ? 1 : 0, dark = shade(p.coat, .68);
  rect(c, x + 3, y + 14, 10, 2, '#0007');
  rect(c, x + 5, y + 11, 2, 4 - leg, '#241c33'); rect(c, x + 9, y + 11, 2, 3 + leg, '#241c33');
  rect(c, x + 4, y + 6 - bob, 8, 6, p.coat); rect(c, x + 3, y + 7 - bob, 1, 4, dark); rect(c, x + 12, y + 7 - bob, 1, 4, dark); rect(c, x + 4, y + 10 - bob, 8, 1, dark);
  rect(c, x + 4, y - bob, 8, 6, p.skin); rect(c, x + 4, y - 1 - bob, 8, 2, p.hair);
  if (face === 'up') rect(c, x + 4, y - 1 - bob, 8, 5, p.hair);
  else if (face === 'down') { rect(c, x + 6, y + 3 - bob, 1, 1, '#1a1523'); rect(c, x + 9, y + 3 - bob, 1, 1, '#1a1523'); rect(c, x + 3, y - bob, 1, 3, p.hair); rect(c, x + 12, y - bob, 1, 3, p.hair); }
  else { const l = face === 'left'; rect(c, l ? x + 5 : x + 10, y + 3 - bob, 1, 1, '#1a1523'); rect(c, l ? x + 9 : x + 4, y - bob, 3, 4, p.hair); }
  if (p.scroll) { rect(c, x + 12, y + 7 - bob, 3, 5, '#ece6f7'); rect(c, x + 12, y + 7 - bob, 3, 1, p.scroll); }
}
/** The Controller: a small stone golem with a ring of light. */
function golem(c, x, y, t) {
  const b = Math.round(Math.sin(t / 400));
  blob(c, x + 14, y + 33, 14, 2, '#0007'); rect(c, x + 6, y + 24, 6, 9, '#6b6478'); rect(c, x + 16, y + 24, 6, 9, '#6b6478');
  rect(c, x + 3, y + 9 + b, 22, 17, '#8a849e'); rect(c, x + 3, y + 22 + b, 22, 4, '#6b6478'); rect(c, x - 2, y + 12 + b, 5, 12, '#6b6478'); rect(c, x + 25, y + 12 + b, 5, 12, '#6b6478');
  rect(c, x + 7, y + b, 14, 10, '#a39db5'); rect(c, x + 9, y + 4 + b, 3, 3, '#c27aff'); rect(c, x + 16, y + 4 + b, 3, 3, '#c27aff');
  blob(c, x + 14, y + 16 + b, 5, 5, '#c27aff'); blob(c, x + 14, y + 16 + b, 3, 3, '#2a2238');
}

const GROUND = ['#3a4a3e', '#4a3f3a', '#3d4152', '#433b52', '#384a42', '#4a4a3c'];
function tile(x, y, px, py, t, gold) {
  const kind = look[x + y * W], r = hash(x, y), g = GROUND[stopAt(Math.min(x, 85))];
  const wave = Math.floor(t / 500 + r * 9) % 4;
  if (kind === 'water' || (kind === 'road' && [35, 61].includes(x) && solid[x + y * W])) { rect(wx, px, py, T, T, '#27406b'); rect(wx, px + wave * 3, py + 4 + (r * 7 | 0), 5, 1, '#5b7fb8'); return; }
  rect(wx, px, py, T, T, r > .5 ? g : shade(g, .95));
  if (kind === 'grass' && r > .55) { rect(wx, px + r * 11, py + 6, 1, 3, shade(g, 1.35)); rect(wx, px + r * 11 + 2, py + 7, 1, 2, shade(g, 1.35)); }
  if (kind === 'road') {
    if (solid[x + y * W]) { rect(wx, px, py, T, T, '#2a2238'); for (let i = 1; i < 16; i += 5) rect(wx, px, py + i, T, 2, '#8a849e'); rect(wx, px + 5, py + 4, 6, 7, '#b03a3a'); return; }
    const i = roadIndex.get(x + y * W), lit = i < gold, c = lit ? S.order.color : '#5c5270';
    rect(wx, px, py, T, T, shade(c, .62)); rect(wx, px + 1, py + 1, 8, 6, c); rect(wx, px + 10, py + 1, 5, 6, shade(c, .88)); rect(wx, px + 1, py + 8, 5, 7, shade(c, .9)); rect(wx, px + 7, py + 8, 8, 7, c);
    if (lit) { rect(wx, px + 1, py + 1, 8, 1, pale(c, .5)); rect(wx, px + 7, py + 8, 8, 1, pale(c, .5)); if (!calm && (i * 7 + Math.floor(t / 90)) % 60 === 0) { rect(wx, px + 6, py + 3, 1, 5, '#fff'); rect(wx, px + 4, py + 5, 5, 1, '#fff'); } }
  }
  if (kind === 'tree') { rect(wx, px + 7, py + 10, 3, 6, '#4a2f22'); blob(wx, px + 8, py + 6, 7, 5, '#24513f'); blob(wx, px + 7, py + 4, 4, 3, '#35705a'); }
  if (kind === 'stone') { blob(wx, px + 8, py + 11, 5, 3, '#6b6478'); blob(wx, px + 7, py + 10, 3, 1, '#8a849e'); }
  if (kind === 'rock') { rect(wx, px, py, T, T, '#332b42'); for (let i = 0; i < 8; i++) rect(wx, px + 8 - i, py + i * 2, i * 2, 2, i < 3 ? '#cfc8e0' : r > .5 ? '#5b5370' : '#4f4763'); }
  if (kind === 'wall') { rect(wx, px, py, T, T, '#6a6480'); rect(wx, px, py + 7, T, 1, '#3a3350'); rect(wx, px, py + 15, T, 1, '#3a3350'); rect(wx, px + (y % 2 ? 4 : 11), py, 1, 7, '#3a3350'); rect(wx, px + (y % 2 ? 11 : 4), py + 8, 1, 7, '#3a3350'); }
}
const LETTERS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111', '-': '000000111000000', '+': '000010111010000', T: '111010010010010', I: '111010010010111', C: '111100100100111', K: '101101110101101', E: '111100110100111', S: '111100111001111' };
const word = (s, x, y, c = wx, color = '#1a1523', k = 1) => [...String(s)].forEach((l, i) => [...LETTERS[l]].forEach((on, j) => { if (on === '1') rect(c, x + (i * 4 + j % 3) * k, y + (j / 3 | 0) * k, k, k, color); }));
function building(b, px, py, t) {
  const w = b.w * T, h = b.h * T, win = (x, y) => rect(wx, px + x, py + y, 6, 7, '#ffd98a'), door = (x) => rect(wx, px + x, py + h - 13, 9, 13, '#2a1c14');
  if (b.kind === 'house' || b.kind === 'office') {
    const roof = b.roof ?? '#5b5370';
    rect(wx, px + 3, py + 18, w - 6, h - 18, b.kind === 'office' ? '#8a849e' : '#c9b79a'); for (let i = 0; i < 10; i++) rect(wx, px + 9 - i, py + i * 2, w - 18 + i * 2, 2, i % 2 ? roof : shade(roof, 1.2));
    door(w / 2 - 4); win(8, 25); win(w - 14, 25); if (b.kind === 'office') { rect(wx, px + 14, py + 8, w - 28, 9, '#ece6f7'); word('TICKETS', px + 19, py + 10); }
  } else if (b.kind === 'forge') {
    rect(wx, px + 2, py + 14, w - 4, h - 14, '#6e5a56'); rect(wx, px, py + 8, w, 8, '#3d2f38'); rect(wx, px + w - 20, py - 10, 11, 20, '#4a3a40'); rect(wx, px + 28, py + 24, 24, 24, '#1a0f0c');
    const f = Math.floor(t / 120) % 3; blob(wx, px + 40, py + 42, 9, 5, '#d9541e'); blob(wx, px + 40 + f - 1, py + 39, 5, 5, '#ffb52e'); if (!calm) for (let i = 0; i < 3; i++) blob(wx, px + w - 14 + i * 2, py - 14 - ((t / 40 + i * 11) % 34), 3 + i, 2 + i, '#8a849e55');
  } else if (b.kind === 'tower') {
    rect(wx, px + 5, py, w - 10, h, '#8d7f9e'); rect(wx, px + 5, py, 5, h, '#a99cb8'); for (let i = 0; i < 4; i++) rect(wx, px + 2 + i * 12, py - 7, 7, 9, '#8d7f9e'); rect(wx, px + 2, py + 2, w - 4, 4, '#6e6180');
    blob(wx, px + w / 2, py + 22, 8, 8, '#ece6f7'); blob(wx, px + w / 2 + Math.round(Math.sin(t / 900) * 3), py + 22, 3, 3, '#9e00ff'); door(w / 2 - 4); win(12, 42); win(w - 18, 42);
  } else if (b.kind === 'vault') {
    rect(wx, px + 2, py + 14, w - 4, h - 14, '#d8d2e4'); for (let i = 0; i < 8; i++) rect(wx, px + w / 2 - 6 - i * 4, py + i * 2, 12 + i * 8, 2, '#b9b1cb'); for (let i = 0; i < 4; i++) rect(wx, px + 6 + i * 15, py + 18, 6, h - 18, '#f4f0fb'); door(w / 2 - 4); blob(wx, px + w / 2, py + 10, 3, 3, '#ffb52e');
  } else {
    rect(wx, px + 8, py + 12, 16, h - 12, '#ece6f7'); for (let i = 0; i < 3; i++) rect(wx, px + 8, py + 20 + i * 14, 16, 6, '#b03a3a'); rect(wx, px + 5, py + 4, 22, 9, '#2a2238'); rect(wx, px + 9, py + 5, 14, 7, S.done > 5 ? S.order.color : '#5b5370');
  }
}
function ship(px, py, t, color, away = 0) {
  const b = calm ? 0 : Math.round(Math.sin(t / 600 + px));
  rect(wx, px + away, py + 14 + b, 36, 7, '#7a4a2c'); rect(wx, px + 4 + away, py + 21 + b, 28, 3, '#5a3620'); rect(wx, px + 17 + away, py - 10 + b, 2, 24, '#c9b79a'); for (let i = 0; i < 16; i++) rect(wx, px + 20 + away, py - 9 + i + b, 3 + i * .75 | 0, 1, color);
}

const hero = { x: 6, y: 11, px: 6 * T, py: 11 * T, face: 'down', walk: [], step: 0, then: null };
let finale = false, pan = 0; // at the end, the view moves out to the ships
let gold = 0, lights = [0, 0, 0, 0, 0, 0], sail = 0, last = 0;
function draw(t) {
  requestAnimationFrame(draw); // first, so that one bad frame never freezes the game
  const a = calm ? 0 : t, dt = Math.max(0, Math.min(50, t - last)); last = t; move(dt); if (S.playing && S.done < 6) S.played += dt;
  const goal = S.done > 5 ? road.length : S.done ? road.findIndex(([x]) => x === BARRIERS[S.done - 1]) + 1 : 0;
  gold = calm ? goal : gold + Math.sign(goal - gold) * Math.min(Math.abs(goal - gold), dt / 45); pan += ((finale ? 70 : 0) - pan) * Math.min(1, dt / 500);
  lights = lights.map((v, i) => { const to = S.done > i ? 1 : i === S.done ? .35 : 0; return calm ? to : v + (to - v) * dt / 700; });
  view.x = Math.round(Math.max(0, Math.min(W * T - view.w, hero.px + 8 + pan - view.w / 2))); view.y = Math.round(Math.max(0, Math.min(H * T - view.h, hero.py + 8 - view.h * .42)));
  if (view.h > H * T) view.y = Math.round((H * T - view.h) / 2);
  wx.fillStyle = '#120e1a'; wx.fillRect(0, 0, view.w, view.h);
  const x0 = Math.max(0, view.x / T | 0), y0 = Math.max(0, view.y / T | 0);
  for (let y = y0; y < Math.min(H, y0 + view.h / T + 2); y++) for (let x = x0; x < Math.min(W, x0 + view.w / T + 2); x++) tile(x, y, x * T - view.x, y * T - view.y, a, gold);
  if (S.done > 5 && !calm) sail += dt / 60; else if (S.done > 5) sail = 60;
  [['#9e00ff', 6, 87.2], ['#3ea6a0', 9.4, 89.3], ['#de7a3b', 12.8, 87.2]].forEach(([c, y, x], i) => ship(x * T - view.x, y * T - view.y, a, c, S.cloud === i ? sail : 0));
  // Everything that stands is drawn from the back to the front.
  const standing = [...BUILDINGS.map((b) => [(b.y + b.h) * T - 4, () => building(b, b.x * T - view.x, b.y * T - view.y, a)]),
    ...PEOPLE.map((p) => [(p.y + 1) * T, () => { person(wx, p.x * T - view.x, p.y * T - 3 - view.y, p, (a / 600 + p.x) | 0); if (p.stop === S.done) { const b = Math.sin(a / 200) * 2; rect(wx, p.x * T + 6 - view.x, p.y * T - 17 + b - view.y, 4, 7, S.order.color); rect(wx, p.x * T + 6 - view.x, p.y * T - 8 + b - view.y, 4, 3, S.order.color); } }]),
    ...CHESTS.map((c) => [(c.y + 1) * T, () => { const x = c.x * T - view.x, y = c.y * T - view.y, o = S.found.includes(c.id); rect(wx, x + 2, y + 6, 12, 9, '#8a5a2c'); rect(wx, x + 2, y + (o ? 2 : 5), 12, 4, '#a8713b'); rect(wx, x + 7, y + 8, 2, 3, o ? '#2a1c14' : '#ffb52e'); }]),
    ...(S.done > 5 ? [[(GOLEM[1] + 1) * T, () => golem(wx, GOLEM[0] * T + 2 - view.x, GOLEM[1] * T - 20 - view.y, a)]] : []),
    [hero.py + T, () => person(wx, hero.px - view.x, hero.py - 3 - view.y, { ...LOOKS[S.role], scroll: S.done > 0 || S.met ? S.order.color : null }, hero.walk.length ? hero.step : 0, hero.face)]];
  standing.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  // Night falls on every stop that isn't finished.
  lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, view.w, view.h);
  for (let i = 0; i < 6; i++) { const a = (i ? BARRIERS[i - 1] : 0) * T - view.x, b = (BARRIERS[i] ?? W) * T - view.x; lx.fillStyle = `rgba(14,8,28,${.62 * (1 - lights[i])})`; lx.fillRect(a, 0, b - a, view.h); }
  lx.globalCompositeOperation = 'destination-out'; const cx = hero.px + 8 - view.x, cy = hero.py + 4 - view.y, g = lx.createRadialGradient(cx, cy, 8, cx, cy, 82); g.addColorStop(0, '#000d'); g.addColorStop(1, '#0000'); lx.fillStyle = g; lx.fillRect(0, 0, view.w, view.h);
  wx.drawImage(light, 0, 0);
  // Fireflies live where the road is golden.
  if (!calm) for (let i = 0; i < 70; i++) { const [a, b] = road[(i * 37) % road.length]; if (roadIndex.get(a + b * W) >= gold) continue; const f = t / 1700 + i * 2.3, x = a * T + Math.sin(f) * 26 - view.x, y = b * T + Math.cos(f * 1.3) * 22 - 6 - view.y; if (Math.sin(f * 2.1) > -.3) rect(wx, x, y, 1, 1, pale(S.order.color, .45)); }
  if (arena) arena(t, a);
}
function move(dt) {
  if (!hero.walk.length) { const k = S.playing && !busyNow && keyStep(); if (k) hero.walk = [k]; else { if (hero.then) { const f = hero.then; hero.then = null; f(); } return; } }
  const [x, y] = hero.walk[0], gx = x * T, gy = y * T, d = dt / 9;
  hero.face = gx > hero.px ? 'right' : gx < hero.px ? 'left' : gy < hero.py ? 'up' : gy > hero.py ? 'down' : hero.face;
  hero.px += Math.sign(gx - hero.px) * Math.min(d, Math.abs(gx - hero.px)); hero.py += Math.sign(gy - hero.py) * Math.min(d, Math.abs(gy - hero.py)); hero.step = (last / 130) | 0;
  if (hero.px === gx && hero.py === gy) { hero.x = x; hero.y = y; hero.walk.shift(); }
}
const held = new Set(), STEPS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
function keyStep() {
  for (const k of [...held].reverse()) { const [a, b] = STEPS[k]; hero.face = a > 0 ? 'right' : a < 0 ? 'left' : b < 0 ? 'up' : 'down'; if (free(hero.x + a, hero.y + b)) return [hero.x + a, hero.y + b]; }
  return null;
}

// ---- the arena, a small stage above the fight's buttons
const AW = 240, AH = 104;
function stage(c, t, floor, sky) { rect(c, 0, 0, AW, AH, sky); for (let i = 0; i < 26; i++) rect(c, hash(i, 1) * AW, hash(i, 2) * 50, 1, 1, '#ffffff66'); rect(c, 0, 74, AW, 30, floor); for (let i = 0; i < 12; i++) rect(c, i * 22 - 4, 78 + (i % 3) * 8, 12, 2, shade(floor, 1.25)); }
const big = (c, x, y, p, t) => { c.save(); c.translate(x, y); c.scale(2, 2); person(c, 0, 0, p, (t / 500) | 0, 'right'); c.restore(); };
const FOES = {
  server(c, x, y, t) { // a hand-built server, frozen in time
    const s = calm ? 0 : Math.round(Math.sin(t / 300)); x += s; blob(c, x + 22, y + 60, 26, 3, '#0007'); rect(c, x, y, 44, 60, '#8fb3d9'); rect(c, x + 3, y + 3, 38, 54, '#33485f');
    for (let i = 0; i < 4; i++) { rect(c, x + 6, y + 26 + i * 8, 32, 5, '#1b2a3a'); rect(c, x + 8 + i * 5, y + 28 + i * 8, 2, 2, (t / 200 + i | 0) % 3 ? '#3ee0a6' : '#f98a8a'); }
    for (let i = 0; i < 6; i++) { const h = 8 + (i * 7) % 11; for (let j = 0; j < h; j++) { const w = 1 + Math.round(j / h * 5); rect(c, x + i * 7 + 4 - w / 2, y - h + j, w, 1, i % 2 ? '#dcecfb' : '#b9d6f2'); } } rect(c, x + 9, y + 9, 9, 7, '#fff'); rect(c, x + 26, y + 9, 9, 7, '#fff'); rect(c, x + 13, y + 12, 3, 3, '#1b2a3a'); rect(c, x + 28, y + 12, 3, 3, '#1b2a3a'); rect(c, x + 8, y + 7, 11, 2, '#1b2a3a'); rect(c, x + 25, y + 7, 11, 2, '#1b2a3a');
  },
  ghost(c, x, y, t) { // an admin account nobody closed
    const s = calm ? 0 : Math.round(Math.sin(t / 350) * 4); y += s; blob(c, x + 22, y + 18, 22, 18, '#d9cff0'); rect(c, x, y + 18, 44, 28, '#d9cff0'); for (let i = 0; i < 5; i++) blob(c, x + 4 + i * 9, y + 46, 4, i % 2 ? 8 : 4, '#d9cff0');
    blob(c, x + 14, y + 17, 4, 5, '#241c33'); blob(c, x + 30, y + 17, 4, 5, '#241c33'); blob(c, x + 22, y + 29, 5, 3, '#241c33'); blob(c, x - 6, y + 34, 8, 8, '#ffb52e'); blob(c, x - 6, y + 34, 5, 5, '#2a2238'); for (let i = 0; i < 4; i++) { rect(c, x - 14 + i * 5, y + 41, 2, 10 + i % 2 * 3, '#ffb52e'); rect(c, x - 12 + i * 5, y + 48, 2, 2, '#ffb52e'); }
  },
  dragon(c, x, y, t) { // the Drift Dragon
    const s = calm ? 0 : Math.round(Math.sin(t / 420) * 3), d = '#7a2f6b', l = '#b0479a';
    for (let i = 0; i < 24; i++) { rect(c, x + 34 + i * 1.6, y + 12 - i * .9 + s * (i / 12), 3, 26 - i, i % 6 ? '#5a2150' : '#8c3a7c'); } blob(c, x + 48, y + 42, 32, 20, d); blob(c, x + 46, y + 48, 20, 13, '#d88bc6'); for (let i = 0; i < 18; i++) blob(c, x + 80 + i, y + 56 - Math.sin(i / 5) * 5, 7 - i / 3 | 0, 7 - i / 3 | 0, d);
    for (let i = 0; i < 14; i++) blob(c, x + 28 - i * 1.3, y + 32 - i * 1.9 + s * i / 14, 9 - i / 4 | 0, 8 - i / 4 | 0, i % 3 ? d : l); const hx = x + 4, hy = y + 4 + s; blob(c, hx, hy, 14, 9, d); blob(c, hx - 11, hy + 3, 9, 5, l); rect(c, hx - 3, hy - 4, 5, 4, '#fff'); rect(c, hx - 2, hy - 3, 2, 3, '#1a1523'); rect(c, hx - 19, hy + 1, 2, 1, '#1a1523');
    for (let i = 0; i < 7; i++) { rect(c, hx + 4 + i, hy - 9 - i, 3, 3, '#ece6f7'); rect(c, hx + 9 + i, hy - 6 - i, 3, 3, '#cfc8e0'); } for (let i = 0; i < 4; i++) rect(c, hx - 17 + i * 5, hy + 7, 2, 3, '#fff'); rect(c, x + 30, y + 58, 10, 10, d); rect(c, x + 58, y + 58, 10, 10, d);
  },
};
/** A big attack is coming: a red mark over the foe, with a shape of its own. */
const warn = (c, x, y, t) => { const b = Math.round(Math.sin(t / 160)); for (let i = 0; i < 9; i++) rect(c, x - i, y + i + b, i * 2 + 1, 1, '#f98a8a'); rect(c, x, y + 3 + b, 1, 3, '#1a1523'); rect(c, x, y + 7 + b, 1, 1, '#1a1523'); };
/** One part of the shop. Its lamp shows a tick or a cross, not only a color. */
function crate(c, x, y, off) { rect(c, x, y, 17, 15, '#a8713b'); rect(c, x, y + 6, 17, 2, '#7a4a2c'); rect(c, x + 4, y - 8, 9, 8, off ? '#f98a8a' : '#3ee0a6'); for (let i = 0; i < 5; i++) if (off) { rect(c, x + 6 + i, y - 6 + i, 1, 1, '#1a1523'); rect(c, x + 10 - i, y - 6 + i, 1, 1, '#1a1523'); } else rect(c, x + 6 + i, i < 2 ? y - 4 + i : y - 1 - i, 1, 1, '#1a1523'); }
let arena = null, floats = [];
/** A number that rises from a hit and fades. */
const pop = (text, x, y, color) => { floats.push({ text, x, y, color, at: performance.now() }); floats = floats.slice(-6); };
const drawFloats = (c, t) => floats.forEach((f) => { const age = t - f.at; if (age < 0 || age > 1100) return; const y = f.y - (calm ? 6 : age / 60); word(f.text, f.x + 1, y + 1, c, '#0c0912', 2); word(f.text, f.x, y, c, f.color, 2); });
/** What is left of the dragon: the size of a cat, and swimming. */
function kitten(c, t) {
  stage(c, t, '#2f4a7a', '#120c22'); const x = 150 + (calm ? 0 : (t / 90) % 80), y = 76 + (calm ? 0 : Math.round(Math.sin(t / 260))), d = '#7a2f6b', l = '#b0479a';
  blob(c, x, y, 9, 5, d); blob(c, x - 8, y - 6, 5, 4, l); rect(c, x - 11, y - 11, 2, 3, d); rect(c, x - 6, y - 11, 2, 3, d); rect(c, x - 10, y - 7, 1, 2, '#1a1523'); rect(c, x - 7, y - 7, 1, 2, '#1a1523'); for (let i = 0; i < 7; i++) rect(c, x + 8 + i, y - 2 - i, 2, 2, d); rect(c, x - 14, y + 4, 30, 5, '#2f4a7a'); rect(c, x - 16, y + 4, 8, 1, '#8fb3d9'); rect(c, x + 4, y + 5, 9, 1, '#8fb3d9');
}
