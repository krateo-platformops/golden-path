// Both languages must be complete: same keys, same bold, and every value a sentence receives must appear in it: node tests/text.mjs
import fs from 'node:fs';
const TEXT = new Function(`${fs.readFileSync(new URL('../chart/files/text.js', import.meta.url), 'utf8')}; return TEXT;`)();
const problems = [], tags = (s, t) => (s.match(new RegExp(`<${t}>`, 'g')) ?? []).length; let words = { en: 0, it: 0 };
const walk = (a, b, at) => {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) return problems.push(`${at}: different kinds`);
  if (typeof a === 'function') {
    if (a.length !== b.length) return problems.push(`${at}: different arguments`);
    for (const n of [1, 2, 5]) { const args = Array.from({ length: a.length }, (_, i) => n + i * 10); for (const [lang, f] of [['en', a], ['it', b]]) { const s = f(...args); if (typeof s === 'string') for (const v of args) if (!(n === 1 && v === 1) && !s.includes(String(v))) problems.push(`${lang}${at}(${args}): ${v} is missing in "${s}"`); } walk(a(...args), b(...args), `${at}(${args})`); }
  } else if (a && typeof a === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!(k in a) || !(k in b)) problems.push(`${at}.${k}: only in one language`); else walk(a[k], b[k], `${at}.${k}`); }
  else if (typeof a === 'string') {
    words.en += a.split(/\s+/).length; words.it += b.split(/\s+/).length;
    if (!a !== !b) problems.push(`${at}: empty in one language`); if (/undefined|NaN|\$\{/.test(a + b)) problems.push(`${at}: unfinished text`);
    for (const t of ['b', '/b', 'code', '/code']) if (tags(a, t) !== tags(b, t)) problems.push(`${at}: <${t}> differs`); if (/<(?!\/?(b|code)>)/.test(a + b)) problems.push(`${at}: unexpected markup`);
    if (a === b && a.split(' ').length > 3) problems.push(`${at}: not translated`);
  }
};
walk(TEXT.en, TEXT.it, '');
console.log(problems.length ? [...new Set(problems)].join('\n') : 'both languages complete'); process.exit(problems.length ? 1 : 0);
