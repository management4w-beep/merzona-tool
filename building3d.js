/* =====================================================================================
   🏢 مبنى الزبون - المشهد (2026-12-27)
   بيرسم المبنى الخفيف (من building-core.js) + تصاميمنا فوق الفتحات: كرتن وول، سحّاب، مفصلي، قلّاب، باب، فولدينغ.
   - المبنى مجمّع حسب اللون (كم رسمة بس)، والقطع يلي بتنقص/بتنخفى بينعاد بناؤها لحالها.
   - كل تصميم بيتبنى من نفس الشبكة (g) يلي بتروح للمصمم - ولا رقم زيادة هون.
   الإحداثيات بالمتر (المبنى بالملم ÷ 1000).
   ===================================================================================== */
(function (root) {
'use strict';
const C = () => root.MzBuildCore;
const COLORS = {
  black: { ar: 'أسود', hex: 0x17181a, m: 0.35, r: 0.45 }, anthracite: { ar: 'أنثراسايت', hex: 0x383e42, m: 0.35, r: 0.45 }, silver: { ar: 'فضي', hex: 0xb9bdc1, m: 0.75, r: 0.32 },
  white: { ar: 'أبيض', hex: 0xf1f1ee, m: 0.05, r: 0.4 }, champagne: { ar: 'شمباني', hex: 0xb49c78, m: 0.6, r: 0.36 }, bronze: { ar: 'برونزي', hex: 0x5b4632, m: 0.5, r: 0.4 }, wood: { ar: 'خشبي', hex: 0x8a5a35, m: 0, r: 0.6 }
};
const GLASS = {
  clear: { ar: 'شفاف', hex: 0xa9c6cf, o: 0.3, r: 0.03, e: 0.9 }, tinted: { ar: 'فيميه', hex: 0x39464d, o: 0.6, r: 0.04, e: 1 }, reflective: { ar: 'عاكس', hex: 0x5f7f95, o: 0.72, r: 0.05, e: 1.7 }, frosted: { ar: 'مثلج', hex: 0xe8eef0, o: 0.8, r: 0.85, e: 0.4 }
};
const AX = (n) => C().axisU(n);

/* ---------- علب: كل أجزاء التصميم بهندسة وحدة ---------- */
class Buf {
  constructor(){ this.p = []; this.n = []; }
  box(x0, x1, y0, y1, z0, z1){
    if(!(x1 > x0 && y1 > y0 && z1 > z0)) return this; const q = (a, b, c, d, n) => { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for(let i = 0; i < 6; i++) this.n.push(...n); };
    q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); return this;
  }
  ring(x0, x1, y0, y1, b, z0, z1){ b = Math.min(b, (x1 - x0) / 2.2, (y1 - y0) / 2.2); return this.box(x0, x1, y0, y0 + b, z0, z1).box(x0, x1, y1 - b, y1, z0, z1).box(x0, x0 + b, y0 + b, y1 - b, z0, z1).box(x1 - b, x1, y0 + b, y1 - b, z0, z1); }
  // عمود بأي شكل من فوق (نقاط [x, z] بالترتيب)
  prism(P, y0, y1){
    let A = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; }); if(A > 0) P = P.slice().reverse(); const t = (a, b, c, n) => { this.p.push(...a, ...b, ...c); for(let i = 0; i < 3; i++) this.n.push(...n); };
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [-(q[1] - p[1]) / l, 0, (q[0] - p[0]) / l]; t([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], n); t([p[0], y0, p[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], n); });
    for(let i = 1; i < P.length - 1; i++){ const v = (k, y) => [P[k][0], y, P[k][1]]; t(v(0, y1), v(i, y1), v(i + 1, y1), [0, 1, 0]); t(v(0, y0), v(i + 1, y0), v(i, y0), [0, -1, 0]); } return this;
  }
  geo(){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); return g; }
}

/* ---------- تصميم الفتحة: من شجرة التقسيم (ملم) لأجزاء (متر). x لليمين، y لفوق، z لبرّا ---------- */
// بيرجع {still:{alu,glass,span,gask,steel}, sash:[{alu,glass,gask,steel,k,...}]} للوجه رقم fi - بلا three (إلا بالبناء النهائي)
function design(o, fi){
  fi = fi || 0; const K = C(), mm = 0.001, FF = K.faces(o), f = FF[fi], g0 = K.tree(o.g), g = g0.k === 'corner' ? g0.c[fi].n : g0, sys = (o.des || {}).sys || 'cw', Wm = Math.round(f.u1 - f.u0), W = Wm * mm, H = K.H(o) * mm, cw = sys === 'cw', slidy = sys === 'slide' || sys === 'slidedoor', S = () => ({ alu: new Buf(), glass: new Buf(), span: new Buf(), gask: new Buf(), steel: new Buf() }), still = S(), sash = [];
  const door = sys === 'door' || sys === 'slidedoor' || sys === 'fold', F = 0.05, D = cw ? 0.105 : slidy ? 0.1 : 0.07, ZI = cw ? -D - 0.02 : -D, ZO = cw ? 0.014 : 0;
  // الزاوية: مكان تقاطع الوجهين على أي عمق (z لبرّا)، بإحداثيات هالوجه
  const joint = (a, b, right) => { if(!a || !b) return null; const q = (za, zb) => { const p = K.meet(a.n, a.d + za * 1000, b.n, b.d + zb * 1000); return [(K.uOf(f.n, p) - f.u0) * mm, right ? za : zb]; }; return { glass: o.joint === 'glass', q, x: (z) => q(z, z)[0], out: K.uOf(a.n, [b.n[0], b.n[2]]) > 0 }; };
  const eR = joint(f, FF[fi + 1], true), eL = joint(FF[fi - 1], f, false), gR = eR && eR.glass, gL = eL && eL.glass;
  const quad = (e, zo, zi) => [e.q(zo, zo), e.q(zi, zo), e.q(zi, zi), e.q(zo, zi)], X0 = (z) => (gL ? eL.x(z) : 0), X1 = (z) => (gR ? eR.x(z) : W), fr = cw ? F : F * 0.96;
  still.alu.box(X0(ZO), X1(ZO), 0, fr, ZI, ZO).box(X0(ZO), X1(ZO), H - fr, H, ZI, ZO); if(!gL) still.alu.box(0, fr, fr, H - fr, ZI, ZO); if(!gR) still.alu.box(W - fr, W, fr, H - fr, ZI, ZO);
  if(eR && !gR) still.alu.prism(quad(eR, ZO + 0.001, ZI - 0.001), 0, H); // عمود الزاوية
  if(gR && !eR.out){ const q = quad(eR, ZO, ZI); still.alu.prism(q, 0, fr).prism(q, H - fr, H); K.bars(g, Wm, K.H(o)).forEach((b) => { if(b.d === 'col' && b.b >= Wm - 1) still.alu.prism(q, H - b.at * mm - F / 2, H - b.at * mm + F / 2); }); }
  // كل قسم: a و b حدودو بين الألمنيوم. e: أي طرف عالإطار البرّاني
  const lx = (x, e, z) => (e.l ? (gL ? (z == null ? 0.012 : eL.x(z)) : x + F) : x + F / 2), rx = (x, w, e, z) => (e.r ? (gR ? (z == null ? W - (eR.out ? D : 0.012) : eR.x(z)) : x + w - F) : x + w - F / 2);
  const pane = (t, x, y0, w, h, e, k) => { // k: معلومات الجيران {L,R: حدود مفروضة، fold، i}
    k = k || {}; const Y0 = y0 + (e.b ? F : F / 2), Y1 = y0 + h - (e.t ? F : F / 2);
    if(t === 'spandrel'){ still.span.box(lx(x, e, -0.017), rx(x, w, e, -0.017), Y0, Y1, -0.022, -0.012); return; }
    if(t === 'plain'){ const z = cw ? -0.016 : -D * 0.45, a = lx(x, e, z), b = rx(x, w, e, z); still.glass.box(a, b, Y0, Y1, z - 0.004, z + 0.004); still.gask.ring(a, b, Y0, Y1, 0.008, z - 0.01, z + 0.01); return; }
    const a = lx(x, e), b = rx(x, w, e); if(/^louver/.test(t)){ for(let q = Y0 + 0.03; q < Y1 - 0.02; q += 0.055) still.alu.box(a, b, q, q + 0.03, -D * 0.8, -0.01); return; }
    // درفة مفصلية / قلّابة / فولدينغ
    const l = k.L == null ? a : k.L, r = k.R == null ? b : k.R, sw = r - l, lh = Y1 - Y0, bw = cw ? 0.03 : 0.058, s = S(), z0 = cw ? -0.05 : -D * 0.86, z1 = cw ? 0.004 : 0.008, dr = door || (lh > 1.9 && e.b);
    const hy = Math.min(lh / 2, dr ? 1.05 : lh / 2), px = t === 'tri_right' ? r : l, ox = l - px, oy = t === 'tri_down' ? -lh : 0; // نقطة المفصلة = الصفر المحلي
    s.alu.ring(ox, ox + sw, oy, oy + lh, bw, z0, z1); const gz = (z0 + z1) / 2; s.glass.box(ox + bw, ox + sw - bw, oy + bw, oy + lh - bw, gz - 0.004, gz + 0.004); s.gask.ring(ox + bw - 0.002, ox + sw - bw + 0.002, oy + bw - 0.002, oy + lh - bw + 0.002, 0.007, gz - 0.009, gz + 0.009);
    const hs = t === 'tri_left' ? ox + sw - bw / 2 : t === 'tri_right' ? ox + bw / 2 : ox + sw / 2;
    if(t === 'tri_down') s.steel.box(hs - 0.055, hs + 0.055, oy + bw * 0.3, oy + bw * 0.3 + 0.016, z1, z1 + 0.018); else if(t === 'tri_up') s.steel.box(hs - 0.055, hs + 0.055, oy + lh - bw * 0.6, oy + lh - bw * 0.6 + 0.016, z1, z1 + 0.018);
    else if(!k.fold || k.last) s.steel.box(hs - 0.01, hs + 0.01, oy + hy - (dr ? 0.16 : 0.06), oy + hy + (dr ? 0.16 : 0.06), z1 + (dr ? 0.03 : 0), z1 + (dr ? 0.05 : 0.02)); if(dr && !k.fold && /left|right/.test(t)){ [-0.14, 0.13].forEach((q) => s.steel.box(hs - 0.006, hs + 0.006, oy + hy + q, oy + hy + q + 0.012, z1, z1 + 0.032)); }
    sash.push(Object.assign(s, { k: k.fold ? 'fold' : t === 'tri_down' ? 'down' : t === 'tri_up' ? 'up' : t === 'tri_right' ? 'right' : 'left', at: [px, t === 'tri_down' ? Y1 : Y0, k.fold ? -D / 2 : 0], i: k.i || 0, w: sw, x0: l, start: k.start || 0 }));
  };
  // درف السحّاب: مجموعة أقسام لازقة ببعض، كل درفة على سكتها
  const slides = (L, y0, h, e) => { const n = L.length, Y0 = y0 + (e.b ? F : F / 2), Y1 = y0 + h - (e.t ? F : F / 2), eL0 = lx(L[0].x, L[0].e), eR0 = rx(L[n - 1].x, L[n - 1].w, L[n - 1].e);
    L.forEach((c, i) => { const ov = 0.03, a = i ? c.x - ov : eL0, b = i < n - 1 ? c.x + c.w + ov : eR0, z = -0.034 - (i % 2) * 0.038, s = S(), t = c.t; s.alu.ring(a, b, Y0, Y1, 0.055, z - 0.016, z + 0.016); s.glass.box(a + 0.055, b - 0.055, Y0 + 0.055, Y1 - 0.055, z - 0.004, z + 0.004); s.gask.ring(a + 0.053, b - 0.053, Y0 + 0.053, Y1 - 0.053, 0.007, z - 0.008, z + 0.008);
      let to = 0; if(t === 'slide_left'){ let j = i - 1; while(j > 0 && L[j].t !== 'plain') j--; to = j >= 0 ? L[j].x - c.x : 0; } else if(t === 'slide_right' && !(n === 2 && L[1].t === 'slide_left')){ let j = i + 1; while(j < n - 1 && L[j].t !== 'plain') j++; to = j < n ? L[j].x - c.x : 0; }
      if(t !== 'plain'){ const hx = t === 'slide_left' ? b - 0.034 : a + 0.02, hy = Math.min((Y0 + Y1) / 2, Y0 + 1.05); s.steel.box(hx, hx + 0.014, hy - 0.14, hy + 0.14, z + 0.016, z + 0.03); } sash.push(Object.assign(s, { k: 'slide', to: to * 0.94 })); }); };
  // الأقسام يلي بتشتغل مع بعض بالصف: سحّاب (مع الثابت يلي بتمشي عليه) وفولدينغ
  const runs = (T) => { const n = T.length, m = T.map(() => 0), sl = (i) => /^slide_/.test(T[i] || ''), pl = (i) => T[i] === 'plain', out = [];
    if(slidy) for(let i = 0; i < n; i++){ if(!sl(i) && !pl(i)) continue; let j = i, any = false; while(j < n && (sl(j) || pl(j))){ any = any || sl(j); j++; } if(any) for(let q = i; q < j; q++) m[q] = 1; i = j; } else T.forEach((t, i) => { if(!sl(i)) return; m[i] = 1; const d = t === 'slide_left' ? -1 : 1; let j = i + d; while(sl(j)){ m[j] = 1; j += d; } if(pl(j)) m[j] = 1; });
    T.forEach((t, i) => { if(t === 'fold' && (T[i - 1] === 'fold' || T[i + 1] === 'fold')) m[i] = 2; }); for(let i = 0; i < n; i++) if(m[i]){ let j = i; while(j + 1 < n && m[j + 1] === m[i]) j++; out.push({ k: m[i], a: i, b: j }); i = j; } return out; };
  (function walk(n, x, y1, w, h, e, lv){ // y1: الطرف الفوقاني
    if(!n.c){ if(/^slide_/.test(n.t || '')) slides([{ x, w, t: n.t, e }], y1 - h, h, e); else pane(n.t || 'plain', x, y1 - h, w, h, e); return; }
    const zf = cw ? 0.0138 - 0.0003 * lv : -0.0005 - 0.0003 * lv, zb = ZI + 0.0003 * lv + (cw ? 0 : 0.0005);
    if(n.d === 'col'){ let y = y1; n.c.forEach((c, i) => { const q = c.s * mm, last = i === n.c.length - 1; walk(c.n, x, y, w, q, { l: e.l, r: e.r, t: e.t && !i, b: e.b && last }, lv + 1); y -= q; if(!last) still.alu.box(e.l ? (gL ? eL.x(zf) : x + F * 0.9) : x + F * 0.45, e.r ? (gR ? eR.x(zf) : x + w - F * 0.9) : x + w - F * 0.45, y - F / 2, y + F / 2, zb, zf); }); return; }
    let q = x; const N = n.c.length, xs = n.c.map((c) => { const v = q; q += c.s * mm; return v; }), T = n.c.map((c) => (c.n.c ? null : c.n.t || 'plain')), R = runs(T), E = (i) => ({ l: e.l && !i, r: e.r && i === N - 1, t: e.t, b: e.b }), of = (i) => R.find((r) => i >= r.a && i <= r.b), pair = (i) => T[i] === 'tri_left' && T[i + 1] === 'tri_right';
    n.c.forEach((c, i) => { const cw1 = c.s * mm, r = of(i), X = xs[i]; if(i && !(r && r === of(i - 1)) && !pair(i - 1)) still.alu.box(X - F / 2, X + F / 2, y1 - h + (e.b ? F * 0.9 : F * 0.45), y1 - (e.t ? F * 0.9 : F * 0.45), zb, zf);
      if(r && r.k === 1){ if(i === r.a) slides(n.c.slice(r.a, r.b + 1).map((_, j) => ({ x: xs[r.a + j], w: n.c[r.a + j].s * mm, t: T[r.a + j], e: E(r.a + j) })), y1 - h, h, e); return; }
      if(r){ const st = lx(xs[r.a], E(r.a)); pane('fold', X, y1 - h, cw1, h, E(i), { fold: 1, i: i - r.a, last: i === r.b, start: st, L: i > r.a ? X + 0.002 : null, R: i < r.b ? X + cw1 - 0.002 : null }); return; }
      if(c.n.c){ walk(c.n, X, y1, cw1, h, E(i), lv + 1); return; } pane(T[i], X, y1 - h, cw1, h, E(i), { L: pair(i - 1) ? X + 0.002 : null, R: pair(i) ? X + cw1 - 0.002 : null }); });
  })(g, 0, H, W, H, { l: true, r: true, t: true, b: true }, 0);
  return { still, sash, W, H, eL, eR };
}
// وضعية الدرفة لما تنفتح (t من 0 لـ 1)
function pose(m, s, t){
  if(s.k === 'slide'){ m.position.set(s.to * t, 0, 0); return; }
  if(s.k === 'fold'){ const a = t * 1.42; m.position.set(s.start + s.w * Math.cos(a) * s.i, s.at[1], s.at[2] - (s.i % 2 ? Math.sin(a) * s.w : 0)); m.rotation.y = s.i % 2 ? -a : a; return; }
  m.position.set(...s.at); if(s.k === 'left') m.rotation.y = -t * 1.35; else if(s.k === 'right') m.rotation.y = t * 1.35; else if(s.k === 'down') m.rotation.x = -t * 0.6; else m.rotation.x = -t * 0.35;
}

/* ---------- المشهد ---------- */
function create(host, cb){
  cb = cb || {}; const V = { t: 0, labels: true, before: false, ops: [] };
  const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false }); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; host.appendChild(R.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, 0.2, 900), ctl = new THREE.OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.dampingFactor = 0.12; ctl.maxPolarAngle = Math.PI * 0.53; ctl.minDistance = 1.2; ctl.screenSpacePanning = true;
  // سما ← خلفية + انعكاس على الزجاج والألمنيوم
  const sky = document.createElement('canvas'); sky.width = 512; sky.height = 256; { const x = sky.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); [[0, '#5e93c6'], [0.38, '#a9cbe5'], [0.495, '#eaf1f4'], [0.505, '#b9bfb9'], [1, '#8f958f']].forEach((s) => g.addColorStop(...s)); x.fillStyle = g; x.fillRect(0, 0, 512, 256); x.globalAlpha = 0.5; for(let i = 0; i < 26; i++){ const a = (i * 97) % 512, b = 40 + (i * 53) % 70, w = 30 + (i * 31) % 60, q = x.createRadialGradient(a, b, 1, a, b, w); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(a - w, b - w / 3, w * 2, w / 1.5); } }
  const tex = new THREE.CanvasTexture(sky); tex.mapping = THREE.EquirectangularReflectionMapping; tex.encoding = THREE.sRGBEncoding; scene.background = tex; const pm = new THREE.PMREMGenerator(R), env = pm.fromEquirectangular(tex).texture; pm.dispose(); scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xe6f0f8, 0x9b948a, 0.62)); const sun = new THREE.DirectionalLight(0xfff1dc, 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
  const base = new THREE.Group(), des = new THREE.Group(), marks = new THREE.Group(); scene.add(base, des, marks);
  const lin = (h) => new THREE.Color(h).convertSRGBToLinear(), mats = new Map(), mat = (k, f) => mats.get(k) || mats.set(k, f()).get(k);
  const aluM = (k) => mat('a' + k, () => { const c = COLORS[k] || COLORS.black; return new THREE.MeshStandardMaterial({ color: lin(c.hex), metalness: c.m, roughness: c.r, envMapIntensity: 0.9 }); });
  const glassM = (k) => mat('g' + k, () => { const c = GLASS[k] || GLASS.clear; return new THREE.MeshStandardMaterial({ color: lin(c.hex), transparent: true, opacity: c.o, roughness: c.r, metalness: 0.15, envMapIntensity: c.e, depthWrite: false, side: THREE.DoubleSide }); });
  const spanM = (k) => mat('s' + k, () => new THREE.MeshStandardMaterial({ color: lin(k === 'clear' || k === 'frosted' ? 0x5a6a73 : 0x2b3439), roughness: 0.08, metalness: 0.2, envMapIntensity: 0.8 }));
  const gaskM = () => mat('k', () => new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9 })), steelM = () => mat('t', () => new THREE.MeshStandardMaterial({ color: lin(0xc9ccd0), roughness: 0.25, metalness: 0.9 }));

  /* المبنى */
  let M = null, bucket = [], cutKey = new Map(), cutTri = new Map(), baseObj = []; const box = new THREE.Box3();
  const dead = (g) => { g.traverse((m) => { if(m.geometry) m.geometry.dispose(); if(m.isSprite){ m.material.map.dispose(); m.material.dispose(); } }); while(g.children.length) g.remove(g.children[0]); };
  function setModel(model){ rays = null;
    M = model; dead(base); bucket = []; cutKey.clear(); cutTri.clear(); const by = new Map(); box.makeEmpty();
    M.objs.forEach((o, i) => { const m = M.mats[o.m] || { rgb: [0.7, 0.7, 0.7], a: 1 }, gl = C().isGlassMat(m), rgb = m.rgb || [0.7, 0.7, 0.7], k = (gl ? 'g' : 'o') + rgb.map((x) => Math.round(x * 32)).join() + ',' + (gl ? 0 : Math.round(m.a * 8)); let b = by.get(k); if(!b){ b = { gl, rgb, a: m.a == null ? 1 : m.a, objs: [], sig: null, mesh: null }; by.set(k, b); bucket.push(b); } b.objs.push(i); });
    const wall = M.objs.filter((o) => /wall|column|window|glaz|جدار|حيط/i.test(o.name)), src = wall.length > 8 ? wall : M.objs; src.forEach((o) => { box.expandByPoint(new THREE.Vector3(o.bb[0], o.bb[1], o.bb[2]).multiplyScalar(0.001)); box.expandByPoint(new THREE.Vector3(o.bb[3], o.bb[4], o.bb[5]).multiplyScalar(0.001)); });
    const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), r = s.length() * 0.62; V.sunR = r; light([0, 0, 1]); const k = sun.shadow.camera; k.left = -r; k.right = r; k.top = r; k.bottom = -r; k.near = 0.5; k.far = r * 4; k.updateProjectionMatrix(); sun.shadow.normalBias = Math.max(0.03, 2 * r / 2048 * 1.8);
    cam.far = Math.max(300, r * 14); cam.updateProjectionMatrix(); ctl.maxDistance = r * 5;
  }
  // الشمس من جهة الواجهة يلي عم نتطلع عليها (حتى ولا واجهة تطلع معتمة)
  function light(n){ const c = box.getCenter(new THREE.Vector3()), U = AX(n), r = V.sunR; sun.position.set(c.x + r * (n[0] * 1.05 + U[0] * 0.75), c.y + r * 1.15, c.z + r * (n[2] * 1.05 + U[2] * 0.75)); sun.target.position.copy(c); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }
  const NOWALL = new Map(), triOf = (i, k) => (k ? cutTri.get(i) : null);
  function rebuildBase(hide, boxes, walls){ walls = walls || NOWALL; V.walls = walls;
    bucket.forEach((b) => {
      const list = [], sig = []; b.objs.forEach((i) => { const w = walls.get(i); if(hide.has(i) || (w && w.del)) return; const o = M.objs[i], sh = w && (w.y0 != null || w.y1 != null), bb = sh ? { bb: [o.bb[0], Math.min(o.bb[1], w.y0 == null ? 1/0 : w.y0), o.bb[2], o.bb[3], Math.max(o.bb[4], w.y1 == null ? -1/0 : w.y1), o.bb[5]] } : o, own = b.gl ? [] : ((w && w.boxes) || []).filter((q) => C().boxHits(bb, q)), bx = b.gl ? [] : own.concat(boxes.filter((q) => C().boxHits(bb, q))), k = (sh ? 'y' + w.y0 + '/' + w.y1 + '|' : '') + (own.length ? own.length + '#' : '') + bx.map((q) => [q.u0, q.u1, q.v0, q.v1, q.d0, q.d1, q.n[0], q.n[2]].map((x) => Math.round(x * 10)).join()).join('|');
        if(k && cutKey.get(i) !== k){ cutKey.set(i, k); const t = sh ? C().wallShape(o, w.y0, w.y1) : null, rem = []; let T = bx.length ? C().cutTris(t || o.pos, t ? null : o.idx, bx, own.length ? rem : null) : t; own.forEach((q, j) => { const x = C().reveal(q, rem[j]); if(x.length){ const y = new Float32Array(T.length + x.length); y.set(T); y.set(x, T.length); T = y; } }); cutTri.set(i, T); } list.push([i, k]); sig.push(i + k); });
      const s = sig.join(';'); if(b.sig === s) return; b.sig = s; if(b.mesh){ base.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh = null; }
      let n = 0; list.forEach(([i, k]) => { n += k ? cutTri.get(i).length : M.objs[i].idx.length * 3; }); if(!n) return; const P = new Float32Array(n), N = new Float32Array(n), own = []; let at = 0;
      list.forEach(([i, k]) => { const o = M.objs[i]; own.push([at / 9, i]); if(k){ const t = cutTri.get(i); for(let q = 0; q < t.length; q++) P[at++] = t[q] * 0.001; } else for(let q = 0; q < o.idx.length; q++){ const v = o.idx[q] * 3; P[at++] = o.pos[v] * 0.001; P[at++] = o.pos[v + 1] * 0.001; P[at++] = o.pos[v + 2] * 0.001; } });
      for(let q = 0; q < n; q += 9){ const ax = P[q + 3] - P[q], ay = P[q + 4] - P[q + 1], az = P[q + 5] - P[q + 2], bx = P[q + 6] - P[q], by = P[q + 7] - P[q + 1], bz = P[q + 8] - P[q + 2]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for(let e = 0; e < 9; e += 3){ N[q + e] = x; N[q + e + 1] = y; N[q + e + 2] = z; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      b.mat = b.mat || (b.gl ? new THREE.MeshStandardMaterial({ color: lin(0x8fb0bd), transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: new THREE.Color(...b.rgb.map((x) => Math.min(0.92, x))).convertSRGBToLinear(), roughness: 0.88, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide, transparent: b.a < 0.98, opacity: Math.max(0.3, b.a) }));
      b.mesh = new THREE.Mesh(g, b.mat); b.mesh.castShadow = b.mesh.receiveShadow = !b.gl; b.mesh.userData = { own, gl: b.gl }; b.mesh.renderOrder = b.gl ? 1 : 0; base.add(b.mesh);
    });
  }
  // اللوحة المحلية للفتحة: الزاوية تحت-يسار، والوجه لبرّا
  function place(m, o, dz){ const U = AX(o.n), p = C().P3(o.n, o.u0, o.v0, o.d + (o.off || 0) + (dz || 0)); m.matrixAutoUpdate = false; m.matrix.set(U[0], 0, o.n[0], p[0] * 0.001, 0, 1, 0, p[1] * 0.001, U[2], 0, o.n[2], p[2] * 0.001, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; }
  const mesh = (b, m, sh) => { if(!b.p.length) return null; const x = new THREE.Mesh(b.geo(), m); x.castShadow = !!sh; x.receiveShadow = !!sh; return x; };
  function assemble(L, o, G){ const c = (o.des || {}).color || 'black', g = (o.des || {}).glass || 'clear'; [[L.alu, aluM(c), 1], [L.gask, gaskM(), 0], [L.steel, steelM(), 1], [L.span, spanM(g), 1], [L.glass, glassM(g), 0]].forEach(([b, m, s]) => { const x = mesh(b, m, s); if(x){ if(b === L.glass) x.renderOrder = 2; G.add(x); } }); return G; }
  const wallM = (rgb) => mat('w' + rgb.map((x) => x.toFixed(2)).join(), () => new THREE.MeshStandardMaterial({ color: new THREE.Color(...rgb.map((x) => Math.min(0.92, x))).convertSRGBToLinear(), roughness: 0.9, side: THREE.DoubleSide }));
  function buildOpening(o){
    const A = new THREE.Group(); A.userData.id = o.id; const FF = C().faces(o);
    FF.forEach((f, fi) => { const G = new THREE.Group(); let L = null; if(o.g){ L = design(o, fi); assemble(L.still, o, G); L.sash.forEach((s) => { const m = assemble(s, o, new THREE.Group()); m.userData.sash = s; pose(m, s, V.t); G.add(m); }); }
      const off = f.off || 0, hole = f.ret ? null : f.hole;
      const gaps = o.g && !f.ret && cb.seam ? cb.seam(hole ? Object.assign({}, f, hole) : f) : []; gaps.forEach((q) => { // شقوق المجسم حوالين النافذة
        const u = (q.a + q.b) / 2, v = (q.a0 + q.a1) / 2, hz = q.s === 'b' || q.s === 't', cu = hz ? u : v, cv = hz ? v : u; if(cu > f.u0 && cu < f.u1 && cv > f.v0 && cv < f.v1) return; const A2 = [(q.a - (hz ? f.u0 : f.v0)) * 0.001, (q.b - (hz ? f.u0 : f.v0)) * 0.001], B2 = [(q.a0 - (hz ? f.v0 : f.u0)) * 0.001, (q.a1 - (hz ? f.v0 : f.u0)) * 0.001], c = (q.z - f.d - off) * 0.001 - 0.004, w = new Buf(); if(hz) w.box(A2[0], A2[1], B2[0], B2[1], c - 0.12, c); else w.box(B2[0], B2[1], A2[0], A2[1], c - 0.12, c); const m = mesh(w, wallM(q.rgb || [0.75, 0.73, 0.7]), 1); if(m) G.add(m); }); if(o.cut || hole){ // حواف الفتحة + سدّ يلي زاد من الفتحة الأصلية
        const W = Math.round(f.u1 - f.u0) * 0.001, H = (f.v1 - f.v0) * 0.001, b = C().cutBox(Object.assign({ cutIn: o.cutIn }, f)), z0 = (b.d0 - f.d - off) * 0.001, z1 = Math.max(0.01, ((f.wd == null ? f.d : f.wd) - f.d - off) * 0.001), w = new Buf(), e = 0.004, zr = f.ret ? Math.min(z0, -(f.ret + off) * 0.001 - 0.02) : z0;
        const ex = (q, right) => { if(!q) return right ? W : 0; const a = q.x(z0), c = q.x(z1); return right ? Math.max(W, a, c) : Math.min(0, a, c); }, l0 = ex(L && L.eL, false), r0 = ex(L && L.eR, true); // عند الزاوية الأرضية والسقفية بيكمّلوا لبعضهن
        if(o.cut && o.g){ if(!fi) w.box(-e, 0.001, 0, H, zr, z1); if(fi === FF.length - 1) w.box(W - 0.001, W + e, 0, H, zr, z1); w.box(l0, r0, H - 0.001, H + e, zr, z1).box(l0, r0, -e, 0.001, z0, z1); }
        if(hole){ const q = [hole.u0 - f.u0, hole.u1 - f.u0, hole.v0 - f.v0, hole.v1 - f.v0].map((x) => x * 0.001), a = -0.15, c = Math.max(0, z1 - 0.004); if(q[0] < -0.004) w.box(q[0], 0, q[2], q[3], a, c); if(q[1] > W + 0.004) w.box(W, q[1], q[2], q[3], a, c); const l = Math.max(0, q[0]), r = Math.min(W, q[1]); if(q[2] < -0.004) w.box(l, r, q[2], 0, a, c); if(q[3] > H + 0.004) w.box(l, r, H, q[3], a, c); }
        const m = mesh(w, wallM(f.wrgb || o.wrgb || [0.75, 0.73, 0.7]), 1); if(m) G.add(m);
      }
      place(G, f); A.add(G); });
    A.updateMatrixWorld(true); return A;
  }
  const built = new Map(); // المعرّف ← {sig, G}
  const sigOf = (o) => JSON.stringify([o.u0, o.u1, o.v0, o.v1, o.d, o.off, o.n, o.g, o.des, o.cut, o.hole, o.wd, o.wrgb, o.wings, o.joint, o.ret]);
  function label(o, on){ const c = document.createElement('canvas'); c.width = 96; c.height = 56; const x = c.getContext('2d'), t = String(o.no); x.fillStyle = on ? '#d97706' : o.g ? '#0b6ea8' : 'rgba(255,255,255,.94)'; x.strokeStyle = on ? '#7c3f00' : o.g ? '#053c5e' : '#16232d'; x.lineWidth = 4; const r = 14; x.beginPath(); x.moveTo(4 + r, 4); x.arcTo(92, 4, 92, 52, r); x.arcTo(92, 52, 4, 52, r); x.arcTo(4, 52, 4, 4, r); x.arcTo(4, 4, 92, 4, r); x.closePath(); x.fill(); x.stroke(); x.fillStyle = on || o.g ? '#fff' : '#16232d'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 48, 30); const T = new THREE.CanvasTexture(c); T.encoding = THREE.sRGBEncoding; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, depthTest: true, depthWrite: false, sizeAttenuation: false, transparent: true, toneMapped: false })); s.scale.set(0.044, 0.0257, 1); s.renderOrder = 9; return s; }
  const plateM = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }), selM = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), lineM = new THREE.LineBasicMaterial({ color: 0x0b6ea8, transparent: true, opacity: 0.85, toneMapped: false }), lineS = new THREE.LineBasicMaterial({ color: 0xd97706, toneMapped: false });
  function drawMarks(){
    dead(marks); if(!M) return; V.ops.forEach((o) => { const on = V.sel.has(o.id), FF = C().faces(o), big = FF.reduce((a, f) => (f.u1 - f.u0 > a.u1 - a.u0 ? f : a), FF[0]); FF.forEach((f) => { const W = (f.u1 - f.u0) * 0.001, H = (f.v1 - f.v0) * 0.001, G = new THREE.Group(), g = new THREE.PlaneGeometry(W, H); g.translate(W / 2, H / 2, 0); const p = new THREE.Mesh(g, on && (V.fill || !o.g) ? selM : plateM); p.userData = { id: o.id, f }; p.renderOrder = 5; G.add(p); if(V.labels || on){ G.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[0, 0], [W, 0], [W, H], [0, H]].map((q) => new THREE.Vector3(q[0], q[1], 0))), on ? lineS : lineM)); if(f === big && V.noTag !== o.id){ const s = label(o, on); s.position.set(W / 2, H / 2, 0.12); G.add(s); } } place(G, f, o.g ? 25 : 40); marks.add(G); G.updateMatrixWorld(true); }); }); marks.visible = V.labels || V.sel.size > 0; }
  /* خيال المقاس الجديد وقت السحب، والجدار المختار، ومقابض السحب */
  const extra = new THREE.Group(), grips = new THREE.Group(), wsel = new THREE.Group(); scene.add(extra, grips, wsel); const ghostM = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.32, depthTest: false, side: THREE.DoubleSide, toneMapped: false }), ghostL = new THREE.LineBasicMaterial({ color: 0xb45309, depthTest: false, toneMapped: false });
  function ghost(L){ dead(extra); (L || []).forEach((f) => { const W = (f.u1 - f.u0) * 0.001, H = (f.v1 - f.v0) * 0.001, G = new THREE.Group(), g = new THREE.PlaneGeometry(W, H); g.translate(W / 2, H / 2, 0); const p = new THREE.Mesh(g, ghostM), l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[0, 0], [W, 0], [W, H], [0, H]].map((q) => new THREE.Vector3(q[0], q[1], 0))), ghostL); p.renderOrder = 10; l.renderOrder = 11; G.add(p, l); place(G, f, 45); extra.add(G); G.updateMatrixWorld(true); }); go(); }
  const wallS = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  function wall(i){ dead(wsel); if(i != null && M && M.objs[i]){ const o = M.objs[i], w = V.walls && V.walls.get(i); if(!(w && w.del)){ const t = w && cutKey.get(i) && cutTri.get(i), P = t ? Float32Array.from(t, (x) => x * 0.001) : new Float32Array(o.idx.length * 3); if(!t) o.idx.forEach((v, q) => { for(let k = 0; k < 3; k++) P[q * 3 + k] = o.pos[v * 3 + k] * 0.001; }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const m = new THREE.Mesh(g, wallS); m.renderOrder = 4; wsel.add(m); } } go(); }
  function gripIcon(k){ return mat('gr' + k, () => { const c = document.createElement('canvas'); c.width = c.height = 72; const x = c.getContext('2d'), arrow = (a) => { x.save(); x.translate(36, 36); x.rotate(a); x.beginPath(); x.moveTo(0, -23); x.lineTo(9, -12); x.lineTo(3, -12); x.lineTo(3, 0); x.lineTo(-3, 0); x.lineTo(-3, -12); x.lineTo(-9, -12); x.closePath(); x.fill(); x.restore(); }; x.fillStyle = '#fff'; x.strokeStyle = '#b45309'; x.lineWidth = 5; x.beginPath(); x.arc(36, 36, 31, 0, 7); x.fill(); x.stroke(); x.fillStyle = '#b45309'; (k === 'm' ? [0, 1, 2, 3] : k === 'l' || k === 'r' ? [1, 3] : [0, 2]).forEach((q) => arrow(q * Math.PI / 2)); const T = new THREE.CanvasTexture(c); T.encoding = THREE.sRGBEncoding; return new THREE.SpriteMaterial({ map: T, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true, toneMapped: false }); }); }
  // L: [{k: المقبض، p: المكان بالملم}]
  function setGrips(L){ while(grips.children.length) grips.remove(grips.children[0]); (L || []).forEach((q) => { const s = new THREE.Sprite(gripIcon(q.k)); s.position.set(q.p[0] * 0.001, q.p[1] * 0.001, q.p[2] * 0.001); s.userData = q; s.renderOrder = 12; grips.add(s); }); go(); }
  const v3 = new THREE.Vector3(), toPx = (p) => { const r = el.getBoundingClientRect(); v3.copy(p).project(cam); return v3.z > 1 ? null : [r.left + (v3.x + 1) / 2 * r.width, r.top + (1 - v3.y) / 2 * r.height]; };
  function gripAt(x, y, tol){ let b = null, bd = tol; grips.children.forEach((s) => { const q = s.visible && toPx(s.position); if(!q) return; const d = Math.hypot(q[0] - x, q[1] - y); if(d < bd){ bd = d; b = s.userData; } }); return b; }
  // وين نقطة الشاشة على مستوى الوجه: {u, v} بالملم، و mm = كم ملم بالبكسل
  function onPlane(f, x, y){ const r = el.getBoundingClientRect(); ray.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1 }, cam); const O = ray.ray.origin, D = ray.ray.direction, k = f.n[0] * D.x + f.n[2] * D.z; if(k > -0.05) return null; const t = ((f.d + (f.off || 0)) * 0.001 - (f.n[0] * O.x + f.n[2] * O.z)) / k; if(!(t > 0)) return null; const U = AX(f.n), P = [O.x + D.x * t, O.y + D.y * t, O.z + D.z * t]; return { u: (U[0] * P[0] + U[2] * P[2]) * 1000, v: P[1] * 1000, mm: t * 2 * Math.tan(cam.fov * Math.PI / 360) / r.height * 1000, t, cos: -k }; }
  V.sel = new Set();
  // ops: الفتحات الشغالة، hide: أرقام القطع يلي بتنخفى، boxes: صناديق القص
  function refresh(ops, hide, boxes, walls){
    V.ops = ops; rebuildBase(V.before ? new Set() : hide, V.before ? [] : boxes, V.before ? null : walls); const live = new Set(); ops.forEach((o) => { if(!o.g && !o.cut && !o.hole) return; live.add(o.id); const s = sigOf(o), b = built.get(o.id); if(b && b.sig === s) return; if(b){ des.remove(b.G); dead(b.G); } const G = buildOpening(o); des.add(G); built.set(o.id, { sig: s, G }); });
    [...built].forEach(([id, b]) => { if(!live.has(id)){ des.remove(b.G); dead(b.G); built.delete(id); } }); des.visible = !V.before; drawMarks(); R.shadowMap.needsUpdate = true; go();
  }
  // فتحة وحدة وقت السحب (بلا ما ينعاد بناء المبنى)
  function live(o){ const b = built.get(o.id); if(b){ des.remove(b.G); dead(b.G); } const G = buildOpening(o); des.add(G); built.set(o.id, { sig: sigOf(o), G }); go(); }
  // الأرقام يلي ورا المبنى ما بتبين من ورا الزجاج
  function face(){ marks.children.forEach((G) => { const e = G.matrixWorld.elements; G.visible = (cam.position.x - e[12]) * e[8] + (cam.position.y - e[13]) * e[9] + (cam.position.z - e[14]) * e[10] > 0; }); }
  /* الكاميرا */
  let anim = null, need = true; const go = () => { need = true; }; ctl.addEventListener('change', go);
  function fly(p, t, ms){ anim = { a: cam.position.clone(), b: p, c: ctl.target.clone(), d: t, s: performance.now(), ms: ms == null ? 650 : ms }; go(); }
  const dist = (w, h) => { const f = Math.tan(cam.fov * Math.PI / 360); return Math.max(h / 2 / f, w / 2 / f / Math.max(0.2, cam.aspect)); };
  function view(n, up, ms){ light(n); const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), U = AX(n), w = Math.abs(U[0]) * s.x + Math.abs(U[2]) * s.z, dp = Math.abs(n[0]) * s.x + Math.abs(n[2]) * s.z, D = dist(w * 1.06, s.y * 1.12) + dp / 2, y = up == null ? 0.12 : up, q = up == null ? 0.42 : up > 1 ? 0.02 : 0, k = Math.hypot(1, y, q), d = new THREE.Vector3((n[0] + U[0] * q) / k, y / k, (n[2] + U[2] * q) / k); fly(c.clone().addScaledVector(d, D * (up == null ? 1.02 : 1)), c, ms); }
  // التقريب على فتحة: أول زاوية ومسافة بتبين منها الفتحة كاملة (بلا ما يغطيها حيط أو بروز)، وإلا الأحسن
  let rays = null;
  function focus(o, ms){
    resize();
    const K = C(), FF = K.faces(o); let n = o.n; if(FF.length > 1){ const q = [0, 2].map((k) => FF.reduce((a, f) => a + f.n[k], 0)), l = Math.hypot(...q); if(l > 0.2) n = [q[0] / l, 0, q[1] / l]; } light(n);
    const U = AX(n), pt = FF.flatMap((f) => [K.P3(f.n, f.u0, (o.v0 + o.v1) / 2, f.d), K.P3(f.n, f.u1, (o.v0 + o.v1) / 2, f.d)]), pu = pt.map((p) => p[0] * U[0] + p[2] * U[2]), w = (Math.max(...pu) - Math.min(...pu)) * 0.001, h = (o.v1 - o.v0) * 0.001, c = [0, 1, 2].map((k) => pt.reduce((a, p) => a + p[k], 0) / pt.length * 0.001), t = new THREE.Vector3(...c), far = Math.max(Math.min(5.5, host.clientHeight / 120), dist(w * 1.7, h * 1.7) + 0.8), near = dist(w * 1.12, h * 1.12) + 0.4;
    if(!rays) rays = new K.Rays(M, (q) => K.isGlassMat(M.mats[q.m])); rays.no = (i) => { const q = V.walls && V.walls.get(i); return q && q.del; }; const pts = []; FF.forEach((f) => { for(const a of [0.12, 0.5, 0.88]) for(const b of [0.15, 0.5, 0.85]) pts.push(K.P3(f.n, f.u0 + (f.u1 - f.u0) * a, o.v0 + (o.v1 - o.v0) * b, Math.max(f.d, f.wd || f.d) + 90)); });
    let best = null, bs = -1; out: for(const D of [far, Math.min(far, near), Math.min(far, near) * 0.7]) for(const [q, y] of [[0.28, 0.2], [-0.28, 0.2], [0, 0.12], [0.6, 0.3], [-0.6, 0.3], [0.2, 0.7], [-0.2, 0.7], [0, 1.3], [0, -0.35], [1.1, 0.4], [-1.1, 0.4]]){
      const P = t.clone().add(new THREE.Vector3(n[0] + U[0] * q, y, n[2] + U[2] * q).normalize().multiplyScalar(D)), O = P.toArray().map((x) => x * 1000); let k = 0; for(const g of pts){ const d = [O[0] - g[0], O[1] - g[1], O[2] - g[2]], L = Math.hypot(...d); if(rays.cast(g, d.map((x) => x / L), L).o < 0) k++; }
      if(k > bs + (D < far ? 1 : 0)){ bs = k; best = P; } if(k === pts.length) break out;
    }
    V.seen = bs / pts.length; fly(best, t, ms);
  }
  /* اللمس */
  const ray = new THREE.Raycaster(); let dn = null; const el = R.domElement;
  function pick(x, y){ const r = el.getBoundingClientRect(); ray.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1 }, cam); marks.visible = true; const vis = marks.children; let id = null, pd = 1/0; vis.forEach((G) => { const q = G.children[0].userData, h = ray.intersectObject(G.children[0])[0]; if(h && h.distance < pd && ray.ray.direction.x * q.f.n[0] + ray.ray.direction.z * q.f.n[2] < 0){ pd = h.distance; id = q.id; } }); marks.visible = V.labels || V.sel.size > 0;
    let wall = null; const hs = base.children.filter((m) => !m.userData.gl).map((m) => ray.intersectObject(m)[0]).filter(Boolean).sort((a, b) => a.distance - b.distance)[0]; if(hs){ const own = hs.object.userData.own; let i = own.length - 1; while(i > 0 && own[i][0] > hs.faceIndex) i--; let n = hs.face.normal.clone(); if(n.dot(ray.ray.direction) > 0) n.negate(); wall = { p: hs.point.toArray().map((v) => v * 1000), n: n.toArray(), oi: own[i][1], dist: hs.distance }; }
    if(wall && wall.dist < pd - 0.6) id = null; return { id, wall }; }
  // السحب باليد (ألمنيوم، حافة، جدار): cb.grab بترجع {move, end} إذا في شي تحت الإصبع، وبهالحالة الكاميرا ما بتتحرك
  let held = null; const stop = (e) => { e.stopPropagation(); if(e.cancelable) e.preventDefault(); };
  host.addEventListener('pointerdown', (e) => { if(e.target !== el || held || e.button > 0 || !e.isPrimary || !M || !cb.grab) return; const h = cb.grab(e.clientX, e.clientY, e.pointerType !== 'mouse'); if(!h) return; held = { h, id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; V.held = true; stop(e); try{ host.setPointerCapture(e.pointerId); }catch(x){} }, true);
  host.addEventListener('pointermove', (e) => { if(held){ if(e.pointerId !== held.id) return; stop(e); if(!held.far && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 4) return; held.far = true; held.h.move(e.clientX, e.clientY); return; } if(e.pointerType === 'mouse' && !e.buttons && e.target === el && cb.hover) el.style.cursor = cb.hover(e.clientX, e.clientY) || ''; }, true);
  const drop = (e, bad) => { if(!held || e.pointerId !== held.id) return; const q = held; held = null; V.held = false; stop(e); q.h.end(bad, q.far, e.clientX, e.clientY); }; host.addEventListener('pointerup', (e) => drop(e, false), true); host.addEventListener('pointercancel', (e) => drop(e, true), true);
  ['touchstart', 'touchmove', 'touchend'].forEach((t) => host.addEventListener(t, (e) => { if(held) stop(e); }, { capture: true, passive: false }));
  el.addEventListener('pointerdown', (e) => { dn = dn ? { multi: 1 } : { x: e.clientX, y: e.clientY, t: performance.now() }; }); el.addEventListener('pointercancel', () => { dn = null; });
  el.addEventListener('pointerup', (e) => { const d = dn; dn = null; if(!d || d.multi || !M || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 700) return; const h = pick(e.clientX, e.clientY); if(cb.tap) cb.tap(h, e.clientX, e.clientY); });
  // المبنى نفسه بلا الأرض والرصيف والسور: مكان الفتحات الخارجية وكل قطعة عالية بنصّه
  function bulk(){
    const b = new THREE.Box3(), pt = new Map(), K = C(); let low = -1/0; const add = (q) => { for(let i = 0; i < 8; i++){ const v = new THREE.Vector3(q[i & 1 ? 3 : 0], Math.max(low, q[i & 2 ? 4 : 1]), q[i & 4 ? 5 : 2]).multiplyScalar(0.001); b.expandByPoint(v); pt.set(v.toArray().map((x) => Math.round(x * 2)).join(), v); } }; (V.ops || []).forEach((o) => { if(o.ext && o.kind !== 'rail') K.faces(o).forEach((f) => add(K.P3(f.n, f.u0, f.v0, f.d).concat(K.P3(f.n, f.u1, f.v1, f.d)))); });
    if(b.isEmpty()){ add(box.min.toArray().concat(box.max.toArray()).map((x) => x * 1000)); return { b, pt: [...pt.values()] }; } low = b.min.y * 1000 - 1200; /* الدرج النازل تحت الأرض ما بينحسب */ const z = b.clone().expandByScalar(1.5), s = b.getSize(new THREE.Vector3()), w = Math.max(s.x, 6) * 1500, d = Math.max(s.z, 6) * 1500; M.objs.forEach((o) => { const q = o.bb, x = (q[0] + q[3]) / 2000, y = (q[2] + q[5]) / 2000; if(q[4] - q[1] > 2000 && q[3] - q[0] < w && q[5] - q[2] < d && x > z.min.x && x < z.max.x && y > z.min.z && y < z.max.z && q[4] > low + 1500) add(q); }); return { b, pt: [...pt.values()] };
  }
  /* فيديو: دورة كاملة حوالين المبنى. كل لقطة بتنرسم لحالها (o: {w, h, n: عدد اللقطات، up}) ← shot(k) بيرسم اللقطة وبيرجع اللوحة، و end() بيرجّع كل شي */
  function film(o){
    const t0 = performance.now(), pr = R.getPixelRatio(), P = cam.position.clone(), T = ctl.target.clone(), vs = [marks, extra, grips, wsel].map((g) => [g, g.visible]), blk = bulk(), core = blk.b;
    const c = core.getCenter(new THREE.Vector3()), f = o.front || [0, 0, 1], a0 = Math.atan2(f[0], f[2]) + 0.42, up = o.up == null ? 0.2 : o.up, tv = Math.tan(cam.fov * Math.PI / 360), th = tv * o.w / o.h, Y = (D, dy) => Math.max(box.min.y + 1.6, c.y + dy + D * Math.sin(up)); anim = null;
    // أقرب مسافة بيضل فيها المبنى كله جوّا الصورة بكل الدورة
    const PT = blk.pt.map((v) => v.clone().sub(c)), fits = (D, dy) => { const y = Y(D, dy) - c.y - dy, h = D * Math.cos(up), L = Math.hypot(h, y); for(let k = 0; k < 48; k++){ const a = Math.PI * k / 24, F = [-Math.sin(a) * h / L, -y / L, -Math.cos(a) * h / L], S = [Math.cos(a), 0, -Math.sin(a)], U = [F[1] * S[2] - F[2] * S[1], F[2] * S[0] - F[0] * S[2], F[0] * S[1] - F[1] * S[0]], dt = (p, q) => p.x * q[0] + (p.y - dy) * q[1] + p.z * q[2]; for(const p of PT){ const z = L + dt(p, F); if(z < 0.5 || Math.abs(dt(p, S)) > z * th * 0.94 || Math.abs(dt(p, U)) > z * tv * 0.9) return false; } } return true; };
    let D = 2000, dy = 0; const H = core.max.y - core.min.y; for(let j = -6; j <= 3; j++){ const e = H * j * 0.05; if(D < 2000 && !fits(D * 0.995, e)) continue; let lo = 2, hi = D; for(let i = 0; i < 24; i++){ const m = (lo + hi) / 2; if(fits(m, e)) hi = m; else lo = m; } if(hi < D){ D = hi; dy = e; } } c.y += dy;
    V.filming = true; vs.forEach((q) => { q[0].visible = false; }); R.setPixelRatio(1); R.setSize(o.w, o.h, false); cam.aspect = o.w / o.h; cam.updateProjectionMatrix(); const hemi = scene.children.find((x) => x.isHemisphereLight), hi = hemi.intensity; hemi.intensity = hi * 1.45; light(f);
    V.filmT = performance.now() - t0; return { shot(k){ const a = a0 + Math.PI * 2 * k / o.n; cam.position.set(c.x + Math.sin(a) * D * Math.cos(up), Y(D, 0), c.z + Math.cos(a) * D * Math.cos(up)); cam.lookAt(c); cam.updateMatrixWorld(); R.render(scene, cam); return el; }, canvas: el, end(){ hemi.intensity = hi; vs.forEach((q) => { q[0].visible = q[1]; }); cam.position.copy(P); ctl.target.copy(T); R.setPixelRatio(pr); V.filming = false; resize(); R.shadowMap.needsUpdate = true; go(); } };
  }
  function resize(){ if(V.filming) return; const w = host.clientWidth, h = host.clientHeight; if(!w || !h) return; R.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); go(); }
  const ro = root.ResizeObserver ? new ResizeObserver(resize) : null; if(ro) ro.observe(host); resize();
  let on = true; (function loop(){ if(!on) return; root.requestAnimationFrame(loop); if(anim){ const k = anim.ms ? Math.min(1, (performance.now() - anim.s) / anim.ms) : 1, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; cam.position.lerpVectors(anim.a, anim.b, e); ctl.target.lerpVectors(anim.c, anim.d, e); need = true; if(k >= 1) anim = null; } if(V.filming) return; ctl.update(); if(need){ need = false; face(); if(grips.children.length){ const Q = grips.children.map((q) => toPx(q.position)), far = Q.map((a) => (a && Q[0] ? Math.hypot(a[0] - Q[0][0], a[1] - Q[0][1]) : 0)), one = Q.length < 2, most = Math.max(...far), px = one || most > 70 ? 34 : 26, k = px * 2 * Math.tan(cam.fov * Math.PI / 360) / Math.max(200, host.clientHeight); /* المقابض بتصغر وبيختفي النقل لما الفتحة صغيرة على الشاشة */ grips.children.forEach((q, i) => { q.scale.set(k, k, 1); q.visible = one || (most > 30 && (i ? far[i] > px * 0.7 : Math.min(...far.slice(1)) > px * 1.15)); }); } R.render(scene, cam); V.frames = (V.frames || 0) + 1; } })();
  Object.assign(V, {
    setModel(m){ [...built.values()].forEach((b) => { des.remove(b.G); dead(b.G); }); built.clear(); V.sel.clear(); setModel(m); }, refresh, view, focus, resize, pick, dirty: go, colorOf: (oi) => { const m = M && M.objs[oi] && M.mats[M.objs[oi].m]; return m ? (m.rgb || [0.75, 0.73, 0.7]).slice(0, 3) : null; },
    select(ids, fill){ V.fill = !!fill; V.sel = new Set(ids); drawMarks(); go(); }, setLabels(b){ V.labels = b; drawMarks(); go(); }, setOpen(t, id){ V.t = t; built.forEach((b, k) => { if(id && k !== id) return; b.G.traverse((m) => { if(m.userData.sash) pose(m, m.userData.sash, t); }); }); R.shadowMap.needsUpdate = true; go(); },
    zoom(k){ const d = cam.position.clone().sub(ctl.target).multiplyScalar(k); fly(ctl.target.clone().add(d), ctl.target.clone(), 200); },
    bulk, live, ghost, wall, setGrips, gripAt, seesGrip(i){ const r = el.getBoundingClientRect(); return grips.children.some((s) => { cam.updateMatrixWorld(); const q = toPx(s.position); return q && q[0] > r.left + 40 && q[0] < r.right - 40 && q[1] > r.top + 60 && q[1] < r.bottom - 40 && [6, 16, 30].some((d) => (pick(q[0], q[1] + d).wall || {}).oi === i); }); }, onPlane, film, toward: (p) => { const x = cam.position.x - p[0] * 0.001, z = cam.position.z - p[2] * 0.001, l = Math.hypot(x, z) || 1; return [x / l, 0, z / l]; },
    photo(w, h){ const pr = R.getPixelRatio(), mv = marks.visible; marks.visible = extra.visible = grips.visible = wsel.visible = false; R.setPixelRatio(1); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); R.render(scene, cam); const u = el.toDataURL('image/jpeg', 0.92); marks.visible = mv; extra.visible = grips.visible = wsel.visible = true; R.setPixelRatio(pr); resize(); R.render(scene, cam); return u; },
    dispose(){ on = false; if(ro) ro.disconnect(); R.dispose(); el.remove(); }, _cam: cam, _ctl: ctl, _info: () => R.info.render, _des: des, _base: base
  }); return V;
}
root.MzBuild3D = { create, design, pose, COLORS, GLASS, Buf };
if(typeof module !== 'undefined' && module.exports) module.exports = root.MzBuild3D;
})(typeof window !== 'undefined' ? window : globalThis);
