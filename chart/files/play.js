'use strict';
// ---------------------------------------------------------------- the game
const LOOKS = {
  engineer: { coat: '#9e00ff', hair: '#2b1b12', skin: '#d9a07a' },
  developer: { coat: '#1f9e8a', hair: '#1c1626', skin: '#8d5a3b' },
  operator: { coat: '#d9541e', hair: '#c2622d', skin: '#f0c3a0' },
};
Object.defineProperty(LOOKS, 'guest', { value: { coat: '#5b6bd6', hair: '#1c1626', skin: '#c98d66' } }); // Ines, beside you at the access review
// config.js holds the values of the chart. Only when Krateo installed the game are they an order, with a resource that can be changed.
const CONFIG = window.GOLDEN_PATH ?? null, ORDER = CONFIG?.composition ? CONFIG : null, LOGO = '<img src="logo.svg" alt="Krateo PlatformOps">';
const one = (list, v, other) => (list.includes(v) ? v : other), whole = (v, low, high, other) => (Number.isInteger(v) && v >= low && v <= high ? v : other);
const isColor = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), LANGUAGES = Object.keys(TEXT);
const browser = /^it\b/i.test(navigator.language) ? 'it' : 'en';
const TIMES = ['evening', 'day'], COMPANIONS = ['cat', 'dog', 'robot', 'none'], line1 = (v, max, other) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : other);
const DEFAULTS = {
  language: one(LANGUAGES, CONFIG?.language, browser), team: line1(CONFIG?.team, 24, 'Team Aurora'), company: line1(CONFIG?.company, 20, 'Sunny Feet'), product: line1(CONFIG?.product, 30, 'shoes'), message: line1(CONFIG?.finalMessage, 200, ''),
  difficulty: one(Object.keys(RULES.days), CONFIG?.difficulty, 'normal'), time: one(TIMES, CONFIG?.time, 'evening'), pet: one(COMPANIONS, CONFIG?.pet, 'cat'), color: isColor(CONFIG?.pathColor) ? CONFIG.pathColor : '#ffb52e',
};
const FRESH = { playing: false, asked: CONFIG?.language ?? null, order: DEFAULTS, role: 'engineer', done: 0, met: false, days: 20, first: 20, floor: 20, again: 0, judged: 0, found: [], cloud: 0, played: 0 };
let S = structuredClone(FRESH), L = TEXT[S.order.language], busyNow = false;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const team = () => esc(S.order.team.trim() || 'Team Aurora'), product = () => esc(S.order.product === 'shoes' ? L.shoes : S.order.product);

// Progress stays in this browser, one game per installation. What comes back is checked field by field: it may be old, or edited.
const SAVE = `golden-path-3${CONFIG ? `/${CONFIG.namespace}/${CONFIG.name}` : ''}`;
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* a private window doesn't remember */ } };
function clean(raw) {
  if (!raw || typeof raw !== 'object') return null; const o = raw.order ?? {};
  const s = { ...structuredClone(FRESH), playing: raw.playing === true, met: raw.met === true, role: one(Object.keys(LOOKS), raw.role, 'engineer'), done: whole(raw.done, 0, 6, 0), again: whole(raw.again, 0, 999, 0), judged: whole(raw.judged, 0, 3, 0), cloud: whole(raw.cloud, 0, 2, 0), played: raw.played > 0 && raw.played < 1e9 ? raw.played : 0, found: Array.isArray(raw.found) ? CHESTS.map((c) => c.id).filter((id) => raw.found.includes(id)) : [] };
  s.first = whole(raw.first, 5, 40, 20); s.days = whole(raw.days, 1, 60, s.first); s.floor = whole(raw.floor, 1, 60, s.days);
  // The order wins over what the browser remembers. The player's own choice of language lasts until the ordered one changes.
  if (raw.asked === FRESH.asked) s.order.language = one(LANGUAGES, o.language, DEFAULTS.language);
  if (!ORDER && raw.asked === FRESH.asked) Object.assign(s.order, { team: line1(o.team, 24, DEFAULTS.team), company: line1(o.company, 20, DEFAULTS.company), product: line1(o.product, 30, DEFAULTS.product), difficulty: one(Object.keys(RULES.days), o.difficulty, DEFAULTS.difficulty), time: one(TIMES, o.time, DEFAULTS.time), pet: one(COMPANIONS, o.pet, DEFAULTS.pet), color: isColor(o.color) ? o.color : DEFAULTS.color });
  return s;
}
const load = () => { try { return clean(JSON.parse(localStorage.getItem(SAVE))); } catch { return null; } };

// ---- sound, off until somebody turns it on
let audio = null, tune = null;
function note(f, at, length, type, loud) {
  const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(.0006, at + length); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + length + .02);
}
const beep = (...notes) => { if (audio) notes.forEach((f, i) => note(f, audio.currentTime + i * .09, .16, 'square', .045)); };
const WIN = [523, 659, 784, 1047], OUCH = [220, 165], TAP = [440];
// Two short loops: one for the road, one for fights. Steps are semitones above A3.
const TUNES = { road: [0, 7, 12, 7, -4, 3, 8, 3, -2, 5, 10, 5, -5, 2, 7, 2], fight: [0, 0, 12, 0, 3, 0, 10, 0, -2, -2, 10, -2, 1, 8, 7, 5] };
function play() {
  let i = 0, at = 0;
  return setInterval(() => {
    if (audio.state !== 'running') return; if (at < audio.currentTime) at = audio.currentTime + .1; // after a pause, go on; don't catch up
    while (at < audio.currentTime + .5) { const n = TUNES[arena ? 'fight' : 'road'][i % 16]; note(220 * 2 ** (n / 12), at, .3, 'triangle', .035); if (i % 4 === 0) note(110 * 2 ** (n / 12), at, .55, 'sine', .04); at += arena ? .16 : .27; i++; }
  }, 180);
}
document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });

// ---- the console
const panel = $('console'), sheet = $('sheet');
function language(k) { S.order.language = k; L = TEXT[k]; document.documentElement.lang = k; document.title = L.title; world.setAttribute('aria-label', L.worldLabel); }
/** The path keeps its exact color. Buttons and names use a lighter one if that color can't be read on the panel. */
function paint() { let c = S.order.color; for (let i = 0; i < 20 && contrast(c, '#1c1626') < 5; i++) c = pale(c, .12); document.documentElement.style.setProperty('--path', S.order.color); document.documentElement.style.setProperty('--gold', c); }
function hud() {
  $('hud').hidden = !S.playing; S.days = Math.max(0, S.days);
  $('days').textContent = S.days; $('days-bar').style.width = `${Math.min(1, S.days / S.first) * 100}%`; $('days-bar').style.background = S.days < 6 ? 'var(--bad)' : 'var(--good)';
  $('approvals').textContent = L.of(S.done, 6); $('path').textContent = L.floors[floorOf(hero.x)];
  $('days-name').textContent = L.days; $('approvals-name').textContent = L.approvals; $('path-name').textContent = ''; $('sound').textContent = audio ? '\u266a \u2713' : '\u266a \u2717'; $('sound').title = L.sound[audio ? 1 : 0]; $('sound').setAttribute('aria-label', L.sound[audio ? 1 : 0]);
  const other = S.order.language === 'en' ? 'it' : 'en', b = $('language'); b.textContent = other.toUpperCase(); b.setAttribute('aria-label', TEXT[other].name); b.lang = other; b.disabled = busyNow; b.title = busyNow ? L.later : TEXT[other].name;
  paint();
}
/** While the title or the ending is open, nothing behind it can be reached. */
function cover(on) { sheet.hidden = !on; for (const e of [world, panel, $('hud')]) e.inert = on; }

/** Thrown when no day is left: the floor starts again. */
class TooLate extends Error {}
let late = false;
let opened = 0; // a panel ignores the first moment, so that a double press never answers a question nobody has read
/** Shows a panel and waits for one of its [data-pick] buttons. The focus goes to the only button, or to the text if there is something to decide. */
function show(html, { focus } = {}) {
  hud(); panel.hidden = false; panel.className = ''; panel.innerHTML = html; panel.scrollTop = 0; opened = performance.now();
  const picks = panel.querySelectorAll('[data-pick]:not(:disabled)'), words = panel.querySelector('#say'); if (picks.length === 1 && words) picks[0].setAttribute('aria-describedby', 'say');
  (panel.querySelector(focus ?? '#none') ?? (picks.length === 1 ? picks[0] : words) ?? panel).focus({ preventScroll: true });
  return new Promise((done, fail) => { panel.onclick = (e) => { const b = e.target.closest('[data-pick]'); if (b && !b.disabled && performance.now() - opened > 250) { beep(...TAP); if (late) { late = false; fail(new TooLate()); } else done(b.dataset.pick); } }; });
}
const face = (who, job = '') => `<h2 class="who">${who}${job ? ` <small>${job}</small>` : ''}</h2>`;
const words = (html) => `<div class="text" id="say" tabindex="-1">${html}</div>`;
const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (list, { stack = list.length > 1, mix = false } = {}) => { const order = list.map((_, i) => i); return `<div class="choices${stack ? ' stack' : ''}">${(mix ? shuffle(order) : order).map((i) => `<button type="button" data-pick="${i}"${list.length > 1 ? '' : ' class="go"'}>${list[i]}</button>`).join('')}</div>`; };
const stageHtml = (label) => `<canvas id="arena" width="${AW * 4}" height="${AH * 4}" role="img" aria-label="${label}"></canvas>`;
async function say(who, text, options = [L.next], more) { const [name, job] = L.people[who] ?? who; return Number(await show(`${face(name, job)}${words(text)}${pick(options, more)}`)); }
/** A mistake costs days, and says so. When none is left, the panel that explains it is the last one of this try. */
function hurt(n) { S.days -= n; beep(...OUCH); if (S.days <= 0) late = true; return `<b class="cost">${L.cost(n)}</b>`; }
const goalLine = (text) => `<p class="goal">${text}</p>`;

function quest() {
  busyNow = false; save(); hud(); panel.hidden = false; panel.className = 'quest';
  panel.innerHTML = `<p id="say">${L.quests[S.done]}</p><button type="button" class="go" id="walk" aria-describedby="say">${S.done < 6 ? L.walk : L.results}</button><p class="hint" id="hint">${L.explore}</p>`; opened = performance.now();
  panel.onclick = (e) => { if (e.target.id !== 'walk' || performance.now() - opened < 250) return; if (S.done > 5) return ending(); const p = PEOPLE.find((q) => q.stop === S.done); goTo(p.x, p.y); };
  $('walk').focus({ preventScroll: true });
}
const halt = () => { hero.then = null; hero.walk.length = Math.min(1, hero.walk.length); }; // finishes the step it is on
function goTo(x, y) {
  if (ride) return;
  const way = hero.walk.length ? route(...hero.walk[0], x, y) : route(hero.x, hero.y, x, y); if (!way) { if ($('hint')) $('hint').textContent = L.early; return; }
  hero.walk = [...hero.walk.slice(0, 1), ...way]; hero.then = () => meet(x, y);
}
async function meet(x, y) {
  const p = personAt(x, y), c = chestAt(x, y); if (busyNow || (!p && !c)) return;
  halt(); hero.face = x > hero.x ? 'right' : x < hero.x ? 'left' : y < hero.y ? 'up' : 'down'; busyNow = true; held.clear();
  if (c) {
    const first = !S.found.includes(c.id); if (first) { S.found.push(c.id); S.days += RULES.note; beep(...WIN.slice(0, 2)); }
    await show(`${face(L.note, L.of(S.found.length, 3))}${words(`${L.chests[c.id]}${first ? `<p class="note good">${L.noteGain}</p>` : ''}`)}${pick([L.close])}`);
  } else if (p.stop === undefined) await say(p.id, L.people[p.id][S.done > 5 ? 3 : 2], [L.goodToKnow]);
  else if (p.stop < S.done) await say(p.id, L.after[p.id], [L.moveOn]);
  else if (p.stop > S.done) await say(p.id, L.early, [L.allRight]);
  else {
    try { await STOPS[p.stop](p.id); return finish(); } catch (e) { if (!(e instanceof TooLate)) throw e; }
    arena = null; panel.onchange = null; S.again++; S.met = S.done > 0; await show(`${face(L.late)}${words(L.lateText)}${pick([L.lateAgain])}`); S.days = Math.max(5, S.floor);
  }
  quest();
}
async function finish() {
  S.done++; S.floor = S.days; beep(...WIN); if (S.done < 6) openLift(S.done - 1); save(); hud();
  if (S.done < 6) { const [, real] = L.end.rows[S.done - 1]; await show(`${face(L.approved(S.done), L.floors[S.done - 1])}${words(`${L.learned[S.done - 1]}<p class="note"><b>${L.inKrateo}:</b> ${real}</p>`)}${pick([L.walkOn])}`); return quest(); }
  panel.hidden = true; if (!calm) { finale = true; await new Promise((r) => setTimeout(r, 2600)); finale = false; } // the gold reaches the place where the shop runs
  ending();
}

// ---- the old server and the access review
/** Five parts, and every turn some fail. Repair everything for a day, or put one part into the blueprint for good. */
async function server() {
  const M = L.server, R = RULES.server, level = S.order.difficulty, plan = R.plan[level]; let s = R.begin(S.role), log = M.hello, shock = -999; floats = [];
  arena = (t, a) => { const c = $('arena')?.getContext('2d'); if (!c) return; stage(c, a); big(c, 52, 90, LOOKS[S.role], a); SCENES.server(c, 186 + (t - shock < 700 && !calm ? Math.sin(t / 14) * 3 : 0), 92, a); for (let i = 0; i < R.parts; i++) lamp(c, 84 + i * 13, 26, s.safe.includes(i) ? 2 : s.broken.includes(i) ? 0 : 1); drawFloats(c, t); };
  while (!s.won) {
    const row = (name, i) => { const safe = s.safe.includes(i), broken = s.broken.includes(i); return `<div class="part ${safe ? 'safe' : broken ? 'off' : 'on'}"><b>${name}</b><span>${safe ? `\u2605 ${M.safe}` : broken ? `\u2717 ${M.broken}` : `\u2713 ${M.works}`}</span>${safe ? '' : `<button type="button" data-pick="${i}" aria-label="${name}: ${M.write}">${M.write}</button>`}</div>`; };
    const move = await show(`${stageHtml(M.label)}${face(M.name)}${goalLine(M.goal(s.safe.length, R.parts))}${words(`${log}<p class="next">${M.soon(plan[s.turn % plan.length])}${S.role === 'operator' ? ` ${M.then(plan[(s.turn + 1) % plan.length])}` : ''} ${M.limit(R.limit, R.crash[level])}</p>`)}<div class="parts">${M.parts.map(row).join('')}</div><div class="choices" data-server="${plan[s.turn % plan.length]}"><button type="button" data-pick="fix">${M.fix}<br><span class="hint">${M.fixHint}</span></button></div>`, { focus: '#say' });
    s = R.turn(s, move === 'fix' ? 'fix' : Number(move), level); log = move === 'fix' ? M.fixed : M.wrote(M.parts[move]);
    if (s.crashed) { shock = performance.now(); log += ` ${M.crashed}`; } if (s.cost) { log += ` ${hurt(s.cost)}`; pop(`-${s.cost}`, 74, 38, '#f98a8a'); }
  }
  beep(...WIN); await show(`${stageHtml(M.label)}${face(M.name)}${words(M.won)}${pick([L.next])}`); arena = null;
}
/** Three systems, three accounts each: one of them has no business there any more. */
async function ghost() {
  const M = L.ghost, all = M.rounds.length; let n = 0, log = M.hello; floats = [];
  arena = (t, a) => { const c = $('arena')?.getContext('2d'); if (!c) return; stage(c, a); big(c, 42, 91, LOOKS.guest, a); big(c, 74, 91, LOOKS[S.role], a); SCENES.accounts(c, 164, 92, n, a); drawFloats(c, t); };
  while (n < all) {
    const [door, keys, why] = M.rounds[n], order = shuffle([0, 1, 2]);
    for (;;) {
      const a = Number(await show(`${stageHtml(M.label)}${face(M.name)}${goalLine(M.goal(n, all))}${words(`${log}<p>${M.ask(door)}</p>`)}<div class="choices stack" data-ghost="1">${order.map((i) => `<button type="button" data-pick="${i}">${keys[i][0]}<br><span class="hint">${keys[i][1]}</span></button>`).join('')}</div>`));
      if (a === 0) { n++; log = M.right(why); beep(...WIN.slice(0, 2)); break; } const cost = RULES.mistake[S.order.difficulty]; log = `${M.wrong(keys[a][0])} ${hurt(cost)}`; pop(`-${cost}`, 74, 38, '#f98a8a');
    }
  }
  beep(...WIN); await show(`${stageHtml(M.label)}${face(M.name)}${words(`${log} ${M.won}`)}${pick([L.next])}`); arena = null;
}

// ---- the six stops
const STOPS = [
  async (p) => {
    const M = L.village; let left = [0, 1, 2], text = M.hello(team());
    for (;;) { const a = left[await say(p, text, left.map((i) => M.options[i]), { stack: true, mix: true })]; if (a === 0) break; text = `${M.wrong[a]} ${hurt(1)}`; left = left.filter((i) => i !== a); }
    S.met = true; await show(`${face(...L.people[p])}${words(`${M.yes}<p class="story">${L.story}</p>${M.done}`)}${pick([M.will])}`);
  },
  async (p) => {
    const M = L.forge, order = shuffle([0, 1, 2, 3, 4, 5]), on = new Set(); await say(p, M.hello); let warning = '';
    for (;;) {
      const wait = show(`${face(M.title, M.sub)}${words(M.text + warning)}<div class="rows">${order.map((i) => `<label for="field-${i}"><input type="checkbox" id="field-${i}" data-field="${i}"${on.has(i) ? ' checked' : ''}>${M.fields[i]}</label>`).join('')}</div>${pick([M.go])}`, { focus: '#say' });
      panel.onchange = (e) => { const i = Number(e.target.dataset.field); if (e.target.checked) on.add(i); else on.delete(i); }; await wait; panel.onchange = null;
      const bad = [...on].find((i) => i > 2), lack = [0, 1, 2].find((i) => !on.has(i)); if (bad === undefined && lack === undefined) break;
      warning = `<p class="note bad">${M.crack} ${bad !== undefined ? M.bad[bad] : M.lacks(M.fields[lack])} ${hurt(RULES.mistake[S.order.difficulty])}</p>`;
    }
    await say(p, M.done, [L.faceIt]); await server(); await say(p, M.won);
  },
  async (p) => {
    const M = L.gate; let text = M.hello;
    for (;;) { const a = await say(p, text, M.options(team()), { stack: true, mix: true }); if (a === 1) break; text = `${M.wrong[a]} ${hurt(RULES.mistake[S.order.difficulty])}`; }
    await say(p, M.done, [L.faceIt]); await ghost(); await say(p, M.won);
  },
  async (p) => {
    // Three of the five orders, with at least one to accept and one to refuse.
    const M = L.tower, good = shuffle([0, 1]), poor = shuffle([2, 3, 4]), chosen = shuffle([good[0], poor[0], shuffle([good[1], poor[1]])[0]]); await say(p, M.hello); let last = ''; S.judged = 0;
    for (const [i, k] of chosen.entries()) {
      const [name, ...facts] = M.orders[k], why = facts[3], ok = !why;
      const yes = Number(await show(`${face(M.title, M.count(i + 1, chosen.length))}${words(`${last}<ul class="rules">${M.rules.map((r) => `<li>${r}</li>`).join('')}</ul>`)}<dl class="parcel" data-ok="${ok}">${M.labels.map((l, j) => `<dt>${l}</dt><dd>${j ? facts[j - 1] : name}</dd>`).join('')}</dl>${pick(M.options)}`)) === 0;
      if (yes === ok) { S.judged++; last = `<p class="note good">${M.right(name, why)}</p>`; beep(...WIN.slice(0, 2)); } else last = `<p class="note bad">${M.no(name, why || M.unfair)} ${hurt(RULES.mistake[S.order.difficulty])}</p>`;
    }
    await show(`${face(...L.people[p])}${words(`${last}${M.done(S.judged, chosen.length)}`)}${pick([L.next])}`);
  },
  async (p) => {
    const M = L.vault, at = [0, 0, 0]; await say(p, M.hello); let warning = '';
    for (;;) {
      const cost = () => RULES.costs.reduce((s, r, i) => s + r[at[i]], 0), over = () => cost() > RULES.budget;
      const wait = show(`${face(M.title, M.sub)}${words(M.needs + warning)}${M.rows.map(([l, ...o], i) => `<div class="pick" role="group" aria-label="${l}"><b>${l}</b><div>${o.map(([n, d], j) => `<button type="button" data-row="${i}" data-col="${j}" aria-pressed="${at[i] === j}">${n}<small>${M.price(RULES.costs[i][j])}</small><small>${d}</small></button>`).join('')}</div></div>`).join('')}<p class="note${over() ? ' bad' : ''}" id="total" role="status">${M.total(cost())}</p>${pick([M.go])}`, { focus: '#say' });
      panel.addEventListener('click', change); try { await wait; } finally { panel.removeEventListener('click', change); }
      function change(e) { const b = e.target.closest('[data-row]'); if (!b) return; at[b.dataset.row] = Number(b.dataset.col); panel.querySelectorAll(`[data-row="${b.dataset.row}"]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); $('total').innerHTML = M.total(cost()); $('total').classList.toggle('bad', over()); beep(...TAP); }
      const wrong = RULES.wrong(at); if (wrong < 0) break; warning = `<p class="note bad">${M.wrong[wrong]} ${hurt(RULES.mistake[S.order.difficulty])}</p>`;
    }
    await say(p, at[2] === 2 ? M.spent : M.saved);
  },
  async (p) => {
    const M = L.harbor; S.cloud = await say(p, M.hello(team()), M.options); await say(p, M.same(L.clouds[S.cloud]));
    await show(`${face(L.people.dana[0], M.sentBy.split(', ').slice(1).join(', '))}${words(`${M.sent}<pre class="sent"><i>kind:</i> ShopApplication\n<i>metadata:</i>\n  name: shop\n<i>spec:</i>\n  version: 1.0.0\n  size: medium</pre>${M.running}`)}${pick([M.live])}`);
    arena = (t, a) => { const c = $('arena')?.getContext('2d'); if (c) { stage(c, a, true); big(c, 32, 94, LOOKS[S.role], a); phone(c, 128, 90, a); } };
    await show(`${stageHtml(L.dragon.label)}${words(M.dragon)}${pick([M.defend])}`); await dragon(); await say(p, M.monday, [M.home]);
  },
];

/** The phone that rings at night. */
function phone(c, x, y, t) { const shake = calm ? 0 : Math.sin(t / 40) * (Math.sin(t / 700) > 0 ? .05 : 0); c.save(); c.translate(x, y); glow(c, 0, -20, 60, '#6fa8ff', .3); c.rotate(-.12 + shake); round(c, -13, -44, 26, 46, 4, '#8d86a5'); round(c, -11.4, -42, 22.8, 42, 2.6, '#0e1526'); c.fillStyle = '#e9f1ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "700 6.4px 'JetBrains Mono', monospace"; c.fillText(L.dragon.clock[0], 0, -33); round(c, -9.4, -26, 18.8, 8, 1.6, '#4a2032'); round(c, -7.6, -23.6, 12, 1.2, .6, '#ffd0d0'); round(c, -7.6, -21.4, 8, 1.2, .6, '#ff9a9a'); oval(c, -5, -8, 3.4, 3.4, '#f05050'); oval(c, 5, -8, 3.4, 3.4, '#2fbf86'); c.restore(); }
/** By hand it can't be won, and the panel says so honestly: it counts repairs instead of showing a strength to beat. */
async function dragon() {
  const M = L.dragon, broken = new Set(), n = RULES.strikes[S.order.difficulty]; let shield = -1, round = 0, repaired = 0, changed = 0, tries = 2, helper = false, log = M.intro; floats = [];
  const targets = (r) => [r % 3, (r + 1) % 3].slice(0, n);
  const strike = () => { for (const i of targets(round)) if (i !== shield && !broken.has(i)) { broken.add(i); if (round) changed++; } shield = -1; round++; };
  const night = (clock) => (t, a) => { const c = $('arena')?.getContext('2d'); if (!c) return; stage(c, a, true); big(c, 30, 94, LOOKS[S.role], a); SCENES.laptop(c, 154, 88, { clock, names: M.things.map(([n]) => n), broken, on: helper }, a); drawFloats(c, t); };
  arena = night(M.clock[0]);
  strike();
  while (tries > 0) {
    if (!helper && (round > 3 || S.days < 4)) { arena = night(M.clock[1]); beep(330, 392); await show(`${stageHtml(M.label)}${face(M.controller, M.golem)}${words(M.offer)}${pick([M.give])}`); helper = true; beep(330, 392, 494, 659); log = M.reads; }
    const state = helper ? '' : `<span class="stat">${M.byHand(repaired, changed)}</span>`;
    const rows = M.things.map(([name, want, now], i) => `<tr><td>${name}</td><td>${want}</td><td class="${broken.has(i) ? 'off' : 'on'}">${broken.has(i) ? `\u2717 ${now}` : `\u2713 ${want}`}</td></tr>`).join('');
    const acts = helper ? `<button type="button" class="go" data-pick="auto">${M.auto}</button>` : `${M.repair.map((r, i) => `<button type="button" data-pick="${i}"${broken.has(i) ? '' : ' disabled'}>${r}</button>`).join('')}<button type="button" data-pick="look">${M.look[0]}<br><span class="hint">${M.look[1]}</span></button>`;
    const a = await show(`${stageHtml(M.label)}<div class="foes"><h2 class="who">${M.name}</h2>${state}</div>${goalLine(M.goal)}${words(log)}<div class="scroll"><table class="state"><tr>${M.head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows}</table></div><div class="choices">${acts}</div>`);
    if (a === 'auto') { broken.clear(); tries--; beep(...WIN.slice(0, 3)); log = M.again; continue; }
    if (a === 'look') { shield = targets(round)[0]; log = M.guard[shield]; } else { broken.delete(Number(a)); repaired++; log = M.repaired[a]; }
    strike(); const cost = Math.min(broken.size, S.days - 1); log += ` ${broken.size ? M.loss(broken.size) : M.fine}`; if (cost > 0) { log += ` ${hurt(cost)}`; pop(`-${cost}`, 38, 36, '#f98a8a'); }
  }
  beep(...WIN); arena = night(M.clock[2]);
  await show(`${stageHtml(M.label)}${face(M.wonTitle)}${words(M.won)}${pick([M.shop])}`); arena = null;
}

// ---- title and ending
/** Puts the hero back on the road, with every finished stop open. */
function enter() {
  closeLifts(); for (let i = 0; i < Math.min(5, S.done); i++) openLift(i);
  const n = Math.min(5, S.done), [x, y] = n ? LIFTS[n - 1].down : START;
  Object.assign(hero, { x, y, fx: x, fy: y, walk: [], then: null, face: 'down' }); Object.assign(pet, { x, y, fx: x, fy: y, trail: [] }); ride = null; gold = n ? road.findIndex(([a]) => floorOf(a) === n) : 0; S.playing = true; cover(false); quest();
}
/** The order as it is in the cluster, in YAML that can be copied. */
const yaml = (v) => esc(JSON.stringify(v ?? ''));
const receipt = () => `<pre><code>kind: GoldenPath</code>\n<i>metadata:</i>\n  name: ${esc(ORDER.composition)}\n  namespace: ${esc(ORDER.namespace)}\n<i>spec:</i>\n  language: ${esc(ORDER.language)}\n  team: ${yaml(ORDER.team)}\n  difficulty: ${esc(ORDER.difficulty)}\n  company:\n    name: ${yaml(ORDER.company)}\n    product: ${yaml(ORDER.product)}\n  office:\n    time: ${esc(ORDER.time)}\n    pet: ${esc(ORDER.pet)}\n    pathColor: ${yaml(ORDER.pathColor)}<span class="swatch"></span>${ORDER.finalMessage ? `\n  finalMessage: ${yaml(ORDER.finalMessage)}` : ''}</pre><p class="hint">${L.change}</p>`;
function title() {
  const old = load(), going = old?.playing ? old : null; if (going) S.role = going.role; arena = null; busyNow = false; hud(); panel.hidden = true; cover(true); const O = S.order;
  const options = (list, now) => list.map(([k, n]) => `<option value="${k}"${k === now ? ' selected' : ''}>${n}</option>`).join('');
  const field = (id, name, input) => `<div><label for="${id}">${name}</label>${input}</div>`;
  sheet.innerHTML = `<div class="card">${LOGO}<div><h1 id="top" tabindex="-1">${L.title}</h1><p class="lead">${L.lead(esc(O.company))}</p></div>
  <figure class="story"><figcaption>${L.storyBy}</figcaption>${L.story}</figure>
  <ol class="how" id="how">${L.how(RULES.start(S.role, O.difficulty), RULES.helpdesk).map((t) => `<li>${t}</li>`).join('')}</ol>
  <div class="choices">${going ? `<button type="button" class="go" id="resume">${going.done > 5 ? L.finished : L.resume(L.of(going.done, 6))}</button>` : ''}<button type="button"${going ? '' : ' class="go"'} id="start">${going ? L.restart : L.start}</button><button type="button" id="switch" lang="${O.language === 'en' ? 'it' : 'en'}">${TEXT[O.language === 'en' ? 'it' : 'en'].name}</button><p class="hint aside">${L.length}</p></div><p class="hint">${L.about}</p>
  <div class="two"><section><h2>${L.who}</h2><div class="classes">${Object.entries(L.roles).map(([k, [n, d]]) => `<button type="button" data-role="${k}" aria-pressed="${S.role === k}">${n}<small>${d}</small></button>`).join('')}</div></section>
  <section><h2>${ORDER ? L.order : L.settings}</h2><div class="order">${ORDER ? receipt() : `${field('team', 'team', `<input id="team" maxlength="24" value="${esc(O.team)}">`)}${field('difficulty', 'difficulty', `<select id="difficulty">${options(Object.entries(L.difficulties), O.difficulty)}</select>`)}${field('company', 'company.name', `<input id="company" maxlength="20" value="${esc(O.company)}">`)}${field('product', 'company.product', `<input id="product" maxlength="30" value="${esc(O.product)}">`)}${field('time', 'office.time', `<select id="time">${options(TIMES.map((k) => [k, k]), O.time)}</select>`)}${field('pet', 'office.pet', `<select id="pet">${options(COMPANIONS.map((k) => [k, k]), O.pet)}</select>`)}${field('color', 'office.pathColor', `<input id="color" type="color" value="${O.color}">`)}`}</div></section></div></div>`;
  sheet.scrollTop = 0; $(going ? 'resume' : 'start').focus({ preventScroll: true });
  sheet.onclick = (e) => {
    const r = e.target.closest('[data-role]'), id = e.target.id; if (r) { S.role = r.dataset.role; sheet.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-pressed', b === r)); how(); }
    if (id === 'switch') { language(O.language === 'en' ? 'it' : 'en'); title(); $('switch').focus(); }
    if (id === 'start') { S = { ...structuredClone(FRESH), order: S.order, role: S.role }; S.days = S.first = S.floor = RULES.start(S.role, S.order.difficulty); beep(...WIN); enter(); }
    if (id === 'resume') { S = { ...going, order: S.order }; enter(); if (S.done > 5) ending(); }
  };
  sheet.oninput = (e) => { if (e.target.id in S.order) { S.order[e.target.id] = e.target.value.trim() || DEFAULTS[e.target.id]; hud(); how(); } };
}
const how = () => { $('how').innerHTML = L.how(RULES.start(S.role, S.order.difficulty), RULES.helpdesk).map((t) => `<li>${t}</li>`).join(''); };
function ending() {
  const M = L.end; busyNow = true; save(); hud(); panel.hidden = true; cover(true);
  sheet.innerHTML = `<div class="card">${LOGO}<div><h1 id="top" tabindex="-1">${M.title}</h1><p class="lead">${M.lead(team(), product(), L.onCloud[S.cloud], S.days)}</p></div>
  <div class="note good"><b>${M.grades[RULES.grade(S)]}</b><br>${M.score(S.days, S.first, S.judged, S.found.length, S.again)}</div>
  ${S.order.message ? `<div class="note"><b>${M.message}</b><br>${esc(S.order.message)}</div>` : ''}<section><h2>${M.change}</h2><div class="scroll"><table><tr>${M.then.map((h) => `<th>${h}</th>`).join('')}</tr>${M.compare.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div></section><section><h2>${M.table}</h2><div class="scroll"><table><tr>${M.head.map((h) => `<th>${h}</th>`).join('')}</tr>${M.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div></section>
  <div class="note">${ORDER ? `${M.here}<div class="command"><code>kubectl delete deployment ${esc(ORDER.deployment)} --namespace ${esc(ORDER.namespace)}</code></div>` : M.real}</div><div class="choices"><button type="button" class="go" id="roam">${M.roam}</button><button type="button" id="again">${M.again}</button></div></div>`;
  sheet.scrollTop = 0; $('top').focus({ preventScroll: true });
  sheet.onclick = (e) => { if (e.target.id === 'roam') { cover(false); quest(); } if (e.target.id === 'again') { S = { ...structuredClone(FRESH), order: S.order, role: S.role }; halt(); save(); title(); } };
}

// ---- input: keys by their place on the keyboard, so that every layout works
const pressed = (e) => ({ KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' })[e.code] ?? e.code;
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) { held.clear(); return; } // the browser's own shortcuts
  if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.tagName === 'BUTTON') { e.preventDefault(); return; } // a held key presses once
  if (!S.playing || !sheet.hidden) return; const k = pressed(e);
  if (busyNow) { const n = Number(e.key), b = n && panel.querySelectorAll('[data-pick]')[n - 1]; if (b && !e.repeat) b.click(); return; }
  if (k in STEPS) { e.preventDefault(); held.add(k); if (hero.then) halt(); if (document.activeElement !== world) world.focus({ preventScroll: true }); }
  else if (['Enter', 'Space', 'KeyE'].includes(k) && e.target.tagName !== 'BUTTON' && !e.repeat) { const [a, b] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[hero.face]; const near = [[a, b], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([p, q]) => [hero.x + p, hero.y + q]).find(([p, q]) => personAt(p, q) || chestAt(p, q)); if (near) { e.preventDefault(); meet(...near); } }
});
addEventListener('keyup', (e) => { if (e.key === 'Meta') held.clear(); held.delete(pressed(e)); }); addEventListener('blur', () => held.clear());
world.addEventListener('click', (e) => { if (!S.playing || busyNow) return; const [x, y] = tileAt(e.clientX, e.clientY), p = [[x, y], [x + 1, y + 1], [x + 1, y], [x, y + 1], [x + 2, y + 2]].find(([a, b]) => personAt(a, b) || chestAt(a, b)); goTo(...(p ?? [x, y])); });
$('sound').onclick = () => { if (audio) { clearInterval(tune); audio.close(); audio = null; } else { try { audio = new AudioContext(); } catch { return; } tune = play(); } hud(); };
$('language').onclick = () => { if (busyNow) return; language(S.order.language === 'en' ? 'it' : 'en'); quest(); };
addEventListener('resize', resize);

resize(); { const old = load(); if (old) { S.order = old.order; S.role = old.role; } language(S.order.language); } title(); requestAnimationFrame(draw);
