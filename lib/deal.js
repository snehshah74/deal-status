'use strict';
// Deal status engine. Reads a deal file (CRM record, POC tracker, calls, emails, Slack, tickets, notes), and does every
// check in code: a citation counts only if its quote is on the cited line of a source from this deal; numbers in a value
// must appear on the lines it cites; a CRM update must cite something newer than the CRM field; criteria must exist in
// the POC tracker. The model only reads and proposes. Nothing it says reaches the status without passing build().

const S = require('./sample');

const FIELDS = [
  ['stage', 'Stage'], ['amount', 'Amount'], ['close_date', 'Close date'], ['champion', 'Champion'],
  ['economic_buyer', 'Economic buyer'], ['budget', 'Budget'], ['next_step', 'Next step'],
];
const LABEL = Object.fromEntries(FIELDS.concat([['forecast_category', 'Forecast category']]));
const VERDICTS = ['on_track', 'at_risk', 'off_track', 'unknown'];
const VERDICT_LABEL = { on_track: 'On track', at_risk: 'At risk', off_track: 'Off track', unknown: 'Unknown' };
const STATUSES = ['met', 'open', 'at_risk', 'not_met', 'unknown'];
const STATUS_LABEL = { met: 'Met', open: 'In progress', at_risk: 'At risk', not_met: 'Not met', unknown: 'Unknown' };
const STALE_DAYS = 14, PAGE = 25, MAX_SOURCES = 60, MAX_LINES = 5000;
const CONVO = ['call', 'email', 'slack', 'ticket', 'note', 'chat', 'meeting'];

const clean = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 300);
const keyOf = s => clean(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const norm = s => String(s == null ? '' : s).toLowerCase().replace(/[‘’`]/g, "'").replace(/[“”]/g, '"')
  .replace(/[–—]/g, '-').replace(/\.(?!\d)/g, ' ').replace(/[^a-z0-9$%.'\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const quarterEnd = d => { const t = new Date(Date.parse(d) || Date.now()), q = Math.floor(t.getUTCMonth() / 3); return new Date(Date.UTC(t.getUTCFullYear(), q * 3 + 3, 0)).toISOString().slice(0, 10); };

// ---------- reading a deal file ----------
// Text format: header lines (DEAL:, OPPORTUNITY:, ACCOUNT:, AS OF:, QUARTER ENDS:, QUESTION:), then sources, each starting
// with "=== ID | type | date | opportunity | title". JSON with { deal: {...}, sources: [{ id, type, date, opp, title, text }] }
// works too.
function parse(text) {
  if (typeof text === 'object' && text) return fromJSON(text);
  text = String(text || '').replace(/\r\n?/g, '\n');
  if (/^\s*\{/.test(text)) { try { return fromJSON(JSON.parse(text)); } catch (e) { return { error: 'That looks like JSON but does not parse: ' + e.message }; } }
  const head = {}, sources = []; let cur = null;
  for (const raw of text.split('\n')) {
    const m = raw.match(/^\s*===\s*(.+)$/);
    if (m) { const p = m[1].split('|').map(x => x.trim()); cur = { id: p[0] || '', type: (p[1] || 'note').toLowerCase(), date: p[2] || '', opp: p[3] || '', title: p.slice(4).join(' | '), lines: [] }; sources.push(cur); continue; }
    if (cur) { cur.lines.push(raw.replace(/\s+$/, '')); continue; }
    const h = raw.match(/^\s*([A-Za-z][A-Za-z ]{1,24}):\s*(.*)$/); if (h) head[keyOf(h[1])] = clean(h[2]);
  }
  return finish(head, sources);
}
function fromJSON(j) {
  const d = j.deal || {}, head = { deal: d.name || d.deal, opportunity: d.opportunity || d.opp, account: d.account, seller: d.seller, as_of: d.as_of || d.asOf, quarter_ends: d.quarter_ends || d.quarterEnd, question: d.question };
  const sources = (Array.isArray(j.sources) ? j.sources : []).map(s => ({ id: clean(s.id, 40), type: clean(s.type || 'note', 20).toLowerCase(), date: clean(s.date, 10), opp: clean(s.opp || s.opportunity, 40), title: clean(s.title, 120), lines: String(s.text || '').replace(/\r\n?/g, '\n').split('\n').map(x => x.replace(/\s+$/, '')) }));
  return finish(head, sources);
}
function finish(head, sources) {
  if (!sources.length) return { error: 'No sources found. Start each source with a line like: === CALL-1 | call | 2026-12-09 | OPP-1 | Discovery call' };
  if (sources.length > MAX_SOURCES) return { error: 'Too many sources (' + sources.length + '). The limit is ' + MAX_SOURCES + '.' };
  const problems = [], seen = {};
  let total = 0;
  sources.forEach((s, i) => {
    while (s.lines.length && !s.lines[s.lines.length - 1].trim()) s.lines.pop();
    while (s.lines.length && !s.lines[0].trim()) s.lines.shift();
    total += s.lines.length;
    s.id = clean(s.id, 40).replace(/\s+/g, '-') || ('SRC-' + (i + 1));
    if (seen[s.id]) { const n = s.id + '-' + (++seen[s.id]); problems.push('Two sources were named ' + s.id + '; the second is now ' + n + '.'); s.id = n; } else seen[s.id] = 1;
    s.date = clean(s.date, 10); if (s.date && !isDate(s.date)) { problems.push(s.id + ' has a date that is not YYYY-MM-DD (' + s.date + '), so it is treated as undated.'); s.date = ''; }
    s.opp = /^(none|-|\?|n\/a)$/i.test(s.opp) ? '' : clean(s.opp, 40); s.title = clean(s.title, 120) || s.type;
  });
  if (total > MAX_LINES) return { error: 'The deal file has ' + total + ' lines. The limit is ' + MAX_LINES + '.' };
  let opp = clean(head.opportunity, 40);
  if (!opp) { const c = {}; sources.forEach(s => { if (s.opp) c[s.opp] = (c[s.opp] || 0) + 1; }); opp = Object.keys(c).sort((a, b) => c[b] - c[a])[0] || ''; }
  const dated = sources.map(s => s.date).filter(Boolean).sort();
  const asOf = isDate(head.as_of) ? head.as_of : dated[dated.length - 1] || new Date().toISOString().slice(0, 10);
  const deal = { name: clean(head.deal, 120) || clean(head.account, 120) || 'Deal', opp, account: clean(head.account, 120), seller: clean(head.seller, 120), asOf, quarterEnd: isDate(head.quarter_ends) ? head.quarter_ends : quarterEnd(asOf), question: clean(head.question, 300) || 'Where does this deal stand?' };
  const ctx = { deal, sources, byId: Object.fromEntries(sources.map(s => [s.id, s])), problems, reads: {} };
  ctx.crm = readCRM(ctx); ctx.criteria = readPOC(ctx); ctx.stale = staleness(ctx);
  return { ctx };
}
const ours = (ctx, s) => !s.opp || !ctx.deal.opp || s.opp === ctx.deal.opp;
function readCRM(ctx) {
  const s = ctx.sources.find(x => x.type === 'crm' && ours(ctx, x)); if (!s) return null;
  const fields = {};
  s.lines.forEach((ln, i) => {
    const m = ln.match(/^\s*([A-Za-z][\w /-]{0,40}):\s*(.*?)\s*(?:\|\s*updated\s+(\d{4}-\d{2}-\d{2}))?\s*$/i); if (!m) return;
    const k = keyOf(m[1]); if (!k || fields[k]) return;
    fields[k] = { key: k, label: LABEL[k] || clean(m[1], 40), value: clean(m[2], 200), updated: m[3] || s.date || '', line: i + 1 };
  });
  return { id: s.id, date: s.date, fields };
}
function readPOC(ctx) {
  const out = [];
  ctx.sources.filter(x => x.type === 'poc' && ours(ctx, x)).forEach(s => s.lines.forEach((ln, i) => {
    const p = ln.split('|').map(x => x.trim()); if (p.length < 2 || !/^[A-Za-z]{1,6}-?\d{1,4}$/.test(p[0])) return;
    const kv = {}; p.slice(2).forEach(x => { const m = x.match(/^([a-z ]+):\s*(.*)$/i); if (m) kv[keyOf(m[1])] = m[2]; });
    const st = norm(kv.status || ''), status = /not met|fail/.test(st) ? 'not_met' : /^met|pass|done|complete/.test(st) ? 'met' : /risk|block/.test(st) ? 'at_risk' : st ? 'open' : 'unknown';
    if (!out.some(c => c.id === p[0])) out.push({ id: p[0], name: clean(p[1], 160), owner: clean(kv.owner, 80), status, raw: clean(kv.status, 40), updated: isDate(kv.updated) ? kv.updated : s.date, source: s.id, line: i + 1 });
  }));
  return out;
}
// CRM fields and tracker rows last touched well before the newest conversation on this deal. Pure date math.
function staleness(ctx) {
  const convo = ctx.sources.filter(s => CONVO.includes(s.type) && s.date && ours(ctx, s)).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  if (!convo) return [];
  const out = [];
  if (ctx.crm) Object.values(ctx.crm.fields).forEach(f => { if (f.updated && days(f.updated, convo.date) > STALE_DAYS) out.push({ kind: 'crm', key: f.key, label: f.label, value: f.value, updated: f.updated, days: days(f.updated, convo.date), newest: convo.id, newestDate: convo.date }); });
  ctx.criteria.forEach(c => { if (c.updated && days(c.updated, convo.date) > STALE_DAYS) out.push({ kind: 'poc', key: c.id, label: c.id + ' ' + c.name, value: STATUS_LABEL[c.status], updated: c.updated, days: days(c.updated, convo.date), newest: convo.id, newestDate: convo.date }); });
  return out;
}
function prepare(body) {
  body = body || {};
  const p = parse(body.deal == null || body.deal === '' ? S.DEAL : body.deal); if (p.error) return p;
  p.ctx.isSample = body.deal == null || body.deal === '' || norm(body.deal) === norm(S.DEAL);
  return p;
}

// ---------- tools the agent uses ----------
function index(ctx) {
  return {
    deal: ctx.deal,
    sources: ctx.sources.map(s => ({ id: s.id, type: s.type, date: s.date || 'undated', opportunity: s.opp || 'not linked', other_deal: !ours(ctx, s), title: s.title, lines: s.lines.length })),
    crm_fields: ctx.crm ? Object.values(ctx.crm.fields).map(f => ({ field: f.key, value: f.value || '(empty)', updated: f.updated })) : 'No CRM record for this opportunity.',
    poc_criteria: ctx.criteria.map(c => ({ id: c.id, name: c.name, tracker_status: STATUS_LABEL[c.status], updated: c.updated })),
    stale_in_code: ctx.stale.map(s => s.label + ' last updated ' + s.updated + ', ' + s.days + ' days before ' + s.newest),
    status_fields: FIELDS.map(f => f[0]),
  };
}
function read(ctx, id, from) {
  const s = ctx.byId[clean(id, 40)]; if (!s) return { error: 'No source ' + clean(id, 40) + '. Ids: ' + ctx.sources.map(x => x.id).join(', ') };
  const a = Math.max(1, parseInt(from, 10) || 1), b = Math.min(s.lines.length, a + PAGE - 1);
  for (let i = a; i <= b; i++) ctx.reads[s.id + ':' + i] = 1;
  const o = { id: s.id, type: s.type, date: s.date || 'undated', opportunity: s.opp || 'not linked', title: s.title, total_lines: s.lines.length, lines: s.lines.slice(a - 1, b).map((t, i) => (a + i) + ': ' + t) };
  if (!ours(ctx, s)) o.warning = 'This source belongs to ' + s.opp + ', not ' + ctx.deal.opp + '. Citations to it are rejected.';
  if (b < s.lines.length) o.more = 'Lines ' + (b + 1) + '-' + s.lines.length + ' not shown. Call read_source with from=' + (b + 1) + '.';
  return o;
}
const STOP = new Set('the and for with that this from what when who where how are was were has have had not but you your our their they them its into about any all can will would should could did does yet than then there here deal'.split(' '));
function search(ctx, q) {
  const terms = norm(q).split(' ').filter(t => t.length > 2 && !STOP.has(t)).slice(0, 12); if (!terms.length) return { hits: [], note: 'Give a few keywords.' };
  const hits = [];
  ctx.sources.forEach(s => s.lines.forEach((ln, i) => { const n = norm(ln), score = terms.filter(t => n.includes(t)).length; if (score) hits.push({ score, source: s.id, line: i + 1, date: s.date || 'undated', other_deal: !ours(ctx, s), text: clean(ln, 240) }); }));
  hits.sort((a, b) => b.score - a.score || (a.date < b.date ? 1 : -1));
  return { terms, hits: hits.slice(0, 15).map(h => { const o = Object.assign({}, h); delete o.score; if (!o.other_deal) delete o.other_deal; return o; }), total: hits.length };
}

// ---------- checks ----------
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function numsIn(text, moneyOnly) {
  const out = [];
  String(text || '').replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ').replace(/\bQ[1-4]\b/gi, ' ').replace(/\b\d{1,2}:\d{2}\b/g, ' ')
    .replace(/(\$?)(\d[\d,]*(?:\.\d+)?)(?:\s*(k|m|million|thousand)(?![a-z]))?(%?)/gi, (all, cur, n, mult, pct) => {
      let v = parseFloat(n.replace(/,/g, '')); if (isNaN(v)) return all;
      const m = (mult || '').toLowerCase(); if (m === 'k' || m === 'thousand') v *= 1e3; if (m === 'm' || m === 'million') v *= 1e6;
      const money = !!cur || !!m || !!pct;
      if (!money && /^(19|20)\d\d$/.test(n)) return all; // a bare year is allowed: the model may have to name it
      if (!moneyOnly || money) out.push(pct ? v + '%' : String(v));
      return all;
    });
  return out;
}
function datesOk(value, windowText) {
  const w = norm(windowText), bad = [];
  String(value || '').replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (all, y, mo, d) => {
    const mn = MONTHS[+mo - 1] || '', ok = w.includes(all) || ((w.includes(mn) || new RegExp('\\b' + mn.slice(0, 3) + '\\b').test(w)) && new RegExp('\\b0?' + (+d) + '\\b').test(w)) || new RegExp('\\b0?' + (+mo) + '/0?' + (+d) + '\\b').test(w);
    if (!ok) bad.push(all); return all;
  });
  return bad;
}
const windowOf = (s, line) => s.lines.slice(Math.max(0, line - 2), line + 1).join(' ');
function checkCite(ctx, c) {
  c = c || {};
  const out = { source: clean(c.source || c.id, 40), line: parseInt(c.line, 10) || 0, quote: clean(c.quote, 300), valid: false };
  const s = ctx.byId[out.source];
  if (!s) { out.why = 'no source ' + (out.source || '(blank)'); return out; }
  if (!ours(ctx, s)) { out.why = out.source + ' is from ' + s.opp + ', another deal'; out.leak = true; return out; }
  const q = norm(out.quote);
  if (q.length < 6) { out.why = 'the quote from ' + out.source + ' is missing or too short'; return out; }
  if (out.line >= 1 && out.line <= s.lines.length && norm(windowOf(s, out.line)).includes(q)) { out.valid = true; out.date = s.date; return out; }
  for (let i = 1; i <= s.lines.length; i++) if (norm(windowOf(s, i)).includes(q)) {
    // Right words, wrong line number: fix the line to the one that holds the quote.
    const exact = s.lines.findIndex((x, j) => j >= i - 2 && j <= i && norm(x).includes(q));
    out.line = exact >= 0 ? exact + 1 : i; out.valid = true; out.fixed = true; out.date = s.date; return out;
  }
  out.why = 'the quote is not in ' + out.source; return out;
}
// Checks one claim: its citations, and that every number (or every money figure, for prose) is on a cited line.
function checkClaim(ctx, text, cites, what, opt) {
  const cs = (Array.isArray(cites) ? cites : cites ? [cites] : []).slice(0, 6).map(c => checkCite(ctx, c)), good = cs.filter(c => c.valid);
  const why = cs.filter(c => !c.valid).map(c => c.why);
  if (!good.length) return { ok: false, cites: cs, why: what + ': ' + (why.length ? why.join('; ') : 'no citation') };
  const win = good.map(c => windowOf(ctx.byId[c.source], c.line)).join(' '), have = numsIn(win, false);
  const missing = numsIn(text, !(opt && opt.allNumbers)).filter(n => !have.includes(n));
  const badDates = opt && opt.allNumbers ? datesOk(text, win) : [];
  if (missing.length || badDates.length) return { ok: false, cites: cs, why: what + ': ' + missing.concat(badDates).join(', ') + ' is not on the cited lines' };
  return { ok: true, cites: cs, fixed: cs.some(c => c.fixed) };
}

// Builds the deal status from a model's draft. strict: drop anything that fails a check (what the user sees).
// Not strict: keep everything as the model gave it, with each citation marked valid or not (used to score the raw model).
function build(ctx, draft, source, opt) {
  draft = draft || {}; const strict = !(opt && opt.strict === false), rejected = [];
  const list = x => (Array.isArray(x) ? x : []).filter(y => y && typeof y === 'object').slice(0, 40);
  const take = (claim, text, cites, what, o) => { const r = checkClaim(ctx, text, cites, what, o); if (!r.ok) rejected.push(r.why); claim.cites = strict ? r.cites.filter(c => c.valid) : r.cites; claim.ok = r.ok; return r.ok || !strict; };

  const reasons = [];
  list(draft.verdict_reasons).forEach(r => { const o = { text: clean(r.text, 400) }; if (o.text && take(o, o.text, r.cites, 'Status reason "' + clean(o.text, 60) + '"')) reasons.push(o); });

  const crmF = ctx.crm ? ctx.crm.fields : {}, fields = [], got = {};
  list(draft.fields).forEach(f => {
    const k = keyOf(f.field); if (!k || got[k]) return;
    if (!LABEL[k] && !crmF[k]) { rejected.push('Field "' + clean(f.field, 40) + '" is not a status field or a CRM field'); return; }
    const v = clean(f.value, 200), unk = f.unknown === true || !v || /^(unknown|n\/?a|none|tbd)$/i.test(v);
    const o = { field: k, label: LABEL[k] || crmF[k].label, value: unk ? '' : v, unknown: unk };
    if (unk) { o.missing = clean(f.missing, 300) || 'Not in the sources.'; o.who = clean(f.who || f.who_can_confirm, 120); const r = checkClaim(ctx, '', f.cites, 'x'); o.cites = strict ? r.cites.filter(c => c.valid) : r.cites; o.ok = true; got[k] = 1; fields.push(o); return; }
    if (take(o, v, f.cites, LABEL[k] || k, { allNumbers: true })) { got[k] = 1; fields.push(o); }
    else { got[k] = 1; fields.push({ field: k, label: o.label, value: '', unknown: true, missing: 'The agent gave a value the sources do not support, so it was set to unknown.', who: '', cites: [], ok: true, dropped: v }); }
  });

  const crit = [], gotC = {};
  list(draft.criteria).forEach(c => {
    const id = clean(c.id, 20), t = ctx.criteria.find(x => x.id.toLowerCase() === id.toLowerCase());
    if (!t) { rejected.push('Criterion ' + (id || '(blank)') + ' is not in the POC tracker'); return; }
    if (gotC[t.id]) return;
    const st = STATUSES.includes(c.status) ? c.status : 'unknown', o = { id: t.id, name: t.name, status: st, note: clean(c.note, 300), tracker: STATUS_LABEL[t.status] };
    if (st === 'unknown') { o.cites = []; o.ok = true; gotC[t.id] = 1; crit.push(o); return; }
    if (take(o, o.note, c.cites, t.id + ' ' + STATUS_LABEL[st])) { gotC[t.id] = 1; crit.push(o); }
  });

  const updates = [], gotU = {};
  list(draft.crm_updates).forEach(u => {
    const k = keyOf(u.field), f = crmF[k], nv = clean(u.new_value, 200), what = 'CRM update for ' + (LABEL[k] || clean(u.field, 40));
    if (!f) { rejected.push(what + ': there is no such CRM field'); return; }
    if (gotU[k]) return;
    if (norm(u.crm_value) !== norm(f.value)) { rejected.push(what + ': the CRM value is "' + (f.value || '(empty)') + '", not "' + clean(u.crm_value, 60) + '"'); if (strict) return; }
    if (!nv || norm(nv) === norm(f.value)) { rejected.push(what + ': no new value'); return; }
    const o = { field: k, label: f.label, crm_value: f.value, crm_updated: f.updated, new_value: nv };
    if (!take(o, nv, u.cites, what, { allNumbers: true })) return;
    const newer = (o.cites || []).filter(c => c.valid && ctx.byId[c.source].type !== 'crm' && c.date && (!f.updated || c.date > f.updated));
    if (!newer.length) { rejected.push(what + ': no cited source is newer than the CRM field (updated ' + (f.updated || 'unknown') + ')'); if (strict) return; o.ok = false; }
    gotU[k] = 1; updates.push(o);
  });

  const risks = [];
  list(draft.risks).forEach(r => { const o = { text: clean(r.text, 400) }; if (o.text && take(o, o.text, r.cites, 'Risk "' + clean(o.text, 60) + '"')) risks.push(o); });

  let verdict = VERDICTS.includes(draft.verdict) ? draft.verdict : 'unknown', verdictNote = '';
  if (strict) {
    // A verified update replaces the CRM value it corrects, so the status never shows the stale one.
    updates.forEach(u => { const f = fields.find(x => x.field === u.field); const n = { field: u.field, label: u.label, value: u.new_value, unknown: false, cites: u.cites, ok: true, fromUpdate: true };
      if (f) Object.assign(f, n, { missing: undefined, who: undefined }); else if (LABEL[u.field]) fields.push(n); });
    FIELDS.forEach(([k, l]) => { if (!fields.some(f => f.field === k)) fields.push({ field: k, label: l, value: '', unknown: true, missing: 'Not addressed by the agent.', who: '', cites: [], ok: true }); });
    ctx.criteria.forEach(t => { if (!crit.some(c => c.id === t.id)) crit.push({ id: t.id, name: t.name, status: 'unknown', note: 'Not addressed by the agent.', tracker: STATUS_LABEL[t.status], cites: [], ok: true }); });
    if (!reasons.length && verdict !== 'unknown') { verdictNote = 'No reason for the status survived the checks, so it is unknown.'; verdict = 'unknown'; }
    const failing = crit.filter(c => c.status === 'not_met' || c.status === 'at_risk').map(c => c.id);
    const cd = updates.find(u => u.field === 'close_date');
    if (verdict === 'on_track' && (failing.length || cd)) { verdict = 'at_risk'; verdictNote = 'Changed from on track by the checks: ' + (failing.length ? failing.join(', ') + (failing.length > 1 ? ' are' : ' is') + ' not met or at risk' : '') + (failing.length && cd ? ', and ' : '') + (cd ? 'the close date has moved' : '') + '.'; }
  }
  const order = Object.fromEntries(FIELDS.map((f, i) => [f[0], i]));
  fields.sort((a, b) => (order[a.field] ?? 99) - (order[b.field] ?? 99));
  crit.sort((a, b) => ctx.criteria.findIndex(t => t.id === a.id) - ctx.criteria.findIndex(t => t.id === b.id));
  return finishOut(ctx, { source: source || 'agent', strict, verdict, verdictNote, reasons, fields, criteria: crit, updates, risks, rejected, summary: clean(draft.summary, 500) });
}

// The CRM-only read: what an agent that only sees the CRM record and the tracker would say. Used without a model key,
// and side by side with the agent so the difference is visible.
function crmOnly(ctx) {
  const f = ctx.crm ? ctx.crm.fields : {}, cite = x => [{ source: ctx.crm.id, line: x.line, quote: clean(ctx.byId[ctx.crm.id].lines[x.line - 1].split('|')[0], 200), valid: true, date: ctx.crm.date }];
  const fields = FIELDS.map(([k, l]) => f[k] && f[k].value ? { field: k, label: l, value: f[k].value, unknown: false, cites: cite(f[k]), ok: true } : { field: k, label: l, value: '', unknown: true, missing: ctx.crm ? 'Empty in the CRM.' : 'There is no CRM record.', who: '', cites: [], ok: true });
  const criteria = ctx.criteria.map(t => ({ id: t.id, name: t.name, status: t.status, note: 'Tracker says ' + (t.raw || STATUS_LABEL[t.status]).toLowerCase() + '.', tracker: STATUS_LABEL[t.status], cites: [{ source: t.source, line: t.line, quote: t.id + ' | ' + t.name, valid: true, date: ctx.byId[t.source].date }], ok: true }));
  let verdict = 'unknown'; const reasons = [];
  if (f.close_date && f.close_date.value) {
    const lost = f.stage && /lost/i.test(f.stage.value), inQ = isDate(f.close_date.value) && f.close_date.value <= ctx.deal.quarterEnd, failing = criteria.some(c => c.status === 'not_met' || c.status === 'at_risk');
    verdict = lost ? 'off_track' : inQ && !failing ? 'on_track' : 'at_risk';
    reasons.push({ text: 'The CRM shows ' + [f.stage && f.stage.value && 'stage ' + f.stage.value, 'a close date of ' + f.close_date.value, f.forecast_category && f.forecast_category.value && 'forecast ' + f.forecast_category.value].filter(Boolean).join(', ') + '.', cites: cite(f.close_date).concat(f.stage ? cite(f.stage) : []), ok: true });
  }
  return finishOut(ctx, { source: 'crm_only', strict: true, verdict, verdictNote: '', reasons, fields, criteria, updates: [], risks: [], rejected: [], summary: 'CRM-only read: the CRM record and the POC tracker, nothing else.' });
}

function finishOut(ctx, o) {
  const claims = [].concat(o.reasons, o.fields.filter(f => !f.unknown), o.criteria.filter(c => c.status !== 'unknown'), o.updates, o.risks);
  const cited = claims.filter(c => (c.cites || []).some(x => x.valid)).length;
  const usedSources = [...new Set(claims.concat(o.fields).flatMap(c => (c.cites || []).filter(x => x.valid).map(x => x.source)))];
  const leaks = claims.flatMap(c => (c.cites || []).filter(x => x.leak).map(x => x.source));
  o.deal = ctx.deal; o.stale = ctx.stale.map(s => Object.assign({}, s, { addressed: s.kind === 'crm' ? o.updates.some(u => u.field === s.key) : o.criteria.some(c => c.id === s.key && (c.cites || []).some(x => x.valid && x.date > s.updated)) }));
  o.setAside = ctx.sources.filter(s => !ours(ctx, s)).map(s => ({ id: s.id, title: s.title, opp: s.opp }));
  o.sources = ctx.sources.map(s => ({ id: s.id, type: s.type, date: s.date, opp: s.opp, title: s.title, lines: s.lines.length, other: !ours(ctx, s), used: usedSources.includes(s.id), read: Object.keys(ctx.reads).filter(k => k.startsWith(s.id + ':')).length }));
  o.unknowns = o.fields.filter(f => f.unknown).length;
  o.counts = { claims: claims.length, cited, uncited: claims.length - cited, rejected: o.rejected.length, unknowns: o.unknowns, updates: o.updates.length, risks: o.risks.length, leaks: leaks.length, stale: o.stale.length };
  o.problems = ctx.problems;
  o.text = render(o);
  return o;
}

const cs = c => (c || []).filter(x => x.valid).map(x => '[' + x.source + ':' + x.line + ']').join('');
function render(o) {
  const L = [o.deal.name + (o.deal.opp ? ' (' + o.deal.opp + ')' : '') + ', as of ' + o.deal.asOf, 'Status: ' + VERDICT_LABEL[o.verdict] + (o.verdictNote ? ' (' + o.verdictNote + ')' : '')];
  o.reasons.forEach(r => L.push('- ' + r.text + ' ' + cs(r.cites)));
  if (o.summary) L.push('', o.summary);
  L.push('', 'Deal fields');
  o.fields.forEach(f => L.push('- ' + f.label + ': ' + (f.unknown ? 'unknown. ' + (f.missing || '') + (f.who ? ' Who can confirm: ' + f.who + '.' : '') : f.value + ' ' + cs(f.cites))));
  if (o.criteria.length) { L.push('', 'POC success criteria'); o.criteria.forEach(c => L.push('- ' + c.id + ' ' + c.name + ': ' + STATUS_LABEL[c.status] + (c.note ? '. ' + c.note : '') + ' ' + cs(c.cites))); }
  if (o.updates.length) { L.push('', 'Suggested CRM updates'); o.updates.forEach(u => L.push('- ' + u.label + ': "' + (u.crm_value || '(empty)') + '" (updated ' + u.crm_updated + ') to "' + u.new_value + '" ' + cs(u.cites))); }
  if (o.risks.length) { L.push('', 'Risks'); o.risks.forEach(r => L.push('- ' + r.text + ' ' + cs(r.cites))); }
  if (o.setAside.length) { L.push('', 'Set aside as another deal: ' + o.setAside.map(s => s.id + ' (' + s.opp + ')').join(', ')); }
  return L.join('\n').replace(/ +\n/g, '\n');
}

module.exports = { FIELDS, LABEL, VERDICTS, VERDICT_LABEL, STATUSES, STATUS_LABEL, STALE_DAYS, PAGE, parse, prepare, index, read, search, checkCite, checkClaim, numsIn, build, crmOnly, render, norm, quarterEnd };
