'use strict';
// Shared request logic for the Cloudflare Worker and the local Node server.
const D = require('./deal'); const A = require('./agent'); const S = require('./sample'); const { CASES } = require('./cases'); const { resolveLLM } = require('./llm');
const hits = new Map(); const MAX_BODY = 300000;
async function handle(req, env, deps) {
  env = env || {}; deps = deps || {};
  const llm = resolveLLM(env), codeOn = !!env.ACCESS_CODE;
  if (req.method === 'OPTIONS') return { status: 204, body: null };
  if (req.method === 'GET') return { status: 200, body: { enabled: llm.enabled, provider: llm.provider || null, model: llm.enabled ? llm.model : null, needsCode: codeOn } };
  if (req.method !== 'POST') return { status: 405, body: { error: 'Use POST.' } };
  let body = req.body; if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } } body = body || {};
  if (JSON.stringify(body).length > MAX_BODY) return { status: 413, body: { error: 'That deal file is too large (limit about 300 KB).' } };
  let deal = body.deal;
  if (body.case) { const k = CASES.find(c => c.id === body.case); if (!k) return { status: 400, body: { error: 'No test case called ' + String(body.case).slice(0, 40) + '.' } }; deal = k.deal; }
  const p = D.prepare({ deal }); if (p.error) return { status: 400, body: { error: p.error } };
  const ctx = p.ctx, baseline = D.crmOnly(ctx);
  if (!llm.enabled) {
    if (ctx.isSample) return { status: 200, body: { result: D.build(ctx, S.READING, 'stored'), raw: null, baseline, trace: [], mode: 'stored', note: 'No model is set on this server, so this is a stored careful reading of the sample, checked by the same code.' } };
    return { status: 200, body: { result: baseline, raw: null, baseline, trace: [], mode: 'crm_only', note: 'No model is set on this server, so this is the CRM-only read.' } };
  }
  if (codeOn && body.code !== env.ACCESS_CODE) return { status: 401, body: { error: 'Enter the access code to run the agent.' } };
  const ip = String((req.headers || {})['cf-connecting-ip'] || (req.headers || {})['x-forwarded-for'] || 'x').split(',')[0].trim(); const now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < 3600e3); if (h.length >= (+env.RUNS_PER_HOUR || 20)) return { status: 429, body: { error: 'Too many agent runs from this address. Try again in an hour.' } }; h.push(now); hits.set(ip, h);
  try {
    const out = await A.runAgent({ ctx, llm, fetchImpl: deps.fetchImpl, sleep: deps.sleep });
    return { status: 200, body: { result: out.result, raw: out.raw, baseline, trace: out.trace, usage: out.usage, mode: out.raw ? 'agent' : 'crm_only', model: out.model || null, note: out.result.note || '' } };
  } catch (e) { return { status: 200, body: { error: String(e.message || e).slice(0, 300), result: baseline, raw: null, baseline, mode: 'crm_only', trace: [] } }; }
}
module.exports = { handle };
