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
  geo(){ const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); return g; }
}

/* ---------- تصميم الفتحة: من الشبكة (ملم) لأجزاء (متر). x لليمين، y لفوق، z لبرّا ---------- */
// بيرجع {still:{alu,glass,span,gask,steel}, sash:[{alu,glass,gask,steel,k,...}]} - بلا three (إلا بالبناء النهائي)
function design(o){
  const mm = 0.001, g = o.g, sys = (o.des || {}).sys || 'cw', W = C().W(o) * mm, H = C().H(o) * mm, cw = sys === 'cw', slidy = sys === 'slide' || sys === 'slidedoor', S = () => ({ alu: new Buf(), glass: new Buf(), span: new Buf(), gask: new Buf(), steel: new Buf() }), still = S(), sash = [];
  const door = sys === 'door' || sys === 'slidedoor' || sys === 'fold', F = 0.05, D = cw ? 0.105 : slidy ? 0.1 : 0.07; let y = H;
  if(cw) still.alu.ring(0, W, 0, H, F, -D - 0.02, 0.014); else still.alu.ring(0, W, 0, H, F * 0.96, -D, 0);
  g.rows.forEach((r, ri) => {
    const h = r.h * mm, y1 = y, y0 = y - h, last = ri === g.rows.length - 1; y = y0; let x = 0;
    if(!last) still.alu.box(F * 0.9, W - F * 0.9, y0 - F / 2, y0 + F / 2, cw ? -D - 0.02 : -D, cw ? 0.0138 : -0.0005);
    const n = r.cells.length, xs = []; r.cells.forEach((c) => { xs.push(x); x += c.w * mm; });
    const lo = last ? F : F / 2, hi = ri ? F / 2 : F, Y0 = y0 + lo, Y1 = y1 - hi, slideRow = r.cells.some((c) => /^slide_/.test(c.t)), foldRow = r.cells.every((c) => c.t === 'fold') && n > 1;
    r.cells.forEach((c, i) => {
      const x0 = xs[i], x1 = x0 + c.w * mm, a = x0 + (i ? F / 2 : F), b = x1 - (i < n - 1 ? F / 2 : F), t = c.t || 'plain';
      if(i && !slideRow && !foldRow && !(r.cells[i - 1].t === 'tri_left' && t === 'tri_right')) still.alu.box(x0 - F / 2, x0 + F / 2, Y0, Y1, cw ? -D - 0.02 : -D + 0.001, cw ? 0.0134 : -0.001);
      if(r.k === 'spandrel' || t === 'spandrel'){ still.span.box(a, b, Y0, Y1, -0.022, -0.012); return; }
      if(slideRow){ // درفة سحّاب: كل وحدة عسكتها
        const ov = 0.03, L = i ? x0 - ov : F, R = i < n - 1 ? x1 + ov : W - F, z = -0.034 - (i % 2) * 0.038, s = S(); s.alu.ring(L, R, Y0, Y1, 0.055, z - 0.016, z + 0.016); s.glass.box(L + 0.055, R - 0.055, Y0 + 0.055, Y1 - 0.055, z - 0.004, z + 0.004); s.gask.ring(L + 0.053, R - 0.053, Y0 + 0.053, Y1 - 0.053, 0.007, z - 0.008, z + 0.008);
        let to = 0; if(t === 'slide_left'){ let j = i - 1; while(j > 0 && r.cells[j].t !== 'plain') j--; to = j >= 0 ? xs[j] - x0 : 0; } else if(t === 'slide_right' && !(n === 2 && r.cells[1].t === 'slide_left')){ let j = i + 1; while(j < n - 1 && r.cells[j].t !== 'plain') j++; to = j < n ? xs[j] - x0 : 0; }
        if(t !== 'plain'){ const hx = t === 'slide_left' ? R - 0.034 : L + 0.02, hy = Math.min((Y0 + Y1) / 2, Y0 + 1.05); s.steel.box(hx, hx + 0.014, hy - 0.14, hy + 0.14, z + 0.016, z + 0.03); }
        sash.push(Object.assign(s, { k: 'slide', to: to * 0.94 })); return;
      }
      if(t === 'plain'){ const z = cw ? -0.016 : -D * 0.45; still.glass.box(a, b, Y0, Y1, z - 0.004, z + 0.004); still.gask.ring(a, b, Y0, Y1, 0.008, z - 0.01, z + 0.01); return; }
      if(/^louver/.test(t)){ for(let q = Y0 + 0.03; q < Y1 - 0.02; q += 0.055) still.alu.box(a, b, q, q + 0.03, -D * 0.8, -0.01); return; }
      // درفة مفصلية / قلّابة / فولدينغ
      const la = foldRow ? x0 + (i ? 0.002 : F) : a, lb = foldRow ? x1 - (i < n - 1 ? 0.002 : F) : r.cells[i + 1] && t === 'tri_left' && r.cells[i + 1].t === 'tri_right' ? x1 - 0.002 : b, l2 = i && t === 'tri_right' && r.cells[i - 1].t === 'tri_left' ? x0 + 0.002 : la, X0 = l2, X1 = lb, w = X1 - X0, lh = Y1 - Y0, bw = cw ? 0.03 : 0.058, s = S(), z0 = cw ? -0.05 : -D * 0.86, z1 = cw ? 0.004 : 0.008;
      const hy = Math.min(lh / 2, door ? 1.05 : lh / 2), px = t === 'tri_right' || (t === 'louver_right') ? X1 : X0, ox = X0 - px, oy = t === 'tri_down' ? -lh : 0; // نقطة المفصلة = الصفر المحلي
      s.alu.ring(ox, ox + w, oy, oy + lh, bw, z0, z1); const gz = (z0 + z1) / 2; s.glass.box(ox + bw, ox + w - bw, oy + bw, oy + lh - bw, gz - 0.004, gz + 0.004); s.gask.ring(ox + bw - 0.002, ox + w - bw + 0.002, oy + bw - 0.002, oy + lh - bw + 0.002, 0.007, gz - 0.009, gz + 0.009);
      const hs = t === 'tri_left' ? ox + w - bw / 2 : t === 'tri_right' ? ox + bw / 2 : ox + w / 2;
      if(t === 'tri_down') s.steel.box(hs - 0.055, hs + 0.055, oy + bw * 0.3, oy + bw * 0.3 + 0.016, z1, z1 + 0.018); else if(t === 'tri_up') s.steel.box(hs - 0.055, hs + 0.055, oy + lh - bw * 0.6, oy + lh - bw * 0.6 + 0.016, z1, z1 + 0.018);
      else if(!foldRow || i === n - 1) s.steel.box(hs - 0.01, hs + 0.01, oy + hy - (door ? 0.16 : 0.06), oy + hy + (door ? 0.16 : 0.06), z1 + (door ? 0.03 : 0), z1 + (door ? 0.05 : 0.02)); if(door && !foldRow){ [-0.14, 0.13].forEach((e) => s.steel.box(hs - 0.006, hs + 0.006, oy + hy + e, oy + hy + e + 0.012, z1, z1 + 0.032)); }
      sash.push(Object.assign(s, { k: foldRow ? 'fold' : t === 'tri_down' ? 'down' : t === 'tri_up' ? 'up' : t === 'tri_right' ? 'right' : 'left', at: [px, t === 'tri_down' ? Y1 : Y0, foldRow ? -D / 2 : 0], i, w, x0: X0, start: F }));
    });
  });
  return { still, sash, W, H };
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
    const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), r = s.length() * 0.62; V.sunR = r; light([0, 0, 1]); const k = sun.shadow.camera; k.left = -r; k.right = r; k.top = r; k.bottom = -r; k.near = 0.5; k.far = r * 4; k.updateProjectionMatrix();
    cam.far = Math.max(300, r * 14); cam.updateProjectionMatrix(); ctl.maxDistance = r * 5;
  }
  // الشمس من جهة الواجهة يلي عم نتطلع عليها (حتى ولا واجهة تطلع معتمة)
  function light(n){ const c = box.getCenter(new THREE.Vector3()), U = AX(n), r = V.sunR; sun.position.set(c.x + r * (n[0] * 1.05 + U[0] * 0.75), c.y + r * 1.15, c.z + r * (n[2] * 1.05 + U[2] * 0.75)); sun.target.position.copy(c); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }
  function rebuildBase(hide, boxes){
    bucket.forEach((b) => {
      const list = [], sig = []; b.objs.forEach((i) => { if(hide.has(i)) return; const o = M.objs[i], bx = b.gl ? [] : boxes.filter((q) => C().boxHits(o, q)), k = bx.length ? bx.map((q) => [q.u0, q.u1, q.v0, q.v1, q.d0, q.d1, q.n[0]].map((x) => Math.round(x * 10)).join()).join('|') : ''; if(k && cutKey.get(i) !== k){ cutKey.set(i, k); cutTri.set(i, C().cutTris(o.pos, o.idx, bx)); } list.push([i, k]); sig.push(i + k); });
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
    const G = new THREE.Group(); G.userData.id = o.id; if(o.g){ const L = design(o); assemble(L.still, o, G); L.sash.forEach((s) => { const m = assemble(s, o, new THREE.Group()); m.userData.sash = s; pose(m, s, V.t); G.add(m); }); }
    if(o.cut || o.hole){ // حواف الفتحة + سدّ يلي زاد من الفتحة الأصلية
      const W = (o.u1 - o.u0) * 0.001, H = (o.v1 - o.v0) * 0.001, b = C().cutBox(o), z0 = (b.d0 - o.d - (o.off || 0)) * 0.001, z1 = Math.max(0.01, ((o.wd == null ? o.d : o.wd) - o.d - (o.off || 0)) * 0.001), w = new Buf(), e = 0.004;
      if(o.cut && o.g) w.box(-e, 0.001, 0, H, z0, z1).box(W - 0.001, W + e, 0, H, z0, z1).box(0, W, H - 0.001, H + e, z0, z1).box(0, W, -e, 0.001, z0, z1);
      if(o.hole){ const q = [o.hole.u0 - o.u0, o.hole.u1 - o.u0, o.hole.v0 - o.v0, o.hole.v1 - o.v0].map((x) => x * 0.001), a = -0.15, c = Math.max(0, z1 - 0.004); if(q[0] < -0.004) w.box(q[0], 0, q[2], q[3], a, c); if(q[1] > W + 0.004) w.box(W, q[1], q[2], q[3], a, c); const l = Math.max(0, q[0]), r = Math.min(W, q[1]); if(q[2] < -0.004) w.box(l, r, q[2], 0, a, c); if(q[3] > H + 0.004) w.box(l, r, H, q[3], a, c); }
      const m = mesh(w, wallM(o.wrgb || [0.75, 0.73, 0.7]), 1); if(m) G.add(m);
    }
    place(G, o); G.updateMatrixWorld(true); return G;
  }
  const built = new Map(); // المعرّف ← {sig, G}
  const sigOf = (o) => JSON.stringify([o.u0, o.u1, o.v0, o.v1, o.d, o.off, o.n, o.g, o.des, o.cut, o.hole, o.wd, o.wrgb]);
  function label(o, on){ const c = document.createElement('canvas'); c.width = 96; c.height = 56; const x = c.getContext('2d'), t = String(o.no); x.fillStyle = on ? '#d97706' : o.g ? '#0b6ea8' : 'rgba(255,255,255,.94)'; x.strokeStyle = on ? '#7c3f00' : o.g ? '#053c5e' : '#16232d'; x.lineWidth = 4; const r = 14; x.beginPath(); x.moveTo(4 + r, 4); x.arcTo(92, 4, 92, 52, r); x.arcTo(92, 52, 4, 52, r); x.arcTo(4, 52, 4, 4, r); x.arcTo(4, 4, 92, 4, r); x.closePath(); x.fill(); x.stroke(); x.fillStyle = on || o.g ? '#fff' : '#16232d'; x.font = '700 34px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 48, 30); const T = new THREE.CanvasTexture(c); T.encoding = THREE.sRGBEncoding; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T, depthTest: true, depthWrite: false, sizeAttenuation: false, transparent: true, toneMapped: false })); s.scale.set(0.044, 0.0257, 1); s.renderOrder = 9; return s; }
  const plateM = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }), selM = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), lineM = new THREE.LineBasicMaterial({ color: 0x0b6ea8, transparent: true, opacity: 0.85, toneMapped: false }), lineS = new THREE.LineBasicMaterial({ color: 0xd97706, toneMapped: false });
  function drawMarks(){
    dead(marks); if(!M) return; V.ops.forEach((o) => { const W = (o.u1 - o.u0) * 0.001, H = (o.v1 - o.v0) * 0.001, on = V.sel.has(o.id), G = new THREE.Group(), g = new THREE.PlaneGeometry(W, H); g.translate(W / 2, H / 2, 0); const p = new THREE.Mesh(g, on && (V.fill || !o.g) ? selM : plateM); p.userData.id = o.id; p.renderOrder = 5; G.add(p); if(V.labels || on){ G.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[0, 0], [W, 0], [W, H], [0, H]].map((q) => new THREE.Vector3(q[0], q[1], 0))), on ? lineS : lineM)); const s = label(o, on); s.position.set(W / 2, H / 2, 0.12); G.add(s); } const out = o.g ? 25 : 40; place(G, o, out); marks.add(G); G.updateMatrixWorld(true); }); marks.visible = V.labels || V.sel.size > 0; }
  V.sel = new Set();
  // ops: الفتحات الشغالة، hide: أرقام القطع يلي بتنخفى، boxes: صناديق القص
  function refresh(ops, hide, boxes){
    V.ops = ops; rebuildBase(V.before ? new Set() : hide, V.before ? [] : boxes); const live = new Set(); ops.forEach((o) => { if(!o.g && !o.cut && !o.hole) return; live.add(o.id); const s = sigOf(o), b = built.get(o.id); if(b && b.sig === s) return; if(b){ des.remove(b.G); dead(b.G); } const G = buildOpening(o); des.add(G); built.set(o.id, { sig: s, G }); });
    [...built].forEach(([id, b]) => { if(!live.has(id)){ des.remove(b.G); dead(b.G); built.delete(id); } }); des.visible = !V.before; drawMarks(); R.shadowMap.needsUpdate = true; go();
  }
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
    light(o.n); const K = C(), w = (o.u1 - o.u0) * 0.001, h = (o.v1 - o.v0) * 0.001, U = AX(o.n), c = K.P3(o.n, (o.u0 + o.u1) / 2, (o.v0 + o.v1) / 2, o.d).map((x) => x * 0.001), t = new THREE.Vector3(...c), far = Math.max(5.5, dist(w * 1.7, h * 1.7) + 0.8), near = dist(w * 1.12, h * 1.12) + 0.4;
    if(!rays) rays = new K.Rays(M, (q) => K.isGlassMat(M.mats[q.m])); const pts = []; for(const a of [0.12, 0.5, 0.88]) for(const b of [0.15, 0.5, 0.85]) pts.push(K.P3(o.n, o.u0 + (o.u1 - o.u0) * a, o.v0 + (o.v1 - o.v0) * b, Math.max(o.d, o.wd || o.d) + 90));
    let best = null, bs = -1; out: for(const D of [far, Math.min(far, near), Math.min(far, near) * 0.7]) for(const [q, y] of [[0.28, 0.2], [-0.28, 0.2], [0, 0.12], [0.6, 0.3], [-0.6, 0.3], [0.2, 0.7], [-0.2, 0.7], [0, 1.3], [0, -0.35], [1.1, 0.4], [-1.1, 0.4]]){
      const P = t.clone().add(new THREE.Vector3(o.n[0] + U[0] * q, y, o.n[2] + U[2] * q).normalize().multiplyScalar(D)), O = P.toArray().map((x) => x * 1000); let k = 0; for(const g of pts){ const d = [O[0] - g[0], O[1] - g[1], O[2] - g[2]], L = Math.hypot(...d); if(rays.cast(g, d.map((x) => x / L), L).o < 0) k++; }
      if(k > bs + (D < far ? 1 : 0)){ bs = k; best = P; } if(k === pts.length) break out;
    }
    V.seen = bs / pts.length; fly(best, t, ms);
  }
  /* اللمس */
  const ray = new THREE.Raycaster(); let dn = null; const el = R.domElement;
  function pick(x, y){ const r = el.getBoundingClientRect(); ray.setFromCamera({ x: (x - r.left) / r.width * 2 - 1, y: -(y - r.top) / r.height * 2 + 1 }, cam); marks.visible = true; const vis = marks.children; let id = null, pd = 1/0; vis.forEach((G) => { const o = V.ops.find((q) => q.id === G.children[0].userData.id), h = ray.intersectObject(G.children[0])[0]; if(h && h.distance < pd && o && ray.ray.direction.x * o.n[0] + ray.ray.direction.z * o.n[2] < 0){ pd = h.distance; id = o.id; } }); marks.visible = V.labels || V.sel.size > 0;
    let wall = null; const hs = base.children.filter((m) => !m.userData.gl).map((m) => ray.intersectObject(m)[0]).filter(Boolean).sort((a, b) => a.distance - b.distance)[0]; if(hs){ const own = hs.object.userData.own; let i = own.length - 1; while(i > 0 && own[i][0] > hs.faceIndex) i--; let n = hs.face.normal.clone(); if(n.dot(ray.ray.direction) > 0) n.negate(); wall = { p: hs.point.toArray().map((v) => v * 1000), n: n.toArray(), oi: own[i][1], dist: hs.distance }; }
    if(wall && wall.dist < pd - 0.6) id = null; return { id, wall }; }
  el.addEventListener('pointerdown', (e) => { dn = dn ? { multi: 1 } : { x: e.clientX, y: e.clientY, t: performance.now() }; }); el.addEventListener('pointercancel', () => { dn = null; });
  el.addEventListener('pointerup', (e) => { const d = dn; dn = null; if(!d || d.multi || !M || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 700) return; const h = pick(e.clientX, e.clientY); if(cb.tap) cb.tap(h); });
  function resize(){ const w = host.clientWidth, h = host.clientHeight; if(!w || !h) return; R.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); go(); }
  const ro = root.ResizeObserver ? new ResizeObserver(resize) : null; if(ro) ro.observe(host); resize();
  let on = true; (function loop(){ if(!on) return; root.requestAnimationFrame(loop); if(anim){ const k = anim.ms ? Math.min(1, (performance.now() - anim.s) / anim.ms) : 1, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; cam.position.lerpVectors(anim.a, anim.b, e); ctl.target.lerpVectors(anim.c, anim.d, e); need = true; if(k >= 1) anim = null; } ctl.update(); if(need){ need = false; face(); R.render(scene, cam); V.frames = (V.frames || 0) + 1; } })();
  Object.assign(V, {
    setModel(m){ [...built.values()].forEach((b) => { des.remove(b.G); dead(b.G); }); built.clear(); V.sel.clear(); setModel(m); }, refresh, view, focus, resize, pick, dirty: go, colorOf: (oi) => { const m = M && M.objs[oi] && M.mats[M.objs[oi].m]; return m ? (m.rgb || [0.75, 0.73, 0.7]).slice(0, 3) : null; },
    select(ids, fill){ V.fill = !!fill; V.sel = new Set(ids); drawMarks(); go(); }, setLabels(b){ V.labels = b; drawMarks(); go(); }, setOpen(t, id){ V.t = t; built.forEach((b, k) => { if(id && k !== id) return; b.G.children.forEach((m) => { if(m.userData.sash) pose(m, m.userData.sash, t); }); }); R.shadowMap.needsUpdate = true; go(); },
    zoom(k){ const d = cam.position.clone().sub(ctl.target).multiplyScalar(k); fly(ctl.target.clone().add(d), ctl.target.clone(), 200); },
    photo(w, h){ const pr = R.getPixelRatio(), mv = marks.visible; marks.visible = false; R.setPixelRatio(1); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); R.render(scene, cam); const u = el.toDataURL('image/jpeg', 0.92); marks.visible = mv; R.setPixelRatio(pr); resize(); R.render(scene, cam); return u; },
    dispose(){ on = false; if(ro) ro.disconnect(); R.dispose(); el.remove(); }, _cam: cam, _ctl: ctl, _info: () => R.info.render, _des: des, _base: base
  }); return V;
}
root.MzBuild3D = { create, design, pose, COLORS, GLASS, Buf };
if(typeof module !== 'undefined' && module.exports) module.exports = root.MzBuild3D;
})(typeof window !== 'undefined' ? window : globalThis);
