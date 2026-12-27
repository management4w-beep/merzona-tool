/* 🏢 فحوصات «مبنى الزبون» (building-core.js) على مبنى مصطنع: قراءة FBX، كشف الفتحات، الدمج والتقسيم، القص، الشبكة، مطابقة العرض، الحفظ */
'use strict';
const zlib = require('zlib'), C = require('../building-core.js'), F = require('./building-fixture.js');
let pass = 0, fail = 0; const ok = (c, m) => { if(c) pass++; else { fail++; console.log('✗', m); } }, near = (a, b, e) => Math.abs(a - b) <= (e || 1), sum = (l) => l.reduce((a, b) => a + b, 0);
(async () => {
  // فك الضغط متل zlib بالضبط
  for(const [n, f] of [['فاضي', () => 0], ['مكرر', (i) => i % 7], ['عشوائي', (i) => (i * 2654435761 >>> 13) & 255]]) for(const len of [0, 1, 300, 70000]) for(const level of [0, 1, 9]){ const b = Buffer.from(Array.from({ length: len }, (_, i) => f(i))); ok(Buffer.compare(Buffer.from(C.inflate(new Uint8Array(zlib.deflateSync(b, { level })), len)), b) === 0, 'inflate ' + n + ' ' + len + ' ' + level); }
  // نفس المبنى بأربع أشكال ملفات ← نفس الفتحات بالمليمتر
  let first = null;
  for(const o of [{}, { ver: 7500 }, { up: 1 }, { unit: 100 }]){
    const M = C.clean(await C.readFbx(C.blobSource(new Blob([F.fbx(o, zlib)])))), D = C.detect(M), front = C.arrange(D.openings), t = JSON.stringify(o);
    ok(M.stat.veg === 1 && M.stat.far === 1 && M.objs.length === 68, 'الشجرة والقطعة البعيدة برّا ' + t + JSON.stringify(M.stat));
    const w = D.openings.filter((q) => q.kind === 'glass'), d = D.openings.filter((q) => q.kind === 'door');
    ok(w.length === 6 && w.every((q) => C.W(q) === 2000 && C.H(q) === 1500 && q.ext && q.face === 0 && q.hide.length === 5), 'ست شبابيك 2000×1500 بإطاراتها ' + t);
    ok(d.length === 1 && C.W(d[0]) === 1000 && C.H(d[0]) === 2200 && d[0].face === 1 && d[0].ext, 'باب 1000×2200 عالواجهة اليمنى ' + t);
    ok(front[2] === 1 && [0, 1, 2].every((f) => w.filter((q) => q.floor === f).length === 2), 'الواجهة الأمامية والطوابق ' + t);
    const k = D.openings.map((q) => [q.kind, C.W(q), C.H(q), q.floor, q.face, Math.round(q.u0), Math.round(q.v0)].join()).join('|'); if(!first) first = k; else ok(k === first, 'نفس النتيجة ' + t);
  }
  for(const [b, e] of [[Buffer.from('; FBX 7.4.0 project file\n' + ' '.repeat(200)), 'fbx-ascii'], [Buffer.alloc(300, 65), 'not-fbx'], [F.fbx({}, zlib).subarray(0, 20000), null]]){ let m = ''; try{ await C.readFbx(C.blobSource(new Blob([b]))); }catch(x){ m = x.message; } ok(e ? m === e : !!m, 'ملف غلط: ' + m); }

  const M = C.clean(F.model(C)), D = C.detect(M), ops = D.openings, lv = D.levels; C.arrange(ops); const w0 = ops.find((q) => q.kind === 'glass' && q.floor === 0 && q.u0 < 0), door = ops.find((q) => q.kind === 'door');
  // دمج من فوق لتحت
  const col = C.column(w0, ops); ok(col.length === 3 && col.every((q) => near(q.u0, w0.u0)), 'العمود = 3 شبابيك فوق بعض'); ok(C.row(w0, ops, 5000).length === 2, 'الصف = شباكين جنب بعض');
  ok(C.canMerge(col).ok && !C.canMerge([w0, door]).ok && !C.canMerge([w0]).ok, 'الدمج بس لنفس الحيط');
  const m = C.merge(col, lv); ok(C.W(m) === 2000 && C.H(m) === 2 * F.FH + F.WHT, 'المدموجة 2000×7900: ' + C.W(m) + '×' + C.H(m)); ok(col.every((q) => q.hide.every((h) => m.hide.includes(h))), 'كل الزجاج والإطارات القديمة مخفية');
  // كرتن وول: المجموع مضبوط، وألواح معتمة عند البلاطات
  const des = { sys: 'cw', spandrel: true, spUp: 100, spDown: 500, maxRow: 3000, color: 'black', glass: 'clear' }, g = C.grid(m, des, lv), sp = g.rows.filter((r) => r.k === 'spandrel');
  ok(sum(g.rows.map((r) => r.h)) === C.H(m) && g.rows.every((r) => sum(r.cells.map((c) => c.w)) === C.W(m) && r.h > 0 && r.h <= 3000), 'مجموع التقسيم = المقاس'); ok(sp.length === 2 && C.gridOk(g, C.W(m), C.H(m)), 'لوح معتم عند كل بلاطة');
  { let y = m.v1; const got = []; g.rows.forEach((r) => { if(r.k === 'spandrel') got.push([y, y - r.h]); y -= r.h; }); ok(C.insideLevels(m, lv).slice().sort((a, b) => b - a).every((l, i) => near(got[i][0], l + 100, 2) && near(got[i][1], l - 500, 2)), 'مكان اللوح المعتم: ' + JSON.stringify(got)); }
  // كل نظام وكل مقاس: مجموع مضبوط ونفس الشي بشجرة المصمم
  const leafs = (n) => (n.kind === 'leaf' ? 1 : (ok(Math.abs(sum(n.children.map((c) => c.frac)) - 100) < 1e-6, 'النسب = 100'), sum(n.children.map((c) => leafs(c.node)))));
  Object.keys(C.SYS).forEach((sys) => [[600, 600], [999, 1501], [2333, 2207], [7001, 3107]].forEach(([w, h]) => [1, 2, 3, 5].forEach((n) => { const o = { u0: 10.4, u1: 10.4 + w, v0: 3.3, v1: 3.3 + h, n: [0, 0, 1] }, q = C.grid(o, { sys, n, top: h > 1500 ? 400 : 0, color: 'black', glass: 'clear' }, []); ok(C.gridOk(q, w, h), 'شبكة ' + [sys, w, h, n]); ok(leafs(C.layout(q)) === sum(q.rows.map((r) => r.cells.length)), 'شجرة المصمم ' + [sys, w, h, n]); const r = C.refit(q, w + 137, h - 91); ok(C.gridOk(r, w + 137, h - 91), 'تغيير المقاس ' + [sys, w, h, n]); })));
  ok(JSON.stringify(C.setPart([1000, 1000, 1000], 0, 800)) === '[800,1200,1000]' || sum(C.setPart([1000, 1000, 1000], 0, 800)) === 3000, 'تعديل لوح: المجموع ثابت'); ok(C.setPart([1000, 1000], 0, 1990) === null, 'لوح أصغر من المسموح مرفوض');
  // تقسيم على الطوابق بيرجّع نفس المساحة
  const S = C.split(m, C.insideLevels(m, lv), lv); ok(S.length === 3 && sum(S.map(C.H)) === C.H(m) && S.every((q) => C.W(q) === 2000), 'التقسيم على البلاطات');
  // القص: حجم الحيط المقصوص = حجم الفتحة
  const wall = M.objs.find((o) => /Fe1/.test(o.name)), vol = (p, ix) => { let v = 0; for(let i = 0; i < ix.length; i += 3){ const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]); } return Math.abs(v / 6); };
  const area = (p, ix) => { let s = 0; for(let i = 0; i < ix.length; i += 3){ const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]; s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; };
  const bb = wall.bb, hole = { n: [0, 0, 1], u0: bb[0] + 500, u1: bb[0] + 1300, v0: bb[1] + 700, v1: bb[1] + 1900, d: bb[5], d0: bb[5] }; hole.floor = 1; const cut = C.cutTris(wall.pos, wall.idx, [C.cutBox(hole)]), a0 = area(wall.pos, wall.idx), a1 = area(cut, Array.from({ length: cut.length / 3 }, (_, i) => i));
  ok(near(a0 - a1, 2 * 800 * 1200, 50), 'القص شال بالضبط وجّين الفتحة 800×1200: ' + Math.round(a0 - a1)); ok(near(vol(wall.pos, wall.idx), (bb[3] - bb[0]) * (bb[4] - bb[1]) * (bb[5] - bb[2]), 1e5), 'الحيط الأصلي ما تغيّر');
  // مطابقة عرض السعر: مدموجة + شباك + باب + بند مو موجود
  const R = C.matchQuote(ops, [{ id: 'a', name: 'Glass Curtain wall', w: 2010, h: 7900, floor: 'الطابق الأرضي' }, { id: 'b', name: 'Hinged Window', w: 1990, h: 1490, floor: 'الطابق الأول' }, { id: 'c', name: 'Aluminum Door', w: 1000, h: 2200, floor: 'الطابق الأرضي' }, { id: 'd', name: 'Fixed Window Frame', w: 500, h: 500, floor: 'الطابق الثاني' }], lv);
  ok(R.matches[0] && R.matches[0].how === 'merge' && R.matches[0].ids.length === 3 && R.matches[0].exact, 'بند طويل ← دمج 3'); ok(R.matches[1] && R.matches[1].how === 'as' && R.matches[1].exact && ops.find((q) => q.id === R.matches[1].ids[0]).floor === 1, 'شباك بطابقو'); ok(R.matches[2] && R.matches[2].ids[0] === door.id, 'الباب'); ok(!R.matches[3], 'يلي مو موجود بيضل بلا فتحة');
  const used = R.matches.filter(Boolean).flatMap((q) => q.ids); ok(new Set(used).size === used.length && R.free.length === ops.length - used.length, 'ولا فتحة لبندين');
  // حفظ وفتح
  const st = { v: 1, name: 'فحص', ops: [m] }, u = C.unpack(await C.gz(await C.gz(C.pack(M, st)), true)); let e = 0; u.M.objs.forEach((o, i) => o.pos.forEach((v, j) => { e = Math.max(e, Math.abs(v - M.objs[i].pos[j])); })); ok(e < 0.5 && u.state.name === 'فحص' && u.M.objs.length === M.objs.length, 'الملف الخفيف بيرجع نفس المبنى ' + e);
  const D2 = C.detect(u.M); C.arrange(D2.openings); ok(D2.openings.map((q) => q.id + C.W(q) + 'x' + C.H(q)).join() === ops.map((q) => q.id + C.W(q) + 'x' + C.H(q)).join(), 'نفس الفتحات ونفس الأرقام بعد الفتح');
  for(const [b, t] of [[new Uint8Array(40), 'not-mzb'], [C.pack(M, st).subarray(0, 900), 'bad-mzb']]){ let x = ''; try{ C.unpack(b); }catch(q){ x = q.message; } ok(x === t || (t === 'bad-mzb' && x), 'ملف مشروع خربان: ' + x); }
  console.log(fail ? 'فشل ' + fail + ' من ' + (pass + fail) : 'كل الفحوصات نجحت: ' + pass); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
