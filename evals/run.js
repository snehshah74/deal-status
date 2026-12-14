'use strict';
// Runs the test kit from the command line and prints a scorecard by cause.
//   npm run eval                          no key: scores the CRM-only read (and the stored reading of the sample)
//   GEMINI_API_KEY=... npm run eval       runs the agent on all seven deals, scores the model as written and after checks
//   GEMINI_API_KEY=... npm run eval -- --case kestrel
// Each live run is saved to evals/results/ and compared with the previous one, so a model or prompt change shows up.
const fs = require('fs'), path = require('path');
const D = require('../lib/deal'), A = require('../lib/agent'), S = require('../lib/sample'), SC = require('../lib/score'), { CASES } = require('../lib/cases'), { resolveLLM } = require('../lib/llm');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const pad = (s, n) => String(s).padEnd(n), cols = (row, w) => row.map((x, i) => pad(x, w[i])).join('  ');
(async () => {
  const llm = resolveLLM(process.env), only = arg('--case'), cases = CASES.filter(c => !only || c.id === only);
  if (!cases.length) { console.error('No test case ' + only + '. Cases: ' + CASES.map(c => c.id).join(', ')); process.exit(1); }
  const crm = [], raw = [], agent = [], lines = [];
  for (const k of cases) {
    const ctx = D.prepare({ deal: k.deal }).ctx, b = SC.scoreCase(ctx, D.crmOnly(ctx), k); crm.push(b);
    if (llm.enabled) {
      process.stdout.write('running ' + k.id + ' … ');
      const t0 = Date.now(); let out;
      try { out = await A.runAgent({ ctx, llm }); } catch (e) { console.log('failed: ' + e.message); continue; }
      const c2 = D.prepare({ deal: k.deal }).ctx, r = out.raw ? SC.scoreCase(c2, out.raw, k) : SC.scoreCase(c2, out.result, k), a = SC.scoreCase(c2, out.result, k);
      raw.push(r); agent.push(a); console.log(a.passed + '/' + a.total + ' after checks, ' + out.result.rejected.length + ' claims rejected, ' + Math.round((Date.now() - t0) / 1000) + 's');
      a.checks.filter(c => !c.pass).forEach(c => lines.push('  ' + k.id + ': ' + c.desc + ' (got ' + c.got + ')'));
    } else if (k.id === 'halvorsen') agent.push(SC.scoreCase(ctx, D.build(ctx, S.READING, 'stored'), k));
  }
  const heads = ['CRM only'].concat(llm.enabled ? ['Model as written', 'After checks'] : agent.length ? ['Stored reading (sample only)'] : []);
  const rolls = [SC.rollup(crm)].concat(llm.enabled ? [SC.rollup(raw), SC.rollup(agent)] : agent.length ? [SC.rollup(agent)] : []);
  const w = [70].concat(heads.map(h => Math.max(h.length, 8)));
  console.log('\n' + (llm.enabled ? 'Model: ' + llm.label : 'No model key set: scoring the CRM-only read.') + '\n');
  console.log(cols(['Cause'].concat(heads), w));
  rolls[0].causes.forEach((c, i) => { if (rolls.some(r => r.causes[i].total)) console.log(cols([c.cause + '. ' + c.label].concat(rolls.map(r => r.causes[i].total ? r.causes[i].passed + '/' + r.causes[i].total : '-')), w)); });
  console.log(cols(['All checks'].concat(rolls.map(r => r.passed + '/' + r.total)), w));
  if (lines.length) console.log('\nFailed checks after the agent:\n' + lines.join('\n'));
  if (llm.enabled && !only) {
    const dir = path.join(__dirname, 'results'); fs.mkdirSync(dir, { recursive: true });
    const last = path.join(dir, 'last.json'), prev = fs.existsSync(last) ? JSON.parse(fs.readFileSync(last, 'utf8')) : null;
    const now = { model: llm.label, at: new Date().toISOString(), rollup: rolls[2], raw: rolls[1], cases: agent.map(a => ({ id: a.id, passed: a.passed, total: a.total })) };
    if (prev) { const d = SC.diff(prev.rollup, now.rollup); console.log('\nCompared with ' + prev.model + ' on ' + prev.at.slice(0, 16).replace('T', ' ') + ': ' + (d.length ? d.map(x => 'cause ' + x.cause + ' ' + x.before + ' to ' + x.after).join(', ') : 'no change')); }
    fs.writeFileSync(last, JSON.stringify(now, null, 2)); fs.writeFileSync(path.join(dir, now.at.replace(/[:.]/g, '-') + '.json'), JSON.stringify(now, null, 2));
  }
})().catch(e => { console.error(e); process.exit(1); });
