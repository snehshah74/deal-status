'use strict';
// Builds docs/ (the page the Worker serves as static assets). The checks, the CRM-only read and the test-kit scorer run
// in the browser too, so the page works with no backend; the agent itself runs on the Worker.
const fs = require('fs'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const mods = ['sample', 'cases', 'deal', 'score'];
const bundle = 'const MODS={};const req=n=>MODS[n.replace("./","")];\n' + mods.map(m => 'MODS["' + m + '"]=(function(){const module={exports:{}};const exports=module.exports;const require=req;' + rd('lib/' + m + '.js') + '\n;return module.exports})();').join('\n') + '\n';
let html = rd('public/index.html'); if (!html.includes('/*BUNDLE*/')) throw new Error('marker missing');
html = html.replace('/*BUNDLE*/', () => bundle);
fs.mkdirSync(path.join(__dirname, 'docs'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'docs/index.html'), html);
const cf = path.join(__dirname, 'docs/config.js');
if (!fs.existsSync(cf)) fs.writeFileSync(cf, '// Leave apiBase empty when the Worker serves this page. Set it to a backend address to use another host.\nwindow.APP_CONFIG = { apiBase: "" };\n');
// The demo deal and the test kit as plain files, so they can be read or edited without opening the code.
const S = require('./lib/sample'), { CASES } = require('./lib/cases');
fs.mkdirSync(path.join(__dirname, 'demo'), { recursive: true }); fs.mkdirSync(path.join(__dirname, 'evals/cases'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'demo/halvorsen-deal.txt'), S.DEAL);
CASES.forEach(c => fs.writeFileSync(path.join(__dirname, 'evals/cases/' + c.id + '.txt'), c.deal));
fs.writeFileSync(path.join(__dirname, 'evals/labels.json'), JSON.stringify(CASES.map(c => ({ id: c.id, title: c.title, file: 'evals/cases/' + c.id + '.txt', checks: c.checks })), null, 2) + '\n');
console.log('built docs/ (' + Math.round(html.length / 1024) + ' KB), demo/ and evals/');
