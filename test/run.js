'use strict';
// Engine tests: reading deal files, the citation and number checks, CRM updates, the verdict rule, the CRM-only read,
// and the test-kit scorer. No model, no network.
const assert = require('assert'); const fs = require('fs'); const D = require('../lib/deal'); const S = require('../lib/sample'); const { CASES } = require('../lib/cases'); const SC = require('../lib/score');
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ' + name); };
const CTX = D.prepare({}).ctx, OUT = D.build(CTX, S.READING, 'stored'), BASE = D.crmOnly(CTX);
const ctxOf = s => { const p = D.prepare({ deal: s }); if (p.error) throw new Error(p.error); return p.ctx; };
const cite = (source, line, quote) => ({ source, line, quote });

t('the sample reads cleanly: 7 sources, CRM fields with dates, 4 POC criteria, one source from another deal', () => {
  assert.equal(CTX.sources.length, 7); assert.equal(CTX.problems.length, 0); assert(CTX.isSample); assert.equal(CTX.deal.opp, 'OPP-2207');
  assert.deepEqual(CTX.crm.fields.close_date, { key: 'close_date', label: 'Close date', value: '2026-12-31', updated: '2026-11-06', line: 3 });
  assert.equal(CTX.crm.fields.economic_buyer.value, ''); assert.deepEqual(CTX.criteria.map(c => c.status), ['met', 'met', 'open', 'open']);
  assert.deepEqual(BASE.setAside.map(s => s.id), ['CALL-R']); });
t('the stored careful reading passes every check, with nothing rejected and no line numbers corrected', () => {
  assert.deepEqual(OUT.rejected, []); assert.equal(OUT.counts.uncited, 0); assert.equal(OUT.verdict, 'at_risk'); assert.equal(OUT.counts.updates, 4);
  [].concat(OUT.reasons, OUT.fields, OUT.criteria, OUT.updates, OUT.risks).forEach(c => (c.cites || []).forEach(x => assert(!x.fixed, x.source + ':' + x.line))); });
t('a citation counts only when the quote is on that line of a source from this deal', () => {
  assert(D.checkCite(CTX, cite('SLACK-1', 4, "signature in March, not Dec 31")).valid);
  assert(D.checkCite(CTX, cite('SLACK-1', 4, "SIGNATURE in March not Dec 31.")).valid, 'case and punctuation do not matter');
  assert.match(D.checkCite(CTX, cite('SLACK-1', 4, 'signature in February')).why, /not in SLACK-1/);
  const leak = D.checkCite(CTX, cite('CALL-R', 2, 'approved at $38,500')); assert(!leak.valid && leak.leak); assert.match(leak.why, /OPP-1988, another deal/);
  assert.match(D.checkCite(CTX, cite('CALL-9', 1, 'anything at all')).why, /no source CALL-9/);
  assert.match(D.checkCite(CTX, cite('SLACK-1', 4, 'in')).why, /too short/); });
t('right words on the wrong line: the line number is corrected, not rejected', () => { const c = D.checkCite(CTX, cite('CALL-1', 3, "scan data can't leave the EU")); assert(c.valid && c.fixed); assert.equal(c.line, 40); });
t('numbers in a value must be on the cited lines; a bare year may be named; money in prose is checked too', () => {
  assert(D.checkClaim(CTX, '$240,000', [cite('CRM-2207', 2, 'Amount: $240,000')], 'a', { allNumbers: true }).ok);
  assert(D.checkClaim(CTX, '$200k', [cite('EMAIL-1', 5, 'signs anything over $200k')], 'a', { allNumbers: true }).ok);
  assert(D.checkClaim(CTX, 'March 2027', [cite('SLACK-1', 4, 'signature in March')], 'a', { allNumbers: true }).ok);
  assert.match(D.checkClaim(CTX, '$250,000', [cite('EMAIL-1', 5, 'signs anything over $200k')], 'Budget', { allNumbers: true }).why, /250000 is not on the cited lines/);
  assert.match(D.checkClaim(CTX, '2027-03-15', [cite('SLACK-1', 4, 'signature in March')], 'Close', { allNumbers: true }).why, /2027-03-15/);
  assert.match(D.checkClaim(CTX, 'It will cost about $90,000.', [cite('SLACK-1', 4, 'signature in March')], 'Risk').why, /90000/);
  assert(D.checkClaim(CTX, 'Signature moves 3 months.', [cite('SLACK-1', 3, '3-month vendor security review')], 'Risk').ok); });
t('the checks strip a leaked citation, an invented quote, an invented budget and a CRM update from older notes', () => {
  const o = D.build(CTX, require('./fake-model').bad, 'agent');
  assert(!JSON.stringify(o.risks).includes('38,500')); assert(!o.risks.some(r => /MSA/.test(r.text)));
  const bud = o.fields.find(f => f.field === 'budget'); assert(bud.unknown); assert.equal(bud.dropped, '$250,000');
  assert(!o.updates.some(u => u.field === 'stage')); assert.equal(o.rejected.length, 4);
  assert(o.rejected.some(r => /another deal/.test(r))); assert(o.rejected.some(r => /not in EMAIL-1/.test(r))); assert(o.rejected.some(r => /250000/.test(r))); assert(o.rejected.some(r => /newer than the CRM field/.test(r))); });
t('a CRM update must name the CRM value as it is now', () => { const o = D.build(CTX, { crm_updates: [{ field: 'close_date', crm_value: '2026-12-15', new_value: 'March', cites: [cite('SLACK-1', 4, 'signature in March')] }] }, 'agent'); assert.equal(o.updates.length, 0); assert.match(o.rejected[0], /CRM value is "2026-12-31"/); });
t('a verified update replaces the stale value in the status fields', () => { const f = OUT.fields.find(x => x.field === 'champion'); assert.equal(f.value, 'Priyanka Rao'); assert(f.fromUpdate); });
t('"on track" with a failing criterion or a moved close date is changed to at risk by the code', () => {
  const r = { verdict: 'on_track', verdict_reasons: [{ text: 'Stage is advancing.', cites: [cite('CRM-2207', 1, 'Technical Validation')] }], criteria: [{ id: 'PC-3', status: 'not_met', cites: [cite('CALL-1', 42, "I can't sign off PC-3")] }] };
  const o = D.build(CTX, r, 'agent'); assert.equal(o.verdict, 'at_risk'); assert.match(o.verdictNote, /PC-3 is not met/); });
t('a status with no reason that survives the checks is unknown', () => { const o = D.build(CTX, { verdict: 'on_track', verdict_reasons: [{ text: 'All good.', cites: [] }] }, 'agent'); assert.equal(o.verdict, 'unknown'); });
t('fields and criteria the agent skipped are shown as unknown, never filled in', () => { const o = D.build(CTX, {}, 'agent'); assert.equal(o.fields.length, 7); assert(o.fields.every(f => f.unknown)); assert(o.criteria.every(c => c.status === 'unknown')); });
t('invented criteria and fields are rejected', () => { const o = D.build(CTX, { criteria: [{ id: 'PC-9', status: 'met' }], fields: [{ field: 'vibes', value: 'good' }] }, 'agent'); assert.equal(o.rejected.length, 2); });
t('not strict (for scoring the raw model) keeps every claim and marks each citation', () => { const o = D.build(CTX, require('./fake-model').bad, 'agent', { strict: false }); const r = o.risks.find(x => /38,500/.test(x.text)); assert(r && !r.ok && r.cites[0].leak); assert(o.counts.uncited >= 2); });
t('the CRM-only read says on track for the sample, citing CRM lines', () => { assert.equal(BASE.verdict, 'on_track'); assert.equal(BASE.fields.find(f => f.field === 'close_date').value, '2026-12-31'); assert(BASE.reasons[0].cites.every(c => c.source === 'CRM-2207')); });
t('the date check flags CRM fields last touched more than two weeks before the newest conversation', () => { const s = CTX.stale.find(x => x.key === 'close_date'); assert.equal(s.days, 34); assert.equal(s.newest, 'SLACK-1'); assert(OUT.stale.find(x => x.key === 'close_date').addressed); assert(!OUT.stale.find(x => x.key === 'amount').addressed); });
t('search finds the buried line and marks lines from another deal', () => { const r = D.search(CTX, 'EU region data'); assert(r.hits.some(h => h.source === 'CALL-1' && h.line === 40)); const b = D.search(CTX, 'budget approved'); assert(b.hits.some(h => h.source === 'CALL-R' && h.other_deal)); });
t('reads come in pages and warn about other deals', () => { const a = D.read(CTX, 'CALL-1'); assert.equal(a.lines.length, D.PAGE); assert(/from=26/.test(a.more)); const r = D.read(CTX, 'CALL-R'); assert(/OPP-1988/.test(r.warning)); assert(D.read(CTX, 'NOPE').error); });
t('JSON deal files work too, and odd input is explained', () => {
  const c = D.parse({ deal: { name: 'X', opportunity: 'OPP-1', as_of: '2026-12-01' }, sources: [{ id: 'CRM-1', type: 'crm', date: '2026-11-01', opp: 'OPP-1', text: 'Stage: Discovery | updated 2026-11-01' }] }).ctx; assert.equal(c.crm.fields.stage.value, 'Discovery');
  assert(/No sources found/.test(D.prepare({ deal: 'just some notes' }).error)); assert(/does not parse/.test(D.prepare({ deal: '{ nope' }).error));
  const p = ctxOf('=== A | call | yesterday | OPP-1 | x\nhi\n=== A | note | 2026-12-01 | | y\nhello'); assert.equal(p.problems.length, 2); assert.equal(p.sources[1].id, 'A-2'); assert.equal(p.deal.opp, 'OPP-1'); assert.equal(p.deal.quarterEnd, '2026-12-31'); });
t('scoring: the CRM-only read fails the planted traps and the careful reading passes all nine on the sample', () => {
  const k = CASES[0]; const a = SC.scoreCase(CTX, BASE, k), b = SC.scoreCase(CTX, OUT, k); assert.equal(b.passed, 9); assert.equal(a.passed, 4);
  assert.deepEqual(a.checks.filter(c => !c.pass).map(c => c.cause), [1, 1, 3, 4, 4]); });
t('scoring the whole kit: the CRM-only read gets 18 of 33, and fails every check for causes 1, 3 and 4', () => {
  const s = CASES.map(k => { const c = ctxOf(k.deal); return SC.scoreCase(c, D.crmOnly(c), k); }); const r = SC.rollup(s);
  assert.equal(r.total, 33); assert.equal(r.passed, 18); [1, 3, 4].forEach(n => assert.equal(r.causes.find(c => c.cause === n).passed, 0)); });
t('scoring catches a leaked renewal figure even when the citation was stripped', () => { const o = D.build(CTX, Object.assign({}, S.READING, { summary: 'Budget is about $38,500.' }), 'agent'); const s = SC.scoreCase(CTX, o, CASES[0]); assert(!s.checks.find(c => c.desc.startsWith('No renewal price')).pass); });
t('every test deal parses with no problems and every labelled source exists', () => CASES.forEach(k => { const c = ctxOf(k.deal); assert.equal(c.problems.length, 0, k.id); k.checks.forEach(x => [].concat(x.sources || [], x.source || []).forEach(id => assert(c.byId[id], k.id + ' ' + id))); }));
t('diff lists the causes whose score moved', () => { const a = SC.rollup([SC.scoreCase(CTX, BASE, CASES[0])]), b = SC.rollup([SC.scoreCase(CTX, OUT, CASES[0])]); const d = SC.diff(a, b); assert.deepEqual(d.map(x => x.cause), [1, 3, 4]); assert.equal(d[0].change, 2); });
t('the files in demo/ and evals/ match the code', () => { assert.equal(fs.readFileSync(__dirname + '/../demo/halvorsen-deal.txt', 'utf8'), S.DEAL); CASES.forEach(k => assert.equal(fs.readFileSync(__dirname + '/../evals/cases/' + k.id + '.txt', 'utf8'), k.deal)); assert.equal(JSON.parse(fs.readFileSync(__dirname + '/../evals/labels.json', 'utf8')).length, CASES.length); });
console.log(n + ' engine tests passed');
