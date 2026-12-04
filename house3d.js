/* =====================================================================================
   🏠 صمم بيتك، غرفتك أو مجلسك بإيدك - ميرزونا (2026-12-04)
   طلب حمدي: أداة تصميم ثلاثية الأبعاد داخل السيستم (للموظفين فقط، مو عالويبسايت)، متل أداة "البيت العالمي" وأحسن:
   - ٣ أنواع: بيت (طابق أو أكثر)، غرفة، مجلس زجاج (جدران وسقف زجاج).
   - فتحات على كل واجهة: شباك مفصلي/سحاب/ثابت، باب، باب سحاب، فولدينغ، واجهة زجاجية (كيرتن وول)، درابزين زجاج.
   - عرض ثلاثي الأبعاد حقيقي (three.js r128 المحمّل بالصفحة): دوران، تكبير، دخول للداخل، نهار/غروب/ليل، ألوان الألمنيوم والزجاج.
   - بالنهاية: ملخص + زر "أضف لجدول الكميات" بيحوّل الفتحات لبنود (نفس طريقة استيراد الأوتوكاد، والموظف بيراجع الصنف).
   - حفظ/فتح التصاميم على الجهاز، وحفظ صورة PNG.
   - ما في أي سعر هون: الأسعار من بنود عرض السعر نفسها.
   كل الأطوال بالمتر داخل الأداة، وبتنحوّل لملم عند الإضافة لجدول الكميات.
   ===================================================================================== */
(function (root) {
  'use strict';

  const ALU = {
    black:      { ar: 'أسود مطفي',  hex: 0x1b1c1f, rough: 0.52, metal: 0.3 },
    anthracite: { ar: 'رمادي فحمي', hex: 0x383c41, rough: 0.45, metal: 0.45 },
    silver:     { ar: 'فضي',        hex: 0xaeb3b8, rough: 0.3,  metal: 0.9 },
    white:      { ar: 'أبيض',       hex: 0xe9e9e6, rough: 0.45, metal: 0.05 },
    champagne:  { ar: 'شامبين',     hex: 0xa58e66, rough: 0.32, metal: 0.85 },
    bronze:     { ar: 'برونزي',     hex: 0x4a3729, rough: 0.4,  metal: 0.7 },
    wood:       { ar: 'خشبي',       hex: 0x8a5a35, rough: 0.6,  metal: 0.05 },
  };
  const GLASS = {
    clear:      { ar: 'شفاف',  hex: 0x9fb7b2, opacity: 0.22, refl: 0.5 },
    tinted:     { ar: 'فاميه', hex: 0x26343a, opacity: 0.68, refl: 0.5 },
    reflective: { ar: 'عاكس',  hex: 0x3a5060, opacity: 0.88, refl: 1.1 },
    frosted:    { ar: 'مغبّش', hex: 0xe4e9e8, opacity: 0.85, refl: 0.2 },
  };
  const WALLC = { cream: ['بيج', 0xe7dfcf], white: ['أبيض', 0xf1f1ee], grey: ['رمادي', 0xb9bbbd], sand: ['رملي', 0xcdb78f], stone: ['حجري', 0xa89f90] };
  const TIMES = { day: 'نهار', sunset: 'غروب', night: 'ليل' };
  const WALLS = { front: 'الواجهة الأمامية', back: 'الواجهة الخلفية', left: 'الجانب الأيسر', right: 'الجانب الأيمن' };
  // أنواع الفتحات: w/h/sill افتراضية (متر)، glaze = بتحسب بمساحة الزجاج
  const KINDS = {
    cas:  { ar: 'شباك مفصلي',        w: 1.2, h: 1.2, sill: 0.9, glaze: true },
    sld:  { ar: 'شباك سحاب',         w: 1.8, h: 1.2, sill: 0.9, glaze: true },
    fix:  { ar: 'زجاج ثابت',         w: 1.2, h: 1.2, sill: 0.9, glaze: true },
    door: { ar: 'باب',               w: 1.0, h: 2.1, sill: 0,   glaze: true },
    sdoor:{ ar: 'باب سحاب',          w: 2.4, h: 2.2, sill: 0,   glaze: true },
    fold: { ar: 'فولدينغ',           w: 3.0, h: 2.2, sill: 0,   glaze: true },
    curt: { ar: 'واجهة زجاجية',      w: 4.0, h: 3.0, sill: 0,   glaze: true },
    rail: { ar: 'درابزين زجاج',      w: 3.0, h: 1.0, sill: 0,   glaze: true },
  };
  const T = 0.22; // سماكة الجدار

  const THREE_ = () => root.THREE;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const r2 = (v) => Math.round(v * 100) / 100;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let uid = 1;

  /* ---------- الحالة ---------- */
  function newState(type) {
    const s = { v: 1, type: type || 'house', W: 10, D: 8, fh: 3, floors: 1, roofGlass: false, attach: '', alu: 'anthracite', glass: 'clear', wallc: 'cream', time: 'day', open: [] };
    applyPreset(s);
    return s;
  }
  function wallLen(s, wall) { return wall === 'front' || wall === 'back' ? s.W : s.D; }
  function mk(s, wall, kind, over) {
    const k = KINDS[kind], L = wallLen(s, wall);
    let w = k.w, h = k.h, sill = k.sill;
    if (kind === 'curt') { w = r2(clamp(L - 0.8, 1, 5)); h = r2(s.fh); }
    if (kind === 'fold' || kind === 'sdoor') w = r2(Math.min(w, L - 1));
    const o = Object.assign({ id: uid++, wall, floor: 1, kind, w, h, sill, c: r2(L / 2), item: -1 }, over || {});
    return o;
  }
  function applyPreset(s) {
    s.open = [];
    if (s.type === 'house') {
      s.W = 10; s.D = 8; s.fh = 3; s.floors = 1; s.roofGlass = false; s.attach = '';
      s.open.push(mk(s, 'front', 'door', { c: 3 }), mk(s, 'front', 'sld', { c: 6.3, w: 2.0 }), mk(s, 'back', 'sld', { c: 3 }), mk(s, 'back', 'cas', { c: 7 }),
        mk(s, 'left', 'cas', { c: 4 }), mk(s, 'right', 'cas', { c: 4 }));
    } else if (s.type === 'room') {
      s.W = 5; s.D = 4; s.fh = 3; s.floors = 1; s.roofGlass = false; s.attach = '';
      s.open.push(mk(s, 'front', 'door', { c: 1.3 }), mk(s, 'front', 'sld', { c: 3.5, w: 1.6 }), mk(s, 'back', 'cas', { c: 2.5 }));
    } else {
      s.W = 5; s.D = 4; s.fh = 2.8; s.floors = 1; s.roofGlass = true; s.attach = 'back';
      s.open.push(mk(s, 'front', 'curt', { w: 4.2 }), mk(s, 'left', 'curt', { w: 3.2 }), mk(s, 'right', 'curt', { w: 3.2 }));
    }
    s.open.forEach((o) => { o.item = guessItem(o.kind); });
  }
  let ITEMS = [];
  function guessItem(kind) {
    const L = (ITEMS || []).map((it, i) => ({ i, en: String(it.en || '').toLowerCase() }));
    const pick = (re, not) => { const f = L.find((x) => re.test(x.en) && !(not && not.test(x.en))); return f ? f.i : -1; };
    switch (kind) {
      case 'sld': return pick(/^aluminum's sliding window/);
      case 'sdoor': return pick(/^aluminum's sliding doors/);
      case 'fix': return pick(/^fixed window frame/);
      case 'door': return pick(/^aluminum door with glass/);
      case 'fold': return pick(/^folding door eu/);
      case 'curt': return pick(/^glass curtain wall$/);
      case 'rail': return pick(/^glass handrail for balcony/);
      default: return pick(/^hinged window/);
    }
  }

  /* ---------- الأبعاد: تحقق وتداخل ---------- */
  function fit(s, o) {
    const L = wallLen(s, o.wall), H = s.fh;
    o.floor = clamp(Math.round(o.floor || 1), 1, s.floors);
    o.w = r2(clamp(+o.w || 0.3, 0.3, Math.max(0.3, L - 2 * T - 0.1)));
    o.h = r2(clamp(+o.h || 0.3, 0.3, H));
    o.sill = r2(clamp(+o.sill || 0, 0, Math.max(0, H - o.h)));
    if (o.kind === 'rail') o.sill = 0;
    const lo = T + o.w / 2 + 0.05, hi = L - T - o.w / 2 - 0.05;
    o.c = r2(clamp(+o.c || L / 2, lo, Math.max(lo, hi)));
    return o;
  }
  function overlaps(s, o) {
    if (o.kind === 'rail') return false;
    return s.open.some((p) => p !== o && p.kind !== 'rail' && p.wall === o.wall && p.floor === o.floor
      && Math.abs(p.c - o.c) < (p.w + o.w) / 2 - 0.001 && o.sill < p.sill + p.h - 0.001 && p.sill < o.sill + o.h - 0.001);
  }
  function glassArea(s) { return s.open.filter((o) => KINDS[o.kind].glaze).reduce((a, o) => a + o.w * o.h, 0) + (s.roofGlass ? s.W * s.D : 0); }

  /* ---------- المشهد ثلاثي الأبعاد ---------- */
  function createScene(canvasHost, getState, onPick) {
    const THREE = THREE_();
    const ok = (() => { try { const c = document.createElement('canvas'); return !!(THREE && THREE.WebGLRenderer && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } })();
    if (!ok) return null;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    canvasHost.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none;border-radius:12px';
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    const controls = THREE.OrbitControls ? new THREE.OrbitControls(camera, renderer.domElement) : null;
    if (controls) { controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.495; }
    const pmrem = new THREE.PMREMGenerator(renderer);
    const world = new THREE.Group(); scene.add(world);
    let sel = null, selBox = null, view = 'out', raf = 0, envTex = null, bgTex = null, lastKey = '';

    function skyCanvas(top, mid, bot) {
      const c = document.createElement('canvas'); c.width = 8; c.height = 256; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(0.5, mid); g.addColorStop(0.52, bot); g.addColorStop(1, bot);
      x.fillStyle = g; x.fillRect(0, 0, 8, 256); return c;
    }
    const SKY = { day: ['#3b78bd', '#cfe3f3', '#b9b3a4'], sunset: ['#2b3a67', '#f2a06b', '#5a4a44'], night: ['#050912', '#1b2a4a', '#10131a'] };
    function makeEnv(key) {
      const sk = SKY[key];
      const cv = skyCanvas(sk[0], sk[1], sk[2]);
      const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding;
      const es = new THREE.Scene();
      es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide })));
      const sunM = new THREE.MeshBasicMaterial(); sunM.color.setScalar(key === 'night' ? 1.5 : 25);
      const sun = new THREE.Mesh(new THREE.SphereGeometry(2.5, 16, 12), sunM); sun.position.set(-24, key === 'sunset' ? 7 : 26, 26); es.add(sun);
      if (envTex) envTex.dispose();
      envTex = pmrem.fromScene(es, 0.02).texture;
      if (bgTex) bgTex.dispose();
      bgTex = new THREE.CanvasTexture(skyCanvas(sk[0], sk[1], sk[1])); bgTex.encoding = THREE.sRGBEncoding;
      scene.environment = envTex; scene.background = bgTex;
    }

    const mat = {};
    function materials(s) {
      const a = ALU[s.alu] || ALU.anthracite, g = GLASS[s.glass] || GLASS.clear;
      mat.alu = new THREE.MeshStandardMaterial({ color: a.hex, roughness: a.rough, metalness: a.metal, envMapIntensity: 0.9 });
      mat.rubber = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
      mat.glass = new THREE.MeshPhysicalMaterial({ color: g.hex, roughness: s.glass === 'frosted' ? 0.55 : 0.03, metalness: 0, transparent: true, opacity: g.opacity, envMapIntensity: g.refl, depthWrite: false, side: THREE.DoubleSide });
      mat.wall = new THREE.MeshStandardMaterial({ color: (WALLC[s.wallc] || WALLC.cream)[1], roughness: 0.92 });
      mat.floor = new THREE.MeshStandardMaterial({ color: 0xcbc6bb, roughness: 0.6 });
      mat.slab = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.9 });
      mat.ground = new THREE.MeshStandardMaterial({ color: s.time === 'night' ? 0x2c3328 : 0x8f9a7b, roughness: 1 });
      mat.pave = new THREE.MeshStandardMaterial({ color: s.time === 'night' ? 0x3a3a3a : 0xb4b0a6, roughness: 0.95 });
    }
    function box(w, h, d, x, y, z, m, cast) {
      const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = cast !== false; me.receiveShadow = true; return me;
    }
    function glassPane(g, w, h, x, y, zc) { const p = box(Math.max(0.01, w), Math.max(0.01, h), 0.014, x, y, zc, mat.glass, false); p.castShadow = false; p.renderOrder = 2; g.add(p); return p; }
    function frameRect(g, w, h, fw, depth, zc, x0, y0, noBottom) {
      g.add(box(w, fw, depth, x0 + w / 2, y0 + h - fw / 2, zc, mat.alu));
      if (!noBottom) g.add(box(w, fw, depth, x0 + w / 2, y0 + fw / 2, zc, mat.alu));
      g.add(box(fw, h - 2 * fw, depth, x0 + fw / 2, y0 + h / 2, zc, mat.alu));
      g.add(box(fw, h - 2 * fw, depth, x0 + w - fw / 2, y0 + h / 2, zc, mat.alu));
    }
    function handle(g, x, y, zc, len, vert) {
      const m = box(vert ? 0.03 : len, vert ? len : 0.03, 0.03, x, y, zc + 0.06, mat.alu); g.add(m);
    }
    // بناء فتحة بمحاور محلية: x من -w/2 إلى w/2، y من 0 (الحافة) للأعلى، z=0 الوجه الخارجي والسالب لداخل الجدار
    function buildOpening(o) {
      const g = new THREE.Group(), w = o.w, h = o.h, zc = -T / 2, x0 = -w / 2;
      const FW = 0.06;
      if (o.kind === 'rail') {
        const dep = 1.0, post = 0.05;
        g.add(box(w + 0.1, 0.18, dep, 0, -0.09, dep / 2, mat.slab));
        glassPane(g, w, h - 0.05, 0, (h - 0.05) / 2 + 0.02, dep - 0.04);
        g.add(box(w + 0.05, 0.05, 0.06, 0, h, dep - 0.04, mat.alu));
        glassPane(g, 0.014, h - 0.05, -w / 2, (h - 0.05) / 2 + 0.02, dep / 2).scale.set(1, 1, dep / 0.014 * 0.98);
        glassPane(g, 0.014, h - 0.05, w / 2, (h - 0.05) / 2 + 0.02, dep / 2).scale.set(1, 1, dep / 0.014 * 0.98);
        [-w / 2, w / 2].forEach((px) => g.add(box(post, h, post, px, h / 2, dep - 0.04, mat.alu)));
        return g;
      }
      frameRect(g, w, h, FW, 0.12, zc, x0, 0, o.kind === 'door' || o.kind === 'sdoor' || o.kind === 'fold');
      const iw = w - 2 * FW, ih = h - 2 * FW, ix = x0 + FW, iy = FW;
      if (o.kind === 'fix') { glassPane(g, iw, ih, 0, iy + ih / 2, zc); }
      else if (o.kind === 'cas' || o.kind === 'door') {
        const n = o.kind === 'door' ? (w > 1.4 ? 2 : 1) : (w > 1.15 ? 2 : 1), lw = iw / n, sf = 0.045;
        const by = o.kind === 'door' ? 0 : iy;
        for (let i = 0; i < n; i++) {
          const lx = ix + i * lw; const lh = o.kind === 'door' ? h - FW : ih;
          frameRect(g, lw, lh, sf, 0.07, zc + 0.02, lx, by, o.kind === 'door');
          glassPane(g, lw - 2 * sf, lh - 2 * sf + (o.kind === 'door' ? sf : 0), lx + lw / 2, by + lh / 2 + (o.kind === 'door' ? sf / 2 : 0), zc + 0.02);
        }
        if (n === 2) handle(g, ix + lw - 0.05, h * (o.kind === 'door' ? 0.45 : 0.5), zc + 0.02, o.kind === 'door' ? 0.5 : 0.18, true);
        else handle(g, ix + lw - 0.07, h * (o.kind === 'door' ? 0.45 : 0.5), zc + 0.02, o.kind === 'door' ? 0.5 : 0.18, true);
      } else if (o.kind === 'sld' || o.kind === 'sdoor') {
        const n = w > 2.7 ? 3 : 2, ov = 0.05, sw = (iw + ov * (n - 1)) / n, sf = 0.05, by = o.kind === 'sdoor' ? 0 : iy, lh = o.kind === 'sdoor' ? h - FW : ih;
        for (let i = 0; i < n; i++) {
          const lx = ix + i * (sw - ov), z = zc + (i % 2 ? -0.03 : 0.03);
          frameRect(g, sw, lh, sf, 0.05, z, lx, by);
          glassPane(g, sw - 2 * sf, lh - 2 * sf, lx + sw / 2, by + lh / 2, z);
          if (i < n - 1) handle(g, lx + sw - sf / 2, h * 0.5, z, 0.2, true);
        }
        g.add(box(iw, 0.025, 0.1, 0, o.kind === 'sdoor' ? 0.012 : iy + 0.012, zc, mat.rubber, false));
      } else if (o.kind === 'fold') {
        const n = Math.max(3, Math.round(iw / 0.75)), pw = iw / n, sf = 0.04;
        for (let i = 0; i < n; i++) {
          const lx = ix + i * pw;
          frameRect(g, pw - 0.004, ih - 0.02, sf, 0.05, zc, lx, 0.01);
          glassPane(g, pw - 2 * sf - 0.004, ih - 0.02 - 2 * sf, lx + pw / 2, 0.01 + (ih - 0.02) / 2, zc);
        }
        handle(g, ix + pw - 0.03, h * 0.5, zc, 0.2, true);
      } else if (o.kind === 'curt') {
        const cols = Math.max(1, Math.round(iw / 1.2)), rows = Math.max(1, Math.round(ih / 1.3)), mw = 0.05;
        const cw = iw / cols, ch = ih / rows;
        for (let c = 1; c < cols; c++) g.add(box(mw, ih, 0.1, ix + c * cw, iy + ih / 2, zc, mat.alu));
        for (let r = 1; r < rows; r++) g.add(box(iw, mw, 0.1, 0, iy + r * ch, zc, mat.alu));
        glassPane(g, iw, ih, 0, iy + ih / 2, zc);
      }
      return g;
    }

    function wallBasis(s, wall) {
      const H = s.fh * s.floors;
      const W = s.W, D = s.D;
      const m = { front: { p: [-W / 2, 0, D / 2], d: [1, 0, 0], n: [0, 0, 1] }, back: { p: [W / 2, 0, -D / 2], d: [-1, 0, 0], n: [0, 0, -1] },
        right: { p: [W / 2, 0, D / 2], d: [0, 0, -1], n: [1, 0, 0] }, left: { p: [-W / 2, 0, -D / 2], d: [0, 0, 1], n: [-1, 0, 0] } }[wall];
      const V = THREE.Vector3, M = new THREE.Matrix4();
      M.makeBasis(new V(...m.d), new V(0, 1, 0), new V(...m.n)); M.setPosition(new V(...m.p));
      return { M, m, H };
    }

    function build() {
      const s = getState();
      materials(s);
      const key = s.time; if (key !== lastKey) { makeEnv(key); lastKey = key; }
      while (world.children.length) { const c = world.children.pop(); c.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      selBox = null;
      const W = s.W, D = s.D, fh = s.fh, H = fh * s.floors;
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat.ground); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
      const pave = box(W + 3, 0.04, D + 3, 0, 0.02, 0, mat.pave, false); world.add(pave);
      // أرضية داخلية + بلاطات الطوابق
      const fl = box(W - 2 * T, 0.05, D - 2 * T, 0, 0.065, 0, mat.floor, false); world.add(fl);
      for (let k = 1; k < s.floors; k++) world.add(box(W - 2 * T, 0.2, D - 2 * T, 0, k * fh, 0, mat.slab));
      // الجدران مع الفتحات
      ['front', 'back', 'left', 'right'].forEach((wall) => {
        const L = wallLen(s, wall), inset = (wall === 'left' || wall === 'right') ? T : 0, { M } = wallBasis(s, wall);
        const sh = new THREE.Shape();
        sh.moveTo(inset, 0); sh.lineTo(L - inset, 0); sh.lineTo(L - inset, H); sh.lineTo(inset, H); sh.lineTo(inset, 0);
        const ops = s.open.filter((o) => o.wall === wall && o.kind !== 'rail');
        const placed = [];
        ops.forEach((o) => {
          let y0 = (o.floor - 1) * fh + o.sill, y1 = y0 + o.h, x0 = o.c - o.w / 2, x1 = o.c + o.w / 2;
          y0 = Math.max(y0, 0.03); y1 = Math.min(y1, H - 0.03); x0 = Math.max(x0, inset + 0.03); x1 = Math.min(x1, L - inset - 0.03);
          if (x1 - x0 < 0.1 || y1 - y0 < 0.1) return;
          if (placed.some((p) => !(x1 <= p[0] || x0 >= p[1] || y1 <= p[2] || y0 >= p[3]))) return;
          placed.push([x0, x1, y0, y1]);
          const h = new THREE.Path(); h.moveTo(x0, y0); h.lineTo(x1, y0); h.lineTo(x1, y1); h.lineTo(x0, y1); h.lineTo(x0, y0); sh.holes.push(h);
        });
        const geo = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false }); geo.translate(0, 0, -T);
        const attached = s.attach === wall && s.type === 'majlis';
        const wm = attached ? new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 0.95 }) : mat.wall;
        const mesh = new THREE.Mesh(geo, wm); mesh.applyMatrix4(M); mesh.castShadow = true; mesh.receiveShadow = true; world.add(mesh);
        s.open.filter((o) => o.wall === wall).forEach((o) => {
          const g = buildOpening(o), y0 = (o.floor - 1) * fh + o.sill;
          const Mo = new THREE.Matrix4().multiplyMatrices(M, new THREE.Matrix4().makeTranslation(o.c, y0, 0));
          g.applyMatrix4(Mo); g.userData.oid = o.id; g.traverse((c) => { c.userData.oid = o.id; }); world.add(g);
        });
      });
      // السقف
      if (s.roofGlass) {
        const rg = new THREE.Group();
        const pane = box(W + 0.2, 0.014, D + 0.2, 0, H + 0.08, 0, mat.glass, false); pane.renderOrder = 2; rg.add(pane);
        const n = Math.max(2, Math.round(W / 0.9));
        for (let i = 0; i <= n; i++) rg.add(box(0.06, 0.1, D + 0.2, -W / 2 - 0.1 + i * (W + 0.2) / n, H + 0.05, 0, mat.alu));
        rg.add(box(W + 0.3, 0.1, 0.07, 0, H + 0.05, D / 2 + 0.1, mat.alu)); rg.add(box(W + 0.3, 0.1, 0.07, 0, H + 0.05, -D / 2 - 0.1, mat.alu));
        world.add(rg);
        // مقاعد المجلس على الأرض
        if (s.type === 'majlis') {
          const cu = new THREE.MeshStandardMaterial({ color: 0x8a6b4a, roughness: 0.9 });
          const back = s.attach || 'back';
          [['front', 0, 1], ['left', 1, 0], ['right', 1, 0], ['back', 0, 1]].forEach(([wl]) => {
            if (wl === back) return;
          });
          const rug = box(W - 1.6, 0.02, D - 1.6, 0, 0.09, 0, new THREE.MeshStandardMaterial({ color: 0x7a2f2a, roughness: 1 }), false); world.add(rug);
          const seatZ = back === 'back' ? -D / 2 + 0.55 : D / 2 - 0.55;
          if (back === 'back' || back === 'front') world.add(box(W - 1.2, 0.35, 0.8, 0, 0.27, seatZ, cu));
        }
      } else {
        world.add(box(W + 0.3, 0.2, D + 0.3, 0, H + 0.1, 0, mat.slab));
        world.add(box(W - 2 * T, 0.05, D - 2 * T, 0, H - 0.03, 0, mat.slab, false));
      }
      // إضاءة
      scene.children.filter((c) => c.isLight).forEach((l) => scene.remove(l));
      const night = s.time === 'night', sunset = s.time === 'sunset';
      scene.add(new THREE.HemisphereLight(night ? 0x20304f : 0xcfe3f5, night ? 0x0a0a0c : 0x8b8b80, night ? 0.4 : 0.5));
      const sun = new THREE.DirectionalLight(night ? 0x8aa0d0 : (sunset ? 0xff9a55 : 0xfff2dc), night ? 0.25 : (sunset ? 0.9 : 1.0));
      const R = Math.max(W, D, H) * 1.4;
      sun.position.set(-R, sunset ? R * 0.35 : R * 1.1, R); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 5 }); sun.shadow.bias = -0.0004;
      scene.add(sun);
      for (let k = 0; k < s.floors; k++) {
        const pl = new THREE.PointLight(0xffd9a0, night ? 1.4 : 0.35, Math.max(W, D) * 1.6, 1.6);
        pl.position.set(0, k * fh + fh * 0.75, 0); scene.add(pl);
      }
      renderer.toneMappingExposure = night ? 1.25 : 1.0;
      if (sel != null) select(sel, true);
    }

    function select(id, keep) {
      sel = id;
      if (selBox) { world.remove(selBox); selBox = null; }
      if (id == null) return;
      const g = world.children.find((c) => c.userData && c.userData.oid === id);
      if (g) { selBox = new THREE.BoxHelper(g, 0x19a7ff); world.add(selBox); }
      if (!keep) onPick && onPick(id);
    }
    function resize() {
      const w = canvasHost.clientWidth, h = canvasHost.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    function frame() {
      const s = getState(), H = s.fh * s.floors, R = Math.max(s.W, s.D, H);
      if (view === 'out') {
        camera.fov = 45; camera.position.set(R * 0.95, R * 0.7 + H * 0.3, R * 1.5); controls && controls.target.set(0, H * 0.42, 0);
        if (controls) { controls.minDistance = R * 0.5; controls.maxDistance = R * 5; controls.rotateSpeed = 0.8; }
      } else {
        camera.fov = 70; camera.position.set(0, 1.6, 0.02); controls && controls.target.set(0, 1.6, -0.5);
        if (controls) { controls.minDistance = 0.05; controls.maxDistance = 2; controls.rotateSpeed = -0.45; }
      }
      camera.updateProjectionMatrix(); controls && controls.update();
    }
    function loop() { raf = requestAnimationFrame(loop); controls && controls.update(); renderer.render(scene, camera); }
    // اختيار بالضغط
    let down = null;
    renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return; down = null;
      const r = renderer.domElement.getBoundingClientRect();
      const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const rc = new THREE.Raycaster(); rc.setFromCamera(v, camera);
      const hit = rc.intersectObjects(world.children, true).find((h) => h.object.userData && h.object.userData.oid != null);
      select(hit ? hit.object.userData.oid : null);
    });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null; ro && ro.observe(canvasHost);
    resize(); build(); frame(); loop();
    return {
      build, select, resize, frame,
      setView(v) { view = v; frame(); },
      snapshot() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
      destroy() { cancelAnimationFrame(raf); ro && ro.disconnect(); controls && controls.dispose(); renderer.dispose(); renderer.domElement.remove(); },
    };
  }

  /* ---------- الواجهة ---------- */
  function open(opts) {
    opts = opts || {};
    ITEMS = opts.items || [];
    const old = document.getElementById('mzHouseModal'); if (old) old.remove();
    const wrap = document.createElement('div'); wrap.id = 'mzHouseModal';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:100000;background:#0f172a;display:flex;flex-direction:column;direction:rtl;font-family:inherit;color:#1c1c1c';
    wrap.innerHTML = `
<style>
#mzHouseModal *{box-sizing:border-box}
#mzHouseModal .hd{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#0b2433;color:#fff}
#mzHouseModal .hd b{font-size:16px;flex:1}
#mzHouseModal .bd{flex:1;min-height:0;display:flex;flex-direction:row-reverse;gap:10px;padding:10px}
#mzHouseModal .cv{flex:1;min-width:0;position:relative;background:#cfe0ee;border-radius:12px;min-height:240px}
#mzHouseModal .cv .tb{position:absolute;top:8px;inset-inline-start:8px;display:flex;gap:6px;flex-wrap:wrap;z-index:2}
#mzHouseModal .cv .hint{position:absolute;bottom:8px;inset-inline:8px;font-size:12px;color:#334155;background:rgba(255,255,255,.75);border-radius:8px;padding:4px 8px;z-index:2;pointer-events:none}
#mzHouseModal .pn{width:400px;max-width:100%;background:#fff;border-radius:12px;display:flex;flex-direction:column;min-height:0}
#mzHouseModal .tabs{display:flex;border-bottom:1px solid #e2e8f0}
#mzHouseModal .tabs button{flex:1;padding:10px 4px;border:0;background:none;font:inherit;font-weight:700;font-size:13px;color:#64748b;cursor:pointer;border-bottom:3px solid transparent}
#mzHouseModal .tabs button.on{color:#0a5f93;border-bottom-color:#0a5f93}
#mzHouseModal .pg{padding:12px;overflow:auto;flex:1;min-height:0;font-size:13px}
#mzHouseModal label{display:block;font-weight:700;font-size:12px;color:#475569;margin:8px 0 3px}
#mzHouseModal input,#mzHouseModal select{color:#1c1c1c;width:100%;padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;background:#fff}
#mzHouseModal input[type=range]{padding:0}
#mzHouseModal .g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#mzHouseModal .b{color:#1c1c1c;padding:8px 12px;border-radius:9px;border:1px solid #cbd5e1;background:#fff;font:inherit;font-weight:700;cursor:pointer;font-size:13px}
#mzHouseModal .b.p{background:#0a5f93;color:#fff !important;border-color:#0a5f93}
#mzHouseModal .b.r{color:#b91c1c !important;border-color:#fecaca}
#mzHouseModal .b:disabled{opacity:.5}
#mzHouseModal .types{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#mzHouseModal .types button{color:#1c1c1c;padding:12px 4px;border:2px solid #e2e8f0;border-radius:12px;background:#fff;font:inherit;font-weight:800;cursor:pointer;font-size:14px}
#mzHouseModal .types button.on{border-color:#0a5f93;background:#eaf5fc;color:#0a5f93}
#mzHouseModal .sw{display:flex;gap:6px;flex-wrap:wrap}
#mzHouseModal .sw button{color:#1c1c1c;border:2px solid #e2e8f0;border-radius:9px;background:#fff;padding:5px 8px;font:inherit;font-size:12px;cursor:pointer;display:flex;align-items:center;gap:5px}
#mzHouseModal .sw button.on{border-color:#0a5f93;background:#eaf5fc}
#mzHouseModal .sw i{width:14px;height:14px;border-radius:50%;display:inline-block;border:1px solid rgba(0,0,0,.25)}
#mzHouseModal .ol{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:5px}
#mzHouseModal .ol li{border:1px solid #e2e8f0;border-radius:9px;padding:7px 9px;cursor:pointer;display:flex;justify-content:space-between;gap:6px;align-items:center}
#mzHouseModal .ol li.on{border-color:#19a7ff;background:#eaf5fc}
#mzHouseModal .ol li.bad{border-color:#f59e0b;background:#fffbeb}
#mzHouseModal .warn{color:#b45309;font-size:12px;margin-top:4px}
#mzHouseModal table{width:100%;border-collapse:collapse;font-size:12px}
#mzHouseModal td,#mzHouseModal th{border:1px solid #e2e8f0;padding:4px;text-align:start}
#mzHouseModal .muted{color:#64748b;font-size:12px}
@media (max-width:900px){#mzHouseModal .bd{flex-direction:column}#mzHouseModal .pn{width:100%;flex:1}#mzHouseModal .cv{flex:0 0 38vh}}
</style>
<div class="hd"><b>🏠 صمم بيتك، غرفتك أو مجلسك بإيدك</b><button class="b" id="hNew">تصميم جديد</button><button class="b" id="hClose">✕ إغلاق</button></div>
<div class="bd"><div class="cv" id="hCv"><div class="tb"><button class="b" id="hOut">من الخارج</button><button class="b" id="hIn">من الداخل</button><button class="b" id="hShot">📷 حفظ صورة</button></div><div class="hint">اسحب للدوران، كبّر بالعجلة أو بإصبعين، واضغط على فتحة لتعديلها.</div></div>
<div class="pn"><div class="tabs"><button data-t="0" class="on">١ المساحة</button><button data-t="1">٢ الفتحات</button><button data-t="2">٣ المظهر</button><button data-t="3">٤ الملخص</button></div><div class="pg" id="hPg"></div></div></div>`;
    document.body.appendChild(wrap);
    const $ = (sel) => wrap.querySelector(sel);
    let S = newState('house'), tab = 0, scene3d = null, selId = null, pend = null;
    let dirty = false;
    const rebuild = () => { clearTimeout(pend); pend = setTimeout(() => { scene3d && scene3d.build(); }, 40); };
    const change = (full) => { dirty = true; rebuild(); if (full) render(); };

    const cvHost = $('#hCv');
    const THREE = THREE_();
    function startScene() {
      if (scene3d) return;
      scene3d = createScene(cvHost, () => S, (id) => { selId = id; tab = 1; render(); });
      if (!scene3d) { const m = document.createElement('div'); m.style.cssText = 'padding:20px;text-align:center;color:#334155'; m.textContent = 'جهازك أو المتصفح ما بيدعم العرض ثلاثي الأبعاد، بس فيك تكمّل التصميم وتضيفه للكميات.'; cvHost.appendChild(m); }
    }
    startScene();

    const close = () => { if (dirty && !confirm('في تعديلات ما انضافت لجدول الكميات. بدك تسكّر؟')) return; try { scene3d && scene3d.destroy(); } catch (e) {} wrap.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $('#hClose').onclick = close;
    $('#hNew').onclick = () => { if (dirty && !confirm('تصميم جديد؟ بيتمسح الحالي.')) return; S = newState(S.type); selId = null; dirty = false; tab = 0; render(); rebuild(); scene3d && scene3d.frame(); };
    $('#hOut').onclick = () => scene3d && scene3d.setView('out');
    $('#hIn').onclick = () => scene3d && scene3d.setView('in');
    $('#hShot').onclick = () => {
      if (!scene3d) return;
      const a = document.createElement('a'); a.href = scene3d.snapshot(); a.download = 'merzona-design.png'; document.body.appendChild(a); a.click(); a.remove();
    };
    wrap.querySelectorAll('.tabs button').forEach((b) => { b.onclick = () => { tab = +b.dataset.t; render(); }; });

    const num = (id, label, v, min, max, step) => `<div><label>${label}</label><input type="number" data-f="${id}" value="${v}" min="${min}" max="${max}" step="${step}" inputmode="decimal"></div>`;
    function itemOptions(sel) {
      return '<option value="-1">— اختار الصنف —</option>' + ITEMS.map((it, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(it.ar || it.en)}</option>`).join('');
    }
    function page0() {
      return `<label>نوع المساحة</label><div class="types">${[['house', 'بيت'], ['room', 'غرفة'], ['majlis', 'مجلس زجاج']].map(([k, n]) => `<button data-type="${k}" class="${S.type === k ? 'on' : ''}">${n}</button>`).join('')}</div>
<div class="muted" style="margin-top:6px">${{ house: 'مبنى بطابق أو أكثر.', room: 'غرفة واحدة.', majlis: 'جدران وسقف زجاج على إطار ألمنيوم، متصل بالبيت من جهة.' }[S.type]}</div>
<div class="g2">${num('W', 'العرض (م) - يمين/يسار', S.W, 1.5, 40, 0.1)}${num('D', 'العمق (م)', S.D, 1.5, 40, 0.1)}${num('fh', 'ارتفاع الطابق (م)', S.fh, 2, 6, 0.05)}${S.type === 'house' ? num('floors', 'عدد الطوابق', S.floors, 1, 4, 1) : ''}</div>
${S.type === 'majlis' ? `<label>الجدار المتصل بالبيت</label><select data-f="attach">${['', 'back', 'front', 'left', 'right'].map((w) => `<option value="${w}"${S.attach === w ? ' selected' : ''}>${w ? WALLS[w] : 'بدون'}</option>`).join('')}</select>` : ''}
<label><input type="checkbox" data-f="roofGlass" ${S.roofGlass ? 'checked' : ''} style="width:auto"> سقف زجاجي</label>
<div class="muted" style="margin-top:8px">الواجهة الأمامية هي يلي بتواجه الكاميرا بالبداية. الأطوال كلها بالمتر.</div>`;
    }
    function page1() {
      const o = S.open.find((x) => x.id === selId);
      const list = S.open.length ? S.open.map((x, i) => `<li data-sel="${x.id}" class="${x.id === selId ? 'on' : ''} ${overlaps(S, x) ? 'bad' : ''}"><span><b>${i + 1}. ${KINDS[x.kind].ar}</b> ${x.w}×${x.h} م</span><span class="muted">${WALLS[x.wall]}${S.floors > 1 ? ' - ط' + x.floor : ''}</span></li>`).join('') : '<li class="muted">ما في فتحات</li>';
      let ed = '';
      if (o) {
        const L = wallLen(S, o.wall);
        ed = `<div style="border:1px solid #19a7ff;border-radius:10px;padding:8px;margin-top:8px">
<div class="g2"><div><label>النوع</label><select data-o="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${o.kind === k ? ' selected' : ''}>${v.ar}</option>`).join('')}</select></div>
<div><label>الواجهة</label><select data-o="wall">${Object.entries(WALLS).map(([k, v]) => `<option value="${k}"${o.wall === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
${num('w', 'العرض (م)', o.w, 0.3, 40, 0.05).replace('data-f', 'data-o')}${num('h', 'الارتفاع (م)', o.h, 0.3, 8, 0.05).replace('data-f', 'data-o')}
${o.kind === 'rail' ? '' : num('sill', 'ارتفاع الحافة (م)', o.sill, 0, 6, 0.05).replace('data-f', 'data-o')}${S.floors > 1 ? num('floor', 'الطابق', o.floor, 1, S.floors, 1).replace('data-f', 'data-o') : ''}</div>
<label>المكان على الواجهة: ${o.c} م من البداية</label><input type="range" data-o="c" min="0" max="${L}" step="0.05" value="${o.c}">
<label>الصنف بعرض السعر</label><select data-o="item">${itemOptions(o.item)}</select>
${overlaps(S, o) ? '<div class="warn">⚠️ هالفتحة بتتداخل مع فتحة ثانية عالواجهة نفسها.</div>' : ''}
<div style="display:flex;gap:6px;margin-top:8px"><button class="b" data-act="dup">نسخ</button><button class="b r" data-act="del">حذف</button></div></div>`;
      }
      return `<div style="display:flex;gap:6px;align-items:end"><div style="flex:1"><label>إضافة فتحة</label><select id="hAddK">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.ar}</option>`).join('')}</select></div><div style="flex:1"><label>على</label><select id="hAddW">${Object.entries(WALLS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><button class="b p" id="hAdd">＋</button></div>
<ul class="ol">${list}</ul>${ed}`;
    }
    function page2() {
      const sw = (grp, map, cur, color) => `<div class="sw">${Object.entries(map).map(([k, v]) => `<button data-${grp}="${k}" class="${cur === k ? 'on' : ''}"><i style="background:#${(color(v)).toString(16).padStart(6, '0')}"></i>${Array.isArray(v) ? v[0] : v.ar}</button>`).join('')}</div>`;
      return `<label>لون الألمنيوم</label>${sw('alu', ALU, S.alu, (v) => v.hex)}<label>نوع الزجاج</label>${sw('glass', GLASS, S.glass, (v) => v.hex)}<label>لون الجدران</label>${sw('wallc', WALLC, S.wallc, (v) => v[1])}
<label>الإضاءة</label><div class="sw">${Object.entries(TIMES).map(([k, n]) => `<button data-time="${k}" class="${S.time === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    }
    function groups() {
      const m = new Map();
      S.open.forEach((o) => {
        const w = Math.round(o.w * 1000 / 10) * 10, h = Math.round(o.h * 1000 / 10) * 10, key = [o.item, w, h, o.kind].join('|');
        const g = m.get(key) || { item: o.item, w, h, kind: o.kind, qty: 0 }; g.qty++; m.set(key, g);
      });
      return [...m.values()];
    }
    function page3() {
      const gs = groups(), bad = S.open.filter((o) => overlaps(S, o)).length;
      const saved = (() => { try { return JSON.parse(localStorage.getItem('mzHouse3d') || '{}'); } catch (e) { return {}; } })();
      return `<div><b>${{ house: 'بيت', room: 'غرفة', majlis: 'مجلس زجاج' }[S.type]}</b> ${S.W}×${S.D} م${S.floors > 1 ? '، ' + S.floors + ' طوابق' : ''}، ارتفاع ${S.fh} م</div>
<div class="muted">عدد الفتحات: ${S.open.length} - مساحة الزجاج التقريبية: ${r2(glassArea(S))} م²</div>
${bad ? `<div class="warn">⚠️ في ${bad} فتحة متداخلة، عدّلها قبل الإضافة.</div>` : ''}
<div style="overflow:auto;margin-top:8px"><table><thead><tr><th>الصنف</th><th>عرض ملم</th><th>ارتفاع ملم</th><th>عدد</th></tr></thead><tbody>${gs.map((g, i) => `<tr><td><select data-g="${i}" style="min-width:150px">${itemOptions(g.item)}</select><div class="muted">${KINDS[g.kind].ar}</div></td><td>${g.w}</td><td>${g.h}</td><td>${g.qty}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">ما في فتحات</td></tr>'}</tbody></table></div>
${S.roofGlass ? '<div class="muted" style="margin-top:6px">السقف الزجاجي ' + S.W + '×' + S.D + ' م: أضفه يدوياً كبند سقف/قبة زجاجية من جدول الكميات.</div>' : ''}
<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="b p" id="hAddQ" ${S.open.length ? '' : 'disabled'}>➕ أضف لجدول الكميات</button></div>
<hr style="margin:12px 0;border:0;border-top:1px solid #e2e8f0">
<label>حفظ التصميم على هالجهاز</label><div style="display:flex;gap:6px"><input id="hName" placeholder="اسم التصميم"><button class="b" id="hSave">حفظ</button></div>
${Object.keys(saved).length ? '<label>تصاميم محفوظة</label><ul class="ol">' + Object.keys(saved).map((n) => `<li data-load="${esc(n)}"><span>${esc(n)}</span><button class="b r" data-del="${esc(n)}">حذف</button></li>`).join('') + '</ul>' : ''}`;
    }
    function render() {
      wrap.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', +b.dataset.t === tab));
      $('#hPg').innerHTML = [page0, page1, page2, page3][tab]();
      bind();
      if (scene3d) scene3d.select(selId, true);
    }
    function fixAll() { S.open.forEach((o) => fit(S, o)); }
    function bind() {
      const pg = $('#hPg');
      pg.querySelectorAll('[data-type]').forEach((b) => { b.onclick = () => { if (S.type === b.dataset.type) return; if (S.open.length && dirty && !confirm('تغيير النوع بيعيد الفتحات الافتراضية. كمّل؟')) return; S = newState(b.dataset.type); selId = null; change(true); scene3d && scene3d.frame(); }; });
      pg.querySelectorAll('[data-f]').forEach((el) => {
        el.onchange = () => {
          const f = el.dataset.f; let v = el.type === 'checkbox' ? el.checked : (el.tagName === 'SELECT' ? el.value : +el.value);
          if (['W', 'D', 'fh'].includes(f)) v = r2(clamp(v, f === 'fh' ? 2 : 1.5, f === 'fh' ? 6 : 40));
          if (f === 'floors') v = clamp(Math.round(v), 1, 4);
          S[f] = v; if (f === 'floors') S.open.forEach((o) => { if (o.floor > v) o.floor = v; });
          fixAll(); change(true); scene3d && scene3d.frame();
        };
      });
      pg.querySelectorAll('[data-sel]').forEach((li) => { li.onclick = () => { selId = +li.dataset.sel; render(); }; });
      const o = S.open.find((x) => x.id === selId);
      pg.querySelectorAll('[data-o]').forEach((el) => {
        const handler = () => {
          if (!o) return; const f = el.dataset.o; const v = el.tagName === 'SELECT' ? el.value : +el.value;
          if (f === 'kind') { const k = KINDS[v], L = wallLen(S, o.wall); o.kind = v; o.w = k.w; o.h = k.h; o.sill = k.sill; if (v === 'curt') { o.w = r2(clamp(L - 0.8, 1, 5)); o.h = S.fh; } o.item = guessItem(v); }
          else if (f === 'wall') { o.wall = v; }
          else if (f === 'item') { o.item = +v; }
          else o[f] = v;
          fit(S, o); if (f === 'wall' || f === 'kind' || f === 'floor') { /* ريسيت المكان للمنتصف إن خرج */ }
          change(el.type === 'range' ? false : true);
          if (el.type === 'range') { const lb = el.previousElementSibling; if (lb) lb.textContent = 'المكان على الواجهة: ' + o.c + ' م من البداية'; }
        };
        el.oninput = el.type === 'range' ? handler : null; el.onchange = handler;
      });
      pg.querySelectorAll('[data-act]').forEach((b) => {
        b.onclick = () => {
          const i = S.open.findIndex((x) => x.id === selId); if (i < 0) return;
          if (b.dataset.act === 'del') { S.open.splice(i, 1); selId = null; }
          else { const c = Object.assign({}, S.open[i], { id: uid++, c: S.open[i].c + S.open[i].w + 0.1 }); fit(S, c); S.open.push(c); selId = c.id; }
          change(true);
        };
      });
      const add = $('#hAdd');
      if (add) add.onclick = () => {
        const k = $('#hAddK').value, w = $('#hAddW').value, n = mk(S, w, k); n.item = guessItem(k);
        // دوّر على مكان فاضي عالواجهة
        const L = wallLen(S, w); let placed = false;
        for (let c = T + n.w / 2 + 0.1; c < L - T - n.w / 2; c += 0.25) { n.c = r2(c); if (!overlaps(S, n)) { placed = true; break; } }
        fit(S, n); S.open.push(n); selId = n.id; change(true);
        if (!placed) $('#hPg').insertAdjacentHTML('afterbegin', '<div class="warn">ما في مكان فاضي عالواجهة، الفتحة تداخلت، حرّكها.</div>');
      };
      ['alu', 'glass', 'wallc', 'time'].forEach((g) => pg.querySelectorAll('[data-' + g + ']').forEach((b) => { b.onclick = () => { S[g] = b.dataset[g]; change(true); }; }));
      pg.querySelectorAll('[data-g]').forEach((sel) => {
        sel.onchange = () => {
          const g = groups()[+sel.dataset.g]; if (!g) return;
          S.open.forEach((o) => { if (o.item === g.item && o.kind === g.kind && Math.round(o.w * 100) * 10 === g.w && Math.round(o.h * 100) * 10 === g.h) o.item = +sel.value; });
          render();
        };
      });
      const addQ = $('#hAddQ');
      if (addQ) addQ.onclick = () => {
        const gs = groups();
        if (!gs.length) return;
        if (S.open.some((o) => overlaps(S, o)) && !confirm('في فتحات متداخلة. بدك تضيف بالرغم من هيك؟')) return;
        if (opts.onAdd) opts.onAdd(gs.map((g) => ({ w: g.w, h: g.h, qty: g.qty, item: g.item, kind: g.kind, label: KINDS[g.kind].ar })));
        dirty = false;
        alert('✅ انضاف ' + gs.length + ' سطر لجدول الكميات. راجع الأصناف والأسعار.');
        close();
      };
      const sv = $('#hSave');
      if (sv) sv.onclick = () => {
        const n = ($('#hName').value || '').trim() || ('تصميم ' + new Date().toLocaleDateString('en-GB'));
        let all = {}; try { all = JSON.parse(localStorage.getItem('mzHouse3d') || '{}'); } catch (e) {}
        all[n] = S; try { localStorage.setItem('mzHouse3d', JSON.stringify(all)); } catch (e) { alert('ما انحفظ: ' + e.message); return; }
        dirty = false; render();
      };
      pg.querySelectorAll('[data-load]').forEach((li) => {
        li.onclick = (e) => {
          if (e.target.dataset.del) return;
          try { const all = JSON.parse(localStorage.getItem('mzHouse3d') || '{}'); const d = all[li.dataset.load]; if (!d) return; S = d; uid = Math.max(uid, ...S.open.map((o) => o.id + 1), 1); selId = null; tab = 0; render(); rebuild(); scene3d && scene3d.frame(); } catch (er) {}
        };
      });
      pg.querySelectorAll('[data-del]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); if (!confirm('حذف هالتصميم؟')) return; try { const all = JSON.parse(localStorage.getItem('mzHouse3d') || '{}'); delete all[b.dataset.del]; localStorage.setItem('mzHouse3d', JSON.stringify(all)); } catch (er) {} render(); }; });
    }
    render();
    return { state: () => S, destroy: close };
  }

  root.MzHouse3D = { open, _internals: { newState, fit, overlaps, glassArea, KINDS, guessItem, setItems: (i) => { ITEMS = i; } } };
})(typeof window !== 'undefined' ? window : globalThis);
