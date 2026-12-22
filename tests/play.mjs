// A robot plays the whole game from a rendered chart: node tests/play.mjs <folder with the site> <folder for pictures>
// It plays every class, difficulty and language, on desktop and phone, with wrong answers too. It reloads the page
// halfway, switches the language, and looks for sentences in the wrong language.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const [site, out] = process.argv.slice(2).map((d) => path.resolve(d)); const order = { name: 'my-game-x1y2z3', namespace: 'demo-system', composition: 'my-game', language: 'auto', team: 'Team <b>Robot</b>', difficulty: 'normal', pathColor: '#3ec6ff' };
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0;
const RUNS = [['engineer', 'normal', 1440, 900, false, 'it-IT', 'it'], ['developer', 'easy', 390, 844, true, 'it-IT', 'it'], ['operator', 'hard', 1024, 700, true, 'en-US', 'en'], ['engineer', 'hard', 390, 700, false, 'de-DE', 'en']];
for (const [n, [role, diff, w, h, clumsy, locale, want]] of RUNS.entries()) {
  const name = `${want}-${role}-${diff}-${w}`; const c = await b.newContext({ viewport: { width: w, height: h }, locale, reducedMotion: n === 1 ? 'reduce' : 'no-preference' }); const p = await c.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 200)));
  const shot = (k) => p.screenshot({ path: `${out}/${name}-${k}.png` }); const t0 = Date.now(), url = pathToFileURL(path.join(site, 'index.html')).href;
  await p.route('**/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: n === 3 ? '' : `window.GOLDEN_PATH = ${JSON.stringify({ ...order, difficulty: diff })};` })); // the last run plays without an order
  const outside = []; p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) outside.push(r.url()); });
  await p.goto(url); await p.waitForTimeout(1300); const lang = await p.evaluate(() => document.documentElement.lang); if (lang !== want) errs.push(`language ${lang}`); await shot('0title');
  await p.click(`[data-role=${role}]`); if (n === 3) await p.selectOption('#difficulty', diff); else { const r = await p.evaluate(() => [document.querySelector('.order').innerText, S.order.difficulty, S.order.color, document.querySelectorAll('.order b').length]); if (!r[0].includes('my-game') || !r[0].includes('Team <b>Robot</b>') || r[1] !== diff || r[2] !== '#3ec6ff' || r[3]) errs.push('order not shown: ' + JSON.stringify(r)); } await p.click('#start'); await p.waitForTimeout(500); if (n === 0) { await p.click('#sound'); } await shot('1village'); { const hh = await p.evaluate(() => document.getElementById('hud').offsetHeight); if (hh > 90) errs.push('top bar ' + hh + ' px'); }
  // The other language's sentences must never appear.
  const foreign = () => p.evaluate((o) => { const all = []; const walk = (v) => { if (typeof v === 'string') { if (v.length > 14) all.push(v.replace(/<[^>]+>/g, '')); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(TEXT[o]); const mine = JSON.stringify(TEXT[o === 'en' ? 'it' : 'en']); const text = document.getElementById('game').innerText; return all.filter((s) => text.includes(s) && !mine.includes(s)).slice(0, 2); }, want === 'en' ? 'it' : 'en');
  const seen = {}, tried = {}; let turns = 0, last = '', same = 0, low = 99, reloaded = false, switched = false;
  for (; turns < 500; turns++) {
    const s = await p.evaluate(() => { const q = document.getElementById('console'); return { done: S.done, stop: !document.getElementById('sheet').hidden || (S.done > 5 && q.hidden), quest: q.className === 'quest', idle: !hero.walk.length && !hero.then, who: q.querySelector('.who')?.textContent ?? '', text: q.innerText, picks: [...q.querySelectorAll('[data-pick]')].map((x) => x.dataset.pick), kind: q.querySelector('#field-0') ? 'forge' : q.querySelector('[data-row]') ? 'vault' : q.querySelector('.parcel') ? 'tower' : q.querySelector('[data-pick=fix]') ? 'fight' : q.querySelector('[data-pick=look]') ? 'dragon' : 'talk', ok: q.querySelector('.parcel') ? L.tower.orders.find((o) => o[0] === q.querySelector('.parcel dd').textContent)[4] === '' : null, trust: S.trust, foe: q.querySelector('[data-pick=access]') ? 'access' : 'blueprint' }; });
    if (s.stop) break; low = Math.min(low, s.trust); same = s.text === last ? same + 1 : 0; last = s.text; if (same > 80) { errs.push('stuck: ' + s.text.slice(0, 160)); break; }
    if (s.quest) {
      if (s.done === 3 && !reloaded) { reloaded = true; await p.reload(); await p.waitForTimeout(900); if (!await p.locator('#resume').count()) { errs.push('no resume'); break; } await shot('5resume'); await p.click('#resume'); await p.waitForTimeout(500); const d = await p.evaluate(() => S.done); if (d !== 3) errs.push('resumed at ' + d); continue; }
      if (s.done === 4 && !switched) { switched = true; await p.click('#language'); const l = await p.evaluate(() => document.documentElement.lang + '|' + document.querySelector('#console p').textContent); if (l.startsWith(want)) errs.push('no switch ' + l); await p.click('#language'); continue; }
      if (s.done === 1 && !tried.chest) { tried.chest = 1; await p.evaluate(() => goTo(31, 14)); await p.waitForFunction(() => S.found.length, null, { timeout: 15000 }).catch(() => errs.push('chest')); continue; }
      if (s.idle) await p.click('#walk'); await p.waitForTimeout(220); continue;
    }
    const tag = `${s.done}${s.kind}${s.picks.length}`, err1 = clumsy && !tried[tag]; tried[tag] = 1; const pick = (i) => p.click(`#console [data-pick="${i}"]`);
    if (!seen[tag]) { seen[tag] = 1; await p.waitForTimeout(120); await shot(`2-${String(Object.keys(seen).length).padStart(2, '0')}-${tag}`); const o = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.getElementById('console').scrollWidth - document.getElementById('console').clientWidth]); if (o[0] > 0 || o[1] > 1) errs.push(`overflow ${o} at ${tag}`); }
    const f = await foreign(); if (f.length) errs.push(`foreign at ${tag}: ${f[0].slice(0, 60)}`);
    if (s.kind === 'forge') { for (let i = 0; i < 6; i++) { const on = err1 ? i > 1 : i < 3; if (await p.isChecked(`#field-${i}`) !== on) await p.click(`#field-${i}`); } await pick(0); }
    else if (s.kind === 'vault') { const at = err1 ? [2, 2, 0] : [1, 1, 1]; for (let i = 0; i < 3; i++) await p.click(`[data-row="${i}"][data-col="${at[i]}"]`); await pick(0); }
    else if (s.kind === 'tower') await pick(s.ok === !err1 ? 0 : 1); else if (s.kind === 'fight') { await pick(err1 ? 'fix' : s.foe); if (!seen['hit' + tag]) { seen['hit' + tag] = 1; await p.waitForTimeout(260); await shot('3-hit-' + tag); } }
    else if (s.kind === 'dragon') await pick(s.picks[0]); else if (s.picks.length === 3) await pick(s.done === 0 ? (err1 ? 0 : 2) : s.done === 2 ? (err1 ? 0 : 1) : n % 3); else await pick(s.picks[0]);
    await p.waitForTimeout(50);
  }
  await p.waitForTimeout(n === 1 ? 200 : 2600); await shot('8gold'); await p.waitForSelector('#again', { timeout: 9000 }).catch(() => errs.push('no ending')); await p.waitForTimeout(300); await shot('9end'); const f = await foreign(); if (f.length) errs.push('foreign at the end: ' + f[0]);
  const end = await p.evaluate(() => document.querySelector('#sheet .lead')?.textContent); if (n !== 3 && !(await p.evaluate(() => document.querySelector('.command')?.textContent ?? '')).includes('kubectl delete deployment my-game-x1y2z3 --namespace demo-system')) errs.push('no command at the end'); const fonts = await p.evaluate(() => ['Pixelify Sans', 'JetBrains Mono'].filter((f) => ![...document.fonts].some((x) => x.family.includes(f) && x.status === 'loaded'))); if (fonts.length) errs.push('fonts not loaded: ' + fonts); if (outside.length) errs.push('loads from outside: ' + outside[0]); await p.click('#roam'); await p.evaluate(() => goTo(83, 8)); await p.waitForTimeout(2500); await shot('9roam'); const roam = await p.evaluate(() => document.querySelector('#console .text')?.textContent);
  if (!roam) errs.push('no talk while roaming'); if (errs.length) bad++; console.log(name, '|', end, '| turns', turns, '| lowest', low, '|', Math.round((Date.now() - t0) / 1000) + 's | roam:', roam, '| errors', JSON.stringify(errs)); await c.close();
}
await b.close(); console.log(bad ? `${bad} RUNS FAILED` : 'ALL RUNS OK'); process.exitCode = bad ? 1 : 0;
