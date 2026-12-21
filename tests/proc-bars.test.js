/* اختبارات حساب قضبان المشتريات (2026-12-21) - شغّل: node tests/proc-bars.test.js
   بيحمّل سكربتات procurement.html نفسها (بدون متصفح، مع صفحة وهمية بسيطة) وبيفحص أرقام حمدي:
   القضيب 6 م، كل المشروع بينجمع سوا، هدر 10%، خصمية 5 ملم من كل جهة، قفل + مقابل + عجلتين لكل درفة، الفيكس = كادر + بار كلوزر. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'procurement.html'), 'utf8');
const scripts = [...html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const engine = scripts.find(s => s.includes('Calculation engine'));
const app = scripts.find(s => s.includes('__mzProcTest'));
let pass = 0, fail = 0;
function eq(a, b, msg){ const ok = JSON.stringify(a) === JSON.stringify(b); if(ok) pass++; else { fail++; console.log('✗', msg, '\n   got:', JSON.stringify(a), '\n   want:', JSON.stringify(b)); } }
function load(savedRules){
  const store = {};
  if(savedRules) store['merzona-proc-rules-v1'] = JSON.stringify({ rules: savedRules, rev: 1 });
  const fake = () => new Proxy({ style: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } }, appendChild(){}, addEventListener(){}, setAttribute(){}, querySelector(){ return null; }, querySelectorAll(){ return []; } }, { get(t, k){ return t[k]; }, set(t, k, v){ t[k] = v; return true; } });
  const listeners = [];
  const document = { getElementById: fake, createElement: fake, addEventListener(e, f){ if(e === 'DOMContentLoaded') listeners.push(f); }, querySelectorAll: () => [], querySelector: () => null, body: fake(), activeElement: null };
  const ctx = { console, document, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    fetch: () => Promise.reject(new Error('offline')), setTimeout: () => 0, clearTimeout(){}, setInterval: () => 0, alert(){}, confirm(){ return true; }, location: { search: '', hash: '', href: '' }, navigator: {} };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(engine.replace(/^(\s*)const /gm, '$1var '), ctx);
  vm.runInContext(app, ctx);
  if(savedRules) ctx.__mzProcTest.setRules(JSON.parse(store['merzona-proc-rules-v1']).rules);
  return ctx;
}
const leaf = (w, h, f, v) => ({ type: 'leaf', w, h, [f]: v });
const sliding = (id, W, H, qty) => ({ id, type: 'sliding', name: id, qty: qty || 1, fixParts: [], refCode: '', tree: { type: 'split', dir: 'v', a: leaf(W / 2, H, 'sliding', true), b: leaf(W / 2, H, 'sliding', true) } });
const fixed = (id, W, H, qty) => ({ id, type: 'curtainwall', name: id, qty: qty || 1, refCode: '', tree: leaf(W, H, 'openable', false) });
const byKey = rows => Object.fromEntries(rows.map(r => [r.key, r.qty]));

let C = load(), T = C.__mzProcTest;
eq([T.rules().barLength, T.rules().wasteLinearPct], [6, 10], 'الافتراضي: قضيب 6 م وهدر 10%');

/* سحاب 2×2 درفتين (كل درفة 1×2) */
let s = sliding('S1', 2, 2);
eq(byKey(T.boq(s)), { outer_frame: 8.8, shutter: 8.8, interlock: 4.4, lock: 2, keeper: 2, rollers: 4, slide_handle: 2, glass: 4 }, 'سحاب 2×2: إطار 8 م، درفتين 12 م (8 شتر + 4 مسكّر)، +10% هدر، قفلين ومقابلين و4 عجلات');
eq(byKey(T.boq(s, { deduct: true })), { outer_frame: 8.76, shutter: 8.76, interlock: 4.38, lock: 2, keeper: 2, rollers: 4, slide_handle: 2, glass: 3.96 }, 'سحاب 2×2 مع خصمية 5 ملم من كل جهة (1.99×1.99)');
T.setItems([s]);
eq(T.summary().filter(g => g.unit === 'متر طولي').map(g => [g.bars, g.barsDed, g.leftover]), [[2, 2, 3.2], [2, 2, 3.2], [1, 1, 1.6]], 'سحاب 2×2: الإطار قضيبين (8.8 م من 12)');

/* فيكس 2×2 = كادر 8 م + بار كلوزر 8 م */
let f = fixed('F1', 2, 2);
eq(byKey(T.boq(f)), { fix_frame: 8.8, bar_closer: 8.8, glass: 4 }, 'فيكس 2×2: كادر + بار كلوزر محيط كامل');
eq(byKey(T.boq(f, { deduct: true })), { fix_frame: 8.76, bar_closer: 8.76, glass: 3.96 }, 'فيكس 2×2 مع الخصميات');

/* كرتن وول (اسمه بعرض السعر فيه كرتن/curtain) ← بلا بار كلوزر؛ وإذا اخترت "فيكس" بيرجع البار كلوزر */
let cw = fixed('cw', 2, 2); cw.name = 'Glass Curtain wall';
eq(byKey(T.boq(cw)), { main_tube: 8.8, glass: 4 }, 'كرتن وول: بلا بار كلوزر');
cw.name = 'نافذة الكرتن وول مقاس 10.5'; eq(Object.keys(byKey(T.boq(cw))).includes('bar_closer'), false, 'كرتن وول بالعربي: بلا بار كلوزر');
cw.frameKind = 'fix'; eq(byKey(T.boq(cw)).bar_closer, 8.8, 'اخترت فيكس للبند ← بار كلوزر 8.8');
let fk = fixed('F9', 2, 2); fk.frameKind = 'cw'; eq(byKey(T.boq(fk)).bar_closer, undefined, 'اخترت كرتن وول للبند ← بلا بار كلوزر');

/* فيكس وكرتن وول بنفس المشروع: بروفايلين مختلفين ← سطرين، ما بينجمعوا على نفس القضبان */
let cw2 = fixed('cw2', 3, 3); cw2.name = 'Glass Curtain wall';
T.setItems([fixed('F1', 2, 2), cw2]);
eq(T.summary().filter(g => g.unit === 'متر طولي').map(g => [g.material.slice(0, 10), g.qty, g.bars]), [['كادر الشبا', 8.8, 2], ['بار كلوزر ', 8.8, 2], ['تيوب كرتن ', 13.2, 3]], 'كادر الفيكس 8.8 ← 2، بار كلوزر 2، تيوب الكرتن وول 13.2 ← 3 (لحاله)');

/* مشروع فيه عدة فتحات: كل البروفايل بينجمع سوا وبعدين قضبان */
T.setItems([sliding('S1', 2, 2), sliding('S2', 1.5, 1.2, 3), sliding('S3', 3, 2.4), fixed('F1', 2, 2), fixed('F2', 1, 0.6, 4)]);
eq(T.summary().map(g => [g.qty, g.bars, g.qtyDed, g.barsDed]), [
  [38.5, 7, 38.29, 7], [38.5, 7, 38.29, 7], [17.6, 3, 17.49, 3], [10, '', 10, ''], [10, '', 10, ''], [20, '', 20, ''], [10, '', 10, ''], [23, '', 22.73, ''], [22.88, 4, 22.66, 4], [22.88, 4, 22.66, 4]
], 'المشروع: إطار 35 م ×1.1 = 38.5 ← 7 قضبان (مو قضبان لكل شباك لحاله)، فيكس 20.8 ×1.1 = 22.88 ← 4');

/* هدر المشروع: صفر هدر ← 8 م = قضيبين بالضبط وبتزيد 4 م (مثال حمدي) */
T.state().wastePct = 0; T.state().wasteTouched = true;
T.setItems([sliding('S1', 2, 2)]);
eq(T.summary()[0].qty + '|' + T.summary()[0].bars + '|' + T.summary()[0].leftover, '8|2|4', 'بدون هدر: 8 م ← قضيبين وبتزيد 4 م');
T.state().wasteTouched = false;

/* قواعد قديمة محفوظة (6.4 م، بلا هدر) ← 6 م و10% مرة وحدة، وبعدها الرقم يلي بتكتبه بيضل */
C = load({ barLength: 6.4, wasteLinearPct: 0, sliding: { rollersPerLeaf: 2, handlesPerLeaf: 1 } }); T = C.__mzProcTest;
eq([T.rules().barLength, T.rules().wasteLinearPct, T.rules().sliding.locksPerLeaf, T.rules().barStd6], [6, 10, 1, true], 'قواعد قديمة: 6.4 ← 6، هدر 0 ← 10%');
T.setRules({ barLength: 6.4, wasteLinearPct: 15, barStd6: true });
eq([T.rules().barLength, T.rules().wasteLinearPct], [6.4, 15], 'بعد التحديث: أي رقم بتكتبه بالإعدادات بيضل متل ما هو');

/* 🆕 حمدي: "درفة سحاب ثابتة يعني بدون عجلات ونفس المواد" - القسم الثابت جوّا السحّاب = درفة ثابتة (شتر + انترلوك + قفل + مقابل + مسكة، بلا عجلات، بلا فكس فريم ولا بار كلوزر) */
C = load(); T = C.__mzProcTest;
let half = { id: 'H1', type: 'sliding', name: 'H1', qty: 1, fixParts: [], refCode: '', tree: { type: 'split', dir: 'v', a: leaf(1, 2, 'sliding', true), b: leaf(1, 2, 'sliding', false) } };
eq(byKey(T.boq(half)), { outer_frame: 8.8, shutter: 8.8, interlock: 4.4, lock: 1, keeper: 1, rollers: 2, slide_handle: 2, glass: 4 }, 'سحاب 2×2 درفة متحركة + درفة ثابتة: نفس بروفايلات الدرفتين، قفل ومقابل وعجلتين للمتحركة بس');
eq(byKey(T.boq(s)).rollers, 4, 'سحاب درفتين متحركتين: 4 عجلات متل قبل');
let allFix = { id: 'F0', type: 'sliding', name: 'F0', qty: 1, fixParts: [], refCode: '', tree: leaf(1, 1, 'sliding', false) };
eq(byKey(T.boq(allFix)), { outer_frame: 4.4, shutter: 4.4, slide_handle: 1, glass: 1 }, 'سحاب كله قسم ثابت = درفة ثابتة وحدة بلا عجلات ولا قفل ولا مقابل');
eq(half.tree.b.sliding, false, 'الشجرة الأصلية ما بتتغيّر');

/* 🆕 حمدي: الباب = كادر عالحيط + زد بيتحرك، والزد غالباً قد الكادر */
let door = { id: 'D1', type: 'hinged', name: 'D1', qty: 1, width: 1, height: 2, fixParts: [], refCode: '' };
let db = byKey(T.boq(door));
eq([db.door_fix_frame, db.shutter_z], [5.5, 5.5], 'باب 1×2: الكادر 5 م (فوق + جنبين) والزد قده، +10% هدر');

console.log(fail ? '✗ ' + fail + ' فشل، ' + pass + ' نجح' : '✓ كل فحوصات قضبان المشتريات نجحت (' + pass + ')');
process.exit(fail ? 1 : 0);
