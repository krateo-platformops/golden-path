// A robot plays the served game: node tests/play.mjs <url> <folder for pictures>
// Four full games: keyboard only, touch on a phone, a small laptop with a black path, and a phone on its side.
// Then single attacks: double presses, held keys, damaged saves, a changed order, browser shortcuts.
import path from 'node:path';
import { chromium } from 'playwright';
const [url, folder] = process.argv.slice(2), out = path.resolve(folder), browser = await chromium.launch(), failed = [];
const ORDER = { name: 'my-game-x1y2z3', namespace: 'demo-system', deployment: 'my-game-x1y2z3', composition: 'my-game', language: 'auto', team: 'Team <b>Robot</b>', difficulty: 'normal', company: 'Räder & <i>Co</i>', product: 'bicycles', time: 'evening', pet: 'cat', pathColor: '#3ec6ff', finalMessage: '' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Opens the game. `order`: undefined keeps the config.js that the chart serves, null removes it, an object replaces parts of it. */
async function open({ order, save, ...options }) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options }), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(`crash: ${String(e).slice(0, 200)}`)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) errors.push(`loads from outside: ${r.url()}`); });
  if (order !== undefined) await page.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: order ? `window.GOLDEN_PATH = ${JSON.stringify({ ...ORDER, ...order })};` : '' }));
  if (save !== undefined) await page.addInitScript(([k, v]) => { if (!sessionStorage.seeded) { localStorage.setItem(k, v); sessionStorage.seeded = 1; } }, [`golden-path-2${order === null ? '' : `/${ORDER.namespace}/${ORDER.name}`}`, typeof save === 'string' ? save : JSON.stringify(save)]);
  await page.goto(url); await page.waitForFunction(() => document.querySelector('#start')); await page.evaluate(() => document.fonts.ready);
  return { page, context, errors };
}

/** What a person would notice about the panel: buttons out of sight, text cut off sideways, the focus in the wrong place, unreadable colors. */
const inspect = () => {
  const problems = [], q = document.getElementById('sheet').hidden ? document.getElementById('console') : document.getElementById('sheet'), box = q.getBoundingClientRect();
  if (document.documentElement.scrollWidth > innerWidth) problems.push('the page scrolls sideways'); if (q.scrollWidth > q.clientWidth + 1) problems.push('the panel scrolls sideways');
  if (box.top < -1 || box.bottom > innerHeight + 1) problems.push(`the panel leaves the window (${Math.round(box.top)} to ${Math.round(box.bottom)})`);
  const picks = [...q.querySelectorAll('[data-pick]:not(:disabled), #walk, #start')], seen = picks.filter((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && b.contains(e); });
  if (!seen.length) problems.push('no button is in sight'); if (seen.length < picks.length && innerHeight > 500) problems.push(`${picks.length - seen.length} of ${picks.length} buttons are out of sight`);
  for (const b of picks) if (b.getBoundingClientRect().height < 43.5) problems.push(`"${b.innerText.slice(0, 20)}" is too low to tap`);
  const next = q.querySelector('.next'); if (next) { const r = next.getBoundingClientRect(), e = document.elementFromPoint(r.left + 20, r.top + r.height / 2); if (!e || !next.contains(e)) problems.push('the opponent\'s next move is out of sight'); }
  if (!q.contains(document.activeElement)) problems.push(`the focus is on ${document.activeElement?.id || document.activeElement?.tagName}`);
  const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number), hex = (c) => `#${rgb(c).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  for (const e of q.querySelectorAll('button, .who, h1, h2, .hint, p, td, dt, dd, label')) { if (!e.innerText?.trim() || e.disabled || e.closest(':disabled')) continue; let b = e; while (b && /rgba\(.*, 0\)|transparent/.test(getComputedStyle(b).backgroundColor)) b = b.parentElement; const r = contrast(hex(getComputedStyle(e).color), hex(getComputedStyle(b ?? document.body).backgroundColor)); if (r < 4.5) problems.push(`contrast ${r.toFixed(1)} for "${e.innerText.slice(0, 20)}"`); }
  return [...new Set(problems)];
};
const foreign = (own) => { const all = [], other = own === 'en' ? 'it' : 'en'; (function walk(v) { if (typeof v === 'string') { if (v.length > 14) all.push(v.replace(/<[^>]+>/g, '')); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); })(TEXT[other]); const mine = JSON.stringify(TEXT[own]).replace(/<[^>]+>/g, ''), text = document.getElementById('game').innerText; return all.find((s) => text.includes(s) && !mine.includes(s)); };

async function game(name, { role, how, clumsy, want, resumeAt, ...options }) {
  const { page, context, errors } = await open(options), t0 = Date.now(), shot = (k) => page.screenshot({ path: `${out}/${name}-${k}.png` });
  const note = (list, where) => list.forEach((p) => errors.push(`${where}: ${p}`)), press = async (selector) => { if (how === 'touch') await page.tap(selector); else if (how === 'mouse') await page.click(selector); else { await page.focus(selector); await page.keyboard.press('Enter'); } };
  const lang = await page.evaluate(() => document.documentElement.lang); if (lang !== want) errors.push(`starts in ${lang}, not ${want}`);
  await shot('00-title'); note(await page.evaluate(inspect), 'title'); await press(`[data-role=${role}]`); await press('#start'); await wait(400); await shot('01-village');
  const seen = new Set(), tried = new Set(); let turns = 0, same = 0, last = '', resumed = false, low = 99;
  const answer = async (id) => { await wait(270); const sel = `#console [data-pick="${id}"]`; if (how === 'keyboard') { const n = await page.evaluate((s) => [...document.querySelectorAll('#console .choices [data-pick]')].indexOf(document.querySelector(s)), sel); const only = await page.evaluate((s) => document.activeElement === document.querySelector(s), sel); await page.keyboard.press(only ? 'Enter' : String(n + 1)); } else await press(sel); };
  for (; turns < 400; turns++) {
    const s = await page.evaluate(() => { const q = document.getElementById('console'), d = q.querySelector('.choices')?.dataset ?? {}; return { over: !document.getElementById('sheet').hidden || (S.done > 5 && q.hidden), done: S.done, quest: q.className === 'quest', idle: !hero.walk.length && !hero.then, text: q.innerText, trust: S.trust, picks: [...q.querySelectorAll('[data-pick]:not(:disabled)')].map((b) => b.dataset.pick), next: d.next, focus: d.focus, ok: q.querySelector('.parcel')?.dataset.ok, forge: !!q.querySelector('[data-field]'), vault: !!q.querySelector('[data-row]'), good: [...q.querySelectorAll('[data-pick]')].find((b) => [L.village.options[0], L.gate.options(team())[1]].includes(b.innerText))?.dataset.pick }; });
    if (s.over) break; low = Math.min(low, s.trust); same = s.text === last ? same + 1 : 0; last = s.text; if (same > 70) { errors.push(`stuck at: ${s.text.slice(0, 120)}`); break; }
    if (s.quest) {
      if (s.done === resumeAt && !resumed) { resumed = true; await page.reload(); await page.waitForSelector('#resume'); await shot('05-resume'); note(await page.evaluate(inspect), 'resume'); await press('#resume'); await wait(300); if (await page.evaluate(() => S.done) !== resumeAt) errors.push('did not resume where it stopped'); continue; }
      if (s.done === 1 && !tried.has('note')) { tried.add('note'); await page.evaluate(() => goTo(CHESTS[0].x, CHESTS[0].y)); await page.waitForFunction(() => S.found.length, null, { timeout: 15000 }).catch(() => errors.push('the field note was not found')); continue; }
      if (s.idle && !tried.has(`quest${s.done}`)) { tried.add(`quest${s.done}`); note(await page.evaluate(inspect), `quest ${s.done}`); }
      if (s.idle) { await wait(270); if (how === 'keyboard') await page.keyboard.press('Enter'); else await press('#walk'); } await wait(200); continue;
    }
    const kind = s.forge ? 'forge' : s.vault ? 'vault' : s.ok ? 'tower' : s.next ? 'fight' : s.picks.includes('look') || s.picks.includes('auto') ? 'dragon' : s.good ? 'question' : s.picks.length > 1 ? 'harbor' : 'talk', tag = `${s.done}-${kind}-${s.picks.length}`, wrong = clumsy && s.picks.length > 1 - (kind === 'forge' || kind === 'vault') && !tried.has(tag); tried.add(tag);
    if (!seen.has(tag)) { seen.add(tag); await shot(`2${String(seen.size).padStart(2, '0')}-${tag}`); note(await page.evaluate(inspect), tag); }
    const f = await page.evaluate(foreign, want); if (f) errors.push(`${tag}: wrong language: ${f.slice(0, 60)}`);
    if (kind === 'forge') { for (let i = 0; i < 6; i++) if (await page.isChecked(`#field-${i}`) !== (wrong ? i > 1 : i < 3)) { if (how === 'keyboard') { await page.focus(`#field-${i}`); await page.keyboard.press('Space'); } else await page.locator(`label[for=field-${i}]`)[how === 'touch' ? 'tap' : 'click'](); } await answer(0); }
    else if (kind === 'vault') { for (const [i, j] of (wrong ? [2, 2, 0] : clumsy ? [1, 1, 1] : [1, 1, 2]).entries()) await press(`[data-row="${i}"][data-col="${j}"]`); await answer(0); }
    else if (kind === 'tower') await answer((s.ok === 'true') === !wrong ? 0 : 1);
    else if (kind === 'fight') await answer(wrong ? 'fix' : s.next !== 'hit' ? 'observe' : await page.evaluate((n) => (n > 1 ? 'access' : 'blueprint'), s.done));
    else if (kind === 'question') await answer(wrong ? s.picks.find((p) => p !== s.good) : s.good); else await answer(s.picks[0]);
    await wait(30);
  }
  await wait(2600); await shot('80-gold'); await page.waitForSelector('#again', { timeout: 9000 }).catch(() => errors.push('no ending')); await shot('90-end');
  if (await page.locator('#again').count()) {
    const end = await page.evaluate(() => ({ text: document.querySelector('.card').innerText, command: document.querySelector('.command')?.textContent, order: !!ORDER, name: CONFIG?.deployment })); if (end.order !== !!end.command || (end.order && !end.command.includes(`kubectl delete deployment ${end.name} `))) errors.push(`command at the end: ${end.command}`);
    // The ending says "reload": it must survive that.
    await page.reload(); await page.waitForSelector('#resume'); await press('#resume'); await page.waitForSelector('#roam', { timeout: 3000 }).catch(() => errors.push('the ending is lost after a reload')); await press('#roam'); await wait(400); await page.evaluate(() => { const p = PEOPLE.find((o) => o.id === 'bo'); goTo(p.x, p.y); }); await page.waitForFunction(() => document.querySelector('#console .who'), null, { timeout: 30000 }).catch(() => errors.push('nobody talks after the ending')); await shot('95-walk');
    console.log(name, `${turns} turns, ${Math.round((Date.now() - t0) / 1000)} s, lowest trust ${low}\n  ${end.text.split('\n').filter((l) => /\d/.test(l)).slice(0, 2).join('\n  ')}`);
  }
  if (errors.length) { failed.push(name); console.log(`${name} FAILED\n  ${[...new Set(errors)].join('\n  ')}`); } await context.close();
}

async function attack(name, options, run) { const o = await open({ order: {}, ...options }); let r; try { r = await run(o.page); } catch (e) { r = String(e).slice(0, 200); } if (r) o.errors.push(r); if (o.errors.length) { failed.push(name); console.log(`${name} FAILED\n  ${o.errors.join('\n  ')}`); } else console.log(`${name}: ok`); await o.context.close(); }

await game('keyboard-it', { role: 'engineer', how: 'keyboard', want: 'it', resumeAt: 3, locale: 'it-IT' }); // with the config.js that the chart serves
await game('phone-it', { role: 'developer', how: 'touch', clumsy: true, want: 'it', resumeAt: 4, order: { difficulty: 'easy', time: 'day', pet: 'dog', finalMessage: 'Domande? #platform <b>oggi</b>' }, locale: 'it-IT', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
await game('laptop-black-en', { role: 'operator', how: 'mouse', clumsy: true, want: 'en', resumeAt: 2, order: { difficulty: 'hard', pathColor: '#000000', pet: 'robot', company: 'A company name of 20', product: 'thirty characters of a product' }, locale: 'en-US', viewport: { width: 1280, height: 585 } });
await game('sideways-en', { role: 'engineer', how: 'touch', want: 'en', resumeAt: 5, order: null, locale: 'de-DE', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

const start = async (page) => { await page.click('#start'); await wait(300); }, frames = (page) => page.evaluate(async () => { const a = last; await new Promise((r) => setTimeout(r, 300)); return last > a; });
await attack('a double press answers once', {}, async (page) => { await start(page); await page.evaluate(() => { const p = PEOPLE[0]; goTo(p.x, p.y); }); await page.waitForSelector('.who'); await wait(300); const before = await page.innerText('#console'); await page.evaluate(() => { const b = [...document.querySelectorAll('[data-pick]')].find((x) => x.innerText === L.village.options[0]); b.click(); }); await wait(20); const next = await page.innerText('#console'); await page.keyboard.press('Enter'); await wait(60); if (next === before) return 'the first press did nothing'; if (await page.innerText('#console') !== next) return 'the second press skipped a panel'; });
await attack('a held Enter presses once', {}, async (page) => { await start(page); await page.keyboard.press('Enter'); await page.waitForSelector('.who'); await wait(300); await page.evaluate(() => [...document.querySelectorAll('[data-pick]')].find((x) => x.innerText === L.village.options[0]).click()); await wait(300); const text = await page.innerText('#console'); await page.keyboard.down('Enter'); for (let i = 0; i < 12; i++) { await page.keyboard.down('Enter'); await wait(60); } await page.keyboard.up('Enter'); const now = await page.evaluate(() => S.done); if (now > 1 || await page.innerText('#console') === text) return `after holding Enter: stop ${now}`; });
await attack('browser shortcuts stay with the browser', {}, async (page) => { await start(page); for (const k of ['Meta+KeyD', 'Control+KeyD', 'Alt+ArrowRight']) await page.keyboard.press(k); await wait(700); if (await page.evaluate(() => hero.x !== START[0])) return 'the hero walked away'; });
await attack('arrow keys walk, and a closed lift says so', {}, async (page) => { await start(page); await page.keyboard.down('ArrowRight'); await wait(500); await page.keyboard.up('ArrowRight'); await wait(200); if (await page.evaluate(() => hero.x < START[0] + 2)) return 'the hero did not walk'; await page.evaluate(() => goTo(FW + 12, 10)); if (!(await page.innerText('#hint')).includes('far yet')) return 'no word about the closed lift'; });
const good = { playing: true, asked: 'auto', order: { language: 'en', team: 'x', difficulty: 'easy', color: '#ffb52e' }, role: 'operator', done: 2, level: 3, trust: 9, found: ['c1'] };
for (const [what, save] of Object.entries({ 'not JSON': '{oops', null: 'null', 'a list': '[]', 'wrong role': { ...good, role: 'wizard' }, 'null fields': { ...good, found: null, order: null, level: null, trust: null }, 'odd language': { ...good, order: { ...good.order, language: 'constructor' } }, 'odd numbers': { ...good, done: 2.5, level: 'x', trust: -4, cloud: 9 }, 'far too much': { ...good, done: 99, level: 1e9, trust: 1e9 } })) await attack(`a damaged save: ${what}`, { save }, async (page) => { if (await page.locator('#resume').count()) { await page.click('#resume'); await wait(300); if (await page.locator('#roam').count()) await page.click('#roam'); } else await start(page); if (!await frames(page)) return 'the picture stands still'; if (/NaN|undefined|null/.test(await page.innerText('#game'))) return 'NaN or undefined on the screen'; });
await attack('a changed order reaches a saved game', { order: { language: 'it', difficulty: 'hard', pathColor: '#ff00aa' }, save: good }, async (page) => { const r = await page.evaluate(() => { document.getElementById('resume').click(); return [S.order.language, S.order.difficulty, S.order.color, S.done, document.documentElement.lang]; }); if (r.join() !== 'it,hard,#ff00aa,2,it') return r.join(); });
await attack('the language somebody picked stays', { save: { ...good, order: { ...good.order, language: 'it' } } }, async (page) => { const r = await page.evaluate(() => document.documentElement.lang); if (r !== 'it') return r; });
await attack('arrow keys ride the lift, and the pet comes along', { save: { ...good, done: 1, level: 2 } }, async (page) => { await page.click('#resume'); await wait(300); await page.evaluate(() => { document.activeElement.blur(); hero.x = hero.fx = LIFTS[0].down[0]; }); await page.keyboard.down('ArrowUp'); await page.waitForFunction(() => floorOf(hero.x) === 0 && !ride, null, { timeout: 8000 }).catch(() => {}); await page.keyboard.up('ArrowUp'); if (await page.evaluate(() => floorOf(hero.x) !== 0 || floorOf(pet.x) !== 0)) return 'still on the same floor'; });
await attack('personal settings are shown, as text', { order: { company: '<img src=x>', product: '<b>hats</b>', time: 'day', pet: 'none', finalMessage: 'See <a href=//evil.example>this</a>' }, save: { ...good, done: 6, level: 7, cloud: 1 } }, async (page) => { await page.click('#resume'); await page.waitForSelector('#roam'); const t = await page.innerText('.card'); if (!t.includes('<b>hats</b>') || !t.includes('See <a href=//evil.example>this</a>')) return `not shown: ${t.slice(0, 200)}`; if (await page.locator('.card a, .card img:not([src="logo.svg"])').count()) return 'a setting became markup'; });
await attack('a damaged order still starts', { order: { company: null, product: 7, time: 'noon', pet: 'lion', pathColor: 'red', difficulty: null, team: '', finalMessage: null } }, async (page) => { await start(page); if (!await frames(page)) return 'the picture stands still'; const r = await page.evaluate(() => [S.order.company, S.order.time, S.order.pet, S.order.color, S.order.team].join()); if (r !== 'Sunny Feet,evening,cat,#ffb52e,Team Aurora') return r; });
await attack('a team name is text', {}, async (page) => { if (await page.locator('.order b').count() || !(await page.innerText('.order')).includes('Team <b>Robot</b>')) return 'the name became markup'; });
await browser.close(); console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : '\nALL GAMES AND ATTACKS PASSED'); process.exitCode = failed.length ? 1 : 0;
