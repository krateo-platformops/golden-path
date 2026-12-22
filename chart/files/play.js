
// ---------------------------------------------------------------- the game
const LOOKS = {
  engineer: { coat: '#9e00ff', hair: '#2b1b12', skin: '#d9a07a' },
  developer: { coat: '#1f9e8a', hair: '#c2622d', skin: '#f0c3a0' },
  operator: { coat: '#d9541e', hair: '#1c1626', skin: '#8d5a3b' },
};
// config.js holds the order that installed this game. Without it, the first screen lets the player choose.
const ORDER = window.GOLDEN_PATH ?? null, LOGO = '<img src="logo.svg" alt="Krateo PlatformOps">';
const BITE = { easy: 1, normal: 2, hard: 3 }, SAVE = `golden-path-1${ORDER ? `/${ORDER.namespace}/${ORDER.name}` : ''}`;
/** The order always wins over what this browser remembers; only the language stays the player's choice. */
const ordered = (mine) => ({ ...mine, ...(ORDER && { team: ORDER.team, difficulty: ORDER.difficulty, color: ORDER.pathColor }) });
const FRESH = { playing: false, order: ordered({ language: TEXT[ORDER?.language] ? ORDER.language : /^it\b/i.test(navigator.language) ? 'it' : 'en', team: 'Team Aurora', difficulty: 'normal', color: '#ffb52e' }), role: 'engineer', done: 0, met: false, level: 1, trust: 12, found: [], cloud: null, played: 0 };
let S = structuredClone(FRESH), L = TEXT[S.order.language], busyNow = false;
const maxTrust = () => 10 + S.level * 2;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const team = () => esc(S.order.team.trim() || 'Team Aurora');
const minus = (n) => `${L.trust} \u2212${n}.`;

// Progress stays in this browser. A private window may refuse, and then the game simply doesn't remember.
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* not remembered */ } };
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };

// ---- sound, off until somebody turns it on
let audio = null, tune = null;
function note(f, at, length, type, loud) {
  const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(.0006, at + length); o.connect(g).connect(audio.destination); o.start(at); o.stop(at + length + .02);
}
const beep = (...notes) => { if (audio) notes.forEach((f, i) => note(f, audio.currentTime + i * .09, .16, 'square', .045)); };
const WIN = [523, 659, 784, 1047], OUCH = [220, 165], TAP = [440];
// Two short loops: one for the road, one for fights. Steps are semitones above A3.
const TUNES = { road: [0, 7, 12, 7, -4, 3, 8, 3, -2, 5, 10, 5, -5, 2, 7, 2], fight: [0, 0, 12, 0, 3, 0, 10, 0, -2, -2, 10, -2, 1, 8, 7, 5] };
function play() { let i = 0, at = audio.currentTime + .1; return setInterval(() => { while (at < audio.currentTime + .5) { const m = arena ? 'fight' : 'road', n = TUNES[m][i % 16]; note(220 * 2 ** (n / 12), at, .3, 'triangle', .035); if (i % 4 === 0) note(110 * 2 ** (n / 12), at, .55, 'sine', .04); at += arena ? .16 : .27; i++; } }, 180); }

// ---- the console
const panel = $('console');
function language(k) { S.order.language = k; L = TEXT[k]; document.documentElement.lang = k; document.title = L.title; world.setAttribute('aria-label', L.worldLabel); }
function hud() {
  $('hud').hidden = !S.playing; S.trust = Math.max(0, Math.min(maxTrust(), S.trust));
  $('trust').textContent = `${S.trust}/${maxTrust()}`; $('trust-bar').style.width = `${S.trust / maxTrust() * 100}%`; $('trust-bar').style.background = S.trust < 5 ? 'var(--bad)' : 'var(--good)';
  $('level').textContent = S.level; $('path').textContent = L.of(Math.min(6, S.done), 6);
  $('trust-name').textContent = L.trust; $('level-name').textContent = L.level; $('path-name').textContent = L.path; $('sound').textContent = audio ? L.soundOn : L.soundOff;
  const other = S.order.language === 'en' ? 'it' : 'en'; $('language').textContent = other.toUpperCase(); $('language').setAttribute('aria-label', TEXT[other].name); $('language').lang = other; $('language').disabled = busyNow;
  document.documentElement.style.setProperty('--gold', S.order.color);
}
/** Shows a panel and waits for one of its [data-pick] buttons. */
function show(html, { focus = true } = {}) {
  hud(); panel.hidden = false; panel.className = ''; panel.innerHTML = html; panel.scrollTop = 0;
  if (focus) (panel.querySelector('[data-pick]:not(:disabled)') ?? panel).focus({ preventScroll: true });
  return new Promise((done) => { panel.onclick = (e) => { const b = e.target.closest('[data-pick]'); if (b && !b.disabled) { beep(...TAP); done(b.dataset.pick); } }; });
}
const face = (who, job = '') => `<h2 class="who">${who}${job ? ` <small>${job}</small>` : ''}</h2>`;
const pick = (list, stack) => `<div class="choices${stack ? ' stack' : ''}">${list.map((o, i) => `<button type="button" data-pick="${i}"${i || stack ? '' : ' class="go"'}>${o}</button>`).join('')}</div>`;
const stageHtml = (label) => `<canvas id="arena" width="${AW}" height="${AH}" role="img" aria-label="${label}"></canvas>`;
async function say(who, text, options = [L.next]) { const [name, job] = L.people[who] ?? who; return Number(await show(`${face(name, job)}<p class="text">${text}</p>${pick(options, options.length > 1)}`)); }
const hurt = (n = 1) => { S.trust -= n; beep(...OUCH); };

function quest() {
  busyNow = false; save(); hud(); panel.hidden = false; panel.className = 'quest';
  panel.innerHTML = `<p>${L.quests[S.done]}</p><button type="button" class="go" id="walk">${S.done < 6 ? L.walk : L.results}</button><p class="hint">${L.explore}</p>`;
  panel.onclick = (e) => { if (e.target.id !== 'walk') return; if (S.done > 5) return ending(); const p = PEOPLE.find((q) => q.stop === S.done); goTo(p.x, p.y); };
}
function goTo(x, y) {
  const way = route(hero.x, hero.y, x, y); if (!way) return;
  hero.walk = [...(hero.walk.length ? [hero.walk[0]] : []), ...(hero.walk.length ? route(...hero.walk[0], x, y) ?? [] : way)];
  hero.then = () => meet(x, y);
}
async function meet(x, y) {
  const p = personAt(x, y), c = chestAt(x, y); if (busyNow || (!p && !c)) return;
  hero.face = x > hero.x ? 'right' : x < hero.x ? 'left' : y < hero.y ? 'up' : 'down'; busyNow = true; held.clear();
  if (c) {
    const first = !S.found.includes(c.id); if (first) { S.found.push(c.id); S.trust += 2; beep(...WIN.slice(0, 2)); }
    await show(`${face(L.note, L.of(S.found.length, 3))}<p class="text">${L.chests[c.id]}</p>${first ? `<p class="note good">${L.noteGain}</p>` : ''}${pick([L.close])}`);
  } else if (p.stop === undefined) await say(p.id, L.people[p.id][S.done > 5 ? 3 : 2], [L.goodToKnow]);
  else if (p.stop < S.done) await say(p.id, L.after[p.id], [L.moveOn]);
  else if (p.stop > S.done) await say(p.id, L.early, [L.allRight]);
  else { await STOPS[p.stop](p.id); return finish(); }
  quest();
}
async function finish() {
  S.done++; S.level++; S.trust = maxTrust(); beep(...WIN); if (S.done < 6) openBarrier(S.done - 1); save(); hud();
  if (S.done < 6) { await show(`${face(L.gold)}<p class="text">${L.learned[S.done - 1]} ${L.levelUp(S.level)}</p>${pick([L.walkOn])}`); return quest(); }
  if (!calm) { panel.hidden = true; await new Promise((r) => setTimeout(r, 4200)); } // the gold reaches the harbor, and the ship sails
  ending();
}

// ---- fights
async function fight(foe, hp, weak, skills) {
  const F = L.fight, M = F[foe], full = hp; let log = M.intro, hit = -999, brace = false, known = false; floats = [];
  arena = (t) => { const c = $('arena')?.getContext('2d'); if (!c) return; stage(c, t, '#3d3352', '#171022'); big(c, 28, 44, LOOKS[S.role], t); const shake = t - hit < 250 && !calm ? Math.sin(t / 15) * 3 : 0; FOES[foe](c, 150 + shake, 22, t); drawFloats(c, t); };
  while (hp > 0) {
    const move = await show(`${stageHtml(F.facing(M.name))}<div class="foes"><h2 class="who">${M.name}</h2><span class="stat">${L.strength} <span class="bar"><i style="width:${hp / full * 100}%;background:var(--bad)"></i></span> <b>${hp}/${full}</b></span></div><p class="text">${log}</p><div class="choices">${skills.map((s) => `<button type="button" data-pick="${s}">${L.skills[s][0]}<br><span class="hint">${known && s === weak ? F.fears : L.skills[s][1]}</span></button>`).join('')}</div>`);
    let heal = 0; const before = hp;
    if (move === 'fix') { hp -= 2; heal = 2; log = F.fixed(M.taunt); }
    else if (move === 'observe') { brace = known = true; log = M.reveal; if (S.role === 'operator') { S.trust += 2; pop('+2', 34, 36, '#3ee0a6'); log += ` ${L.trust} +2.`; } }
    else { const d = (move === weak ? 4 : 1) + (move === 'blueprint' && S.role === 'engineer' ? 1 : 0); hp -= d; log = move === weak ? F.strong(L.skills[move][0], d) : F.weak(L.skills[move][0], d); }
    if (hp < before) { hit = performance.now(); pop(`-${before - hp}`, 164, 18, '#ffffff'); }
    if (hp <= 0) break;
    hp = Math.min(full, hp + heal); const b = Math.max(brace ? 0 : 1, BITE[S.order.difficulty] - (brace ? 2 : 0)); brace = false; if (b) { hurt(b); pop(`-${b}`, 44, 36, '#f98a8a'); }
    log += ` ${M.bites} ${b ? minus(b) : F.calm}`;
    if (S.trust <= 0) { S.trust = maxTrust(); hp = full; log = F.again(M.reveal); }
  }
  arena = null; beep(...WIN); S.trust = maxTrust();
}

// ---- the six stops
const STOPS = [
  async (p) => {
    const M = L.village; await say(p, M.hello(team())); const a = await say(p, M.ask, M.options);
    if (a !== 2) await say(p, M.wrong[a], [M.options[2]]);
    S.met = true; await say(p, M.yes, [M.will]);
  },
  async (p) => {
    const M = L.forge; await say(p, M.hello); const on = new Set(); let warn = '';
    for (;;) {
      const wait = show(`${face(M.title, M.sub)}<p class="text">${M.text}</p><div class="rows">${M.fields.map((l, i) => `<label for="field-${i}"><input type="checkbox" id="field-${i}" data-field="${i}"${on.has(i) ? ' checked' : ''}>${l}</label>`).join('')}</div>${warn}${pick([M.go])}`);
      panel.onchange = (e) => { const i = Number(e.target.dataset.field); if (e.target.checked) on.add(i); else on.delete(i); }; await wait; panel.onchange = null;
      const bad = [...on].find((i) => i > 2), lack = [0, 1, 2].find((i) => !on.has(i)); if (bad === undefined && lack === undefined) break;
      hurt(); warn = `<p class="note bad">${M.crack} ${bad !== undefined ? M.bad[bad] : M.lacks(M.fields[lack])} ${minus(1)}</p>`;
    }
    await say(p, M.done, [L.faceIt]); await fight('server', 10, 'blueprint', ['fix', 'blueprint', 'observe']); await say(p, M.won);
  },
  async (p) => {
    const M = L.gate; await say(p, M.hello);
    for (;;) { const a = await say(p, M.ask, M.options(team())); if (a === 1) break; hurt(); await say(p, `${M.wrong[a]} ${minus(1)}`, [M.again]); }
    await say(p, M.done, [L.faceIt]); await fight('ghost', 12, 'access', ['fix', 'blueprint', 'access', 'observe']); await say(p, M.won);
  },
  async (p) => {
    const M = L.tower; await say(p, M.hello); let last = '', right = 0;
    for (const [i, order] of M.orders.entries()) {
      const why = order[4], ok = !why;
      const a = Number(await show(`${face(M.title, M.count(i + 1, M.orders.length))}<p class="text">${M.rules}</p>${last}<dl class="parcel">${M.labels.map((l, j) => `<dt>${l}</dt><dd>${order[j]}</dd>`).join('')}</dl>${pick(M.options, true)}`)) === 0;
      if (a === ok) { right++; last = `<p class="note good">${M.correct(why)}</p>`; beep(...WIN.slice(0, 2)); } else { hurt(); last = `<p class="note bad">${why || M.unfair} ${minus(1)}</p>`; }
    }
    await show(`${face(...L.people[p])}${last}<p class="text">${M.done(right)}</p>${pick([L.next])}`);
  },
  async (p) => {
    const M = L.vault, COST = [[15, 35, 90], [20, 40, 85], [0, 15, 45]], at = [0, 0, 0]; await say(p, M.hello); let warn = '';
    for (;;) {
      const cost = () => COST.reduce((s, r, i) => s + r[at[i]], 0);
      const html = () => `${face(M.title, M.sub)}<p class="text">${M.needs}</p>${M.rows.map(([l, ...o], i) => `<div class="pick"><b>${l}</b><div>${o.map(([n, d], j) => `<button type="button" data-row="${i}" data-col="${j}" aria-pressed="${at[i] === j}">${n}<small>${COST[i][j]} ${M.coins}</small><small>${d}</small></button>`).join('')}</div></div>`).join('')}<p class="note${cost() > 100 ? ' bad' : ''}">${M.total(cost())}</p>${warn}${pick([M.go])}`;
      await new Promise((done) => { const again = (r, c) => { show(html(), { focus: r === undefined }).then(done); const old = panel.onclick; panel.onclick = (e) => { const b = e.target.closest('[data-row]'); if (b) { at[b.dataset.row] = Number(b.dataset.col); warn = ''; again(b.dataset.row, b.dataset.col); } else old(e); }; if (r !== undefined) panel.querySelector(`[data-row="${r}"][data-col="${c}"]`).focus(); }; again(); });
      const wrong = cost() > 100 ? 0 : at[0] < 1 ? 1 : at[1] < 1 ? 2 : at[2] < 1 ? 3 : -1; if (wrong < 0) break;
      hurt(); warn = `<p class="note bad">${M.wrong[wrong]} ${minus(1)}</p>`;
    }
    await say(p, M.done);
  },
  async (p) => {
    const M = L.harbor; S.cloud = await say(p, M.hello(team()), M.options); await say(p, M.same(L.clouds[S.cloud])); await say(p, M.dragon, [M.defend]);
    await dragon(); await say([L.dragon.controller, L.dragon.companion], M.stay, [M.home]);
  },
];

async function dragon() {
  const M = L.dragon; let broken = new Set(), shield = -1, next = [0], round = 1, hp = 3, hit = -999, helper = false, log = M.intro; floats = [];
  const strike = () => { next.forEach((i) => { if (i !== shield) broken.add(i); }); shield = -1; next = [0, 1, 2].map((i) => (i + round) % 3).slice(0, BITE[S.order.difficulty]); };
  arena = (t) => {
    const c = $('arena')?.getContext('2d'); if (!c) return; stage(c, t, '#2f4a7a', '#120c22'); big(c, 6, 46, LOOKS[S.role], t); if (helper) golem(c, 38, 50, t);
    M.things.forEach((_, i) => { const x = 72 + i * 21, y = 70 - (i % 2) * 9; rect(c, x, y, 17, 15, '#a8713b'); rect(c, x, y + 6, 17, 2, '#7a4a2c'); rect(c, x + 5, y - 6, 7, 6, broken.has(i) ? '#f98a8a' : '#3ee0a6'); });
    FOES.dragon(c, 146 + (t - hit < 300 && !calm ? Math.sin(t / 15) * 3 : 0), 24, t); drawFloats(c, t);
  };
  strike();
  while (hp > 0) {
    if (round === 4 && !helper) { helper = true; beep(330, 392, 494, 659); await show(`${stageHtml(M.golem)}${face(M.controller, M.golem)}<p class="text">${M.offer}</p>${pick([M.give])}`); log = M.reads; }
    const rows = M.things.map(([n, want, now], i) => `<tr><td>${n}</td><td>${want}</td><td style="color:var(--${broken.has(i) ? 'bad' : 'good'})">${broken.has(i) ? now : want}</td></tr>`).join('');
    const acts = M.repair.map((r, i) => (broken.has(i) ? `<button type="button" data-pick="${i}">${r}</button>` : '')).join('');
    const a = await show(`${stageHtml(M.label)}<div class="foes"><h2 class="who">${M.name}</h2><span class="stat">${L.strength} <span class="bar"><i style="width:${hp / 3 * 100}%;background:var(--bad)"></i></span> <b>${hp}/3</b></span></div><p class="text">${log}</p><div class="scroll"><table><tr>${M.head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows}</table></div><div class="choices" style="margin-top:.8rem">${helper ? `<button type="button" class="go" data-pick="auto">${M.auto}</button>` : ''}${acts}<button type="button" data-pick="look">${M.look[0]}<br><span class="hint">${M.look[1]}</span></button></div>`);
    if (a === 'auto') { broken.clear(); hp--; hit = performance.now(); pop('-1', 168, 18, '#ffffff'); beep(...WIN.slice(0, 3)); if (hp <= 0) break; log = hp === 2 ? M.auto2 : M.auto1; broken.add(next[0]); round++; continue; }
    if (a === 'look') { shield = next[0]; log = M.guard[shield]; if (S.role === 'operator') { S.trust += 2; pop('+2', 12, 38, '#3ee0a6'); } } else { broken.delete(Number(a)); log = M.repaired[a]; }
    strike(); round++;
    const loss = Math.min(broken.size * (S.order.difficulty === 'hard' ? 2 : 1), S.trust - 1); if (loss > 0) { hurt(loss); pop(`-${loss}`, 22, 38, '#f98a8a'); }
    log += ` ${broken.size ? `${M.loss(broken.size)}${loss > 0 ? ` ${minus(loss)}` : ''}` : M.fine}`;
  }
  beep(...WIN); arena = (t) => { const c = $('arena')?.getContext('2d'); if (c) { kitten(c, t); big(c, 6, 46, LOOKS[S.role], t); golem(c, 38, 50, t); } };
  await show(`${stageHtml(M.wonTitle)}${face(M.wonTitle)}<p class="text">${M.won}</p>${pick([M.shop])}`); arena = null;
}

// ---- title and ending
const sheet = $('sheet');
const place = (x, y) => Object.assign(hero, { x, y, px: x * T, py: y * T, walk: [], then: null, face: 'down' });
/** Puts the hero back on the road, with every finished stop open. */
function enter() {
  for (const b of BARRIERS) for (const [x, y] of road) if (x === b) solid[x + y * W] = 1;
  for (let i = 0; i < Math.min(5, S.done); i++) openBarrier(i);
  if (S.done) { const i = road.findIndex(([x]) => x === BARRIERS[Math.min(4, S.done - 1)]) + 1; place(...road[i]); gold = i; } else { place(6, 11); gold = 0; }
  sail = 0; S.playing = true; sheet.hidden = true; quest(); $('walk').focus({ preventScroll: true });
}
/** The order as it is in the cluster, with a switch for the language. */
const receipt = () => `<pre><code>kind: GoldenPath</code>\n<i>metadata:</i>\n<i>  name:</i> ${esc(ORDER.composition || ORDER.name)}\n<i>  namespace:</i> ${esc(ORDER.namespace)}\n<i>spec:</i>\n<i>  team:</i> ${esc(ORDER.team)}\n<i>  difficulty:</i> ${esc(ORDER.difficulty)}\n<i>  pathColor:</i> ${esc(ORDER.pathColor)}<span class="swatch"></span></pre><p class="hint">${L.change}</p><button type="button" id="switch">${TEXT[S.order.language === 'en' ? 'it' : 'en'].name}</button>`;
function title() {
  const old = load(), going = old?.playing && old.done < 6; hud(); panel.hidden = true; sheet.hidden = false; const O = S.order;
  const options = (list, now) => list.map(([k, n]) => `<option value="${k}"${k === now ? ' selected' : ''}>${n}</option>`).join('');
  sheet.innerHTML = `<div class="card">${LOGO}<div><h1>${L.title}</h1><p class="lead">${L.lead}</p></div>
  <div class="two"><section><h2>${L.who}</h2><div class="classes">${Object.entries(L.roles).map(([k, [n, d]]) => `<button type="button" data-role="${k}" aria-pressed="${S.role === k}">${n}<small>${d}</small></button>`).join('')}</div></section>
  <section><h2>${L.ordered}</h2><div class="order">${ORDER ? receipt() : `<code>kind: GoldenPath</code><div><label for="order-language">language</label><select id="order-language">${options(Object.entries(TEXT).map(([k, t]) => [k, t.name]), O.language)}</select></div><div><label for="team">team</label><input id="team" maxlength="24" value="${esc(O.team)}"></div><div><label for="difficulty">difficulty</label><select id="difficulty">${options(Object.entries(L.difficulties), O.difficulty)}</select></div><div><label for="color">pathColor</label><input id="color" type="color" value="${O.color}"></div>`}</div></section></div>
  <div class="choices">${going ? `<button type="button" class="go" id="resume">${L.resume}</button>` : ''}<button type="button"${going ? '' : ' class="go"'} id="start">${L.start}</button><p class="hint aside">${L.length}</p></div></div>`;
  sheet.onclick = (e) => {
    const r = e.target.closest('[data-role]'); if (r) { S.role = r.dataset.role; sheet.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-pressed', b === r)); }
    if (e.target.id === 'start') { S = { ...structuredClone(FRESH), order: S.order, role: S.role, level: S.role === 'developer' ? 2 : 1 }; S.trust = maxTrust(); lights.fill(0); beep(...WIN); enter(); }
    if (e.target.id === 'switch') { language(S.order.language === 'en' ? 'it' : 'en'); title(); $('switch').focus(); }
    if (e.target.id === 'resume') { S = { ...structuredClone(FRESH), ...old, order: ordered({ ...old.order, language: S.order.language }) }; enter(); }
  };
  sheet.oninput = (e) => {
    if (e.target.id === 'order-language') { language(e.target.value); title(); $('order-language').focus(); }
    else if (['team', 'difficulty', 'color'].includes(e.target.id)) { S.order[e.target.id] = e.target.value; hud(); }
  };
}
function ending() {
  const M = L.end; busyNow = true; panel.hidden = true; sheet.hidden = false; hud();
  sheet.innerHTML = `<div class="card">${LOGO}<div><h1>${M.title}</h1><p class="lead">${M.lead(team(), L.clouds[S.cloud], Math.max(1, Math.round(S.played / 60000)), S.level, S.found.length)}</p></div>
  <section><h2>${M.table}</h2><div class="scroll"><table><tr>${M.head.map((h) => `<th>${h}</th>`).join('')}</tr>${M.rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div></section>
  <div class="note">${ORDER ? `${M.here}<div class="command"><code>kubectl delete deployment ${esc(ORDER.name)} --namespace ${esc(ORDER.namespace)}</code></div>` : M.real}</div><div class="choices"><button type="button" class="go" id="roam">${M.roam}</button><button type="button" id="again">${M.again}</button></div></div>`;
  sheet.scrollTop = 0; $('roam').focus({ preventScroll: true });
  sheet.onclick = (e) => { if (e.target.id === 'roam') { sheet.hidden = true; quest(); } if (e.target.id === 'again') { S.playing = false; busyNow = false; save(); title(); } };
}

// ---- input
addEventListener('keydown', (e) => {
  if (!S.playing || busyNow || /INPUT|SELECT/.test(e.target.tagName)) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k in STEPS) { e.preventDefault(); held.add(k); if (hero.then) { hero.then = null; hero.walk.length = Math.min(1, hero.walk.length); } if (document.activeElement?.id === 'walk') world.focus({ preventScroll: true }); }
  else if ((k === 'Enter' || k === ' ' || k === 'e') && e.target.tagName !== 'BUTTON') { const [a, b] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[hero.face]; const near = [[a, b], [0, -1], [0, 1], [-1, 0], [1, 0]].map(([p, q]) => [hero.x + p, hero.y + q]).find(([p, q]) => personAt(p, q) || chestAt(p, q)); if (near) { e.preventDefault(); meet(...near); } }
});
addEventListener('keyup', (e) => held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => held.clear());
world.addEventListener('click', (e) => { if (!S.playing || busyNow) return; const r = world.getBoundingClientRect(); const x = ((e.clientX - r.left) / r.width * view.w + view.x) / T | 0, y = ((e.clientY - r.top) / r.height * view.h + view.y) / T | 0; const p = [[x, y], [x, y + 1]].find(([a, b]) => personAt(a, b) || chestAt(a, b)); goTo(...(p ?? [x, y])); });
$('sound').onclick = () => { if (audio) { clearInterval(tune); audio.close(); audio = null; } else { try { audio = new AudioContext(); } catch { return; } tune = play(); } $('sound').setAttribute('aria-pressed', !!audio); hud(); };
$('language').onclick = () => { if (busyNow) return; language(S.order.language === 'en' ? 'it' : 'en'); quest(); };
addEventListener('resize', resize);

// A new version of the page keeps the journey: the player returns to the road before the current stop.
function boot(kept) {
  resize(); const old = kept?.S ?? null;
  if (old) S = { ...structuredClone(FRESH), ...old, order: ordered({ ...FRESH.order, ...old.order }) }; else { const saved = load(); if (saved) { S.order = ordered({ ...S.order, ...saved.order }); S.role = saved.role ?? S.role; } }
  if (!(S.order.language in TEXT)) S.order.language = 'en'; language(S.order.language);
  if (S.playing && old) { enter(); if (S.done > 5) ending(); } else title();
  requestAnimationFrame(draw);
}
window.claude?.hot?.snapshot(() => ({ S }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
