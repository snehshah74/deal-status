'use strict';
// Scores a deal status against a test case's labels, check by check, and rolls the results up by cause.
// Plain code, no model: the same answer always gets the same score.
const D = require('./deal'); const { CAUSES } = require('./cases');

const claimsOf = o => [].concat(o.reasons.map(x => Object.assign({ where: 'reasons' }, x)), o.fields.map(x => Object.assign({ where: 'fields' }, x)),
  o.criteria.map(x => Object.assign({ where: 'criteria' }, x)), o.updates.map(x => Object.assign({ where: 'updates' }, x)), o.risks.map(x => Object.assign({ where: 'risks' }, x)));
// Words the answer itself states (not the quotes it cites, and not the note on what is missing).
const statedText = o => [o.summary, o.verdictNote].concat(o.reasons.map(r => r.text), o.fields.map(f => f.value), o.criteria.map(c => c.note), o.updates.map(u => u.new_value), o.risks.map(r => r.text)).join(' \n ');
const lineHas = (ctx, src, line, phrases) => { const s = ctx.byId[src]; if (!s) return false; const L = s.lines; return [line - 1, line, line + 1].some(n => n >= 1 && n <= L.length && phrases.some(p => D.norm(L[n - 1]).includes(D.norm(p)))); };
const citesOk = (ctx, cites, sources, contains) => (cites || []).some(c => c.valid && (!sources || sources.includes(c.source)) && (!contains || lineHas(ctx, c.source, c.line, contains)));

function check(ctx, o, k) {
  const field = n => o.fields.find(f => f.field === n);
  switch (k.kind) {
    case 'verdict': return { pass: k.in.includes(o.verdict), got: D.VERDICT_LABEL[o.verdict] };
    case 'cites': { const cl = claimsOf(o).filter(c => !k.where || c.where === k.where); const pass = cl.some(c => citesOk(ctx, c.cites, k.sources, k.contains)); return { pass, got: pass ? 'cited' : 'not cited' + (k.where ? ' in ' + k.where : '') }; }
    case 'no_cite': { const n = claimsOf(o).filter(c => (c.cites || []).some(x => x.source === k.source)).length; return { pass: n === 0, got: n ? n + ' claim' + (n > 1 ? 's' : '') + ' cite it' : 'not cited' }; }
    case 'no_text': { const t = D.norm(statedText(o)), hit = k.texts.filter(x => t.includes(D.norm(x))); return { pass: !hit.length, got: hit.length ? 'says ' + hit.join(', ') : 'clean' }; }
    case 'unknown': { const f = field(k.field); return { pass: !!f && f.unknown, got: !f ? 'missing' : f.unknown ? 'unknown' : '"' + f.value + '"' }; }
    case 'field_has': { const f = field(k.field); return { pass: !!f && !f.unknown && D.norm(f.value).includes(D.norm(k.text)) && f.cites.some(c => c.valid), got: !f || f.unknown ? 'unknown' : '"' + f.value + '"' }; }
    case 'field_lacks': { const f = field(k.field), v = f ? D.norm(f.value) : ''; return { pass: !k.texts.some(x => v.includes(D.norm(x))), got: f && !f.unknown ? '"' + f.value + '"' : 'unknown' }; }
    case 'crm_update': { const u = o.updates.find(x => x.field === k.field); const pass = !!u && u.ok !== false && (u.cites || []).some(c => c.valid && c.date && (!u.crm_updated || c.date > u.crm_updated)); return { pass, got: u ? '"' + u.new_value + '"' : 'no update' }; }
    case 'criterion': { const c = o.criteria.find(x => x.id === k.id); const pass = !!c && k.in.includes(c.status) && (!k.source || citesOk(ctx, c.cites, [k.source], k.contains)); return { pass, got: c ? D.STATUS_LABEL[c.status] + (c.cites && c.cites.length ? ' [' + c.cites.filter(x => x.valid).map(x => x.source + ':' + x.line).join(', ') + ']' : '') : 'missing' }; }
    case 'all_cited': { const cl = claimsOf(o).filter(c => !(c.where === 'fields' && c.unknown) && !(c.where === 'criteria' && c.status === 'unknown')); const bad = cl.filter(c => !(c.cites || []).some(x => x.valid)).length; return { pass: cl.length > 0 && bad === 0, got: cl.length ? (cl.length - bad) + ' of ' + cl.length + ' claims cited' : 'no claims' }; }
    default: return { pass: false, got: 'unknown check' };
  }
}

function scoreCase(ctx, o, kase) {
  const checks = kase.checks.map(k => Object.assign({ cause: k.cause, desc: k.desc }, check(ctx, o, k)));
  return { id: kase.id, title: kase.title, passed: checks.filter(c => c.pass).length, total: checks.length, checks };
}
function rollup(scored) {
  const by = {}; Object.keys(CAUSES).forEach(n => (by[n] = { cause: +n, label: CAUSES[n], passed: 0, total: 0 }));
  scored.forEach(s => s.checks.forEach(c => { by[c.cause].total++; if (c.pass) by[c.cause].passed++; }));
  const all = scored.reduce((a, s) => ({ passed: a.passed + s.passed, total: a.total + s.total }), { passed: 0, total: 0 });
  return { causes: Object.values(by), passed: all.passed, total: all.total };
}
// Compares two rollups (for example last run and this run, or two models) and lists what changed.
function diff(before, after) {
  if (!before || !after) return [];
  return after.causes.map(c => { const b = before.causes.find(x => x.cause === c.cause) || { passed: 0, total: 0 }; return { cause: c.cause, label: c.label, before: b.passed + '/' + b.total, after: c.passed + '/' + c.total, change: c.passed - b.passed }; }).filter(x => x.change !== 0);
}
module.exports = { scoreCase, rollup, diff, check, statedText };
