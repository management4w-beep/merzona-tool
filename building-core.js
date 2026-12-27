/* =====================================================================================
   🏢 مبنى الزبون - النواة (2026-12-27)
   طلب حمدي: "هاد ملف الثري دي تبع الزبون... بدي نزل تصميم النوافذ والكرتن وول عندو، وحتى اقدر ادمج
   نوافذ اذا بدي اعمل كرتن وول من فوق لتحت... الميزات يللي بدك تبنيها منستفيد منها لغير زباين".
   هون الحسابات بس (بلا رسم)، وبتشتغل بالمتصفح وبـ node (للفحوصات):
   1) readFbx: قارئ FBX بيقرا الملف قطعة قطعة من الجهاز (ملف 2.6 جيجا ما بينفتح بأي متصفح بالطريقة العادية): بيمشي على
      فهرس الملف وما بيفك إلا القطع يلي بدنا ياها. الشجر والنباتات والسيارات بتنعدّ وبتنترك.
   2) clean: بيشيل القطع البعيدة عن المبنى (عينات مواد، خلفيات، نسخ مرمية) وبيظبط الوحدة لملم.
   3) detect: بيلاقي فتحات الزجاج (لوح الزجاج + إطاره)، مقاسها، واجهتها، وطابقها.
   4) merge / grid / layouts: دمج الفتحات، تقسيم الكرتن وول على الطوابق، ونفس شجرة التقسيم (layout) تبع المصمم.
   5) matchQuote: ربط الفتحات ببنود عرض السعر حسب المقاس والطابق.
   كل الأطوال بالملم، والمحور Y لفوق.
   ===================================================================================== */
(function (root) {
'use strict';

/* ---------- فك ضغط zlib ---------- */
const LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258], LX = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
const DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577], DX = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
const CO = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
function huff(len, n){ // جدول مباشر: (طول الرمز << 16) | الرمز، والبتات معكوسة
  let max = 1; for(let i = 0; i < n; i++) if(len[i] > max) max = len[i];
  const cnt = new Uint16Array(17), next = new Uint16Array(17); for(let i = 0; i < n; i++) cnt[len[i]]++; cnt[0] = 0;
  for(let b = 1, c = 0; b <= 16; b++){ c = (c + cnt[b - 1]) << 1; next[b] = c; }
  const t = new Int32Array(1 << max).fill(-1);
  for(let i = 0; i < n; i++){ const l = len[i]; if(!l) continue; let c = next[l]++, r = 0; for(let b = 0; b < l; b++){ r = (r << 1) | (c & 1); c >>= 1; } for(let k = r; k < t.length; k += 1 << l) t[k] = (l << 16) | i; }
  return { t, m: t.length - 1 };
}
let FIXL = null, FIXD = null;
function inflate(src, size){ // src: Uint8Array بترويسة zlib، size: الحجم بعد الفك (معروف من الملف)
  const out = new Uint8Array(size); let ip = 2, op = 0, bb = 0, bn = 0;
  const need = (n) => { while(bn < n){ bb |= (ip < src.length ? src[ip++] : 0) << bn; bn += 8; } };
  const bits = (n) => { if(!n) return 0; need(n); const v = bb & ((1 << n) - 1); bb >>>= n; bn -= n; return v; };
  const sym = (h) => { need(15); const e = h.t[bb & h.m]; if(e < 0) throw new Error('bad-zlib'); const l = e >> 16; bb >>>= l; bn -= l; return e & 65535; };
  for(let last = 0; !last;){
    last = bits(1); const type = bits(2);
    if(type === 0){ bb = 0; ip -= bn >> 3; bn = 0; const n = src[ip] | (src[ip + 1] << 8); ip += 4; out.set(src.subarray(ip, ip + n), op); ip += n; op += n; continue; }
    let L, D;
    if(type === 1){ if(!FIXL){ const l = new Uint8Array(288); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288); FIXL = huff(l, 288); FIXD = huff(new Uint8Array(30).fill(5), 30); } L = FIXL; D = FIXD; }
    else if(type === 2){
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, cl = new Uint8Array(19); for(let i = 0; i < nc; i++) cl[CO[i]] = bits(3);
      const H = huff(cl, 19), len = new Uint8Array(nl + nd);
      for(let i = 0; i < nl + nd;){ const s = sym(H); if(s < 16) len[i++] = s; else { let p = 0, r; if(s === 16){ p = len[i - 1]; r = 3 + bits(2); } else if(s === 17) r = 3 + bits(3); else r = 11 + bits(7); while(r--) len[i++] = p; } }
      L = huff(len.subarray(0, nl), nl); D = huff(len.subarray(nl), nd);
    } else throw new Error('bad-zlib');
    for(;;){
      const s = sym(L); if(s === 256) break;
      if(s < 256){ out[op++] = s; continue; }
      let n = LB[s - 257] + bits(LX[s - 257]); const d = sym(D); let from = op - (DB[d] + bits(DX[d]));
      if(from < 0) throw new Error('bad-zlib'); while(n--) out[op++] = out[from++];
    }
  }
  return out;
}

/* ---------- قراءة الملف بالقطعة ---------- */
// src = { size, read(a, b) → Promise<ArrayBuffer> }
const blobSource = (f) => ({ size: f.size, read: (a, b) => f.slice(a, b).arrayBuffer() });
class Reader {
  constructor(src, win){ this.src = src; this.win = win || (1 << 18); this.a = 0; this.b = 0; this.u8 = new Uint8Array(0); this.dv = null; this.bytes = 0; }
  async at(p, n){ // بيرجع موقع p جوّا النافذة المحمّلة
    if(p < this.a || p + n > this.b){
      if(p + n > this.src.size) throw new Error('fbx-truncated');
      const e = Math.min(this.src.size, p + Math.max(n, this.win)), buf = await this.src.read(p, e);
      this.a = p; this.b = e; this.u8 = new Uint8Array(buf); this.dv = new DataView(buf); this.bytes += e - p;
    }
    return p - this.a;
  }
}
const TD = new TextDecoder('utf-8');
const D2R = Math.PI / 180;

/* ---------- مصفوفات 4×4 (بالعمود) ---------- */
const I4 = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function mul(a, b){ const o = new Array(16); for(let c = 0; c < 4; c++) for(let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
const tr = (v, s) => { const m = I4(); m[12] = v[0] * (s || 1); m[13] = v[1] * (s || 1); m[14] = v[2] * (s || 1); return m; };
const sc = (v) => { const m = I4(); m[0] = v[0]; m[5] = v[1]; m[10] = v[2]; return m; };
const rx = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
const ry = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; };
const rz = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
function euler(v, order){ const X = rx(v[0] * D2R), Y = ry(v[1] * D2R), Z = rz(v[2] * D2R); const o = [[Z,Y,X],[Y,Z,X],[X,Z,Y],[Z,X,Y],[Y,X,Z],[X,Y,Z]][order] || [Z,Y,X]; return mul(mul(o[0], o[1]), o[2]); }
const rotInv = (m) => [m[0],m[4],m[8],0, m[1],m[5],m[9],0, m[2],m[6],m[10],0, 0,0,0,1];
const det3 = (m) => m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
function fbxLocal(p){
  const g = (k, d) => (p[k] && p[k].length >= 3 ? p[k] : d), Z = [0,0,0], O = [1,1,1];
  const Rp = g('RotationPivot', Z), Sp = g('ScalingPivot', Z), ord = p.RotationOrder && +p.RotationOrder[0] || 0;
  let M = mul(mul(tr(g('Lcl Translation', Z)), tr(g('RotationOffset', Z))), tr(Rp));
  M = mul(mul(mul(M, euler(g('PreRotation', Z), 0)), euler(g('Lcl Rotation', Z), ord)), rotInv(euler(g('PostRotation', Z), 0)));
  M = mul(mul(mul(mul(M, tr(Rp, -1)), tr(g('ScalingOffset', Z))), tr(Sp)), mul(sc(g('Lcl Scaling', O)), tr(Sp, -1)));
  const G = mul(mul(tr(g('GeometricTranslation', Z)), euler(g('GeometricRotation', Z), 0)), sc(g('GeometricScaling', O)));
  return [M, G];
}

/* ---------- شو منترك ---------- */
const VEG = /tree|plant|leaf|leaves|trunk|bark|grass|lawn|flower|petal|shrub|bush|hedge|\bivy\b|vines?_|stem_|yucca|sedum|salvia|geranium|ligustrum|aquilegia|hornbeam|dalea|ligularia|palm|cactus|rock |riverstone|pebble|gravel|شجر|نبات|عشب/i;
const EXTRA = /^car$|vehicle|sedan|people|person|human|_mat$|سيار/i;
const HEAVY = 150000; // أكتر من هيك لقطعة وحدة = تفصيل ديكور (سيارة، تمثال...) مش حيط ولا شباك

/* ---------- FBX ثنائي ---------- */
async function readFbx(src, onP, opt){
  opt = opt || {}; const R = new Reader(src), say = onP || (() => {});
  let o = await R.at(0, Math.min(64, src.size));
  if(TD.decode(R.u8.subarray(o, o + 18)) !== 'Kaydara FBX Binary') throw new Error(/^\s*;\s*FBX/.test(TD.decode(R.u8.subarray(0, 64))) ? 'fbx-ascii' : 'not-fbx');
  const ver = R.dv.getUint32(o + 23, true), big = ver >= 7500, H = big ? 25 : 13;
  const u64 = (dv, p) => dv.getUint32(p, true) + dv.getUint32(p + 4, true) * 4294967296;
  async function node(p){ // ترويسة عنصر
    let q = await R.at(p, H + 255 > src.size - p ? src.size - p : H + 255); const dv = R.dv;
    const end = big ? u64(dv, q) : dv.getUint32(q, true); if(!end) return null;
    const np = big ? u64(dv, q + 8) : dv.getUint32(q + 4, true), pl = big ? u64(dv, q + 16) : dv.getUint32(q + 8, true), nl = R.u8[q + H - 1];
    return { name: TD.decode(R.u8.subarray(q + H, q + H + nl)), start: p, end, np, pl, pp: p + H + nl, cp: p + H + nl + pl };
  }
  async function props(n, arrays){ // الخصائص؛ المصفوفات الكبيرة بترجع عددها بس إلا إذا طلبناها
    const out = []; let p = n.pp;
    for(let i = 0; i < n.np; i++){
      let q = await R.at(p, Math.min(14, src.size - p)); const t = String.fromCharCode(R.u8[q]), dv = R.dv; q++; p++;
      if(t === 'Y'){ out.push(dv.getInt16(q, true)); p += 2; } else if(t === 'C' || t === 'B'){ out.push(R.u8[q]); p += 1; }
      else if(t === 'I'){ out.push(dv.getInt32(q, true)); p += 4; } else if(t === 'F'){ out.push(dv.getFloat32(q, true)); p += 4; }
      else if(t === 'D'){ out.push(dv.getFloat64(q, true)); p += 8; } else if(t === 'L'){ out.push(String(dv.getBigInt64(q, true))); p += 8; }
      else if(t === 'S' || t === 'R'){ const l = dv.getUint32(q, true); p += 4; if(t === 'S'){ const z = await R.at(p, l); out.push(TD.decode(R.u8.subarray(z, z + l))); } else out.push(null); p += l; }
      else if('fdlib'.includes(t)){
        const cnt = dv.getUint32(q, true), enc = dv.getUint32(q + 4, true), cl = dv.getUint32(q + 8, true); p += 12;
        if(!arrays) out.push({ n: cnt });
        else { const z = await R.at(p, cl), raw = R.u8.subarray(z, z + cl), bs = { f: 4, d: 8, l: 8, i: 4, b: 1 }[t] * cnt, u = enc ? inflate(raw, bs) : raw.slice(0, bs); const C = { f: Float32Array, d: Float64Array, i: Int32Array, b: Uint8Array, l: Float64Array }[t]; out.push(new C(u.buffer, 0, t === 'l' ? cnt : cnt)); }
        p += cl;
      } else throw new Error('fbx-prop');
    }
    return out;
  }
  async function kids(n, fn){ let p = n.cp; while(p < n.end - H){ const c = await node(p); if(!c) break; if((await fn(c)) === false) break; p = c.end; } }
  async function p70(n){ const d = {}; await kids(n, async (c) => { if(c.name !== 'Properties70') return; await kids(c, async (e) => { const v = await props(e); d[v[0]] = v.slice(4); }); return false; }); return d; }

  const geos = new Map(), models = new Map(), mats = new Map(), par = new Map(), geoOf = new Map(), matOf = new Map(); let up = 1, unit = 1, app = '';
  let p = 27;
  while(p < src.size){
    const n = await node(p); if(!n) break;
    if(n.name === 'GlobalSettings'){ const d = await p70(n); if(d.UpAxis) up = +d.UpAxis[0]; if(d.UnitScaleFactor) unit = +d.UnitScaleFactor[0]; }
    else if(n.name === 'FBXHeaderExtension') await kids(n, async (c) => { if(c.name === 'SceneInfo'){ const d = await p70(c); app = String((d['Original|ApplicationName'] || [''])[0] || ''); } });
    else if(n.name === 'Objects'){
      let k = 0;
      await kids(n, async (c) => {
        if(++k % 200 === 0){ say('scan', (c.start - n.start) / (n.end - n.start), geos.size); await new Promise((r) => setTimeout(r)); }
        if(c.name !== 'Geometry' && c.name !== 'Model' && c.name !== 'Material') return;
        const v = await props(c), id = v[0], nm = String(v[1] || '').split('\0')[0];
        if(c.name === 'Geometry'){
          if(v[2] !== 'Mesh') return; const g = { start: c.start, end: c.end, nv: 0, ni: 0 };
          await kids(c, async (e) => { if(e.name === 'Vertices') g.nv = (await props(e))[0].n / 3; else if(e.name === 'PolygonVertexIndex'){ g.ni = (await props(e))[0].n; return false; } });
          geos.set(id, g);
        } else if(c.name === 'Model') models.set(id, { name: nm, p: await p70(c) });
        else { const d = await p70(c), num = (x) => (x && x.length >= 3 ? [+x[0], +x[1], +x[2]] : null); mats.set(id, { name: nm, rgb: num(d.DiffuseColor) || num(d.Diffuse) || [0.6, 0.6, 0.6], a: d.TransparencyFactor && +d.TransparencyFactor[0] > 0 ? 1 - Math.min(1, +d.TransparencyFactor[0]) : d.Opacity ? +d.Opacity[0] : 1 }); }
      });
    } else if(n.name === 'Connections') await kids(n, async (c) => { const v = await props(c); if(v[0] !== 'OO') return; const a = v[1], b = v[2]; if(models.has(a)) par.set(a, b); else if(geos.has(a)) (geoOf.get(b) || geoOf.set(b, []).get(b)).push(a); else if(mats.has(a)) (matOf.get(b) || matOf.set(b, []).get(b)).push(a); });
    p = n.end;
  }
  const loc = new Map(); models.forEach((m, k) => loc.set(k, fbxLocal(m.p))); const wc = new Map();
  const world = (k) => { let w = wc.get(k); if(!w){ const q = par.get(k); w = mul(q && loc.has(q) ? world(q) : (up === 2 ? rx(-Math.PI / 2) : I4()), loc.get(k)[0]); wc.set(k, w); } return w; };
  const chain = (k) => { const a = []; let q = par.get(k); while(q && models.has(q)){ a.unshift(models.get(q).name); q = par.get(q); } return a.join('/'); };
  // شو منفك وشو منترك
  const todo = [], stat = { total: 0, totalTris: 0, kept: 0, tris: 0, veg: 0, extra: 0, far: 0, bytes: 0, size: src.size, app, ver };
  models.forEach((m, k) => (geoOf.get(k) || []).forEach((gi) => {
    const g = geos.get(gi), ml = (matOf.get(k) || []).map((i) => mats.get(i)), tag = m.name + ' ' + chain(k); if(!g || !g.ni) return; const t = Math.round(g.ni / 2.6); stat.total++; stat.totalTris += t;
    if(VEG.test(tag) || (ml.length && ml.some((x) => /leaf|leaves|trunk|flower|bark|petal/i.test(x.name)))){ stat.veg++; return; }
    if(EXTRA.test(m.name) || g.ni > HEAVY){ stat.extra++; return; }
    todo.push({ k, g, name: m.name, chain: chain(k), mats: matOf.get(k) || [] });
  }));
  // إذا ضل كتير: منترك الأكثف (مثلثات كتير بحجم صغير) لحد ما يصير خفيف
  const cap = opt.cap || 1500000; let sum = todo.reduce((a, x) => a + x.g.ni, 0);
  if(sum > cap){ todo.sort((a, b) => a.g.ni - b.g.ni); while(sum > cap && todo.length > 1){ sum -= todo.pop().g.ni; stat.extra++; } }
  todo.sort((a, b) => a.g.start - b.g.start);
  const outMats = [], mIdx = new Map(), objs = [];
  const matI = (id) => { const key = id == null ? '-' : id; if(!mIdx.has(key)){ const m = id != null && mats.get(id) || { name: '', rgb: [0.6, 0.6, 0.6], a: 1 }; mIdx.set(key, outMats.length); outMats.push({ name: m.name, rgb: m.rgb.map((x) => Math.max(0, Math.min(1, x))), a: m.a }); } return mIdx.get(key); };
  for(let i = 0; i < todo.length; i++){
    if(i % 60 === 0){ say('read', i / todo.length, i); await new Promise((r) => setTimeout(r)); }
    const x = todo[i], gn = await node(x.g.start); let V = null, I = null, LM = null, lmMap = '';
    await kids(gn, async (e) => {
      if(e.name === 'Vertices') V = (await props(e, true))[0]; else if(e.name === 'PolygonVertexIndex') I = (await props(e, true))[0];
      else if(e.name === 'LayerElementMaterial' && !LM) await kids(e, async (z) => { if(z.name === 'MappingInformationType') lmMap = (await props(z))[0]; else if(z.name === 'Materials') LM = (await props(z, true))[0]; });
    });
    if(!V || !I) continue;
    const M = mul(world(x.k), loc.get(x.k)[1]), flip = det3(M) < 0, nv = V.length / 3, P = new Float64Array(V.length);
    for(let v = 0; v < nv; v++){ const a = V[v * 3], b = V[v * 3 + 1], c = V[v * 3 + 2]; P[v * 3] = M[0] * a + M[4] * b + M[8] * c + M[12]; P[v * 3 + 1] = M[1] * a + M[5] * b + M[9] * c + M[13]; P[v * 3 + 2] = M[2] * a + M[6] * b + M[10] * c + M[14]; }
    const by = new Map(); let s = 0, poly = 0;
    for(let q = 0; q < I.length; q++) if(I[q] < 0){
      const mi = matI(x.mats[LM ? (lmMap === 'AllSame' ? LM[0] : LM[poly]) || 0 : 0] ?? x.mats[0]); let L = by.get(mi); if(!L) by.set(mi, L = []);
      const f = I[s]; for(let j = s + 1; j < q; j++){ const b = I[j], c = j + 1 === q ? -I[q] - 1 : I[j + 1]; flip ? L.push(f, c, b) : L.push(f, b, c); } s = q + 1; poly++;
    }
    by.forEach((L, mi) => objs.push(compact({ name: x.name, chain: x.chain, m: mi }, P, L)));
  }
  stat.bytes = R.bytes; say('read', 1, todo.length);
  return { objs, mats: outMats, unit: unit * 10, stat };
}
// بيضم الرؤوس المتطابقة وبيخلي بس المستعمل
function compact(o, P, L){
  const map = new Map(), pos = [], idx = new Uint32Array(L.length);
  for(let i = 0; i < L.length; i++){ const v = L[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2], k = x.toFixed(2) + ',' + y.toFixed(2) + ',' + z.toFixed(2); let n = map.get(k); if(n === undefined){ n = pos.length / 3; map.set(k, n); pos.push(x, y, z); } idx[i] = n; }
  o.pos = Float32Array.from(pos); o.idx = idx; o.bb = bbox(o.pos); return o;
}
function bbox(p){ const b = [1/0, 1/0, 1/0, -1/0, -1/0, -1/0]; for(let i = 0; i < p.length; i += 3) for(let k = 0; k < 3; k++){ const v = p[i + k]; if(v < b[k]) b[k] = v; if(v > b[k + 3]) b[k + 3] = v; } return b; }


/* ---------- تنظيف: القطع البعيدة، الوحدة، الكثافة ---------- */
const GLASS_N = /glaz|glass|window|زجاج|شباك|نافذ/i, FRAME_N = /mullion|transom|frame|profile|sash|إطار|اطار|بروفيل/i, DOOR_N = /door|single-flush|double-flush|باب/i, NOTGLASS = /rail|baluster|handrail|canopy|lamp|light|fence|درابزين/i;
const isGlassMat = (m) => m && (m.a < 0.72 || /glass|glaz|زجاج/i.test(m.name));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function clean(model, opt){
  opt = opt || {}; let objs = model.objs.filter((o) => o.idx.length >= 3); const st = Object.assign({}, model.stat || {});
  // الوحدة: المكتوبة بالملف أول، بس إذا طلعت الشبابيك بارتفاع مو منطقي منجرّب غيرها (كتير ملفات ملم ومكتوب عليها سم)
  const gl = objs.filter((o) => isGlassMat(model.mats[o.m]) && !NOTGLASS.test(o.name)).map((o) => o.bb[4] - o.bb[1]).filter((h) => h > 0).sort((a, b) => a - b), mid = gl.length ? gl[gl.length >> 1] : 0;
  const all = objs.map((o) => o.bb[4]).sort((a, b) => a - b), low = objs.map((o) => o.bb[1]).sort((a, b) => a - b), H = all.length ? all[Math.floor(all.length * 0.98)] - low[Math.floor(low.length * 0.05)] : 1;
  const fits = (k) => (mid ? mid * k >= 350 && mid * k <= 9000 : true) && H * k >= 2200 && H * k <= 400000;
  let k = opt.scale || [model.unit || 10, 1, 10, 1000, 25.4, 304.8].find(fits) || model.unit || 1;
  // الموقع: أكبر مجموعة قطع متلاصقة (العينات والخلفيات والنسخ المرمية بعيد بتطلع برّا)
  const n = objs.length, up = Array.from({ length: n }, (_, i) => i), f = (i) => { while(up[i] !== i) i = up[i] = up[up[i]]; return i; }, g = 600 / k;
  const ord = objs.map((o, i) => i).sort((a, b) => objs[a].bb[0] - objs[b].bb[0]);
  for(let a = 0; a < n; a++){ const A = objs[ord[a]].bb; for(let b = a + 1; b < n; b++){ const B = objs[ord[b]].bb; if(B[0] > A[3] + g) break; if(B[1] <= A[4] + g && A[1] <= B[4] + g && B[2] <= A[5] + g && A[2] <= B[5] + g) up[f(ord[a])] = f(ord[b]); } }
  const grp = new Map(); objs.forEach((o, i) => { const r = f(i); (grp.get(r) || grp.set(r, []).get(r)).push(o); });
  let best = null, bs = -1; grp.forEach((l) => { const s = l.length * (1 + l.filter((o) => isGlassMat(model.mats[o.m])).length); if(s > bs){ bs = s; best = l; } });
  st.far = objs.length - (best ? best.length : 0); objs = best || [];
  // قطع كثيفة جداً (تفاصيل صغيرة بآلاف المثلثات): منتركها
  const m2 = (b) => { const x = (b[3] - b[0]) * k / 1000, y = (b[4] - b[1]) * k / 1000, z = (b[5] - b[2]) * k / 1000; return 2 * (x * y + y * z + x * z) + 0.01; };
  const thin = objs.filter((o) => !(o.idx.length / 3 > 1500 && o.idx.length / 3 / m2(o.bb) > 900)); st.extra = (st.extra || 0) + objs.length - thin.length; objs = thin;
  // ملم، والأرض عالصفر، والمبنى بالنص
  const B = [1/0, 1/0, 1/0, -1/0, -1/0, -1/0]; objs.forEach((o) => { for(let i = 0; i < 3; i++){ B[i] = Math.min(B[i], o.bb[i]); B[i + 3] = Math.max(B[i + 3], o.bb[i + 3]); } });
  const walls = objs.filter((o) => /wall|column|جدار|حيط|عمود/i.test(o.name)), src2 = walls.length > 8 ? walls : objs, c = [0, 2].map((i) => { const v = src2.map((o) => (o.bb[i] + o.bb[i + 3]) / 2).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; });
  const off = [c[0], opt.y0 != null ? opt.y0 : B[1], c[1]];
  objs.forEach((o) => { const p = o.pos; for(let i = 0; i < p.length; i += 3){ p[i] = (p[i] - off[0]) * k; p[i + 1] = (p[i + 1] - off[1]) * k; p[i + 2] = (p[i + 2] - off[2]) * k; } o.bb = bbox(p); });
  st.kept = objs.length; st.tris = objs.reduce((a, o) => a + o.idx.length / 3, 0);
  return { objs, mats: model.mats, scale: k, off, stat: st };
}

/* ---------- ألواح الزجاج: كل قطعة ← ألواح مستوية عمودية ---------- */
function parts(o){ // تفكيك القطعة لأجزاء منفصلة
  const nv = o.pos.length / 3, up = new Int32Array(nv).map((_, i) => i), f = (i) => { while(up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for(let i = 0; i < o.idx.length; i += 3){ const a = f(o.idx[i]); up[f(o.idx[i + 1])] = a; up[f(o.idx[i + 2])] = f(a); }
  const m = new Map(); for(let i = 0; i < o.idx.length; i += 3){ const r = f(o.idx[i]); (m.get(r) || m.set(r, []).get(r)).push(i); } return [...m.values()];
}
const sub = (p, a, b) => [p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]];
function planes(o, tris){ // أكبر سطوح مستوية بهالجزء (الاتجاه بلا إشارة)
  const G = []; let sum = 0;
  for(const t of tris){
    const a = o.idx[t], b = o.idx[t + 1], c = o.idx[t + 2], u = sub(o.pos, b, a), v = sub(o.pos, c, a);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const L = Math.hypot(n[0], n[1], n[2]); if(L < 1) continue;
    const A = L / 2; n = n.map((x) => x / L); if(n[0] < -1e-6 || (Math.abs(n[0]) <= 1e-6 && n[2] < 0)) n = n.map((x) => -x); sum += A;
    let g = G.find((q) => q.n[0] * n[0] + q.n[1] * n[1] + q.n[2] * n[2] > 0.9995); if(!g) G.push(g = { n, A: 0, t: [] }); g.A += A; g.t.push(t);
  }
  G.forEach((g) => { g.share = g.A / (sum || 1); }); return G.sort((a, b) => b.A - a.A);
}
// مستوى عمودي: u أفقي مع الواجهة، v لفوق
const axisU = (n) => [n[2], 0, -n[0]];
function rectOf(o, tris, n){ const u = axisU(n); let u0 = 1/0, u1 = -1/0, v0 = 1/0, v1 = -1/0, d0 = 1/0, d1 = -1/0; const p = o.pos; for(const t of tris) for(let k = 0; k < 3; k++){ const i = o.idx[t + k] * 3, a = p[i] * u[0] + p[i + 2] * u[2], d = p[i] * n[0] + p[i + 2] * n[2], v = p[i + 1]; if(a < u0) u0 = a; if(a > u1) u1 = a; if(v < v0) v0 = v; if(v > v1) v1 = v; if(d < d0) d0 = d; if(d > d1) d1 = d; } return { u0, u1, v0, v1, d0, d1 }; }
function panels(M){
  const out = [];
  M.objs.forEach((o, oi) => {
    const mat = M.mats[o.m], tag = o.name + ' ' + (o.chain || ''), glass = isGlassMat(mat) || (/system panel glaz/i.test(o.name) && mat && mat.rgb), door = DOOR_N.test(o.name);
    if(NOTGLASS.test(tag) || (!glass && !door)) return;
    if(door && !isGlassMat(mat)){ // باب: صندوقه كامل
      const G = planes(o, o.idx.length ? Array.from({ length: o.idx.length / 3 }, (_, i) => i * 3) : []).filter((g) => Math.abs(g.n[1]) < 0.1)[0]; if(!G) return;
      const r = rectOf(o, Array.from({ length: o.idx.length / 3 }, (_, i) => i * 3), G.n); if(r.u1 - r.u0 > 500 && r.v1 - r.v0 > 1600 && r.v1 - r.v0 < 4000) out.push(Object.assign(r, { n: G.n, oi: [oi], kind: 'door' })); return;
    }
    parts(o).forEach((t) => planes(o, t).filter((g) => Math.abs(g.n[1]) < 0.17 && g.share > 0.24).slice(0, 3).forEach((g) => {
      const n0 = Math.hypot(g.n[0], g.n[2]), n = [g.n[0] / n0, 0, g.n[2] / n0], r = rectOf(o, g.t, n), w = r.u1 - r.u0, h = r.v1 - r.v0;
      if(w < 180 || h < 180 || r.d1 - r.d0 > 260) return; out.push(Object.assign(r, { n, oi: [oi], kind: 'glass' }));
    }));
  });
  return out;
}

/* ---------- أشعة (حتى نعرف برّا من جوّا، ووين وجه الحيط) ---------- */
class Rays {
  constructor(M, skip){ // شبكة خشنة على XZ لتسريع الفحص
    this.M = M; this.c = 1500; this.g = new Map(); const S = skip || (() => false);
    M.objs.forEach((o, oi) => { if(S(o, oi)) return; const p = o.pos, I = o.idx; for(let t = 0; t < I.length; t += 3){ const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; const x0 = Math.floor(Math.min(p[a], p[b], p[c]) / this.c), x1 = Math.floor(Math.max(p[a], p[b], p[c]) / this.c), z0 = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / this.c), z1 = Math.floor(Math.max(p[a + 2], p[b + 2], p[c + 2]) / this.c); for(let x = x0; x <= x1; x++) for(let z = z0; z <= z1; z++){ const k = x * 4096 + z; (this.g.get(k) || this.g.set(k, []).get(k)).push(oi, t); } } });
  }
  cast(O, D, max){ // D أفقي بطول 1 ← أقرب إصابة (المسافة أو Infinity)
    let best = max || 1e9, obj = -1; const seen = new Set(), n = Math.ceil(Math.min(best, 80000) / (this.c * 0.5));
    for(let i = 0; i <= n; i++){
      const s = i * this.c * 0.5; if(s - this.c > best) break; const k = Math.floor((O[0] + D[0] * s) / this.c) * 4096 + Math.floor((O[2] + D[2] * s) / this.c); if(seen.has(k)) continue; seen.add(k);
      const L = this.g.get(k); if(!L) continue;
      for(let q = 0; q < L.length; q += 2){ if(this.no && this.no(L[q], O[1])) continue; const o = this.M.objs[L[q]], t = L[q + 1], d = tri(O, D, o.pos, o.idx[t] * 3, o.idx[t + 1] * 3, o.idx[t + 2] * 3); if(d > 1 && d < best){ best = d; obj = L[q]; } }
    }
    return { d: obj < 0 ? Infinity : best, o: obj };
  }
}
function tri(O, D, p, a, b, c){
  const e1x = p[b] - p[a], e1y = p[b + 1] - p[a + 1], e1z = p[b + 2] - p[a + 2], e2x = p[c] - p[a], e2y = p[c + 1] - p[a + 1], e2z = p[c + 2] - p[a + 2];
  const hx = D[1] * e2z - D[2] * e2y, hy = D[2] * e2x - D[0] * e2z, hz = D[0] * e2y - D[1] * e2x, A = e1x * hx + e1y * hy + e1z * hz; if(A > -1e-7 && A < 1e-7) return -1;
  const f = 1 / A, sx = O[0] - p[a], sy = O[1] - p[a + 1], sz = O[2] - p[a + 2], u = f * (sx * hx + sy * hy + sz * hz); if(u < 0 || u > 1) return -1;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (D[0] * qx + D[1] * qy + D[2] * qz); if(v < 0 || u + v > 1) return -1;
  return f * (e2x * qx + e2y * qy + e2z * qz);
}

/* ---------- الطوابق: أكبر سطوح أفقية ---------- */
function levels(M){
  const H = new Map();
  M.objs.forEach((o) => { if(isGlassMat(M.mats[o.m]) || /ceiling|asphalt|road|pavement/i.test(o.name)) return; const p = o.pos; for(let t = 0; t < o.idx.length; t += 3){ const a = o.idx[t], b = o.idx[t + 1], c = o.idx[t + 2], u = sub(p, b, a), v = sub(p, c, a), nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], L = Math.hypot(nx, ny, nz); if(L < 1 || ny / L < 0.97) continue; const y = Math.round(p[a * 3 + 1] / 50) * 50; H.set(y, (H.get(y) || 0) + L / 2e6); } });
  const L = [...H].map(([y, a]) => ({ y, a })).sort((a, b) => b.y - a.y), big = Math.max(1, ...L.map((x) => x.a)), out = [];
  // من فوق لتحت: كل سطح كبير بعيد عن يلي فوقه بارتفاع طابق
  L.forEach((x) => { if(x.a < big * 0.33 || x.a < 8) return; const up = out[out.length - 1]; if(!up || up.y - x.y >= 2200) out.push(x); else if(x.a > up.a * 1.6 && (!out[out.length - 2] || out[out.length - 2].y - x.y >= 2200)) out[out.length - 1] = x; });
  return out.reverse();
}

/* ---------- كشف الفتحات ---------- */
const FLOORS = ['الطابق الأرضي', 'الطابق الأول', 'الطابق الثاني', 'الطابق الثالث', 'الطابق الرابع', 'الطابق الخامس', 'الطابق السادس', 'الطابق السابع', 'الطابق الثامن', 'الطابق التاسع', 'الطابق العاشر'];
const floorName = (i) => (i < 0 ? 'تحت الأرضي' : FLOORS[i] || 'الطابق ' + i);
const P3 = (n, u, v, d) => { const U = axisU(n); return [U[0] * u + n[0] * d, v, U[2] * u + n[2] * d]; };
function detect(M, opt){
  opt = opt || {}; const gap = opt.gap || 130, lv = levels(M), P = panels(M);
  // إطارات: قطع رفيعة معتمة ملاصقة للزجاج (منضمها للمقاس، ومنخفيها لما نركّب تصميمنا)
  const frames = []; M.objs.forEach((o, oi) => { if(isGlassMat(M.mats[o.m]) || NOTGLASS.test(o.name)) return; const b = o.bb, d = [b[3] - b[0], b[4] - b[1], b[5] - b[2]].sort((x, y) => x - y); if(FRAME_N.test(o.name) || (d[0] <= 170 && d[1] <= 260 && d[2] > 300 && o.idx.length < 600)) frames.push({ oi, bb: b }); });
  // 1) ألواح بنفس المستوى ومتلاصقة = فتحة وحدة
  const n = P.length, up = P.map((_, i) => i), f = (i) => { while(up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for(let a = 0; a < n; a++) for(let b = a + 1; b < n; b++){ const A = P[a], B = P[b]; if(A.kind !== B.kind || A.n[0] * B.n[0] + A.n[2] * B.n[2] < 0.999 || Math.max(A.d0, B.d0) - Math.min(A.d1, B.d1) > 90) continue; const gu = Math.max(A.u0, B.u0) - Math.min(A.u1, B.u1), gv = Math.max(A.v0, B.v0) - Math.min(A.v1, B.v1); if((gu <= gap && gv <= -150) || (gv <= gap && gu <= -150)) up[f(b)] = f(a); }
  const G = new Map(); P.forEach((p, i) => { const r = f(i); (G.get(r) || G.set(r, []).get(r)).push(p); });
  const rays = new Rays(M, (o) => isGlassMat(M.mats[o.m])), full = new Rays(M), ctr = [0, 0, 0]; { const w = M.objs.filter((o) => /wall|column|floor/i.test(o.name)), s = w.length ? w : M.objs; ctr[0] = s.reduce((a, o) => a + (o.bb[0] + o.bb[3]) / 2, 0) / s.length; ctr[2] = s.reduce((a, o) => a + (o.bb[2] + o.bb[5]) / 2, 0) / s.length; }
  const out = [];
  G.forEach((ps) => {
    const r = { u0: 1/0, u1: -1/0, v0: 1/0, v1: -1/0, d0: 1/0, d1: -1/0 }; ps.forEach((p) => { r.u0 = Math.min(r.u0, p.u0); r.u1 = Math.max(r.u1, p.u1); r.v0 = Math.min(r.v0, p.v0); r.v1 = Math.max(r.v1, p.v1); r.d0 = Math.min(r.d0, p.d0); r.d1 = Math.max(r.d1, p.d1); });
    let nn = ps[0].n, w = r.u1 - r.u0, h = r.v1 - r.v0; if(w < 300 || h < 300) return;
    // 2) الإطار حوالين الزجاج
    const hide = new Set(); ps.forEach((p) => p.oi.forEach((i) => hide.add(i))); const U = axisU(nn), dm = (r.d0 + r.d1) / 2, g0 = Object.assign({}, r); let divs = [];
    if(ps[0].kind === 'glass') for(let pass = 0; pass < 2; pass++) frames.forEach((q) => {
      if(hide.has(q.oi)) return; const b = q.bb; let a0 = 1/0, a1 = -1/0, d0 = 1/0, d1 = -1/0; for(const x of [b[0], b[3]]) for(const z of [b[2], b[5]]){ const a = x * U[0] + z * U[2], d = x * nn[0] + z * nn[2]; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); }
      if(d1 < dm - 170 || d0 > dm + 170 || d1 - d0 > 320) return; const vert = b[4] - b[1] > a1 - a0;
      if(vert ? a1 - a0 > 170 : b[4] - b[1] > 170) return; // عريضة = مو إطار
      if(a1 < g0.u0 - 70 || a0 > g0.u1 + 70 || b[4] < g0.v0 - 70 || b[1] > g0.v1 + 70) return; if(a0 < g0.u0 - 200 || a1 > g0.u1 + 200 || b[1] < g0.v0 - 200 || b[4] > g0.v1 + 200) return;
      if(vert ? Math.min(b[4], g0.v1) - Math.max(b[1], g0.v0) < 0.12 * h : Math.min(a1, g0.u1) - Math.max(a0, g0.u0) < 0.12 * w) return;
      hide.add(q.oi); r.u0 = Math.min(r.u0, a0); r.u1 = Math.max(r.u1, a1); r.v0 = Math.min(r.v0, b[1]); r.v1 = Math.max(r.v1, b[4]); if(vert) divs.push((a0 + a1) / 2);
    });
    w = r.u1 - r.u0; h = r.v1 - r.v0;
    // 3) جهة برّا: الجهة المفتوحة أكتر، وإذا التنتين متل بعض فالأبعد عن مركز المبنى
    const free = (s) => { let k = 0, c = 0; const D = [nn[0] * s, 0, nn[2] * s]; for(const a of [0.2, 0.5, 0.8]) for(const b of [0.3, 0.75]){ const O = P3(nn, r.u0 + w * a, r.v0 + h * b, dm + s * 60), x = rays.cast(O, D, 60000); c++; if(x.d > 9000) k++; } return k / c; };
    const fp = free(1), fm = free(-1), rail = ps[0].kind === 'glass' && (h <= 1250 || (lv.length && r.v0 < lv[0].y - 600 && r.v1 < lv[0].y + 1800)) && divs.length === 0 && hide.size - ps.length < 2 && !/system panel/i.test(ps.map((p) => M.objs[p.oi[0]].name).join()), roof = (q) => rays.cast(P3(nn, (r.u0 + r.u1) / 2, r.v0 + h / 2, dm + q * 700), [0, 1, 0], 60000).o >= 0, fence = fp >= 0.99 && fm >= 0.99 && hide.size < 3 && !roof(1) && !roof(-1), c0 = P3(nn, (r.u0 + r.u1) / 2, 0, dm), away = (c0[0] - ctr[0]) * nn[0] + (c0[2] - ctr[2]) * nn[2] >= 0 ? 1 : -1;
    const s = Math.abs(fp - fm) < 0.34 ? away : fp > fm ? 1 : -1, ext = Math.max(fp, fm) >= 0.5; let behind = false;
    // ورا زجاج تاني وفوقها سقف (قاطع أو باب جوّا المبنى مبيّن من ورا الكرتن وول)
    if(ext && !rail && !fence){ let k = 0, up = 0; const D = [nn[0] * s, 0, nn[2] * s]; for(const a of [0.2, 0.5, 0.8]){ if(rays.cast(P3(nn, r.u0 + w * a, r.v0 + h / 2, dm + s * 1000), [0, 1, 0], 60000).o >= 0) up++; for(const b of [0.3, 0.6, 0.88]) if(full.cast(P3(nn, r.u0 + w * a, r.v0 + h * b, (s > 0 ? r.d1 : r.d0) + s * 60), D, 60000).d > 9000) k++; } behind = k < 3 && up >= 2; }
    if(s < 0){ nn = nn.map((x) => -x || 0); const t = r.u0; r.u0 = -r.u1; r.u1 = -t; const e = r.d0; r.d0 = -r.d1; r.d1 = -e; divs = divs.map((x) => -x); }
    const mid = (r.v0 + r.v1) / 2; let fl = -1; lv.forEach((l, i) => { if(r.v0 >= l.y - 900 && (i === lv.length - 1 || mid >= l.y || r.v0 >= l.y - 300)) fl = Math.max(fl, r.v0 >= l.y - 900 ? i : fl); });
    if(fl < 0 && lv.length && r.v0 < lv[0].y) fl = 0;
    divs = [...new Set(divs.map((x) => Math.round(x)))].sort((a, b) => a - b).filter((x) => x > r.u0 + 120 && x < r.u1 - 120);
    out.push({ n: nn, u0: r.u0, u1: r.u1, v0: r.v0, v1: r.v1, d: r.d1, d0: r.d0, kind: rail || fence ? 'rail' : ps[0].kind, ext, behind, free: Math.max(fp, fm), hide: [...hide], floor: fl, divs });
  });
  // 4) نفس الفتحة مرتين (إطار داخلي وخارجي بنفس المكان) ← منضمهن
  out.sort((a, b) => (b.u1 - b.u0) * (b.v1 - b.v0) - (a.u1 - a.u0) * (a.v1 - a.v0)); const keep = [];
  out.forEach((o) => { const k = keep.find((q) => q.n[0] * o.n[0] + q.n[2] * o.n[2] > 0.99 && Math.abs(q.d - o.d) < 350 && Math.min(q.u1, o.u1) - Math.max(q.u0, o.u0) > 0.8 * (o.u1 - o.u0) && Math.min(q.v1, o.v1) - Math.max(q.v0, o.v0) > 0.8 * (o.v1 - o.v0)); if(k){ o.hide.forEach((i) => k.hide.includes(i) || k.hide.push(i)); } else keep.push(o); });
  return { levels: lv, openings: keep };
}

/* ---------- ترتيب الفتحات: واجهات، أرقام ---------- */
const FACES = ['الأمامية', 'اليمنى', 'الخلفية', 'اليسرى'];
const dot = (a, b) => a[0] * b[0] + a[2] * b[2];
const W = (o) => (o.wings ? faces(o).reduce((a, f) => a + Math.round(f.u1 - f.u0), 0) : Math.round(o.u1 - o.u0)), H = (o) => Math.round(o.v1 - o.v0);
// أوجه الفتحة من اليسار لليمين: وحدة للعادية، واتنين أو أكتر لنافذة الزاوية (o = أول وجه، o.wings = الباقي، والارتفاع مشترك)
function faces(o){ return o.wings ? [o, ...o.wings].map((f, i) => ({ id: o.id, i, n: f.n, u0: f.u0, u1: f.u1, v0: o.v0, v1: o.v1, d: f.d, d0: f.d0, wd: f.wd, wrgb: f.wrgb || o.wrgb, off: o.off, face: f.face, ret: f.ret, hole: o.hole && (i ? (o.hole.w ? { u0: o.hole.w[i - 1][0], u1: o.hole.w[i - 1][1], v0: o.hole.v0, v1: o.hole.v1 } : null) : o.hole) })) : [o]; }
// front: اتجاه الواجهة الأمامية (إذا ما انعطى: الواجهة يلي فيها أكبر مساحة زجاج). اليمنى = يمين الواقف قدّام المبنى
function arrange(ops, front){
  if(!front){ const A = new Map(); ops.forEach((o) => { if(!o.ext || o.behind || o.kind === 'rail') return; const a = Math.round(Math.atan2(o.n[0], o.n[2]) / (Math.PI / 12)); A.set(a, (A.get(a) || 0) + W(o) * H(o)); }); const b = [...A].sort((x, y) => y[1] - x[1])[0]; front = b ? [Math.sin(b[0] * Math.PI / 12), 0, Math.cos(b[0] * Math.PI / 12)] : [0, 0, 1]; front = front.map((x) => (Math.abs(x) < 1e-9 ? 0 : x)); }
  const D = [front, axisU(front), front.map((x) => -x), axisU(front).map((x) => -x)];
  ops.forEach((o) => [o, ...(o.wings || [])].forEach((f) => { let k = 0, m = -2; D.forEach((d, i) => { const c = dot(d, f.n); if(c > m + 1e-6){ m = c; k = i; } }); f.face = k; }));
  const rank = (o) => (o.kind === 'rail' ? 4 : 0) + (o.ext ? 0 : 2) + (o.behind ? 1 : 0);
  ops.sort((a, b) => rank(a) - rank(b) || a.floor - b.floor || a.face - b.face || dot(axisU(a.n), P3(a.n, a.u0, 0, a.d)) - dot(axisU(a.n), P3(b.n, b.u0, 0, b.d)));
  let n = ops.reduce((m, o) => Math.max(m, o.no || 0), 0); ops.forEach((o) => { if(!o.no) o.no = ++n; if(!o.id) o.id = 'w' + o.no; });
  return front;
}
const floorOf = (v0, v1, lv) => { let f = lv.length ? 0 : -1; lv.forEach((l, i) => { if(v0 >= l.y - 900) f = i; }); return f; };

/* ---------- دمج وقص ---------- */
const sameWall = (a, b, tol) => dot(a.n, b.n) > 0.999 && Math.abs(a.d - b.d) <= (tol || 700);
const spanU = (a, b) => Math.min(a.u1, b.u1) - Math.max(a.u0, b.u0), spanV = (a, b) => Math.min(a.v1, b.v1) - Math.max(a.v0, b.v0), uOf = (n, p) => n[2] * p[0] - n[0] * p[1];
// نقطة تقاطع مستويين واقفين (بالمسقط: س، ع)
function meet(n1, d1, n2, d2){ const t = n1[0] * n2[2] - n1[2] * n2[0]; return Math.abs(t) < 0.3 ? null : [(d1 * n2[2] - d2 * n1[2]) / t, (n1[0] * d2 - n2[0] * d1) / t]; }
const CORNER = 3500; // أبعد مسافة بين حافة النافذة والزاوية (مم)
// هل b هو الحيط يلي بيكمّل a من جهة اليمين (وإنت واقف برّا)؟ بيرجع مكان الزاوية على كل حيط
function joint(a, b){
  const p = meet(a.n, a.d, b.n, b.d); if(!p) return { why: 'dir' }; const ua = uOf(a.n, p), ub = uOf(b.n, p); if(ua < (a.u0 + a.u1) / 2 || ub > (b.u0 + b.u1) / 2) return { why: 'side' };
  if(ua - a.u1 > CORNER || b.u0 - ub > CORNER || a.u1 - ua > 600 || ub - b.u0 > 600) return { why: 'far' }; if(spanV(a, b) < 0.3 * Math.min(a.v1 - a.v0, b.v1 - b.v0)) return { why: 'level' }; return { ua, ub };
}
// بيجمّع الفتحات حسب الحيط: {n, d, d0, u0, u1, v0, v1}. الأعمق من 70 سم (باب جوّا البرندة) بينضم إذا كان فوق أو تحت، والواجهة بتضل عالخط البرّاني
function walls(L){
  const G = []; let why = '';
  L.flatMap(faces).sort((a, b) => b.d - a.d).forEach((f) => {
    let g = G.find((q) => dot(q.n, f.n) > 0.999 && (q.d - f.d <= 700 || (q.d - f.d <= 6000 && spanU(q, f) >= 0.5 * Math.min(q.u1 - q.u0, f.u1 - f.u0) && spanV(q, f) < 300))); if(!g && G.some((q) => dot(q.n, f.n) > 0.999)) why = 'depth';
    if(!g){ G.push({ n: f.n.slice(), u0: f.u0, u1: f.u1, v0: f.v0, v1: f.v1, d: f.d, d0: f.d0 == null ? f.d : f.d0, deep: [], face: f.face }); return; }
    if(g.d - f.d > 700) g.deep.push(f); else g.d0 = Math.min(g.d0, f.d0 == null ? f.d : f.d0); g.u0 = Math.min(g.u0, f.u0); g.u1 = Math.max(g.u1, f.u1); g.v0 = Math.min(g.v0, f.v0); g.v1 = Math.max(g.v1, f.v1);
  });
  return { G, why };
}
// ترتيب الحيطان من اليسار لليمين حوالين الزاوية
function chain(L){
  const { G, why } = walls(L); if(why) return { ok: false, why }; if(G.length < 2) return { ok: true, G, J: [] }; if(G.length > 3) return { ok: false, why: 'many' };
  const nx = G.map((a) => G.map((b) => (a === b ? null : joint(a, b)))), bad = nx.flat().find((j) => j && j.why && j.why !== 'side' && j.why !== 'dir'), first = G.findIndex((_, i) => nx.some((r, k) => k !== i && r[i].ua != null) === false), out = [], J = []; let i = first;
  while(i >= 0 && out.length < G.length){ out.push(i); const k = nx[i].findIndex((j, q) => j && j.ua != null && !out.includes(q)); if(k >= 0) J.push(nx[i][k]); i = k; }
  return out.length === G.length ? { ok: true, G: out.map((q) => G[q]), J } : { ok: false, why: (bad && bad.why) || 'dir' };
}
// الفتحات لازم تكون عالحيط نفسه، أو على حيطين بيلتقوا بزاوية
function canMerge(L){ if(L.length < 2) return { ok: false, why: 'few' }; const c = chain(L); return c.ok ? { ok: true, corner: c.G.length > 1 } : { ok: false, why: c.why }; }
function merge(L, lv){
  if(L.length < 2) return null; const c = chain(L); if(!c.ok) return null; const G = c.G, g = G[0], o = { n: g.n, u0: g.u0, u1: g.u1, v0: Math.min(...G.map((q) => q.v0)), v1: Math.max(...G.map((q) => q.v1)), d: g.d, d0: g.d0, kind: 'glass', ext: L.some((x) => x.ext), hide: [], divs: [], merged: L.map((x) => x.id), cut: true };
  if(G.length > 1) o.wings = G.slice(1).map((q) => ({ n: q.n, u0: q.u0, u1: q.u1, d: q.d, d0: q.d0, face: q.face })); c.J.forEach((j, i) => { (i ? o.wings[i - 1] : o).u1 = j.ua; o.wings[i].u0 = j.ub; });
  L.forEach((x) => x.hide.forEach((h) => o.hide.includes(h) || o.hide.push(h))); if(G.some((q) => q.deep.length)) o.deep = 1; o.floor = floorOf(o.v0, o.v1, lv || []); o.face = g.face == null ? L[0].face : g.face; return o;
}
// رجّع الزاوية لمكانها بعد ما يتغيّر عمق وجه
function rejoin(o){ if(!o.wings) return; const F = [o, ...o.wings]; for(let i = 0; i < F.length - 1; i++){ const p = meet(F[i].n, F[i].d, F[i + 1].n, F[i + 1].d); if(p){ F[i].u1 = uOf(F[i].n, p); F[i + 1].u0 = uOf(F[i + 1].n, p); } } }
// أقرب فتحة عند كل زاوية (يسار / يمين)
function corners(o, ops){
  if((o.wings || []).length > 1) return []; const F = faces(o), out = []; const C1 = ops.filter((x) => x !== o && !x.wings && x.kind !== 'rail' && x.ext === o.ext && !x.behind === !o.behind);
  [['right', F[F.length - 1], (a, b) => joint(a, b), (j, a, b) => j.ua - a.u1 + b.u0 - j.ub], ['left', F[0], (a, b) => joint(b, a), (j, a, b) => a.u0 - j.ub + j.ua - b.u1]].forEach(([side, f, J, gap]) => { const L = C1.map((x) => ({ x, side, j: J(f, x) })).filter((q) => q.j.ua != null && canMerge([o, q.x]).ok).map((q) => Object.assign(q, { gap: gap(q.j, f, q.x) })).sort((a, b) => a.gap - b.gap - 0.2 * (spanV(a.x, f) - spanV(b.x, f))); if(L[0]) out.push(L[0]); }); return out;
}
// الفتحات يلي صارت جوّا المدموجة لازم تنضم معها
function inside(m, ops){ const F = faces(m); return ops.filter((x) => x.kind !== 'rail' && F.some((f) => faces(x).every((q) => sameWall(f, q) && spanU(f, q) > 0.6 * (q.u1 - q.u0) && spanV(f, q) > 0.6 * (q.v1 - q.v0)))); }
const onWall = (x, f) => faces(x).find((q) => sameWall(f, q));
// كل الفتحات يلي فوق وتحت هالفتحة بنفس الحيط (لازم يتقاطعوا بنص عرض الأضيق)
function column(o, ops){ const F = faces(o); return ops.filter((x) => x === o || (x.kind !== 'rail' && x.ext === o.ext && !x.behind === !o.behind && F.some((f) => { const q = onWall(x, f); return q && spanU(f, q) >= 0.5 * Math.min(f.u1 - f.u0, q.u1 - q.u0) && (x.v0 >= o.v1 - 50 || x.v1 <= o.v0 + 50); }))).sort((a, b) => a.v0 - b.v0); }
// كل الفتحات يلي عيمين ويسار هالفتحة بنفس الطابق ونفس الحيط
function row(o, ops, gap){ if(o.wings) return [o]; const L = ops.filter((x) => x === o || (!x.wings && x.kind !== 'rail' && x.ext === o.ext && !x.behind === !o.behind && sameWall(o, x) && spanV(o, x) >= 0.5 * Math.min(o.v1 - o.v0, x.v1 - x.v0) && (x.u0 >= o.u1 - 50 || x.u1 <= o.u0 + 50))).sort((a, b) => a.u0 - b.u0); let i = L.indexOf(o), a = i, b = i; while(a > 0 && L[a].u0 - L[a - 1].u1 <= (gap || 1500)) a--; while(b < L.length - 1 && L[b + 1].u0 - L[b].u1 <= (gap || 1500)) b++; return L.slice(a, b + 1); }
// قص الفتحة أفقياً على ارتفاعات معيّنة (متل الكرتن وول يلي بيمر بكذا طابق)
function split(o, ys, lv){
  const Y = [...new Set(ys.map(Math.round))].filter((y) => y > o.v0 + 250 && y < o.v1 - 250).sort((a, b) => a - b); if(!Y.length) return null; const e = [o.v0, ...Y, o.v1];
  return e.slice(1).map((v1, i) => { const x = Object.assign({}, o, { n: o.n.slice(), hide: o.hide.slice(), divs: [], v0: e[i], v1, part: o.id }); if(o.wings) x.wings = o.wings.map((q) => Object.assign({}, q)); delete x.id; delete x.no; delete x.merged; delete x.g; delete x.row; x.floor = floorOf(x.v0, x.v1, lv || []); return x; });
}
const insideLevels = (o, lv) => lv.map((l) => l.y).filter((y) => y > o.v0 + 700 && y < o.v1 - 700);

/* ---------- التقسيم: نفس شجرة المصمم بس بالمليمتر الصحيح ----------
   قسم: {t: النوع}. تقسيمة: {d: 'col' (فوق بعض، الأول فوق) أو 'row' (جنب بعض، الأول يسار وإنت واقف برّا)، c: [{s: المقاس، n: يلي جوّاه}]}.
   نافذة الزاوية: تقسيمة 'row' عليها k:'corner'، كل ولد = وجه، وخط الزاوية ثابت. مجموع المقاسات دايماً = مقاس الفتحة بالضبط. */
// بيقسم رقم صحيح لأجزاء صحيحة مجموعها مضبوط 100%
function cuts(total, n){ total = Math.round(total); n = Math.max(1, Math.min(n, total)); const e = []; for(let i = 0; i <= n; i++) e.push(Math.round(total * i / n)); return e.slice(1).map((x, i) => x - e[i]); }
// بيوزّع نسب على مجموع صحيح
function fit(parts, total){ total = Math.round(total); const s = parts.reduce((a, b) => a + b, 0) || 1; let run = 0, prev = 0; return parts.map((p) => { run += p; const e = Math.round(total * run / s), r = e - prev; prev = e; return r; }); }
const SYS = {
  cw: { ar: 'كرتن وول', shape: 'window', item: 'Glass Curtain wall' }, fixed: { ar: 'ثابت', shape: 'window', item: 'Fixed Window Frame' },
  slide: { ar: 'سحّاب', shape: 'slidingWindow', item: 'Aluminum Sliding' }, hinge: { ar: 'مفصلي', shape: 'window', item: 'Hinged Window' }, tilt: { ar: 'قلّاب', shape: 'window', item: 'Tilt Window' },
  door: { ar: 'باب مفصلي', shape: 'door', item: 'Hinged Door' }, slidedoor: { ar: 'باب سحّاب', shape: 'slidingDoor', item: 'Sliding Door' }, fold: { ar: 'باب فولدينغ', shape: 'foldingDoor', item: 'Folding Door' }
};
// درف السحّاب: النص اليسار بيمشي لليمين والعكس (فتحة من النص للزوج، ومن الطرف للمفرد)
function slideTypes(n, dir){ if(n < 2) return ['plain']; if(dir === 'left') return Array.from({ length: n }, (_, i) => (i === 0 ? 'plain' : 'slide_left')); if(dir === 'right') return Array.from({ length: n }, (_, i) => (i === n - 1 ? 'plain' : 'slide_right')); if(n === 2) return ['slide_right', 'slide_left']; if(n === 3) return ['slide_right', 'plain', 'slide_left']; const L = Array.from({ length: n }, () => 'plain'); L[n / 2 - 1 | 0] = 'slide_left'; L[(n / 2 | 0)] = 'slide_right'; return L; }
/* التوزيع الجاهز. o: الفتحة، d: {sys, n, top, dir, bay, maxRow, spandrel, spUp, spDown}، lv: الطوابق */
function grid(o, d, lv){
  if(!o.wings) return tree(gridRows(o, d, lv)); const w = W(o); // الزاوية: كل وجه بتوزيعو
  return { d: 'row', k: 'corner', c: faces(o).map((f) => { const s = Math.round(f.u1 - f.u0), q = Object.assign({}, d); if(d.n) q.n = Math.max(1, Math.round(d.n * s / w)); if(/slide|fold/.test(d.sys) && s < 900) Object.assign(q, { sys: 'fixed', n: 1 }); return { s, n: tree(gridRows({ n: f.n, u0: 0, u1: s, v0: o.v0, v1: o.v1 }, q, lv)) }; }) };
}
function gridRows(o, d, lv){
  const w = W(o), h = H(o), cells = (n, t) => cuts(w, n).map((x, i) => ({ w: x, t: typeof t === 'function' ? t(i) : t || 'plain' }));
  if(d.sys === 'cw'){
    const cols = d.n || Math.max(1, Math.ceil(w / (d.bay || 1500))), up = d.spUp == null ? 100 : d.spUp, dn = d.spDown == null ? 500 : d.spDown, max = d.maxRow || 3000, z = []; // z: مناطق السبندرل
    if(d.spandrel !== false) (lv || []).forEach((l) => { const a = Math.max(o.v0, l.y - dn), b = Math.min(o.v1, l.y + up); if(b - a < 150 || l.y <= o.v0 + 700 || l.y >= o.v1 - 250) return; z.push([a, b]); });
    const bands = []; let y = o.v0; z.forEach(([a, b]) => { if(a - y > 60) bands.push([y, a, 'glass']); else if(bands.length === 0 && a > y) a = y; bands.push([Math.max(a, y), b, 'spandrel']); y = b; }); if(o.v1 - y > 0) bands.push([y, o.v1, 'glass']);
    const rows = []; bands.forEach(([a, b, k]) => { const m = k === 'glass' ? Math.max(1, Math.ceil((b - a) / max)) : 1; for(let i = 0; i < m; i++) rows.push({ r: (b - a) / m, k }); });
    const hs = fit(rows.map((r) => r.r), h); return { rows: rows.map((r, i) => ({ h: hs[i], k: r.k, cells: cells(cols, 'plain') })).reverse() };
  }
  const top = d.top > 0 && d.top < h - 400 ? Math.round(d.top) : 0, main = h - top, n = Math.max(1, d.n || defaultN(d.sys, w)); let t;
  if(d.sys === 'slide' || d.sys === 'slidedoor') t = slideTypes(Math.max(2, n), d.dir);
  else if(d.sys === 'hinge') t = d.sides ? cuts(w, n).map((_, i) => (i === 0 ? 'tri_left' : i === n - 1 ? 'tri_right' : 'plain')) : cuts(w, n).map((_, i) => (n === 1 ? (d.dir === 'right' ? 'tri_right' : 'tri_left') : i % 2 ? 'tri_right' : 'tri_left'));
  else if(d.sys === 'door') t = cuts(w, n).map((_, i) => (n === 1 ? (d.dir === 'right' ? 'tri_right' : 'tri_left') : n === 2 ? ['tri_left', 'tri_right'][i] : i === (n >> 1) ? 'tri_left' : 'plain'));
  else if(d.sys === 'tilt') t = cuts(w, n).map(() => 'tri_down'); else if(d.sys === 'fold') t = cuts(w, Math.max(2, n)).map(() => 'fold'); else t = cuts(w, n).map(() => 'plain');
  const rows = []; if(top) rows.push({ h: top, k: 'glass', cells: cells(d.sys === 'slide' || d.sys === 'slidedoor' ? Math.max(1, Math.round(t.length / 2)) : t.length, 'plain') });
  rows.push({ h: main, k: 'glass', cells: cells(t.length, (i) => t[i]) }); return { rows };
}
function defaultN(sys, w){ return sys === 'slide' ? (w > 3600 ? 4 : w > 2600 ? 3 : 2) : sys === 'slidedoor' ? (w > 4200 ? 4 : w > 3200 ? 3 : 2) : sys === 'fold' ? Math.max(2, Math.round(w / 850)) : sys === 'door' ? (w > 1250 ? 2 : 1) : sys === 'hinge' ? Math.max(1, Math.round(w / 850)) : sys === 'tilt' ? Math.max(1, Math.round(w / 1300)) : Math.max(1, Math.round(w / 1600)); }
const MIN = 100, copy = (g) => JSON.parse(JSON.stringify(g)), isSp = (n) => (n.c ? n.c.every((c) => isSp(c.n)) : n.t === 'spandrel'), isOpen = (t) => /^(tri|slide|fold|louver_)/.test(t || '');
// المحفوظ القديم (صفوف وخلايا) ← شجرة
function tree(g){ if(!g || !g.rows) return g; const R = g.rows.map((r) => { const L = r.cells.map((c) => ({ s: c.w, n: { t: r.k === 'spandrel' ? 'spandrel' : c.t || 'plain' } })); return { s: r.h, n: L.length === 1 ? L[0].n : { d: 'row', c: L } }; }); return R.length === 1 ? R[0].n : { d: 'col', c: R }; }
const at = (g, p) => (p === '' ? g : p.split('.').reduce((n, i) => n && n.c && n.c[+i] && n.c[+i].n, g)), up = (p) => { const i = p.lastIndexOf('.'); return p === '' ? null : { p: i < 0 ? '' : p.slice(0, i), i: +p.slice(i + 1) }; };
// أقل مقاس ممكن للقسم بهالاتجاه
const least = (n, d) => (!n.c ? MIN : n.d === d ? n.c.reduce((a, c) => a + Math.min(c.s, least(c.n, d)), 0) : Math.max(...n.c.map((c) => least(c.n, d))));
function walk(g, w, h, leaf, bar){ (function go(n, p, x, y, w, h){ if(!n.c){ if(leaf) leaf(n, p, x, y, w, h); return; } let q = 0; n.c.forEach((c, i) => { const k = p === '' ? String(i) : p + '.' + i; if(n.d === 'row') go(c.n, k, x + q, y, c.s, h); else go(c.n, k, x, y + q, w, c.s); q += c.s; if(bar && i < n.c.length - 1) bar(n, p, i, q, x, y, w, h); }); })(g, '', 0, 0, w, h); }
const panes = (g, w, h) => { const L = []; walk(g, w, h, (n, p, x, y, w, h) => L.push({ p, x, y, w, h, t: n.t || 'plain' })); return L; };
// خطوط الألمنيوم: at المكان، a و b طرفيها، s0 و s1 بداية ونهاية القسمين حواليها، lo و hi لوين بتتحرك
const bars = (g, w, h) => { const L = []; walk(g, w, h, null, (n, p, i, q, x, y, w, h) => { const R = n.d === 'row', o = R ? x : y, A = n.c[i], B = n.c[i + 1], k = o + q; L.push({ p, i, d: n.d, at: k, a: R ? y : x, b: R ? y + h : x + w, s0: k - A.s, s1: k + B.s, lo: k - A.s + Math.min(A.s, least(A.n, n.d)), hi: k + B.s - Math.min(B.s, least(B.n, n.d)), fix: n.k === 'corner' }); }); return L; };
// الخط كله: كل القطع يلي على نفس الاستقامة ولازقة ببعضها
function linked(g, w, h, b){ const L = bars(g, w, h).filter((q) => q.d === b.d && !q.fix && Math.abs(q.at - b.at) <= 3), out = L.filter((q) => q.p === b.p && q.i === b.i); let n = 0; while(n !== out.length){ n = out.length; L.forEach((q) => { if(!out.includes(q) && out.some((x) => Math.abs(q.a - x.b) < 2 || Math.abs(q.b - x.a) < 2)) out.push(q); }); } return out; }
// بيكبر أو بيصغر من طرف واحد: يلي بعيد عن الطرف بيضل مكانو
function stretch(n, d, by, end){ if(!n.c || !by) return; if(n.d !== d){ n.c.forEach((c) => stretch(c.n, d, by, end)); return; } for(const c of end ? n.c.slice().reverse() : n.c){ const k = by > 0 ? by : Math.max(by, Math.min(0, least(c.n, d) - c.s)); c.s += k; stretch(c.n, d, k, end); by -= k; if(!by) return; } }
// المقاس تغيّر: نفس التقسيم بنفس النسب، والمجموع بيضل مضبوط
function refit(n, w, h){ if(n.rows) n = tree(n); if(!n.c) return Object.assign({}, n); const R = n.d === 'row', s = fit(n.c.map((c) => c.s), R ? w : h); return Object.assign({}, n, { c: n.c.map((c, i) => ({ s: s[i], n: refit(c.n, R ? s[i] : w, R ? h : s[i]) })) }); }
// بيركّب التقسيم على فتحة (عادية أو زاوية) بمقاسها
function fitTo(g, o){ g = tree(g); const h = H(o), K = g.k === 'corner'; if(!o.wings) return refit(K ? g.c[0].n : g, W(o), h); const F = faces(o); return { d: 'row', k: 'corner', c: F.map((f, i) => { const s = Math.round(f.u1 - f.u0); return { s, n: refit(K ? (g.c[i] || g.c[g.c.length - 1]).n : g, s, h) }; }) }; }
const even = (n, d) => !n.c || (n.d === d && n.k !== 'corner' ? n.c.every((c) => Math.abs(c.s - n.c[0].s) <= 2) : n.c.every((c) => even(c.n, d)));
// حافة الفتحة تحركت (كم زادت من كل طرف): المتساوي بيضل متساوي، وغيرو بيمتد القسم يلي عند الحافة بس
function reshape(g, o, e){ const G = copy(tree(g)); if(!even(G, 'row')){ stretch(G, 'row', e.l || 0, false); stretch(G, 'row', e.r || 0, true); } if(!even(G, 'col')){ stretch(G, 'col', e.t || 0, false); stretch(G, 'col', e.b || 0, true); } return fitTo(G, o); }
// سحب خط (أو كل قطعو) لمكان جديد. بيوقف عند أقل مقاس للأقسام
function moveBars(g, L, to){ const G = copy(g), lo = Math.max(...L.map((b) => b.lo)), hi = Math.min(...L.map((b) => b.hi)); to = Math.round(Math.max(lo, Math.min(hi, to))); L.forEach((b) => { const n = at(G, b.p), k = to - b.at, A = n.c[b.i], B = n.c[b.i + 1]; A.s += k; B.s -= k; stretch(A.n, b.d, k, true); stretch(B.n, b.d, -k, false); }); return G; }
// تنظيف: تقسيمة بولد واحد بتختفي، ونفس الاتجاه جوّا بعض بيصير مستوى واحد
function norm(n){ if(!n.c) return n; n.c.forEach((c) => { c.n = norm(c.n); }); if(n.k === 'corner') return n; if(n.c.length === 1) return n.c[0].n; if(n.c.some((c) => c.n.d === n.d)) n.c = n.c.flatMap((c) => { if(c.n.d !== n.d) return [c]; const s = fit(c.n.c.map((q) => q.s), c.s); return c.n.c.map((q, i) => ({ s: s[i], n: q.n })); }); return n; }
// تقسيم متل المصمم: نفس الاتجاه = قسم زيادة جنبو (والمتساوي بيضل متساوي)، والاتجاه التاني = بينقسم لحالو نصين. top: الجديد فوق (الأبواب)
function divide(g, w, h, p, dir, top){
  const G = copy(g), q = panes(G, w, h).find((x) => x.p === p); if(!q) return null; const n = at(G, p), T = dir === 'row' ? q.w : q.h, U = up(p), P = U && at(G, U.p), t = n.t === 'spandrel' || (n.t === 'fold' && dir === 'row') ? n.t : 'plain'; if(T < 2 * MIN) return null; const nu = { t };
  if(P && P.d === dir && P.k !== 'corner'){
    const eq = !top && P.c.length > 1 && P.c.every((c) => Math.abs(c.s - P.c[0].s) <= 2), s = top ? topOf(T) : cuts(T, 2)[1]; P.c[U.i].s = T - s; P.c.splice(top ? U.i : U.i + 1, 0, { s, n: nu });
    if(eq){ const S = cuts(P.c.reduce((a, c) => a + c.s, 0), P.c.length); if(S[0] < MIN || S.some((x) => x < MIN)) return null; P.c.forEach((c, i) => { c.s = S[i]; }); } return { g: refit(G, w, h), p: (U.p === '' ? '' : U.p + '.') + (top ? U.i + 1 : U.i) };
  }
  const old = Object.assign({}, n), s = top ? topOf(T) : cuts(T, 2)[1]; Object.keys(n).forEach((k) => delete n[k]); n.d = dir; n.c = top ? [{ s, n: nu }, { s: T - s, n: old }] : [{ s: T - s, n: old }, { s, n: nu }]; return { g: G, p: (p === '' ? '' : p + '.') + (top ? 1 : 0) };
}
const topOf = (T) => Math.round(Math.max(Math.min(300, T / 2), Math.min(T / 2, T - 2100))); // الباب 2100 والباقي فوقه
function fuse(a, b, d){ // قسمين صاروا واحد: الفتّاح بيضل، وإلا الأكبر. وإذا جوّاتهم نفس التقسيم بيندمجوا قسم بقسم
  const A = a.n, B = b.n; if(!A.c && !B.c) return { t: A.t === B.t ? A.t : isOpen(A.t) !== isOpen(B.t) ? (isOpen(A.t) ? A : B).t : (b.s > a.s ? B : A).t }; if(!A.c) return B; if(!B.c) return A;
  if(A.d !== d && B.d === A.d && A.c.length === B.c.length && A.c.every((c, i) => Math.abs(c.s - B.c[i].s) <= 3)) return { d: A.d, c: A.c.map((c, i) => ({ s: c.s, n: fuse({ s: a.s, n: c.n }, { s: b.s, n: B.c[i].n }, d) })) }; return b.s > a.s ? B : A;
}
// شريط عرضي على كامل عرض الوجه (أبعد صف فوق القسم). cols: بنفس أعمدة الصف (كرتن وول)، وإلا لوح واحد ثابت فوق
function across(g, w, h, p, cols){
  let v = null; for(let q = gov(g, p, 'row'); q; q = gov(g, q.p, 'row')) v = q; if(!v) return null; const G = copy(g), n = at(G, v.p); let x0 = 0, y0 = 1/0, T = 0; panes(G, w, h).forEach((q) => { if(v.p !== '' && q.p.indexOf(v.p + '.') !== 0) return; if(q.y < y0){ y0 = q.y; x0 = q.x; } T = Math.max(T, q.y + q.h); }); T -= y0; if(T < 2 * MIN) return null;
  const s = cols ? cuts(T, 2)[0] : topOf(T), old = Object.assign({}, n), strip = cols ? { d: 'row', c: old.c.map((c) => ({ s: c.s, n: { t: isSp(c.n) ? 'spandrel' : 'plain' } })) } : { t: 'plain' }; Object.keys(n).forEach((k) => delete n[k]); n.d = 'col'; n.c = [{ s, n: strip }, { s: T - s, n: old }]; const R = refit(norm(G), w, h), q = panes(R, w, h).find((c) => c.x <= x0 + 1 && c.x + c.w > x0 + 1 && c.y <= y0 + 1 && c.y + c.h > y0 + 1); return { g: R, p: q ? q.p : '' };
}
function drop(g, w, h, L){ const G = copy(g); L.filter((b) => !b.fix).map((b) => [at(G, b.p), b.i]).forEach(([n, i]) => { const eq = n.c.every((c) => Math.abs(c.s - n.c[0].s) <= 2), a = n.c[i], b = n.c[i + 1], T = n.c.reduce((x, c) => x + c.s, 0); n.c.splice(i, 2, { s: a.s + b.s, n: fuse(a, b, n.d) }); if(eq && n.c.length > 1){ const S = cuts(T, n.c.length); n.c.forEach((c, k) => { c.s = S[k]; }); } }); return refit(norm(G), w, h); }
// التقسيمة يلي بتتحكم بعرض (row) أو ارتفاع (col) هالقسم. زاوية المبنى مو تقسيمة
function gov(g, p, d){ for(let U = up(p); U; U = up(U.p)){ const n = at(g, U.p); if(n.d === d && n.k !== 'corner') return { p: U.p, i: U.i, n }; } return null; }
// الجيران يلي بيتقاسموا معو: لحد أقرب لوح معتم من كل جهة (مكان البلاطة ما بيتحرك)
function mates(n, i){ if(isSp(n.c[i].n)) return i < n.c.length - 1 ? [i, i + 1] : [i - 1, i]; let a = i, b = i; while(a > 0 && !isSp(n.c[a - 1].n)) a--; while(b < n.c.length - 1 && !isSp(n.c[b + 1].n)) b++; return a < b ? [a, b] : i < n.c.length - 1 ? [i, i + 1] : [i - 1, i]; }
// التقسيمات يلي متلها بالضبط على نفس الاستقامة (الأعمدة بكل صفوف الكرتن وول)
function twins(g, w, h, p){ const L = []; (function go(n, q, x, y){ if(!n.c) return; L.push([q, n, x, y]); let k = 0; n.c.forEach((c, i) => { go(c.n, q === '' ? String(i) : q + '.' + i, n.d === 'row' ? x + k : x, n.d === 'row' ? y : y + k); k += c.s; }); })(g, '', 0, 0); const m = L.find((q) => q[0] === p), key = (q) => q[1].d + (q[1].d === 'row' ? q[2] : q[3]) + ':' + q[1].c.map((c) => c.s).join(); return L.filter((q) => q[1].k !== 'corner' && key(q) === key(m)).map((q) => q[1]); }
function share(g, w, h, p, d, one, f){ const G = copy(g), v = gov(G, p, d); if(!v) return null; const [a, b] = mates(v.n, v.i), S = f(v.n.c.slice(a, b + 1), v.i - a); if(!S) return null; (one ? [v.n] : twins(G, w, h, v.p)).forEach((n) => S.forEach((s, k) => { n.c[a + k].s = s; })); return refit(G, w, h); }
const setSize = (g, w, h, p, d, v, one) => share(g, w, h, p, d, one, (L, i) => setPart(L.map((c) => c.s), i, v)), equal = (g, w, h, p, d, one) => share(g, w, h, p, d, one, (L) => cuts(L.reduce((a, c) => a + c.s, 0), L.length));
const uneven = (g, p, d) => { const v = gov(g, p, d); if(!v || isSp(v.n.c[v.i].n)) return false; const [a, b] = mates(v.n, v.i), L = v.n.c.slice(a, b + 1); return L.length > 1 && !L.some((c) => isSp(c.n)) && L.some((c) => Math.abs(c.s - L[0].s) > 2); };
function setType(g, p, t){ const G = copy(g), n = at(G, p); if(!n || n.c) return null; n.t = t; return G; }
// تغيير خلية وحدة: الفرق بيتوزّع على الباقي بنسبتها. بيرجع null إذا ما بيزبط
function setPart(parts, i, v, min){ const total = parts.reduce((a, b) => a + b, 0); v = Math.round(v); min = min || MIN; if(parts.length < 2 || !(v >= min)) return null; const rest = parts.filter((_, k) => k !== i), left = total - v; if(left < min * rest.length) return null; const r = fit(rest, left); if(r.some((x) => x < min)) return null; r.splice(i, 0, v); return r; }
function gridOk(g, w, h){ g = tree(g); return !g.c ? true : g.c.reduce((a, c) => a + c.s, 0) === Math.round(g.d === 'row' ? w : h) && g.c.every((c) => Number.isInteger(c.s) && c.s > 0 && gridOk(c.n, g.d === 'row' ? c.s : w, g.d === 'row' ? h : c.s)); }
// عدد الأقسام بالصف الأساسي (الصف التحتاني، وبالكرتن وول الفوقاني)
const count = (g, first) => (!g.c ? 1 : g.k === 'corner' ? g.c.reduce((a, c) => a + count(c.n, first), 0) : g.d === 'row' ? g.c.length : count(g.c[first ? 0 : g.c.length - 1].n, first));
// شجرة المصمم (frac بالمية). الزاوية بتنفرد: وجه جنب وجه
function layout(g){ let k = 0; return (function go(n){ if(!n.c) return { id: 'b' + (++k), kind: 'leaf', type: n.t === 'spandrel' ? 'plain' : n.t || 'plain' }; const s = n.c.reduce((a, c) => a + c.s, 0), L = n.k === 'corner' ? n.c.flatMap((c) => (c.n.d === 'row' ? c.n.c : [c])) : n.c; return { id: 'b' + (++k), kind: 'split', direction: n.d, children: L.map((c) => ({ frac: c.s * 100 / s, node: go(c.n) })) }; })(tree(g)); }
// ارتفاعات صفوف اللوح المعتم من فوق لتحت
const spandrels = (g, w, h) => { const M = new Map(); panes(tree(g), w, h).forEach((q) => { if(q.t === 'spandrel' && !M.has(q.y)) M.set(q.y, q.h); }); return [...M].sort((a, b) => a[0] - b[0]).map((q) => q[1]); };
const glassArea = (o) => W(o) * H(o) / 1e6;

/* ---------- قص الحيط: كل مثلث ناقص صندوق الفتحة ---------- */
// بيرجع مثلثات (9 أرقام لكل مثلث) بعد طرح الصناديق [{n,u0,u1,v0,v1,d0,d1}]
function cutTris(pos, idx, boxes, rem){ // idx فاضي = المثلثات جاهزة بـ pos، rem: حدود يلي انقص من كل صندوق
  let T = []; if(idx) for(let i = 0; i < idx.length; i++){ const k = idx[i] * 3; T.push(pos[k], pos[k + 1], pos[k + 2]); } else T = Array.from(pos);
  boxes.forEach((b, bi) => {
    const U = axisU(b.n), P = [[U[0], 0, U[2], b.u1], [-U[0], 0, -U[2], -b.u0], [0, 1, 0, b.v1], [0, -1, 0, -b.v0], [b.n[0], 0, b.n[2], b.d1], [-b.n[0], 0, -b.n[2], -b.d0]], R = [];
    const add = (Q) => { for(let i = 1; i < Q.length - 1; i++) R.push(...Q[0], ...Q[i], ...Q[i + 1]); };
    for(let i = 0; i < T.length; i += 9){
      let Q = [[T[i], T[i + 1], T[i + 2]], [T[i + 3], T[i + 4], T[i + 5]], [T[i + 6], T[i + 7], T[i + 8]]]; const S = P.map((p) => Q.map((q) => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] - p[3]));
      if(S.some((s) => s[0] >= -0.01 && s[1] >= -0.01 && s[2] >= -0.01)){ for(let k = 0; k < 9; k++) R.push(T[i + k]); continue; } // كله برّا
      const outs = [];
      for(const p of P){
        const s = Q.map((q) => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] - p[3]), I = [], O = [];
        for(let a = 0; a < Q.length; a++){ const c = (a + 1) % Q.length, x = s[a], y = s[c]; (x > 0 ? O : I).push(Q[a]); if((x > 0) !== (y > 0) && Math.abs(x - y) > 1e-9){ const t = x / (x - y), m = [Q[a][0] + (Q[c][0] - Q[a][0]) * t, Q[a][1] + (Q[c][1] - Q[a][1]) * t, Q[a][2] + (Q[c][2] - Q[a][2]) * t]; I.push(m); O.push(m); } }
        if(O.length > 2) outs.push(O); Q = I; if(Q.length < 3) break;
      }
      if(rem && Q.length > 2){ const r = rem[bi] = rem[bi] || { u0: 1/0, u1: -1/0, v0: 1/0, v1: -1/0, d0: 1/0, d1: -1/0 }; Q.forEach((q) => { const u = U[0] * q[0] + U[2] * q[2], d = b.n[0] * q[0] + b.n[2] * q[2]; r.u0 = Math.min(r.u0, u); r.u1 = Math.max(r.u1, u); r.v0 = Math.min(r.v0, q[1]); r.v1 = Math.max(r.v1, q[1]); r.d0 = Math.min(r.d0, d); r.d1 = Math.max(r.d1, d); }); }
      outs.forEach(add);
    }
    T = R;
  });
  return Float32Array.from(T);
}
const cutBox = (o) => ({ n: o.n, u0: o.u0, u1: o.u1, v0: o.v0, v1: o.v1, d0: Math.min(o.d0 == null ? o.d : o.d0, o.d) - (o.cutIn == null ? 380 : o.cutIn), d1: o.d + (o.cutOut == null ? 320 : o.cutOut) });
// صناديق القص لكل أوجه الفتحة. عند الزاوية الصندوق بيكمّل لبعد الزاوية (ركن الحيط بينقص كلو)
const cutBoxes = (o) => faces(o).map((f, i, F) => Object.assign(cutBox(Object.assign({ cutIn: o.cutIn, cutOut: o.cutOut }, f)), o.wings ? { u0: f.u0 - (i ? 420 : 0), u1: f.u1 + (i < F.length - 1 ? 420 : 0) } : {}));
const boxHits = (o, b) => { const U = axisU(b.n), B = o.bb; let a0 = 1/0, a1 = -1/0, d0 = 1/0, d1 = -1/0; for(const x of [B[0], B[3]]) for(const z of [B[2], B[5]]){ const a = x * U[0] + z * U[2], d = x * b.n[0] + z * b.n[2]; a0 = Math.min(a0, a); a1 = Math.max(a1, a); d0 = Math.min(d0, d); d1 = Math.max(d1, d); } return a1 > b.u0 && a0 < b.u1 && d1 > b.d0 && d0 < b.d1 && B[4] > b.v0 && B[1] < b.v1; };

/* ---------- ملف فيديو mp4 ----------
   o: {w, h, fps, codec: 'avc1' أو 'vp09', desc: إعدادات الترميز (avcC)، vp: [profile, level, depth]}، L: [{data, key, ts: بالميكروثانية}] بترتيب الترميز ← قطع الملف */
function mp4(o, L){
  const u8 = (...a) => Uint8Array.from(a), be = (n, b) => { const r = new Uint8Array(b); for(let i = b - 1; i >= 0; i--){ r[i] = n % 256; n = Math.floor(n / 256); } return r; }, u4 = (...a) => join(a.map((x) => be(x < 0 ? x + 4294967296 : x, 4))), u2 = (...a) => join(a.map((x) => be(x, 2))), str = (t) => Uint8Array.from(t, (c) => c.charCodeAt(0));
  const join = (P) => { const r = new Uint8Array(P.reduce((a, q) => a + q.length, 0)); let i = 0; P.forEach((q) => { r.set(q, i); i += q.length; }); return r; }, box = (t, ...P) => { const b = join(P); return join([be(b.length + 8, 4), str(t), b]); }, full = (t, v, f, ...P) => box(t, u8(v), be(f, 3), ...P), TS = 90000, dt = Math.round(TS / o.fps), n = L.length, D = dt * n, unit = u4(65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824);
  const off = L.map((q, i) => Math.round(q.ts * TS / 1e6 / dt) * dt - i * dt), lo = Math.min(0, ...off), ct = off.some((x) => x); // ترتيب العرض غير ترتيب الترميز (نادر)
  const conf = o.codec === 'avc1' ? box('avcC', o.desc) : full('vpcC', 1, 0, u8(o.vp[0], o.vp[1], (o.vp[2] << 4) | 2, 1, 1, 1, 0, 0)), entry = box(o.codec, u4(0), u2(0, 1), u4(0, 0, 0, 0), u2(o.w, o.h), u4(4718592, 4718592, 0), u2(1), new Uint8Array(32), u2(24, 65535), conf), run = []; off.forEach((x) => { const q = run[run.length - 1]; if(q && q[1] === x - lo) q[0]++; else run.push([1, x - lo]); });
  const keys = L.map((q, i) => (q.key ? i + 1 : 0)).filter(Boolean), stbl = (at) => box('stbl', full('stsd', 0, 0, u4(1), entry), full('stts', 0, 0, u4(1, n, dt)), ct ? full('ctts', 0, 0, u4(run.length, ...run.flat())) : u8(), full('stss', 0, 0, u4(keys.length, ...keys)), full('stsc', 0, 0, u4(1, 1, n, 1)), full('stsz', 0, 0, u4(0, n, ...L.map((q) => q.data.length))), full('stco', 0, 0, u4(1, at)));
  const moov = (at) => box('moov', full('mvhd', 0, 0, u4(0, 0, TS, D, 65536), u2(256, 0), u4(0, 0), unit, new Uint8Array(24), u4(2)), box('trak', full('tkhd', 0, 3, u4(0, 0, 1, 0, D, 0, 0), u2(0, 0, 0, 0), unit, u4(o.w * 65536, o.h * 65536)), ct ? box('edts', full('elst', 0, 0, u4(1, D, -lo, 65536))) : u8(), box('mdia', full('mdhd', 0, 0, u4(0, 0, TS, D), u2(21956, 0)), full('hdlr', 0, 0, u4(0), str('vide'), u4(0, 0, 0), str('video\0')), box('minf', full('vmhd', 0, 1, u2(0, 0, 0, 0)), box('dinf', full('dref', 0, 0, u4(1), full('url ', 0, 1))), stbl(at)))));
  const ftyp = box('ftyp', str('isom'), u4(512), str(o.codec === 'avc1' ? 'isomiso2avc1mp41' : 'isomiso2mp41')), size = L.reduce((a, q) => a + q.data.length, 0), at = ftyp.length + moov(0).length + 8; return [ftyp, moov(at), be(size + 8, 4), str('mdat'), ...L.map((q) => q.data)];
}

/* ---------- الجدران: حذف، تغيير ارتفاع، قص يلي قدّام الزجاج ---------- */
const clipY = (Q, y, below) => { const o = []; for(let a = 0; a < Q.length; a++){ const p = Q[a], q = Q[(a + 1) % Q.length], i = below ? p[1] <= y : p[1] >= y, j = below ? q[1] <= y : q[1] >= y; if(i) o.push(p); if(i !== j){ const t = (y - p[1]) / (q[1] - p[1]); o.push([p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]); } } return o; };
// بيرجع مثلثات القطعة بين أسفل y0 وأعلى y1 (مسدودة من فوق وتحت)، وإذا أعلى من الأصل بيمدّها
function wallShape(o, y0, y1){
  const p = o.pos, B = o.bb; y0 = y0 == null ? B[1] : y0; y1 = y1 == null ? B[4] : y1; const Y = (y) => (y1 > B[4] && y > B[4] - 1 ? y1 : y0 < B[1] && y < B[1] + 1 ? y0 : y), R = [];
  const add = (Q) => { for(let i = 1; i < Q.length - 1; i++){ const a = Q[0], b = Q[i], c = Q[i + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; if(Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1) R.push(...a, ...b, ...c); } };
  for(let i = 0; i < o.idx.length; i += 3){ let Q = [0, 1, 2].map((k) => { const j = o.idx[i + k] * 3; return [p[j], Y(p[j + 1]), p[j + 2]]; });
    if(y1 < B[4]){ add(clipY(Q, y1, false).map((q) => [q[0], y1, q[2]])); Q = clipY(Q, y1, true); } if(y0 > B[1] && Q.length > 2){ add(clipY(Q, y0, true).map((q) => [q[0], y0, q[2]])); Q = clipY(Q, y0, false); } if(Q.length > 2) add(Q); }
  return Float32Array.from(R);
}
// سماكة الحيط يلي بانت بعد القص (الجوانب الأربعة للفتحة يلي انفتحت)
function reveal(b, r){ if(!r || !(r.d1 - r.d0 > 1)) return []; const R = [], q = (u0, v0, u1, v1) => { const a = P3(b.n, u0, v0, r.d0), c = P3(b.n, u1, v1, r.d0), d = P3(b.n, u1, v1, r.d1), e = P3(b.n, u0, v0, r.d1); R.push(...a, ...c, ...d, ...a, ...d, ...e); }; if(r.u0 <= b.u0 + 1) q(b.u0, r.v0, b.u0, r.v1); if(r.u1 >= b.u1 - 1) q(b.u1, r.v0, b.u1, r.v1); if(r.v0 <= b.v0 + 1) q(r.u0, b.v0, r.u1, b.v0); if(r.v1 >= b.v1 - 1) q(r.u0, b.v1, r.u1, b.v1); return R; }
const KIND = [[/wall|جدار|حيط/i, 'جدار'], [/column|pillar|عمود/i, 'عمود'], [/roof|سقف/i, 'سقف'], [/ceiling/i, 'سقف مستعار'], [/floor|slab|بلاط/i, 'بلاطة'], [/rail|balust|درابزين/i, 'درابزين'], [/stair|stringer|run|درج/i, 'درج'], [/beam|جسر/i, 'جسر'], [/mullion|frame|window/i, 'إطار نافذة'], [/door|flush/i, 'باب']];
const objKind = (o) => { const t = o.name || ''; const k = KIND.find((x) => x[0].test(t)); if(k) return k[1]; const b = o.bb, h = b[4] - b[1], a = b[3] - b[0], c = b[5] - b[2]; return h > 1200 && Math.min(a, c) < 700 && Math.max(a, c) > 700 ? 'جدار' : h < 500 && Math.min(a, c) > 800 ? 'بلاطة' : 'قطعة'; };
// القطع يلي واقفة قدّام زجاج الفتحة لحد 3 متر: {o: رقم القطعة، k: قديش بتغطي (0..1)، d: على بعد كم}
function blockers(o, R, reach){
  const M = new Map(); let n = 0; faces(o).forEach((f) => { const z = Math.max(f.d + (o.off || 0), f.wd == null ? f.d : f.wd, o.cut && o.g ? f.d + (o.cutOut || 320) : -1/0) + 40; for(let a = 0; a < 9; a++) for(let b = 0; b < 7; b++){ n++; const r = R.cast(P3(f.n, f.u0 + (f.u1 - f.u0) * (a + 0.5) / 9, f.v0 + (f.v1 - f.v0) * (b + 0.5) / 7, z), f.n, reach || 3000); if(r.o < 0) continue; const m = M.get(r.o) || { o: r.o, k: 0, d: 1/0 }; m.k++; m.d = Math.min(m.d, r.d); M.set(r.o, m); } });
  return [...M.values()].map((m) => ({ o: m.o, k: m.k / n, d: Math.round(m.d) })).filter((m) => m.k >= 0.03).sort((a, b) => b.k - a.k);
}

/* ---------- البرندة: فراغ مفتوح تحت (أو فوق) الواجهة ---------- */
// بيرجع {u0,u1,v0,v1,d: مستوى حافة البرندة} أو null. R: أشعة بتوقف عند الزجاج كمان (الشباك العادي مو برندة، والباب يلي جوّا بأكتر من 70 سم ما بيخبّيها)
function veranda(o, R, lv, above){
  if(o.wings) return null; const n = o.n, D = n.map((x) => -x), d = o.d, F = 2600, Y = lv.map((l) => l.y); let y0, y1;
  if(above){ y0 = Y.find((y) => y >= o.v1 - 700); if(y0 == null) return null; const t = Y.find((y) => y > y0 + 1800); if(t == null) return null; y1 = t; } else { const L = Y.filter((y) => y <= o.v0 - 1800); if(!L.length) return null; y0 = L[L.length - 1]; y1 = Math.min(o.v0, ...Y.filter((y) => y > y0 + 1800)); }
  const hit = (u, y, from) => { const r = R.cast(P3(n, u, y, d + from), D, from + 6000); return r.o < 0 ? -1/0 : from - r.d; }, h = Math.min(y1, y0 + 3200) - y0, ys = [y0 + h * 0.5, y0 + h * 0.66], slab = (u, y) => [90, 160].some((k) => hit(u, y - k, F) > -700), in0 = (u) => u >= o.u0 && u <= o.u1, floor0 = y0 <= Y[0] + 100,
    open = (u) => ys.every((y) => hit(u, y, F) < -700) && (in0(u) || ((floor0 || slab(u, y0)) && (above || slab(u, y1)))), S = 100, // برّات عرض الواجهة لازم يكون في أرضية وسقف، وإلا هو هوا برّا المبنى
    a = o.u0 - 6000, N = Math.round((o.u1 - o.u0 + 12000) / S), L = [];
  for(let i = 0; i <= N; i++) if(open(a + i * S)){ const q = L[L.length - 1]; if(q && i - q[1] <= 5) q[1] = i; else L.push([i, i]); } // عمود لحد 45 سم ما بيقطع البرندة
  const ov = (q) => Math.min(o.u1, a + q[1] * S) - Math.max(o.u0, a + q[0] * S), b = L.sort((p, q) => ov(q) - ov(p))[0]; if(!b || ov(b) < 0.3 * (o.u1 - o.u0)) return null;
  const edge = (i, s) => { let x = a + i * S, y = x + s * S; for(let k = 0; k < 10; k++){ const m = (x + y) / 2; if(open(m)) x = m; else y = m; } return Math.round(x); }, u0 = edge(b[0], -1), u1 = edge(b[1], 1), E = [];
  [0.2, 0.4, 0.6, 0.8].forEach((t) => { const u = u0 + (u1 - u0) * t, z = [y0 + 250, y0 + 600].concat(y0 > Y[0] + 100 ? [y0 - 90, y0 - 160] : [], y1 - 90 > o.v0 ? [] : [y1 - 90]).map((y) => hit(u, y, 4000)).filter((x) => x > 100 && x < 3900); if(z.length) E.push(Math.max(...z)); }); E.sort((p, q) => p - q);
  const e = E.length > 1 ? E[E.length >> 1] : 0; return { u0, u1, v0: Math.round(y0), v1: Math.round(y1), d: d + (E.filter((x) => Math.abs(x - e) < 120).length > 1 ? Math.round(e) : 0) };
}

/* ---------- مطابقة عرض السعر ---------- */
function rowFloor(t){ t = String(t || '').toLowerCase(); if(/أرضي|ارضي|ground|\bgf\b/.test(t)) return 0; const L = [/أول|اول|first|1st/, /ثاني|تاني|second|2nd/, /ثالث|تالت|third|3rd/, /رابع|fourth|4th/, /خامس|fifth|5th/, /سادس|sixth|6th/]; for(let i = 0; i < L.length; i++) if(L[i].test(t)) return i + 1; return null; }
/* rows: [{id,w,h,name,floor(نص أو رقم)}] ← لكل بند أقرب شي بالمبنى: فتحة متل ما هي، أو دمج فتحات، أو جزء من فتحة طويلة.
   كل فتحة بتنربط ببند واحد بس. مضبوط = فرق لحد 3 سم، قريب = لحد 12% (والفرق بينكتب، ما بينخبى) */
function matchQuote(ops, rows, lv, opt){
  opt = opt || {}; const tol = opt.tol || 0.12, use = ops.filter((o) => o.ext && o.kind !== 'rail'), C = [], seen = new Set();
  const push = (how, L, r) => { const k = how + r.ids.join() + '|' + Math.round(r.v0) + '|' + Math.round(r.v1); if(!seen.has(k)){ seen.add(k); C.push(Object.assign(r, { how, L })); } };
  use.forEach((o) => {
    push('as', [o], { ids: [o.id], w: W(o), h: H(o), floor: o.floor, v0: o.v0, v1: o.v1 });
    const Y = [o.v0, ...insideLevels(o, lv), o.v1]; if(Y.length > 2) for(let a = 0; a < Y.length - 1; a++) for(let b = a + 1; b < Y.length; b++) if(b - a < Y.length - 1) push('part', [o], { ids: [o.id], w: W(o), h: Math.round(Y[b] - Y[a]), floor: floorOf(Y[a], Y[b], lv), v0: Y[a], v1: Y[b] });
    [column(o, use), row(o, use)].forEach((L) => { for(let a = 0; a < L.length; a++) for(let b = a + 1; b < L.length && b - a < 6; b++){ const m = merge(L.slice(a, b + 1), lv); if(m) push('merge', L.slice(a, b + 1), { ids: L.slice(a, b + 1).map((x) => x.id), w: W(m), h: H(m), floor: m.floor, v0: m.v0, v1: m.v1 }); } });
  });
  const E = []; rows.forEach((r, ri) => { if(!(r.w > 0 && r.h > 0)) return; const f = typeof r.floor === 'number' ? r.floor : rowFloor(r.floor); C.forEach((c, ci) => { const a = Math.abs(c.w - r.w) / Math.max(c.w, r.w), b = Math.abs(c.h - r.h) / Math.max(c.h, r.h), df = f == null ? 0.25 : Math.abs(f - c.floor); if(df > 1) return;
    const T = df < 1 && c.how === 'as' ? tol * 1.5 : tol; if((a > tol && Math.abs(c.w - r.w) > 30) || (b > T && Math.abs(c.h - r.h) > 30)) return; const s = a + b + df * 0.12 + (c.how === 'merge' ? 0.03 * (c.L.length - 1) : 0) + (c.L[0].behind ? 0.05 : 0); E.push({ s, big: s - Math.min(0.2, r.w * r.h / 1e6 * 0.006), ph: c.how === 'part' ? 1 : 0, ri, ci }); }); });
  // أول شي الفتحات الكاملة، وبعدها أجزاء الفتحات الطويلة (الأكبر أول)
  E.sort((a, b) => a.ph - b.ph || (a.ph ? a.big - b.big : a.s - b.s)); const res = new Array(rows.length).fill(null), used = new Map(); // معرّف الفتحة ← المجالات المحجوزة
  E.forEach((e) => { if(res[e.ri]) return; const c = C[e.ci]; if(c.ids.some((id) => (used.get(id) || []).some((q) => Math.min(q[1], c.v1) - Math.max(q[0], c.v0) > 60))) return; c.ids.forEach((id) => (used.get(id) || used.set(id, []).get(id)).push([c.v0, c.v1])); const r = rows[e.ri], dw = c.w - r.w, dh = c.h - r.h; res[e.ri] = { row: e.ri, how: c.how, ids: c.ids, w: c.w, h: c.h, v0: c.v0, v1: c.v1, dw, dh, exact: Math.abs(dw) <= 30 && Math.abs(dh) <= 30 }; });
  return { matches: res, free: use.filter((o) => !used.has(o.id) && !o.behind).map((o) => o.id) };
}

/* ---------- ملف المشروع: المجسم الخفيف + الفتحات + التصاميم ---------- */
// MZB1 | طول الترويسة | ترويسة JSON | الأرقام (16 بت لكل إحداثي ضمن صندوق القطعة)
function pack(M, state){
  const te = new TextEncoder(), objs = M.objs.map((o) => ({ n: o.name, c: o.chain || '', m: o.m, v: o.pos.length / 3, i: o.idx.length, b: o.bb.map((x) => Math.round(x * 100) / 100) }));
  const head = te.encode(JSON.stringify({ v: 1, mats: M.mats, stat: M.stat, scale: M.scale, objs, state: state || null })); let size = 8 + head.length; size += size % 2; M.objs.forEach((o) => { size += o.pos.length * 2; const wide = o.pos.length / 3 > 65535; if(wide) size += size % 4; size += o.idx.length * (wide ? 4 : 2); });
  const buf = new ArrayBuffer(size), u8 = new Uint8Array(buf); u8.set([77, 90, 66, 49]); new DataView(buf).setUint32(4, head.length, true); u8.set(head, 8); let at = 8 + head.length; at += at % 2;
  M.objs.forEach((o, k) => { const q = new Uint16Array(buf, at, o.pos.length), b = objs[k].b; for(let i = 0; i < q.length; i++){ const a = i % 3, d = b[a + 3] - b[a]; q[i] = d > 0 ? Math.max(0, Math.min(65535, Math.round((o.pos[i] - b[a]) / d * 65535))) : 0; } at += q.length * 2; const wide = o.pos.length / 3 > 65535; if(wide) at += at % 4; new (wide ? Uint32Array : Uint16Array)(buf, at, o.idx.length).set(o.idx); at += o.idx.length * (wide ? 4 : 2); });
  return u8;
}
function unpack(u8){
  if(u8.byteOffset % 4) u8 = u8.slice(); const buf = u8.buffer, o0 = u8.byteOffset; if(u8.length < 12 || u8[0] !== 77 || u8[1] !== 90 || u8[2] !== 66 || u8[3] !== 49) throw new Error('not-mzb');
  const n = new DataView(buf, o0).getUint32(4, true); if(8 + n > u8.length) throw new Error('bad-mzb'); const J = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + n))); let at = 8 + n; at += at % 2;
  const objs = J.objs.map((h) => { const pos = new Float32Array(h.v * 3), wide = h.v > 65535; if(at + h.v * 6 + h.i * 2 > u8.length) throw new Error('bad-mzb'); const q = new Uint16Array(buf, o0 + at, h.v * 3); for(let i = 0; i < q.length; i++){ const a = i % 3; pos[i] = h.b[a] + (h.b[a + 3] - h.b[a]) * q[i] / 65535; } at += q.length * 2; if(wide) at += at % 4; const idx = Uint32Array.from(new (wide ? Uint32Array : Uint16Array)(buf, o0 + at, h.i)); at += h.i * (wide ? 4 : 2); return { name: h.n, chain: h.c, m: h.m, pos, idx, bb: h.b }; });
  return { M: { objs, mats: J.mats, stat: J.stat || {}, scale: J.scale }, state: J.state };
}
async function gz(u8, back){ const s = new Blob([u8]).stream().pipeThrough(back ? new DecompressionStream('gzip') : new CompressionStream('gzip')); return new Uint8Array(await new Response(s).arrayBuffer()); }

root.MzBuildCore = { clean, panels, planes, Rays, levels, detect, arrange, floorOf, FACES, W, H, canMerge, merge, column, row, split, insideLevels, cuts, fit, SYS, grid, defaultN, refit, setPart, gridOk, layout, faces, meet, uOf, joint, rejoin, corners, inside, tree, at, up, panes, bars, linked, moveBars, divide, across, drop, gov, setSize, equal, uneven, setType, fitTo, reshape, count, spandrels, isOpen, isSp, wallShape, reveal, objKind, blockers, veranda, cutBoxes, mp4, glassArea, cutTris, cutBox, boxHits, rowFloor, matchQuote, pack, unpack, gz, floorName, P3, axisU, isGlassMat, inflate, readFbx, blobSource, compact, bbox, mul, VEG, EXTRA };
if(typeof module !== 'undefined' && module.exports) module.exports = root.MzBuildCore;
})(typeof window !== 'undefined' ? window : globalThis);
