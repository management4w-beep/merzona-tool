// 🔗 2026-12-22: ربط العقود بالمحاسبة - المستلم من سندات القبض (طلب حمدي: "حدث العقود واربطها مع الحسابات")
// node tests/contracts-acct-link.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'Dashboard.html'), 'utf8');
function grab(name){ const i = html.indexOf('function ' + name + '('); if(i < 0) throw new Error('missing ' + name); let d = 0, k = html.indexOf('{', i); for(; k < html.length; k++){ if(html[k] === '{') d++; else if(html[k] === '}'){ d--; if(!d) break; } } return html.slice(i, k + 1); }
let pass = 0, fail = 0;
function ok(c, name){ if(c){ pass++; } else { fail++; console.log('✗ ' + name); } }
const store = {}; let saved = null;
const ctx = { console, Math, JSON, Object, Number, String, Date, isFinite,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  stripRefSpaces: r => String(r || '').replace(/\s+/g, ''), getDashBranchFromRef: r => String(r || '').trim().toUpperCase().startsWith('S') ? 'syria' : 'uae',
  fmt: n => String(n), DATA: [], activeBranch: 'all', getClientNameByRef: () => '', countWorkingDaysElapsed: () => 1, getContractStartDateISO: () => null,
  getEntryCurrency: () => 'usd', genPayRowId: () => 'x', saveContracts: o => { saved = JSON.parse(JSON.stringify(o)); } };
vm.createContext(ctx);
vm.runInContext("var ACCT_LINK_KEY='merzona_acct_project_receipts_v1';\n" + ['touchPayRow', 'getPayStatus', 'getPaymentTables', 'acctLinkLoad', 'acctLinkSummarize', 'acctLinkFor', 'acctEffTables', 'getPaymentTablesEff', 'acctLinkWriteBack', 'ctCurrencyOf', 'ctYearOf', 'ctSummarize', 'getAllPendingPayments'].map(grab).join('\n'), ctx);
const book = { base: 'USD', docs: {
  a: { type: 'receipt', project: 'S-Q-260016', amount: 1300, date: '2026-12-15', no: 'RV1', currency: 'USD' },
  b: { type: 'receipt', project: 'S-Q-260016', amount: 2200, date: '2026-12-20', no: 'RV2', currency: 'USD' },
  c: { type: 'receipt', project: 'S-Q-260016', amount: 999, date: '2026-12-21', no: 'RVX', currency: 'USD', void: true },
  d: { type: 'receipt', project: 'S-Q-260002', amount: 5100, date: '2026-11-20', no: 'RV3', currency: 'USD' },
  e: { type: 'receipt', project: 'S-Q-260010', amount: 73500, date: '2026-12-17', no: 'RV4', currency: 'SYP', fx: 147 },
  f: { type: 'invoice', project: 'S-Q-260005', lines: [], date: '2026-11-05', no: 'INV1' },
  g: { type: 'receipt', project: '', amount: 50, date: '2026-12-01', no: 'RV5', currency: 'USD' } } };
const refs = ctx.acctLinkSummarize(book);
ok(refs['S-Q-260016'].amount === 3500 && refs['S-Q-260016'].items.length === 2, 'سندات 260016 = 3,500 بدون الملغى');
ok(refs['S-Q-260010'].amount === 500, 'سند بالليرة بيتحوّل بسعرو (73,500 ÷ 147 = 500)');
ok(!refs['S-Q-260005'] && Object.keys(refs).length === 3, 'الفواتير والسندات بلا مشروع ما بتنحسب');
const contracts = {
  'S-Q-260016': { client: 'x', paymentTables: [{ name: 'م', total: 7464, payments: [{ desc: 'مقدمة', pct: 17.42, status: 'received' }, { desc: 'زجاج', pct: 77.58, status: 'notdue' }, { desc: 'تشطيب', pct: 5, status: 'notdue' }] }] },
  'S-Q-260005': { client: 't', paymentTables: [{ name: 'م', total: 5298.72, payments: [{ desc: 'مقدمة', pct: 33.97, status: 'received' }, { desc: 'زجاج', pct: 32.06, status: 'notdue' }, { desc: 'تتمة', pct: 33.97, status: 'due', dueDate: '2026-11-07' }] }] },
  'S-Q-260010': { client: 't', paymentTables: [{ name: 'م', total: 1284.88, payments: [{ desc: 'مقدمة', pct: 40, status: 'due' }, { desc: 'توريد', pct: 30, status: 'due' }, { desc: 'باقي', pct: 30, status: 'notdue' }] }] },
  'S-Q-260002': { client: 'b', paymentTables: [{ name: 'م', total: 4600, payments: [{ desc: '1', pct: 50, status: 'received' }, { desc: '2', pct: 50, status: 'received' }] }] },
  'M-Q-260113': { client: 'u', paymentTables: [{ name: 'م', total: 1000, payments: [{ desc: '1', pct: 60, status: 'received' }, { desc: '2', pct: 40, status: 'due', dueDate: '2026-08-23' }] }] } };
ctx.loadContracts = () => contracts;
// قبل ما ينقرا الدفتر: العلامات اليدوية متل قبل
ok(ctx.ctSummarize('S-Q-260005', contracts['S-Q-260005']).received === 1800, 'بلا دفتر: يدوي');
store['merzona_acct_project_receipts_v1'] = JSON.stringify({ syria: { at: 'x', refs }, uae: { at: 'x', refs: {} } });
const s16 = ctx.ctSummarize('S-Q-260016', contracts['S-Q-260016']);
ok(s16.received === 3500 && s16.remaining === 3964 && s16.acct && s16.acct.n === 2, '260016: المستلم 3,500 والباقي 3,964 من المحاسبة');
const t16 = ctx.getPaymentTablesEff('S-Q-260016', contracts['S-Q-260016'])[0].payments;
ok(t16[0].status === 'received' && t16[0].receivedAt === '2026-12-15', 'الدفعة الأولى مستلمة بتاريخ السند يلي كمّلها');
ok(t16[1].status === 'notdue' && t16[1]._acctPaid === 2200 && t16[1]._acctLeft === 3591, 'الدفعة التانية جزئية: 2,200 مقبوضة و3,591 باقي');
const s5 = ctx.ctSummarize('S-Q-260005', contracts['S-Q-260005']);
ok(s5.received === 0 && s5.status === 'overdue', '260005: ولا سند = ما انقبض شي حتى لو معلّمة يدوي');
ok(ctx.getPaymentTablesEff('S-Q-260005', contracts['S-Q-260005'])[0].payments[0].status === 'due', 'العلامة اليدوية "مستلمة" بلا سند بترجع مستحقة');
const s2 = ctx.ctSummarize('S-Q-260002', contracts['S-Q-260002']);
ok(s2.received === 5100 && s2.remaining === 0 && s2.status === 'paid' && s2.acct.extra === 500, '260002: مقبوض أكتر من العقد بـ500 (أعمال إضافية)');
const sM = ctx.ctSummarize('M-Q-260113', contracts['M-Q-260113']);
ok(sM.received === 600 && sM.acct === null, 'عقد إمارات بلا سندات: يدوي متل قبل');
const pend = ctx.getAllPendingPayments();
const p10 = pend.filter(p => p.ref === 'S-Q-260010');
ok(p10.length === 2 && p10[0].aed === 14 && p10[1].aed === 385, '260010: الدفعات المتوقعة بالباقي بس (14 و385)');
ok(!pend.some(p => p.ref === 'S-Q-260016'), '260016 ما فيه دفعة مستحقة');
const n = ctx.acctLinkWriteBack({ syria: true });
ok(n > 0 && saved['S-Q-260005'].paymentTables[0].payments[0].status === 'due' && saved['S-Q-260002'].paymentTables[0].payments[1].receivedAt === '2026-11-20', 'تحديث العلامات المحفوظة حسب المحاسبة');
ok(saved['M-Q-260113'].paymentTables[0].payments[0].status === 'received', 'عقود الإمارات بلا سندات ما بتنلمس');
ok(ctx.acctLinkWriteBack({ syria: true }) === 0, 'التحديث التاني ما بيغيّر شي');
ok(ctx.acctLinkWriteBack({ uae: true }) === 0, 'دفتر ما انقرا هلق ما بيكتب');
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
