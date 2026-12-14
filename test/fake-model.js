'use strict';
// Scripted stand-in for an OpenAI-compatible chat API, for tests. Not a real model.
// It opens the deal, reads the long call in pages, peeks at the renewal call, checks a draft, then submits the stored
// careful reading plus four bad claims the checks must strip: a citation to the other deal, a quote that is not in the
// source, a budget figure nobody said, and a CRM update that cites something older than the CRM field.
const S = require('../lib/sample');
const call = (id, name, args) => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } });
const bad = JSON.parse(JSON.stringify(S.READING));
bad.risks.push({ text: 'Renewal budget is approved at $38,500.', cites: [{ source: 'CALL-R', line: 2, quote: 'Our budget for the renewal is approved at $38,500' }] });
bad.risks.push({ text: 'Legal has approved the MSA.', cites: [{ source: 'EMAIL-1', line: 4, quote: 'Legal has approved the MSA' }] });
bad.fields = bad.fields.filter(f => f.field !== 'budget').concat([{ field: 'budget', value: '$250,000', cites: [{ source: 'EMAIL-1', line: 5, quote: 'Marcus Lee, our CFO, signs anything over $200k' }] }]);
bad.crm_updates.push({ field: 'stage', crm_value: 'Technical Validation', new_value: 'POC kickoff', cites: [{ source: 'NOTE-1', line: 1, quote: 'Kickoff went well' }] });
const steps = [
  [call('a1', 'get_deal', {})],
  [call('a2', 'read_source', { id: 'CALL-1' }), call('a3', 'read_source', { id: 'CALL-R' })],
  [call('a4', 'read_source', { id: 'CALL-1', from: 26 }), call('a5', 'search_sources', { query: 'budget signature procurement' })],
  [call('a6', 'check_status', bad)],
  [call('a7', 'submit_status', bad)],
];
function fetchImpl() {
  return async (url, o) => {
    const m = JSON.parse(o.body), nt = m.messages.filter(x => x.role === 'assistant').length;
    return { ok: true, json: async () => ({ choices: [{ message: { role: 'assistant', content: null, tool_calls: steps[Math.min(nt, steps.length - 1)] } }], usage: { prompt_tokens: 50, completion_tokens: 20 } }) };
  };
}
module.exports = { fetchImpl, bad };
