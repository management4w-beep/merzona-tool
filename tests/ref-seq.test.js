/* اختبارات اقتراح الرقم المرجعي (2026-12-23) - شغّل: node tests/ref-seq.test.js
   حمدي: صار في مسودتين بنفس الرقم S-Q-260019 لأنو زر 🔄 كان يشوف العروض المحفوظة نهائيًا بس.
   الفحص بيحمّل دوال index.html نفسها (بدون متصفح) مع درايف وهمي، وبيتأكد إنو:
   - الاقتراح بيتخطى أرقام المسودات والتصاميم، ومن نفس السنة بس.
   - مسودة جديدة ما بتنحفظ برقم مستعمل بمسودة تانية، والمسودة القائمة بتنحفظ عادي (حتى لو رقمها مكرر من قبل). */
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function grab(name){
  const re = new RegExp('(?:async\\s+)?function\\s+' + name + '\\s*\\(');
  const m = re.exec(html); if(!m) throw new Error('missing ' + name);
  let i = html.indexOf('{', m.index), d = 0, inS = null;
  for(let j = i; j < html.length; j++){
    const c = html[j], p = html[j - 1];
    if(inS){ if(c === inS && p !== '\\') inS = null; continue; }
    if(c === "'" || c === '"' || c === '`'){ inS = c; continue; }
    if(c === '{') d++; else if(c === '}'){ d--; if(d === 0) return html.slice(m.index, j + 1); }
  }
  throw new Error('unbalanced ' + name);
}
let pass = 0, fail = 0;
function eq(a, b, msg){ const ok = JSON.stringify(a) === JSON.stringify(b); if(ok) pass++; else { fail++; console.log('✗', msg, '\n   got:', JSON.stringify(a), '\n   want:', JSON.stringify(b)); } }

// درايف وهمي: مجلدات بأسماء، وملفات json بمحتوى
function drive(spec){
  let n = 0; const files = []; const id = () => 'F' + (++n);
  const root = 'ROOT';
  function folder(name, parent){ const f = { id: id(), name, parent, folder: true }; files.push(f); return f.id; }
  function file(name, parent, body){ files.push({ id: id(), name, parent, body: JSON.stringify(body), modifiedTime: '2026-12-23T00:00:00Z' }); }
  const year = spec.year ? folder('2026', root) : null;
  (spec.finals || []).forEach(r => folder(r, year));
  if(spec.drafts){ const d = folder('_Drafts', root); spec.drafts.forEach((r, k) => file((r.id || ('d' + k)) + '.json', d, { ref: r.ref })); }
  if(spec.designs){ const d = folder('_Designs', root); spec.designs.forEach((r, k) => file('g' + k + '.json', d, { ref: r })); }
  const reads = { n: 0 };
  async function fetchWithTimeout(url){
    const u = decodeURIComponent(url);
    const media = u.match(/files\/([^?]+)\?alt=media/);
    if(media){ reads.n++; const f = files.find(x => x.id === media[1]); return { ok: !!f, status: f ? 200 : 404, json: async () => JSON.parse(f.body) }; }
    if(spec.failList && /_Drafts|_Designs/.test(u)) return { ok: false, status: 500, json: async () => ({}) };
    const byName = u.match(/name = '([^']+)' and '([^']+)' in parents/);
    const inP = u.match(/'([^']+)' in parents/);
    let list = files.filter(f => f.parent === (byName ? byName[2] : inP[1]));
    if(byName) list = list.filter(f => f.name === byName[1] && f.folder);
    else if(/mimeType != /.test(u)) list = list.filter(f => !f.folder);
    else if(/mimeType = /.test(u)) list = list.filter(f => f.folder);
    return { ok: true, status: 200, json: async () => ({ files: list.map(f => ({ id: f.id, name: f.name, modifiedTime: f.modifiedTime })) }) };
  }
  return { root, year, files, reads, fetchWithTimeout };
}
function ctxFor(dv, extra){
  const ctx = Object.assign({ console: { log(){}, warn(){}, error(){} }, DRIVE_ROOT_FOLDER_ID: 'ROOT', fetchWithTimeout: dv.fetchWithTimeout,
    findYearFolderIfExists: async () => dv.year, getYearFromReference: () => '2026', encodeURIComponent }, extra || {});
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext('var __mzJsonRefCache = {};\n' + ['mzIsCompleteRef', 'normalizeRefForCompare', 'mzSeqOfRef', 'mzPickNextSeq', 'mzRefsInJsonFolder', 'mzRefsInDraftsAndDesigns', 'computeNextReferenceSeq'].map(grab).join('\n'), ctx);
  return ctx;
}
async function next(spec){ const dv = drive(spec); return ctxFor(dv).computeNextReferenceSeq('S-Q-260', 'tok', 'ROOT'); }

(async () => {
  // حالة حمدي الحقيقية: آخر عرض نهائي 260017، والمسودات/التصاميم لحد 260019 → الاقتراح 020
  eq(await next({ year: true, finals: ['S-Q-260016', 'S-Q-260017'], drafts: [{ ref: 'S-Q-260018' }, { ref: 'S-Q-260019' }, { ref: 'S-Q-260019' }], designs: ['S-Q-260018'] }), '020', 'بيتخطى أرقام المسودات والتصاميم');
  // قبل التصليح كان بيرجع 018
  eq(await next({ year: true, finals: ['S-Q-260016', 'S-Q-260017'] }), '018', 'بلا مسودات: نفس السلوك القديم (أكبر رقم + 1)');
  // الفجوة بين العروض النهائية: إذا فاضية بتنعطى، وإذا عليها مسودة بتنتخطى
  eq(await next({ year: true, finals: ['S-Q-260001', 'S-Q-260003'] }), '002', 'فجوة فاضية بتنعطى متل قبل');
  eq(await next({ year: true, finals: ['S-Q-260001', 'S-Q-260003'], drafts: [{ ref: 'S-Q-260002' }] }), '004', 'فجوة عليها مسودة بتنتخطى');
  // ما في مجلد سنة (ولا عرض نهائي) بس في مسودات
  eq(await next({ year: false, drafts: [{ ref: 'S-Q-260001' }, { ref: 'S-Q-260002' }] }), '003', 'بلا عروض نهائية: بعد أكبر رقم مسودة');
  eq(await next({ year: false }), null, 'بلا أي رقم: null متل قبل');
  // أرقام سنة تانية أو ناقصة ما بتأثر
  eq(await next({ year: true, finals: ['S-Q-260005'], drafts: [{ ref: 'S-Q-250009' }, { ref: 'S-Q-260' }, { ref: '' }] }), '006', 'سنة تانية ورقم ناقص ما بيأثروا');
  // فشل قراءة المسودات ما بيوقف الاقتراح
  eq(await next({ year: true, finals: ['S-Q-260010'], drafts: [{ ref: 'S-Q-260011' }], failList: true }), '011', 'فشل قراءة المسودات: رجوع للسلوك القديم بدون خطأ');
  // التخزين المؤقت: القراءة التانية ما بتنزّل الملفات من جديد
  { const dv = drive({ year: true, finals: ['S-Q-260001'], drafts: [{ ref: 'S-Q-260002' }] }); const c = ctxFor(dv);
    await c.computeNextReferenceSeq('S-Q-260', 't', 'ROOT'); const r1 = dv.reads.n; await c.computeNextReferenceSeq('S-Q-260', 't', 'ROOT');
    eq([r1, dv.reads.n], [1, 1], 'كل ملف مسودة بيتقرا مرة وحدة'); }
  // تصاميم برقم الإمارات (M-Q) محفوظة بمجلد سوريا ما بتنحسب لسوريا (الحالة الحقيقية: M-Q-260225 كانت تخلّي الاقتراح S-Q-260226)
  eq(await next({ year: true, finals: ['S-Q-260002', 'S-Q-260017', 'S-Q-260018'].concat(Array.from({ length: 14 }, (_, k) => 'S-Q-2600' + String(k + 3).padStart(2, '0'))),
    drafts: [{ ref: 'S-Q-260019' }, { ref: 'S-Q-260020' }, { ref: 'S-Q-260021' }], designs: ['M-Q-260221', 'M-Q-260225', 'S-Q-260018'] }), '022', 'تصاميم برقم الإمارات ما بتأثر على رقم سوريا');
  eq(await next({ year: false, drafts: [{ ref: 'M-Q-260300' }] }), null, 'رقم فرع تاني لحالو: ما في اقتراح');
  { const dv = drive({ year: false }); const c = ctxFor(dv);
    eq([c.mzSeqOfRef('S-Q-260019', '26', 'S'), c.mzSeqOfRef('M-Q-260019', '26', 'S'), c.mzSeqOfRef('s-q-260019', '26', 'S'), c.mzSeqOfRef('M-Q-260019', '26')], [19, null, 19, 19], 'البادئة بتنفحص بس إذا انعطت'); }

  // ===== حفظ المسودة =====
  async function save(spec, state, ref){
    const dv = drive(spec); const saved = []; const alerts = []; const toasts = [];
    let gen = 0;
    const c = ctxFor(dv, {
      navigator: { onLine: true }, MZOff: null, alert: m => alerts.push(m), showMerzonaToast: m => toasts.push(m), __mzAutoLastToast: 0,
      getGoogleAccessToken: async () => 't', generateDraftId: () => 'dNEW' + (++gen), mzMarkClean(){},
      document: { getElementById: id => id === 'm-ref' ? { value: ref } : null },
      getBranchFromRef: () => 'syria', getDriveRootFolderIdForBranch: () => 'ROOT',
      findOrCreateDriveFolder: async (name) => (dv.files.find(f => f.name === name && f.folder) || {}).id || 'NEWF',
      saveJsonToDriveFolder: async (name, env) => { saved.push([name, env.ref]); },
    });
    vm.runInContext('var currentDraftId = ' + JSON.stringify(state.cur || null) + '; window.__mzDraftBoundRef = ' + JSON.stringify(state.bound || null) + ';\n'
      + 'function captureFullQuotationData(){ return { fields: { "m-ref": document.getElementById("m-ref").value } }; }\n' + grab('saveDraftToDrive'), c);
    const ok = await c.saveDraftToDrive(null, state.opts);
    return { ok, saved, alerts, toasts, c };
  }
  const two19 = { drafts: [{ id: 'dA', ref: 'S-Q-260019' }, { id: 'dB', ref: 'S-Q-260019' }, { id: 'dC', ref: 'S-Q-260018' }] };
  let r = await save(two19, {}, 'S-Q-260019');
  eq([r.ok, r.saved.length, r.alerts.length], [false, 0, 1], 'مسودة جديدة برقم مستعمل: ما بتنحفظ، وبتطلع رسالة');
  r = await save(two19, {}, 'S-Q-260020');
  eq([r.ok, r.saved], [true, [['dNEW1.json', 'S-Q-260020']]], 'مسودة جديدة برقم فاضي: بتنحفظ');
  r = await save(two19, { cur: 'dA', bound: 'S-Q-260019' }, 'S-Q-260019');
  eq([r.ok, r.saved], [true, [['dA.json', 'S-Q-260019']]], 'مسودة قائمة رقمها مكرر من قبل: بتنحفظ عادي بنفس ملفها (ما منغير رقم حدا)');
  r = await save(two19, { cur: 'dA', bound: 'S-Q-260019' }, 'S-Q-260018');
  eq([r.ok, r.saved.length], [false, 0], 'تغيير رقم مسودة لرقم مسودة تانية: ما بينحفظ');
  r = await save(two19, {}, 'S-Q-260');
  eq([r.ok, r.saved.length], [true, 1], 'رقم ناقص: الحفظ متل قبل بدون فحص');
  r = await save(two19, { opts: { silent: true, autosave: true } }, 'S-Q-260019');
  eq([r.ok, r.saved.length, r.alerts.length, r.toasts.length], [false, 0, 0, 1], 'الحفظ التلقائي برقم مستعمل: ما بينحفظ، تنبيه صغير بدل نافذة');
  // مسودة جديدة انحفظت مرة، الحفظ التاني لنفس المسودة ما بيعتبرها مكررة مع حالها
  { const dv2 = { drafts: [{ id: 'dX', ref: 'S-Q-260030' }] };
    r = await save(dv2, {}, 'S-Q-260031'); eq(r.ok, true, 'أول حفظ لمسودة جديدة');
    eq(vm.runInContext('window.__mzNewDraftId', r.c), null, 'بعد الحفظ ما عادت تنحسب جديدة'); }
  r = await save({ drafts: [{ id: 'dA', ref: 'S-Q-260019' }], failList: true }, {}, 'S-Q-260019');
  eq([r.ok, r.saved.length], [true, 1], 'فشل فحص التكرار ما بيوقف الحفظ');

  console.log(`ref-seq: ${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
