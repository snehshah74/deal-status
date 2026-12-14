'use strict';
// The agent reads a deal one source at a time (index, search, paged reads), drafts a status in which every claim quotes
// a line, runs check_status (code checks each quote, each number, each CRM update and each criterion), fixes what was
// rejected, then submits. The server rebuilds the status from the submission through build(), so a quote that is not
// in the source, a number nobody said, or a line from another deal never reaches the answer.
const { makeClient } = require('./llm'); const D = require('./deal');

const CITE = { type: 'object', properties: { source: { type: 'string', description: 'Source id, like CALL-1' }, line: { type: 'integer' }, quote: { type: 'string', description: 'Exact words copied from that line' } }, required: ['source', 'line', 'quote'] };
const CITES = { type: 'array', items: CITE };
const DRAFT = {
  verdict: { type: 'string', enum: D.VERDICTS, description: 'Answer to the deal question: on_track, at_risk, off_track or unknown' },
  verdict_reasons: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, cites: CITES }, required: ['text', 'cites'] } },
  fields: { type: 'array', items: { type: 'object', properties: { field: { type: 'string', enum: D.FIELDS.map(f => f[0]) }, value: { type: 'string' }, unknown: { type: 'boolean' }, missing: { type: 'string', description: 'If unknown: what is missing' }, who: { type: 'string', description: 'If unknown: who could confirm it' }, cites: CITES }, required: ['field'] } },
  criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, status: { type: 'string', enum: D.STATUSES }, note: { type: 'string' }, cites: CITES }, required: ['id', 'status'] } },
  crm_updates: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, crm_value: { type: 'string', description: 'The value the CRM has now, exactly' }, new_value: { type: 'string' }, cites: CITES }, required: ['field', 'crm_value', 'new_value', 'cites'] } },
  risks: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, cites: CITES }, required: ['text', 'cites'] } },
};
const TOOLS = [
  { name: 'get_deal', description: 'The deal question, the list of sources (id, type, date, which opportunity, length), the CRM fields with their last-updated dates, the POC criteria, and the CRM fields the code found older than the newest conversation.', input_schema: { type: 'object', properties: {} } },
  { name: 'read_source', description: 'Reads one source with numbered lines, ' + D.PAGE + ' lines at a time. Use "from" to read further.', input_schema: { type: 'object', properties: { id: { type: 'string' }, from: { type: 'integer', description: 'First line to show (default 1)' } }, required: ['id'] } },
  { name: 'search_sources', description: 'Keyword search across every source. Returns matching lines with source, line number and date. Lines from another opportunity are marked other_deal.', input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'check_status', description: 'Checks a draft. Returns each claim the checks would reject and why, CRM fields and criteria you have not covered, and stale CRM fields you have not addressed.', input_schema: { type: 'object', properties: DRAFT } },
  { name: 'submit_status', description: 'Submit once, at the end. Same fields as check_status plus a two-sentence "summary".', input_schema: { type: 'object', properties: Object.assign({}, DRAFT, { summary: { type: 'string' } }) } },
];

const SYSTEM = `You give a cited status for one sales deal, for a sales engineering lead. You get a deal file: the CRM record, a POC success criteria tracker, and calls, emails, Slack threads, tickets and notes.

How to work:
- Start with get_deal. Read every source that belongs to this deal, all the way through: long calls come in pages, and the line that matters can be in the middle. Use search_sources to find specific things.
- Sources marked other_deal belong to a different opportunity on the same account (often a renewal). Never use them, even when they mention budget, signers or dates.
- The CRM is a summary someone typed earlier. When a newer call, email, Slack message or ticket says something different, the newer source wins: report the newer value and add a crm_update with the CRM's current value, the new value, and the citation.
- Every claim cites at least one line: the source id, the line number, and a quote copied word for word from that line. No quote, no claim.
- Numbers, names and dates in a value must be on the lines you cite. Do not estimate, round or convert.
- If the sources do not answer something, mark it unknown, say what is missing and who could confirm it. Do not guess, and do not fill it in from another deal. A buyer's guess is not a budget.
- For each POC criterion, use the newest evidence, not the tracker's status if a later source changed it.
- verdict answers the deal question. Each reason cites the lines behind it.
- Call check_status, fix everything it rejects, then call submit_status once. Plain language, no exclamation marks.`;

function runTool(name, input, ctx) {
  input = input || {};
  if (name === 'get_deal') return D.index(ctx);
  if (name === 'read_source') return D.read(ctx, input.id, input.from);
  if (name === 'search_sources') return D.search(ctx, input.query);
  if (name === 'check_status') {
    const o = D.build(ctx, input, 'check');
    const missF = o.fields.filter(f => f.missing === 'Not addressed by the agent.').map(f => f.field), missC = o.criteria.filter(c => c.note === 'Not addressed by the agent.').map(c => c.id);
    const unread = ctx.sources.filter(s => !s.opp || s.opp === ctx.deal.opp).filter(s => !s.lines.every((x, i) => ctx.reads[s.id + ':' + (i + 1)])).map(s => s.id);
    return { rejected: o.rejected, verdict_after_checks: o.verdict, verdict_note: o.verdictNote || undefined, fields_not_covered: missF, criteria_not_covered: missC, stale_crm_fields_not_addressed: o.stale.filter(s => s.kind === 'crm' && !s.addressed).map(s => s.key), sources_not_fully_read: unread, ok: !o.rejected.length && !missF.length && !missC.length };
  }
  return { error: 'Unknown tool.' };
}
const describe = (n, i, o) => n === 'get_deal' ? 'Opened the deal: ' + o.sources.length + ' sources, ' + o.poc_criteria.length + ' POC criteria'
  : n === 'read_source' ? (o.error ? 'Tried to read ' + i.id : 'Read ' + o.id + (o.total_lines > D.PAGE ? ' lines ' + (o.lines[0] || '').split(':')[0] + '-' + (o.lines[o.lines.length - 1] || '').split(':')[0] + ' of ' + o.total_lines : '') + (o.warning ? ' (another deal)' : ''))
  : n === 'search_sources' ? 'Searched "' + String(i.query || '').slice(0, 40) + '": ' + (o.total || 0) + ' lines'
  : n === 'check_status' ? 'Checked a draft: ' + o.rejected.length + ' rejected, ' + o.fields_not_covered.length + ' fields and ' + o.criteria_not_covered.length + ' criteria not covered' : n;

async function runAgent(o) {
  const ctx = o.ctx, client = o.client || makeClient(o.llm, { fetchImpl: o.fetchImpl, sleep: o.sleep }), maxTurns = o.maxTurns || 16;
  client.start(SYSTEM, TOOLS, 'Deal: ' + ctx.deal.name + ' (' + (ctx.deal.opp || 'no id') + '), as of ' + ctx.deal.asOf + '. Quarter ends ' + ctx.deal.quarterEnd + '.\nQuestion: ' + ctx.deal.question + '\n\nOpen the deal with get_deal, read the sources, check your draft, then submit it.');
  const trace = [], usage = { input: 0, output: 0 }; let sub = null;
  for (let t = 0; t < maxTurns && !sub; t++) {
    if (t === maxTurns - 2) client.nudge('You are almost out of turns. Call submit_status now with your best draft.');
    const x = await client.step(); usage.input += x.usage.input; usage.output += x.usage.output;
    if (!x.calls.length) { client.nudge('Call a tool. When you are done, call submit_status.'); continue; }
    const results = [];
    for (const c of x.calls) {
      if (c.name === 'submit_status') { sub = c.input || {}; trace.push({ tool: 'submit_status', note: 'Status submitted' }); results.push({ id: c.id, content: 'Received.' }); continue; }
      const out = runTool(c.name, c.input || {}, ctx); trace.push({ tool: c.name, note: describe(c.name, c.input || {}, out) }); results.push({ id: c.id, content: JSON.stringify(out).slice(0, 14000) });
    }
    client.addResults(results);
  }
  if (!sub) { const b = D.crmOnly(ctx); b.note = 'The agent did not finish, so this is the CRM-only read.'; return { result: b, raw: null, trace, usage, model: client.label }; }
  return { result: D.build(ctx, sub, 'agent'), raw: D.build(ctx, sub, 'agent', { strict: false }), trace, usage, model: client.label };
}

module.exports = { TOOLS, SYSTEM, runTool, runAgent };
