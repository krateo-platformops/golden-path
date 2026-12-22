// Both languages must have the same shape, so that no line is ever missing: node tests/text.mjs
import fs from 'node:fs';
const TEXT = new Function(`${fs.readFileSync(new URL('../chart/files/text.js', import.meta.url), 'utf8')}; return TEXT;`)();
const problems = [];
const walk = (a, b, at) => {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) problems.push(`${at}: different kinds`);
  else if (typeof a === 'function') { if (a.length !== b.length) problems.push(`${at}: different arguments`); const args = Array.from({ length: a.length }, (_, i) => (at.endsWith('lead') ? ['T', 'C', 2, 3, 1][i] : /level|loss|done|total|of|count/.test(at) ? 2 : 'X')); walk(a(...args), b(...args), `${at}()`); }
  else if (a && typeof a === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!(k in a) || !(k in b)) problems.push(`${at}.${k}: only in one language`); else walk(a[k], b[k], `${at}.${k}`); }
  else if (typeof a === 'string') { if (!a !== !b) problems.push(`${at}: empty in one language`); if ((a.match(/<b>/g) ?? []).length !== (b.match(/<b>/g) ?? []).length || (b.match(/<b>/g) ?? []).length !== (b.match(/<\/b>/g) ?? []).length) problems.push(`${at}: bold differs`); if (/undefined|\$\{/.test(a + b)) problems.push(`${at}: unfinished text`); }
};
walk(TEXT.en, TEXT.it, 'text');
console.log(problems.length ? problems.join('\n') : 'both languages complete'); process.exit(problems.length ? 1 : 0);
