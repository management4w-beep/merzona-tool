/* 🪟🏢 2026-12-24 (حمدي: "الميزات يلي اشتغلنا عليها بالأبواب السحاب X500 / همر / X300 / GX / GXi... بدي ياها تنطبق على كل الكتالوج
   كامل، ومن ضمنها الكيرتن وول... بدي ابعت تصميم الكيرتن وول لزبون، وبدي الزبون يفتح الثري دي ويتخيّل شكل المبنى تبعه"):
   عارض «المنتج كامل» لكل أنظمة الكتالوج الفني يلي ما كان إلها شباك كامل:
     - سحّاب (2 أو 3 مسارات، ورفع وسحب)، مفصلي، طي وسحب، محوري، تزجيج جاف، درابزين، لوفر، وكرتن وول.
     - نفس ميزات X500 / همر / GX: الشي بحجمه الكامل، 💥 فكّ وتجميع قطعة قطعة، 🚪 فتح/سكّر بالحركة الحقيقية،
       ✂️ قصّ ليبيّن المقطع، والكبس على أي قطعة بيطلّع اسمها.
     - الكرتن وول: مبنى كامل بواجهتين زجاج، الزبون بيغيّر عدد الطوابق والفتحات ولون الزجاج ويدوّر حوالين المبنى،
       و«🔍 تفصيلة» بتقرّب على زاوية من الواجهة وبتفكّها (الغطاء ← الكابس والبراغي ← الغاسكيت ← الزجاج ← الأعمدة).
   الواجهة: window.TCFULL.build(THREE, box, spec, MAT, ui) ← كائن متل V3 بالكتالوج (r, cam, ctl, home, scene, raf, explode, move, dispose).
   الأبعاد كلها بالملم. */
(function () {
  'use strict';
  const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const R = (z0, s0, z1, s1) => [[z0, s0], [z1, s0], [z1, s1], [z0, s1]];
  // بروفايل أنبوب: [حلقة خارجية، فراغ]
  const tubeL = (z0, s0, z1, s1, t) => [R(z0, s0, z1, s1), R(z0 + t, s0 + t, z1 - t, s1 - t)];

  // جهة وحدة من إطار مستطيل (0 تحت، 1 يمين، 2 فوق، 3 يسار) بقصّة 45° — نفس فكرة ringMember بالكتالوج
  // loops: نقاط [z = العمق, s = البعد لجوّا من الحافة الخارجية للإطار]
  function member(T, loops, w, h, m) {
    const pos = [];
    const P = (e, s, z) => m === 0 ? [e * (w / 2 - s), -h / 2 + s, z] : m === 1 ? [w / 2 - s, e * (h / 2 - s), z] : m === 2 ? [e * (w / 2 - s), h / 2 - s, z] : [-w / 2 + s, e * (h / 2 - s), z];
    loops.forEach((L) => {
      for (let i = 0; i < L.length; i++) {
        const a = L[i], b = L[(i + 1) % L.length];
        const A0 = P(-1, a[1], a[0]), A1 = P(1, a[1], a[0]), B0 = P(-1, b[1], b[0]), B1 = P(1, b[1], b[0]);
        pos.push(...A0, ...B0, ...B1, ...A0, ...B1, ...A1);
      }
    });
    try {
      const c = loops[0].map((q) => new T.Vector2(q[0], q[1])), hl = loops.slice(1).map((L) => L.map((q) => new T.Vector2(q[0], q[1])));
      const tri = T.ShapeUtils.triangulateShape(c, hl), all = c.concat(...hl);
      [-1, 1].forEach((e) => tri.forEach((t) => t.forEach((k) => { const q = all[k]; pos.push(...P(e, q.y, q.x)); })));
    } catch (err) { /* وجوه القصّة اختيارية */ }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  }

  // سما متدرّجة (للخلفية وانعكاس الزجاج)
  function skyTex(T, r) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#5f93c4'); gr.addColorStop(0.45, '#b9d6ec'); gr.addColorStop(0.52, '#e9eef0'); gr.addColorStop(0.56, '#8d969a'); gr.addColorStop(1, '#5b6266');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 14; i++) { const x = (i * 97) % 512, y = 30 + (i * 37) % 70; g.beginPath(); g.ellipse(x, y, 40 + (i % 4) * 12, 9 + (i % 3) * 3, 0, 0, Math.PI * 2); g.fill(); }
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    let env = t; try { const pm = new T.PMREMGenerator(r); env = pm.fromEquirectangular(t).texture; pm.dispose(); } catch (e) { /* ok */ }
    return { bg: t, env };
  }

  const TINTS = {
    clear: { ar: 'شفاف', c: 0xbfe0ee, op: 0.32, metal: 0.2 },
    blue: { ar: 'أزرق عاكس', c: 0x4f86b4, op: 0.7, metal: 0.65 },
    green: { ar: 'أخضر', c: 0x5fa59a, op: 0.62, metal: 0.5 },
    grey: { ar: 'رمادي', c: 0x5b666d, op: 0.7, metal: 0.55 },
    bronze: { ar: 'برونزي', c: 0x8a6a4a, op: 0.68, metal: 0.55 },
    silver: { ar: 'فضي عاكس', c: 0xb8c4cc, op: 0.78, metal: 0.85 },
  };

  function build(T, box, spec, MAT, ui) {
    ui = ui || {};
    box.innerHTML = '';
    const w = box.clientWidth || 800, h = box.clientHeight || 500;
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
    r.setPixelRatio(Math.min(2.5, Math.max(1.25, window.devicePixelRatio || 1))); r.setSize(w, h); r.setClearColor(0xeef2f5);
    if (r.outputEncoding !== undefined) r.outputEncoding = T.sRGBEncoding;
    box.appendChild(r.domElement);
    const scene = new T.Scene();
    const sky = skyTex(T, r);
    scene.add(new T.HemisphereLight(0xffffff, 0x8a9aa5, 0.8));
    const d1 = new T.DirectionalLight(0xffffff, 0.85); d1.position.set(6000, 9000, 9000); scene.add(d1);
    const d2 = new T.DirectionalLight(0xdfe9f2, 0.45); d2.position.set(-7000, 3000, -6000); scene.add(d2);
    const root = new T.Group(); scene.add(root);

    // ---------- مواد ----------
    const mats = {};
    const matOf = (k, o) => {
      const key = k + JSON.stringify(o || {}); if (mats[key]) return mats[key];
      const m = MAT[k] || MAT.al; o = o || {};
      const glass = !!m.glass || o.glass;
      const mt = new T.MeshStandardMaterial({ color: o.color != null ? o.color : m.color, metalness: o.metal != null ? o.metal : m.metal, roughness: o.rough != null ? o.rough : m.rough,
        transparent: glass, opacity: glass ? (o.op != null ? o.op : 0.34) : 1, side: T.DoubleSide, depthWrite: !glass, envMap: glass || k === 'al' || k === 'sc' ? sky.env : null, envMapIntensity: glass ? 1.1 : 0.55,
        polygonOffset: !glass, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      mats[key] = mt; return mt;
    };
    const lineMat = new T.LineBasicMaterial({ color: 0x26323a, transparent: true, opacity: 0.4 });

    // ---------- سجل القطع (للفكّ والاسم) ----------
    const EXP = []; let meshCount = 0;
    const tag = (o, name) => { o.traverse((x) => { if (x.isMesh) { x.userData.name = name; meshCount++; } }); return o; };
    const reg = (o, ex, tw) => { o.userData.base = o.position.clone(); o.userData.ex = ex || new T.Vector3(); o.userData.tw = tw || [0, 1]; EXP.push(o); return o; };
    const edges = (geo, parent) => { const l = new T.LineSegments(new T.EdgesGeometry(geo, 30), lineMat); parent.add(l); return l; };
    // إطار (4 جهات) من بروفايل: كل جهة قطعة لحالها بتنفكّ لبرّا
    function ring(parent, loops, W, H, matK, name, far, zEx, tw, o) {
      const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], out = [];
      for (let k = 0; k < 4; k++) {
        const geo = member(T, loops, W, H, k), g = new T.Group(), m = new T.Mesh(geo, matOf(matK, o)); g.add(m);
        if (matK === 'al') edges(geo, g);
        tag(g, name); parent.add(g); reg(g, new T.Vector3(DIRS[k][0] * far, DIRS[k][1] * far, zEx || 0), tw); out.push(g);
      }
      return out;
    }
    const boxM = (parent, sx, sy, sz, x, y, z, matK, name, ex, tw, o) => {
      const geo = new T.BoxGeometry(sx, sy, sz), g = new T.Group(), m = new T.Mesh(geo, matOf(matK, o)); g.add(m);
      if (matK === 'al' && Math.min(sx, sy, sz) > 6) edges(geo, g);
      g.position.set(x, y, z); tag(g, name); parent.add(g); if (ex !== false) reg(g, ex, tw); return g;
    };

    // ---------- أدوات بالعارض (فوق الرسم) ----------
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;left:8px;top:8px;right:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;z-index:3;pointer-events:none;direction:rtl;font:13px Tajawal,Arial,sans-serif';
    box.appendChild(bar);
    const chip = (txt, fn, title) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (title) b.title = title;
      b.style.cssText = 'pointer-events:auto;border:1px solid #c9d3d9;background:rgba(255,255,255,.92);border-radius:16px;padding:5px 11px;font:inherit;cursor:pointer;color:#17323f';
      b.onclick = (e) => { e.stopPropagation(); fn(b); }; bar.appendChild(b); return b; };
    const note = document.createElement('div');
    note.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:3;background:rgba(18,50,74,.82);color:#fff;border-radius:8px;padding:4px 9px;font:12.5px Tajawal,Arial,sans-serif;direction:rtl;pointer-events:none';
    box.appendChild(note);

    // ---------- الحالة العامة ----------
    let t = 0, goal = 0, mt = 0, mgoal = 0, cut = false, motionFn = null, moveLabel = ['🚪 افتح', '🚪 سكّر'];
    const kind = spec.kind;
    const info = { kind, view: 'product', floors: 0, bays: 0, tint: '' };
    r.localClippingEnabled = true;
    let clips = [];
    const setCut = (v) => { cut = v; r.clippingPlanes = v ? clips : []; if (cutBtn) cutBtn.textContent = v ? '🪟 بلا قصّ' : '✂️ قصّ المقطع'; };
    let cutBtn = null;

    // ================= منتجات النوافذ والأبواب =================
    const al = 'al';
    // بروفايل فريم/درفة: أنبوب ألمنيوم، ومع عازل حراري بيتقسم لقطعتين ألمنيوم وبينهن بولي أميد
    function profile(D, F, tb, wall) {
      wall = wall || 2.2;
      if (!tb) return [{ k: al, loops: tubeL(-D / 2, 0, D / 2, F, wall), n: '', ez: 0 }];
      const tw = Math.min(24, D * 0.28);
      return [
        { k: al, loops: tubeL(-D / 2, 0, -tw / 2, F, wall), n: ' — الجهة الخارجية', ez: -1 },
        { k: 'tb', loops: [R(-tw / 2, F * 0.18, tw / 2, F * 0.3)], n: ' — عازل حراري بولي أميد', ez: 0 },
        { k: 'tb', loops: [R(-tw / 2, F * 0.7, tw / 2, F * 0.82)], n: ' — عازل حراري بولي أميد', ez: 0 },
        { k: al, loops: tubeL(tw / 2, 0, D / 2, F, wall), n: ' — الجهة الداخلية', ez: 1 },
      ];
    }
    // فريم أو درفة كاملة (4 جهات × قطع البروفايل)
    function frameOf(parent, W, H, D, F, tb, name, far, zEx, tw) {
      profile(D, F, tb).forEach((p) => ring(parent, p.loops, W, H, p.k, name + p.n, far * (p.k === 'tb' ? 0.7 : 1), (zEx || 0) + p.ez * (tb ? 30 : 0), tw));
    }
    function glassOf(parent, W, H, gl, z, name, exZ, tw) {
      // زجاج مزدوج: لوحين + فاصل
      const gt = Math.max(5, Math.min(8, gl * 0.25)), g = new T.Group(); g.position.z = z; parent.add(g);
      const gm = matOf('gl', { op: 0.3 });
      if (gl >= 16) {
        [-1, 1].forEach((s) => { const m = new T.Mesh(new T.BoxGeometry(W, H, gt), gm); m.position.z = s * (gl / 2 - gt / 2); g.add(m); });
        const sp = new T.Group(); [[W, 10, 0, H / 2 - 5], [W, 10, 0, -H / 2 + 5], [10, H - 20, W / 2 - 5, 0], [10, H - 20, -W / 2 + 5, 0]].forEach(([a, b, x, y]) => { const m = new T.Mesh(new T.BoxGeometry(a, b, gl - 2 * gt), matOf('sp')); m.position.set(x, y, 0); sp.add(m); });
        g.add(sp);
      } else g.add(new T.Mesh(new T.BoxGeometry(W, H, gl), gm));
      tag(g, name || ('زجاج ' + (gl >= 16 ? 'مزدوج ' : '') + gl + ' ملم')); reg(g, new T.Vector3(0, 0, exZ || 0), tw); return g;
    }
    function gasketRing(parent, W, H, z, name, exZ, tw) {
      ring(parent, [R(z - 2, 0, z + 2, 6)], W, H, 'gk', name || 'غاسكيت EPDM', 25, exZ, tw);
    }
    const handle = (parent, x, y, z, name, exZ, rotZ) => {
      const g = new T.Group(); const m = matOf('sc', { color: 0xd7dde1, metal: 0.9, rough: 0.25 });
      const b = new T.Mesh(new T.BoxGeometry(26, 70, 14), m); g.add(b);
      const lv = new T.Mesh(new T.BoxGeometry(18, 130, 16), m); lv.position.set(0, -60, 18); g.add(lv);
      g.position.set(x, y, z); if (rotZ) g.rotation.z = rotZ; tag(g, name || 'مسكة'); parent.add(g); reg(g, new T.Vector3(0, 0, exZ || 120), [0, 0.45]); return g;
    };

    function buildSlide() {
      // سحّاب رأسي (غيلوتين): نفس السحّاب بس ملفوف 90° — الدرفة التحتانية بتطلع لفوق
      const vert = !!spec.vertical; if (vert) root.rotation.z = -Math.PI / 2;
      const W = vert ? (spec.H || 2600) : (spec.W || 2400), H = vert ? (spec.W || 1800) : (spec.H || 2200), D = spec.D || 110, n = spec.tracks || 2, F = 48, tb = !!spec.tb, gl = spec.gl || 24;
      const pitch = D / n, sd = Math.max(26, pitch - 10), SW = 62, ov = 50;
      const frame = new T.Group(); root.add(frame);
      frameOf(frame, W, H, D, F, tb, 'فريم السحّاب', 160, 0, [0.35, 1]);
      // سكك على العتبة والراس
      for (let i = 0; i < n; i++) { const z = -D / 2 + pitch * (i + 0.5);
        boxM(frame, W - 2 * F, 14, 4, 0, -H / 2 + F + 7, z, al, 'سكة المسار ' + (i + 1), new T.Vector3(0, -120, 0), [0.35, 1]);
        boxM(frame, W - 2 * F, 14, 4, 0, H / 2 - F - 7, z, al, 'دليل المسار ' + (i + 1), new T.Vector3(0, 120, 0), [0.35, 1]); }
      const ws = (W - 2 * F) / n + ov * (n - 1) / n, hs = H - 2 * F - 24, sashes = [];
      for (let i = 0; i < n; i++) {
        const z = -D / 2 + pitch * (i + 0.5), x0 = -W / 2 + F + ws / 2 + i * (ws - ov);
        const g = new T.Group(); g.position.set(x0, 0, z); root.add(g); g.userData.x0 = x0;
        const ex = (i - (n - 1) / 2) * 340 * (n === 1 ? 0 : 1) || (i ? 300 : -300);
        reg(g, new T.Vector3(0, 0, ex), [0.15, 0.8]);
        frameOf(g, ws, hs, sd, SW, tb, 'درفة ' + (i + 1), 70, 0, [0.45, 1]);
        glassOf(g, ws - 2 * SW + 30, hs - 2 * SW + 30, Math.min(gl, sd - 4), 0, null, (i < n / 2 ? -1 : 1) * 110, [0.45, 1]);
        [-1, 1].forEach((s) => gasketRing(g, ws - 2 * SW + 36, hs - 2 * SW + 36, s * (Math.min(gl, sd - 4) / 2 + 2), 'غاسكيت الزجاج', s * 55, [0.5, 1]));
        // عجلات
        [-1, 1].forEach((s) => { const wg = new T.Group(); const c = new T.Mesh(new T.CylinderGeometry(19, 19, 12, 24), matOf('rl')); c.rotation.x = Math.PI / 2; wg.add(c);
          wg.position.set(s * ws * 0.33, -hs / 2 - 6, 0); tag(wg, 'عجل نايلون'); g.add(wg); reg(wg, new T.Vector3(0, -110, 0), [0.4, 0.9]); });
        // مسكة على درفة الالتقاء
        const hx = i === 0 ? ws / 2 - SW / 2 : -ws / 2 + SW / 2;
        handle(g, hx, 0, (i < n / 2 ? -1 : 1) * (sd / 2 + 8), 'مسكة السحّاب', (i < n / 2 ? -1 : 1) * 140);
        sashes.push(g);
      }
      // الحركة: الدرف (من التانية) بتنسحب فوق الأولى
      const lift = spec.lift ? 6 : 0;
      motionFn = (k) => { const kl = lift ? ease(clamp01(k / 0.25)) : 0, ks = lift ? ease(clamp01((k - 0.25) / 0.75)) : ease(k);
        sashes.forEach((g, i) => { if (!i) return; const tx = sashes[0].userData.x0 + (n > 2 ? (i - 1) * 40 : 0); const px = g.userData.x0 + (tx - g.userData.x0) * ks;
          g.userData.base.x = px; g.userData.base.y = lift * kl; }); };
      clips = [vert ? new T.Plane(new T.Vector3(-1, 0, 0), -H * 0.08) : new T.Plane(new T.Vector3(0, -1, 0), -H * 0.08)];
      info.W = vert ? H : W; info.H = vert ? W : H; info.tracks = n;
      if (vert) moveLabel = ['⬆️ ارفع الدرفة', '⬇️ نزّل'];
      return { R: 0.5 * Math.hypot(W, H), tgt: new T.Vector3(0, 0, 0), dir: new T.Vector3(0.55, 0.32, 1) };
    }

    function buildCasement() {
      const W = spec.W || 1100, H = spec.H || 1500, D = spec.D || 60, F = spec.hidden ? 78 : 58, tb = !!spec.tb, gl = spec.gl || 24, SW = spec.hidden ? 56 : 74, SD = spec.hidden ? D - 6 : D + 8;
      const frame = new T.Group(); root.add(frame);
      frameOf(frame, W, H, D, F, tb, 'فريم المفصلي', 150, 0, [0.4, 1]);
      gasketRing(frame, W - 2 * F + 8, H - 2 * F + 8, D / 2 - 6, 'غاسكيت الفريم الأوسط', -40, [0.45, 1]);
      const sw = W - 2 * F + 24, sh = H - 2 * F + 24;
      const hinge = new T.Group(); hinge.position.set(-sw / 2, 0, spec.hidden ? D / 2 - 2 : D / 2 + 6); root.add(hinge); // الدفة المخفية: ورا الفريم ما بتبيّن من برّا
      const sash = new T.Group(); sash.position.set(sw / 2, 0, -SD / 2 + 4); hinge.add(sash);
      reg(hinge, new T.Vector3(0, 0, 320), [0.15, 0.75]);
      frameOf(sash, sw, sh, SD, SW, tb, 'الدفة', 70, 0, [0.45, 1]);
      glassOf(sash, sw - 2 * SW + 30, sh - 2 * SW + 30, Math.min(gl, SD - 22), -6, null, 170, [0.4, 1]);
      ring(sash, [R(SD / 2 - 20, SW - 2, SD / 2, SW + 16)], sw, sh, al, 'بيدة الزجاج (كبّاسة)', 55, 120, [0.2, 0.7]);
      [-1, 1].forEach((s) => gasketRing(sash, sw - 2 * SW + 34, sh - 2 * SW + 34, -6 + s * (Math.min(gl, SD - 22) / 2 + 2), 'غاسكيت الزجاج', s * 60, [0.45, 1]));
      // مفصلات
      [-1, 1].forEach((s) => { const c = new T.Mesh(new T.CylinderGeometry(9, 9, 90, 18), matOf('sc', { color: 0xc8ced2, metal: 0.9, rough: 0.25 }));
        const g = new T.Group(); g.add(c); g.position.set(-sw / 2 - 4, s * (sh / 2 - 180), D / 2 + 10); tag(g, 'مفصلة'); root.add(g); reg(g, new T.Vector3(-120, 0, 60), [0.05, 0.4]); });
      handle(sash, sw / 2 - SW / 2, 0, SD / 2 + 8, 'مسكة المفصلي', 150, 0);
      motionFn = (k) => { hinge.rotation.y = -ease(k) * Math.PI * 0.44; };
      moveLabel = ['🪟 افتح الدفة', '🪟 سكّر'];
      clips = [new T.Plane(new T.Vector3(0, -1, 0), -H * 0.1)];
      info.W = W; info.H = H;
      return { R: 0.5 * Math.hypot(W, H), tgt: new T.Vector3(0, 0, 0), dir: new T.Vector3(0.5, 0.3, 1) };
    }

    function buildFold() {
      const W = spec.W || 3200, H = spec.H || 2400, D = spec.D || 55, F = 50, nL = spec.leaves || 4, tb = !!spec.tb, gl = spec.gl || 24, SW = 70;
      const frame = new T.Group(); root.add(frame);
      frameOf(frame, W, H, D + 50, F, tb, 'فريم الطي (سكة علوية وسفلية)', 160, 0, [0.4, 1]);
      const lw = (W - 2 * F) / nL, lh = H - 2 * F - 10, leaves = [];
      for (let i = 0; i < nL; i++) {
        const pivot = new T.Group(); root.add(pivot); const leaf = new T.Group(); leaf.position.x = lw / 2; pivot.add(leaf);
        frameOf(leaf, lw - 4, lh, D, SW, tb, 'درفة طي ' + (i + 1), 60, 0, [0.45, 1]);
        glassOf(leaf, lw - 2 * SW + 26, lh - 2 * SW + 26, Math.min(gl, D - 8), 0, null, 120, [0.45, 1]);
        if (i < nL - 1) [-1, 0, 1].forEach((s) => { const c = new T.Mesh(new T.CylinderGeometry(8, 8, 80, 16), matOf('sc', { color: 0xc8ced2, metal: 0.9, rough: 0.25 }));
          const g = new T.Group(); g.add(c); g.position.set(lw / 2, s * (lh / 2 - 200), D / 2 + 9); tag(g, 'مفصلة بين الدرف'); leaf.add(g); reg(g, new T.Vector3(0, 0, 90), [0.1, 0.45]); });
        if (i === nL - 1) handle(leaf, lw / 2 - SW / 2, 0, D / 2 + 8, 'مسكة الطي', 140);
        reg(pivot, new T.Vector3(0, 0, (i - (nL - 1) / 2) * 140), [0.2, 0.8]);
        leaves.push(pivot);
      }
      // طي متعرّج: كل درفة بتلفّ عكس اللي قبلها، والكل بينضب عالشمال
      motionFn = (k) => { const a = ease(k) * Math.PI * 0.46; let x = -W / 2 + F, z = 0;
        leaves.forEach((p, i) => { const ang = (i % 2 ? 1 : -1) * a; p.userData.base.set(x, 0, z); p.rotation.y = ang;
          x += lw * Math.cos(a); z += (i % 2 ? -1 : 1) * lw * Math.sin(a); }); };
      motionFn(0);
      moveLabel = ['🪗 اطوي الأبواب', '🪗 سكّر'];
      clips = [new T.Plane(new T.Vector3(0, -1, 0), -H * 0.1)];
      info.W = W; info.H = H; info.leaves = nL;
      return { R: 0.5 * Math.hypot(W, H), tgt: new T.Vector3(0, 0, 0), dir: new T.Vector3(0.45, 0.3, 1) };
    }

    function buildPivot() {
      const W = spec.W || 1400, H = spec.H || 2700, D = spec.D || 60, F = 55, gl = spec.gl || 28, SW = 80, off = spec.off || 320;
      const frame = new T.Group(); root.add(frame);
      // فريم بلا عتبة ظاهرة (عتبة مستوية مع الأرضية)
      for (const [m, nm] of [[1, 'قائم الفريم'], [2, 'راس الفريم'], [3, 'قائم الفريم']]) {
        const geo = member(T, [tubeL(-D / 2, 0, D / 2, F, 2.4)[0], tubeL(-D / 2, 0, D / 2, F, 2.4)[1]], W, H, m), g = new T.Group(); g.add(new T.Mesh(geo, matOf(al))); edges(geo, g);
        tag(g, nm); frame.add(g); reg(g, new T.Vector3(m === 1 ? 160 : m === 3 ? -160 : 0, m === 2 ? 160 : 0, 0), [0.4, 1]); }
      boxM(frame, W + 600, 20, 900, 0, -H / 2 - 10, 0, 'sl', 'بلاطة الأرضية', false);
      boxM(frame, W - 2 * F, 8, D + 20, 0, -H / 2 + 4, 0, al, 'عتبة مستوية + مجرى تصريف', new T.Vector3(0, -90, 0), [0.4, 1]);
      const lw = W - 2 * F - 10, lh = H - F - 20;
      const piv = new T.Group(); piv.position.set(-W / 2 + F + off, 0, 0); root.add(piv);
      const leaf = new T.Group(); leaf.position.set(lw / 2 - off, -10, 0); piv.add(leaf);
      reg(piv, new T.Vector3(0, 0, 360), [0.15, 0.75]);
      frameOf(leaf, lw, lh, D, SW, false, 'درفة الباب المحوري', 70, 0, [0.45, 1]);
      glassOf(leaf, lw - 2 * SW + 30, lh - 2 * SW + 30, Math.min(gl, D - 10), 0, null, 160, [0.45, 1]);
      [-1, 1].forEach((s) => { const c = new T.Mesh(new T.CylinderGeometry(16, 16, 40, 20), matOf('sc', { color: 0xc8ced2, metal: 0.9, rough: 0.25 }));
        const g = new T.Group(); g.add(c); g.position.set(-W / 2 + F + off, s * (H / 2 - 30), 0); tag(g, s < 0 ? 'محور أرضي (Floor spring)' : 'محور علوي'); root.add(g); reg(g, new T.Vector3(0, s * 120, 0), [0.05, 0.4]); });
      // مسكة طويلة
      const hg = new T.Group(); const hb = new T.Mesh(new T.CylinderGeometry(16, 16, 1200, 20), matOf('sc', { color: 0x30363a, metal: 0.6, rough: 0.35 })); hg.add(hb);
      hg.position.set(lw / 2 - 160, 0, D / 2 + 60); tag(hg, 'مسكة طويلة'); leaf.add(hg); reg(hg, new T.Vector3(0, 0, 180), [0, 0.4]);
      motionFn = (k) => { piv.rotation.y = -ease(k) * Math.PI * 0.47; };
      moveLabel = ['🚪 لفّ الباب', '🚪 سكّر'];
      clips = [new T.Plane(new T.Vector3(0, -1, 0), -H * 0.1)];
      info.W = W; info.H = H;
      return { R: 0.5 * Math.hypot(W, H), tgt: new T.Vector3(0, 0, 0), dir: new T.Vector3(0.5, 0.25, 1) };
    }

    function buildFixed() {
      const W = spec.W || 1600, H = spec.H || 1400, D = spec.D || 70, F = 55, gl = spec.gl || 24;
      const frame = new T.Group(); root.add(frame);
      frameOf(frame, W, H, D, F, !!spec.tb, 'فريم ثابت', 150, 0, [0.45, 1]);
      glassOf(root, W - 2 * F + 30, H - 2 * F + 30, gl, 0, null, 220, [0.2, 0.8]);
      // غاسكيت جاف (TwinPro): خارجي وداخلي، بدل السيليكون
      [-1, 1].forEach((s) => ring(root, [R(s * (gl / 2) + (s < 0 ? -10 : 0), F - 6, s * (gl / 2) + (s < 0 ? 0 : 10), F + 8)], W, H, 'gk', s < 0 ? 'غاسكيت تزجيج جاف — خارجي' : 'غاسكيت تزجيج جاف — داخلي (إسفين)', 40, s * 120, [0, 0.45]));
      ring(root, [R(D / 2 - 18, F - 2, D / 2, F + 14)], W, H, al, 'كبّاسة الزجاج', 70, 180, [0, 0.5]);
      clips = [new T.Plane(new T.Vector3(0, -1, 0), -H * 0.1)];
      info.W = W; info.H = H;
      return { R: 0.5 * Math.hypot(W, H), tgt: new T.Vector3(0, 0, 0), dir: new T.Vector3(0.5, 0.3, 1) };
    }

    function buildBalustrade() {
      const L = spec.W || 3000, GH = 1100, n = 3, pw = L / n - 10;
      boxM(root, L + 800, 250, 1600, 0, -125, -500, 'sl', 'بلاطة البلكون', false);
      // قناة أرضية U
      const ch = new T.Group(); root.add(ch);
      const U = new T.Shape([[-40, 0], [40, 0], [40, 110], [34, 110], [34, 6], [-34, 6], [-34, 110], [-40, 110]].map(([x, y]) => new T.Vector2(x, y)));
      const ug = new T.ExtrudeGeometry(U, { depth: L, bevelEnabled: false }); ug.rotateY(Math.PI / 2); ug.translate(-L / 2, 0, 0);
      const um = new T.Group(); um.add(new T.Mesh(ug, matOf(al))); edges(ug, um); tag(um, 'قناة أرضية ألمنيوم'); ch.add(um); reg(um, new T.Vector3(0, -80, 0), [0.5, 1]);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + (i + 0.5) * (L / n);
        glassOf(root, pw, GH + 90, 21.5, 0, 'زجاج لامينيت مقسّى 10+10', 0, [0.3, 0.9]).position.set(x, GH / 2 + 25, 0);
        const g = EXP[EXP.length - 1]; g.userData.base = g.position.clone(); g.userData.ex = new T.Vector3(0, 520, 0);
        [-1, 1].forEach((s) => boxM(root, pw - 40, 70, 9, x, 70, s * 17, 'gk', 'إسفين تثبيت مطاطي', new T.Vector3(0, 260, s * 70), [0.15, 0.6]));
        boxM(root, 80, 8, 30, x - pw / 3, 10, 0, 'pb', 'قاعدة ضبط بلاستيك', new T.Vector3(0, 150, 0), [0.1, 0.5]);
        boxM(root, 80, 8, 30, x + pw / 3, 10, 0, 'pb', 'قاعدة ضبط بلاستيك', new T.Vector3(0, 150, 0), [0.1, 0.5]);
      }
      // درابزين علوي U
      boxM(root, L, 40, 44, 0, GH + 95, 0, al, 'كاب درابزين علوي', new T.Vector3(0, 780, 0), [0, 0.5]);
      clips = [new T.Plane(new T.Vector3(-1, 0, 0), L * 0.2)];
      info.W = L; info.H = GH;
      return { R: 0.5 * Math.hypot(L, GH * 1.6), tgt: new T.Vector3(0, GH / 2, 0), dir: new T.Vector3(0.6, 0.45, 1) };
    }

    function buildLouver() {
      const W = spec.W || 2000, H = spec.H || 1600, D = 120, F = 60, n = 12, bh = (H - 2 * F) / n;
      const frame = new T.Group(); root.add(frame);
      frameOf(frame, W, H, D, F, false, 'فريم اللوفر', 150, 0, [0.4, 1]);
      const sh = new T.Shape(); const bw = 150, bt = 14; // شفرة إيرفويل
      for (let i = 0; i <= 24; i++) { const a = Math.PI * 2 * i / 24; sh[i ? 'lineTo' : 'moveTo'](bw / 2 * Math.cos(a), bt / 2 * Math.sin(a) * (Math.cos(a) > 0 ? 1 : 1.4)); }
      const bg = new T.ExtrudeGeometry(sh, { depth: W - 2 * F, bevelEnabled: false, curveSegments: 6 }); bg.rotateY(Math.PI / 2); bg.translate(-(W - 2 * F) / 2, 0, 0);
      const blades = [];
      for (let i = 0; i < n; i++) { const g = new T.Group(); const m = new T.Mesh(bg, matOf(al)); g.add(m); g.position.set(0, -H / 2 + F + bh * (i + 0.5), 0); tag(g, 'شفرة لوفر إيرفويل'); root.add(g);
        reg(g, new T.Vector3(0, 0, (i - n / 2) * 30 + 180), [0.1 + 0.4 * i / n, 0.6 + 0.4 * i / n]); blades.push(g); }
      boxM(root, 30, H - 2 * F, 40, -W / 2 + F + 20, 0, D / 2 - 10, al, 'ذراع تحريك الشفرات', new T.Vector3(-150, 0, 120), [0, 0.4]);
      motionFn = (k) => { blades.forEach((b) => { b.rotation.x = -Math.PI * 0.5 + (Math.PI * 0.5 - 0.15) * ease(k) + 0.08; }); };
      motionFn(0);
      moveLabel = ['🌤 افتح الشفرات', '🌤 سكّر'];
      info.W = W; info.H = H;
      return { R: 0.5 * Math.hypot(W, H), tgt: new T.Vector3(0, 0, 0), dir: new T.Vector3(0.6, 0.35, 1) };
    }

    // ================= 🏢 الكرتن وول: مبنى كامل + تفصيلة =================
    const CWP = { floors: Math.max(1, Math.min(30, +spec.floors || 6)), bays: Math.max(2, Math.min(16, +spec.bays || 7)), side: Math.max(2, Math.min(12, +spec.side || 5)), tint: TINTS[spec.tint] ? spec.tint : 'blue', vents: spec.vents !== false && spec.vents !== 0 && spec.vents !== '0' };
    const VENTS = []; // شبابيك الفتح بالواجهة
    let cwGroup = null, detGroup = null, view = 'building';
    /* 🪟 شباك فتح بالكرتن وول (Top-hung / Awning vent) — حمدي: "إذا في فتح بالكرتن وول بيكون هيك، جيب تفاصيلها من عندك واعمل دراسة وابنيها":
       - مفصّل من فوق وبينفتح لبرّا من تحت (Top-hung outward)، بمقصّين احتكاك ستانلس (4-bar friction stays) عالجنبين،
         فتحة محدودة ~ 25–30° (حوالي 300 ملم من تحت) للأمان والهوا.
       - بينركّب بإطار تحويل (Adaptor) جوّا فتحة الكرتن وول، بغاسكيتين EPDM، وقفل متعدد النقاط بمسكة من جوّا تحت.
       - بالخلية: زجاج ثابت تحت (900 ملم ارتفاع الحماية)، فوقو الشباك، وفوقو زجاج ثابت لتحت البلاطة. */
    function vent(p, along, outN, y, bay, FH, gMat, mMat, MW, tint) {
      const ax = !!along.x, W = bay - MW - 30, y1 = y + 900, y2 = y + FH - 700, VH = y2 - y1 - 20;
      const cell = (y0, h, nm) => { const g = new T.Mesh(new T.BoxGeometry(ax ? bay - 20 : 24, h, ax ? 24 : bay - 20), gMat); g.position.copy(p).addScaledVector(outN, -4); g.position.y = y0 + h / 2; tag(g, nm); cwGroup.add(g); };
      cell(y + 10, 880, 'زجاج ثابت تحت الشباك (حماية 900 ملم) — ' + tint.ar); cell(y2 + 10, y + FH - y2 - 20, 'زجاج ثابت فوق الشباك — ' + tint.ar);
      [y1, y2].forEach((yy) => { const m = new T.Mesh(new T.BoxGeometry(ax ? bay - MW : 120, MW * 0.9, ax ? 120 : bay - MW), mMat); m.position.copy(p).addScaledVector(outN, -60); m.position.y = yy; tag(m, 'عارضة وسطية للشباك (Transom)'); cwGroup.add(m); });
      // الدرفة: محور من فوق عالواجهة
      const hinge = new T.Group(); hinge.position.copy(p).addScaledVector(outN, 14); hinge.position.y = y2 - 10; cwGroup.add(hinge);
      const sf = new T.Group(); hinge.add(sf);
      const fw = 62, fd = 60, put = (sx, sy, sz, x, yy, z) => { const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mMat); m.position.set(x, yy, z); sf.add(m); return m; };
      // إحداثيات محلية: u على طول الواجهة، v لتحت، n لبرّا
      const L = (u, v, n) => ax ? [u, v, n * outN.z] : [n * outN.x, v, -u];
      const S = (su, sv, sn) => ax ? [su, sv, sn] : [sn, sv, su];
      const bx = (su, sv, sn, u, v, n) => { const a = S(su, sv, sn), q = L(u, v, n); return put(a[0], a[1], a[2], q[0], q[1], q[2]); };
      bx(W, fw, fd, 0, -fw / 2, -fd / 2); bx(W, fw, fd, 0, -VH + fw / 2, -fd / 2); bx(fw, VH, fd, -W / 2 + fw / 2, -VH / 2, -fd / 2); bx(fw, VH, fd, W / 2 - fw / 2, -VH / 2, -fd / 2);
      const gl = new T.Mesh(new T.BoxGeometry(...S(W - 2 * fw + 20, VH - 2 * fw + 20, 24)), gMat); gl.position.set(...L(0, -VH / 2, -fd / 2)); sf.add(gl);
      const hd = new T.Mesh(new T.BoxGeometry(...S(120, 30, 40)), matOf('sc', { color: 0xc9cfd3, metal: 0.9, rough: 0.25 })); hd.position.set(...L(0, -VH + fw / 2, -fd - 25)); sf.add(hd);
      tag(sf, 'شباك فتح لبرّا (Top-hung) — قفل متعدد النقاط ومسكة من جوّا'); tag(hd, 'مسكة الشباك (قفل متعدد النقاط)');
      // مقصّين احتكاك (خط من الفريم للدرفة، بيتحدّث مع الفتح)
      const stays = [-1, 1].map((sd) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(9), 3));
        const l = new T.Line(g, new T.LineBasicMaterial({ color: 0x9aa4aa })); l.frustumCulled = false; cwGroup.add(l); return { l, sd }; });
      VENTS.push({ hinge, ax, outN, p, y2, VH, W, stays, fw });
    }
    function ventsMove(k) {
      const a = ease(k) * 28 * Math.PI / 180;
      VENTS.forEach((v) => {
        if (v.ax) v.hinge.rotation.x = -a * Math.sign(v.outN.z || 1); else v.hinge.rotation.z = a * Math.sign(v.outN.x || 1);
        v.stays.forEach(({ l, sd }) => { // من الفريم (ثلث الارتفاع) لنقطة عالدرفة
          const u = sd * (v.W / 2 - v.fw / 2), d0 = v.VH * 0.42, d1 = v.VH * 0.62;
          const base = (uu) => v.ax ? new T.Vector3(v.p.x + uu, 0, v.p.z) : new T.Vector3(v.p.x, 0, v.p.z - uu);
          const f = base(u).addScaledVector(v.outN, 14); f.y = v.y2 - d0;
          const s2 = base(u).addScaledVector(v.outN, 14 + Math.sin(a) * d1); s2.y = v.y2 - Math.cos(a) * d1;
          const mid = f.clone().lerp(s2, 0.5).addScaledVector(v.outN, Math.sin(a) * 40);
          const pa = l.geometry.attributes.position; [f, mid, s2].forEach((q, i) => pa.setXYZ(i, q.x, q.y, q.z)); pa.needsUpdate = true; l.visible = a > 0.01;
        });
      });
    }
    function buildCW() {
      const MW = spec.mw || 50, MD = (spec.md || 150) + (spec.ext || 0), type = spec.type || 'capped', bay = 1500, FH = 3300;
      const capV = type === 'capped', capH = type === 'capped' || type === 'ssg2';
      // ---- المبنى ----
      cwGroup = new T.Group(); root.add(cwGroup);
      const F = CWP.floors, B = CWP.bays, S = CWP.side, Wf = B * bay, Ws = S * bay, Ht = F * FH;
      const tint = TINTS[CWP.tint];
      const gMat = matOf('gl', { color: tint.c, op: tint.op, metal: tint.metal, rough: 0.06 });
      const mMat = matOf(al, { color: spec.frameColor || 0x3b4247, metal: 0.55, rough: 0.35 });
      // أرض ورصيف
      const ground = new T.Mesh(new T.PlaneGeometry(Wf * 6 + 60000, Ws * 6 + 60000), new T.MeshStandardMaterial({ color: 0x6f7d62, roughness: 1 }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(Wf / 2, -2, -Ws / 2); tag(ground, 'الأرض'); cwGroup.add(ground);
      const pave = new T.Mesh(new T.BoxGeometry(Wf + 7000, 150, Ws + 7000), new T.MeshStandardMaterial({ color: 0xa9a59c, roughness: 0.95 }));
      pave.position.set(Wf / 2, 70, -Ws / 2); tag(pave, 'رصيف'); cwGroup.add(pave);
      const y0 = 150;
      // بلاطات الطوابق (بتبيّن ورا الزجاج) + سقف وحاجز
      for (let f = 0; f <= F; f++) {
        const s = new T.Mesh(new T.BoxGeometry(Wf - 400, f === F ? 400 : 260, Ws - 400), new T.MeshStandardMaterial({ color: f === F ? 0xb9bdc0 : 0x8e9499, roughness: 0.9 }));
        s.position.set(Wf / 2, y0 + f * FH - (f === F ? 0 : 130), -Ws / 2); tag(s, f === F ? 'سطح المبنى' : 'بلاطة طابق'); cwGroup.add(s);
      }
      const core = new T.Mesh(new T.BoxGeometry(Wf * 0.35, Ht, Ws * 0.35), new T.MeshStandardMaterial({ color: 0x6f767b, roughness: 0.9 })); core.position.set(Wf * 0.6, y0 + Ht / 2, -Ws * 0.55); cwGroup.add(core);
      const parapet = new T.Mesh(new T.BoxGeometry(Wf + 120, 900, 120), mMat); parapet.position.set(Wf / 2, y0 + Ht + 450, 60); tag(parapet, 'حاجز السطح ألمنيوم'); cwGroup.add(parapet);
      const parapet2 = new T.Mesh(new T.BoxGeometry(120, 900, Ws + 120), mMat); parapet2.position.set(Wf + 60, y0 + Ht + 450, -Ws / 2); tag(parapet2, 'حاجز السطح ألمنيوم'); cwGroup.add(parapet2);
      // واجهة: zDir = الاتجاه لبرّا. الواجهة الأمامية على z=0 (x من 0 لـ Wf)، والجانبية على x=Wf (z من 0 لـ -Ws)
      const face = (nB, origin, along, outN, label) => {
        const len = nB * bay;
        for (let b = 0; b <= nB; b++) { // أعمدة
          const p = origin.clone().addScaledVector(along, b * bay);
          const m = new T.Mesh(new T.BoxGeometry(along.x ? MW : MD, Ht, along.x ? MD : MW), mMat);
          m.position.copy(p).addScaledVector(outN, -MD / 2 - 14); m.position.y = y0 + Ht / 2; tag(m, 'عمود كرتن وول (Mullion) ' + MW + ' × ' + MD); cwGroup.add(m);
          if (capV) { const c = new T.Mesh(new T.BoxGeometry(along.x ? MW : 22, Ht, along.x ? 22 : MW), mMat); c.position.copy(p).addScaledVector(outN, 11); c.position.y = y0 + Ht / 2; tag(c, 'غطاء عمودي (Cap)'); cwGroup.add(c); }
          else { const j = new T.Mesh(new T.BoxGeometry(along.x ? 18 : 6, Ht, along.x ? 6 : 18), matOf('si')); j.position.copy(p).addScaledVector(outN, 3); j.position.y = y0 + Ht / 2; tag(j, 'فاصل سيليكون إنشائي'); cwGroup.add(j); }
        }
        for (let f = 0; f <= F; f++) for (let b = 0; b < nB; b++) { // عوارض + زجاج
          const p = origin.clone().addScaledVector(along, (b + 0.5) * bay); const y = y0 + f * FH;
          const m = new T.Mesh(new T.BoxGeometry(along.x ? bay - MW : MD * 0.8, MW, along.x ? MD * 0.8 : bay - MW), mMat); m.position.copy(p).addScaledVector(outN, -MD * 0.4 - 14); m.position.y = y; tag(m, 'عارضة كرتن وول (Transom)'); cwGroup.add(m);
          if (capH) { const c = new T.Mesh(new T.BoxGeometry(along.x ? bay : 22, MW, along.x ? 22 : bay), mMat); c.position.copy(p).addScaledVector(outN, 11); c.position.y = y; tag(c, 'غطاء أفقي (Cap)'); cwGroup.add(c); }
          if (f < F && CWP.vents && f > 0 && b % 2 === 1) vent(p, along, outN, y, bay, FH, gMat, mMat, MW, tint);
          else if (f < F) { const g = new T.Mesh(new T.BoxGeometry(along.x ? bay - 20 : 24, FH - 20, along.x ? 24 : bay - 20), gMat); g.position.copy(p).addScaledVector(outN, -4); g.position.y = y + FH / 2; tag(g, 'زجاج مزدوج — ' + tint.ar); cwGroup.add(g); }
        }
        void len; void label;
      };
      face(B, new T.Vector3(0, 0, 0), new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1), 'front');
      face(S, new T.Vector3(Wf, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0), 'side');
      // مدخل: باب زجاج بالطابق الأرضي + مظلة
      const canopy = new T.Mesh(new T.BoxGeometry(bay * 2.2, 160, 2000), mMat); canopy.position.set(bay * 1.5 + bay / 2, y0 + 3200, 1000); tag(canopy, 'مظلة المدخل'); cwGroup.add(canopy);
      // أشخاص وشجر للمقياس
      const person = (x, z, c) => { const g = new T.Group(); const b = new T.Mesh(new T.CylinderGeometry(180, 210, 1100, 12), new T.MeshStandardMaterial({ color: c, roughness: 0.8 })); b.position.y = 700; g.add(b);
        const hd = new T.Mesh(new T.SphereGeometry(120, 14, 10), new T.MeshStandardMaterial({ color: 0xd2a77d, roughness: 0.8 })); hd.position.y = 1400; g.add(hd);
        const lg = new T.Mesh(new T.CylinderGeometry(130, 120, 600, 10), new T.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.8 })); lg.position.y = 300; g.add(lg);
        g.position.set(x, 150, z); tag(g, 'شخص (للمقياس 1.75 م)'); cwGroup.add(g); };
      person(bay * 2, 2500, 0x2f5d8a); person(bay * 2 + 700, 2900, 0x9b3d3d); person(Wf + 2600, -Ws * 0.3, 0x4a7a4a);
      const tree = (x, z) => { const g = new T.Group(); const tr = new T.Mesh(new T.CylinderGeometry(110, 150, 2400, 10), new T.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 })); tr.position.y = 1200; g.add(tr);
        const cr = new T.Mesh(new T.SphereGeometry(1500, 16, 12), new T.MeshStandardMaterial({ color: 0x5d8a4b, roughness: 0.9 })); cr.position.y = 3300; cr.scale.y = 1.15; g.add(cr); g.position.set(x, 150, z); tag(g, 'شجرة'); cwGroup.add(g); };
      tree(-3200, 3000); tree(Wf + 4000, 3200); tree(Wf * 0.7, 5200);
      info.floors = F; info.bays = B; info.side = S; info.tint = CWP.tint; info.H = Ht; info.W = Wf; info.vents = VENTS.length;
      if (VENTS.length) { motionFn = (k) => ventsMove(k); moveLabel = ['🪟 افتح الشبابيك', '🪟 سكّر الشبابيك']; }
      // ---- التفصيلة (زاوية 2 × 2 من الواجهة بقطع حقيقية، بتنفكّ) ----
      detGroup = new T.Group(); root.add(detGroup); detGroup.visible = false;
      buildCWDetail(detGroup, MW, MD, type, bay, FH);
      return { building: true, Wf, Ws, Ht: Ht + y0 };
    }
    function buildCWDetail(G, MW, MD, type, bay, FH) {
      const capV = type === 'capped', capH = type === 'capped' || type === 'ssg2', gl = 28, tint = TINTS[CWP.tint];
      const bw = 1100, bh = 1300; // مقاس مصغّر لخلية التفصيلة
      const gMat = { color: tint.c, op: Math.min(0.55, tint.op), metal: tint.metal };
      const prof = (len, vertical, name, ex, tw) => { // عمود/عارضة: أنبوب مع شفة غاسكيت
        const sh = new T.Shape([[-MW / 2, 0], [MW / 2, 0], [MW / 2, -MD], [-MW / 2, -MD]].map(([a, b]) => new T.Vector2(a, b)));
        sh.holes.push(new T.Path([[-MW / 2 + 3, -6], [MW / 2 - 3, -6], [MW / 2 - 3, -MD + 3], [-MW / 2 + 3, -MD + 3]].map(([a, b]) => new T.Vector2(a, b))));
        const geo = new T.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); geo.translate(0, 0, -len / 2);
        if (vertical) geo.rotateX(Math.PI / 2); else geo.rotateY(Math.PI / 2);
        const g = new T.Group(); g.add(new T.Mesh(geo, matOf(al, { color: spec.frameColor || 0x8f989f }))); edges(geo, g); tag(g, name); G.add(g); return reg(g, ex, tw);
      };
      const lines = [-bw, 0, bw], rows = [-bh, 0, bh];
      // الأعمدة والعوارض (ثابتة — هي الهيكل)
      lines.forEach((x) => { const g = prof(bh * 2 + 120, true, 'عمود كرتن وول ' + MW + ' × ' + MD + ' (Mullion)', new T.Vector3(0, 0, -260), [0.75, 1]); g.position.set(x, 0, -gl - 12); g.userData.base = g.position.clone(); });
      rows.forEach((y) => { [-0.5, 0.5].forEach((c) => { const g = prof(bw - MW, false, 'عارضة كرتن وول (Transom)', new T.Vector3(0, 0, -200), [0.7, 1]); g.position.set(c * bw, y, -gl - 12); g.userData.base = g.position.clone(); }); });
      // ستاندات تثبيت بالبلاطة
      lines.forEach((x) => boxM(G, MW + 40, 200, 160, x, rows[0] + 60, -gl - 12 - MD - 80, 'sc', 'زاوية تثبيت (Bracket) بالبلاطة', new T.Vector3(0, 0, -380), [0.8, 1]));
      // غاسكيت داخلي على الأعمدة والعوارض
      lines.forEach((x) => boxM(G, MW - 14, bh * 2, 8, x, 0, -gl - 8, 'gk', 'غاسكيت داخلي', new T.Vector3(0, 0, -120), [0.6, 0.95]));
      rows.forEach((y) => boxM(G, bw * 2, MW - 14, 8, 0, y, -gl - 8, 'gk', 'غاسكيت داخلي', new T.Vector3(0, 0, -120), [0.6, 0.95]));
      // الزجاج (4 خلايا)
      [-0.5, 0.5].forEach((cx) => [-0.5, 0.5].forEach((cy) => {
        const gg = new T.Group(); gg.position.set(cx * bw, cy * bh, -gl / 2 - 4); G.add(gg);
        [-1, 1].forEach((s) => { const m = new T.Mesh(new T.BoxGeometry(bw - 24, bh - 24, 8), matOf('gl', gMat)); m.position.z = s * (gl / 2 - 4); gg.add(m); });
        const sp = new T.Mesh(new T.BoxGeometry(bw - 24, bh - 24, gl - 16), matOf('sp', { op: 1 })); sp.scale.set(1, 1, 1); sp.visible = false; gg.add(sp);
        if (!capV || !capH) { // SSG: سيليكون إنشائي ورا الزجاج
          const ss = new T.Mesh(new T.BoxGeometry(bw - 30, bh - 30, 6), matOf('ss')); ss.position.z = -gl / 2 - 3; ss.scale.set(1, 1, 1); ss.material = matOf('ss'); gg.add(ss); ss.visible = false; }
        tag(gg, 'زجاج مزدوج ' + gl + ' ملم — ' + tint.ar); reg(gg, new T.Vector3(cx * 260, cy * 220, 520), [0.35, 0.8]);
      }));
      // من برّا: غاسكيت خارجي + كابس ضغط + براغي + غطاء
      const outer = (vertical, pos, len) => {
        const sz = vertical ? [MW - 6, len, 8] : [len, MW - 6, 8];
        const has = vertical ? capV : capH;
        if (!has) { // فاصل سيليكون بالأماكن بلا غطاء
          const j = boxM(G, vertical ? 18 : len, vertical ? len : 18, 14, vertical ? pos : 0, vertical ? 0 : pos, 2, 'si', 'فاصل سيليكون جوّا (Weather seal)', new T.Vector3(0, 0, 420), [0, 0.28]); return j; }
        boxM(G, sz[0], sz[1], sz[2], vertical ? pos : 0, vertical ? 0 : pos, 4, 'gk', 'غاسكيت خارجي', new T.Vector3(0, 0, 640), [0.2, 0.6]);
        boxM(G, vertical ? MW : len, vertical ? len : MW, 8, vertical ? pos : 0, vertical ? 0 : pos, 12, al, 'كابس ضغط (Pressure plate)', new T.Vector3(0, 0, 760), [0.15, 0.55]);
        const n = Math.max(2, Math.round(len / 250));
        for (let i = 0; i < n; i++) { const u = -len / 2 + (i + 0.5) * len / n; const sg = new T.Group(); const sc = new T.Mesh(new T.CylinderGeometry(3, 3, 60, 10), matOf('sc')); sc.rotation.x = Math.PI / 2; sg.add(sc);
          const hd = new T.Mesh(new T.CylinderGeometry(7, 7, 4, 14), matOf('sc')); hd.rotation.x = Math.PI / 2; hd.position.z = 30; sg.add(hd);
          sg.position.set(vertical ? pos : u, vertical ? u : pos, -6); tag(sg, 'برغي ستانلس'); G.add(sg); reg(sg, new T.Vector3(0, 0, 900), [0.1, 0.45]); }
        boxM(G, vertical ? MW : len, vertical ? len : MW, 22, vertical ? pos : 0, vertical ? 0 : pos, 29, al, vertical ? 'غطاء عمودي (Cap)' : 'غطاء أفقي (Cap)', new T.Vector3(0, 0, 1050), [0, 0.35], { color: spec.frameColor || 0x8f989f });
      };
      lines.forEach((x) => outer(true, x, bh * 2));
      rows.forEach((y) => outer(false, y, bw * 2));
    }
    function setCWView(v) {
      view = v; info.view = v;
      if (cwGroup) cwGroup.visible = v === 'building'; if (detGroup) detGroup.visible = v === 'detail';
      scene.background = v === 'building' ? sky.bg : null; r.setClearColor(0xeef2f5);
      if (v === 'building') { const Wf = CWP.bays * 1500, Ws = CWP.side * 1500, Ht = CWP.floors * 3300;
        const tgt = new T.Vector3(Wf * 0.55, Ht * 0.45, -Ws * 0.25), Rr = 0.5 * Math.hypot(Wf, Ht, Ws) * (w < h ? 2.0 : 1.25);
        aim(tgt, new T.Vector3(0.55, 0.22, 1), Rr); ctl.autoRotate = true; ctl.maxPolarAngle = Math.PI * 0.495;
        note.textContent = '🏢 ' + CWP.floors + ' طوابق · واجهة ' + CWP.bays + ' فتحات × ' + CWP.side + ' · زجاج ' + TINTS[CWP.tint].ar + ' — اسحب لتدوّر حوالين المبنى';
      } else { aim(new T.Vector3(0, 0, 0), new T.Vector3(0.75, 0.32, 1), 1900 * (w < h ? 1.9 : 1.15)); ctl.autoRotate = false; ctl.maxPolarAngle = Math.PI;
        note.textContent = '🔍 تفصيلة من الواجهة: اكبس «💥 فكّ القطع» لتشوف كيف بتتركّب'; }
      if (detBtn) detBtn.textContent = v === 'building' ? '🔍 تفصيلة التركيب (المقطع الحقيقي)' : '🏢 رجوع للمبنى';
    }
    let detBtn = null;

    // ---------- بناء حسب النوع ----------
    let fit;
    const kinds = { slide: buildSlide, casement: buildCasement, fold: buildFold, pivot: buildPivot, fixed: buildFixed, balustrade: buildBalustrade, louver: buildLouver, cw: buildCW };
    fit = (kinds[kind] || buildFixed)();

    // ---------- كاميرا ----------
    const cam = new T.PerspectiveCamera(35, w / h, 5, 4e6);
    const ctl = new T.OrbitControls(cam, r.domElement); ctl.enableDamping = true; ctl.autoRotateSpeed = 0.7;
    ['pointerdown', 'wheel', 'touchstart'].forEach((ev) => r.domElement.addEventListener(ev, () => { ctl.autoRotate = false; }, { passive: true }));
    function aim(tgt, dir, Rr) { const d = Rr / Math.sin(35 * Math.PI / 360); ctl.target.copy(tgt); cam.position.copy(tgt).addScaledVector(dir.clone().normalize(), d); cam.near = Math.max(1, d / 500); cam.far = d * 60; cam.updateProjectionMatrix(); ctl.update(); }
    if (kind === 'cw') setCWView('building');
    else { aim(fit.tgt, fit.dir, fit.R * (w < h ? 1.7 : 1.08)); scene.background = null; note.textContent = '🪟 بالحجم الكامل ' + (info.W ? Math.round(info.W) + ' × ' + Math.round(info.H) + ' ملم' : '') + ' — اسحب لتدوّر، واكبس على أي قطعة لتعرف اسمها'; }
    const home = cam.position.clone(), homeT = ctl.target.clone();

    // ---------- أزرار خاصة ----------
    if (kind === 'cw') {
      // 🔍 2026-12-24 (حمدي: "الكرتن وول اللي كان قبل كان فيه تفاصيل أكتر وكان جدا واضح"): التفصيلة = مجسّم المقطع الحقيقي الأصلي
      detBtn = chip('🔍 تفصيلة التركيب (المقطع الحقيقي)', () => { if (ui.section) ui.section(false); else setCWView(view === 'building' ? 'detail' : 'building'); });
      const rebuild = () => { const o = Object.assign({}, spec, { floors: CWP.floors, bays: CWP.bays, side: CWP.side, tint: CWP.tint, vents: CWP.vents }); if (ui.rebuild) ui.rebuild(o); };
      chip('➖ طابق', () => { if (CWP.floors > 1) { CWP.floors--; rebuild(); } }, 'نقّص طابق');
      chip('➕ طابق', () => { if (CWP.floors < 30) { CWP.floors++; rebuild(); } }, 'زيد طابق');
      chip(CWP.vents ? '🪟 بلا شبابيك فتح' : '🪟 مع شبابيك فتح', () => { CWP.vents = !CWP.vents; rebuild(); }, 'شبابيك فتح لبرّا (Top-hung) بالواجهة');
      chip('↔️ أعرض', () => { if (CWP.bays < 16) { CWP.bays++; rebuild(); } }, 'زيد فتحة عرض الواجهة');
      chip('↔️ أضيق', () => { if (CWP.bays > 2) { CWP.bays--; rebuild(); } }, 'نقّص فتحة');
      Object.keys(TINTS).forEach((k) => { const b = chip(' ', () => { CWP.tint = k; rebuild(); }, 'زجاج ' + TINTS[k].ar);
        b.style.width = '26px'; b.style.height = '26px'; b.style.padding = '0'; b.style.background = '#' + TINTS[k].c.toString(16).padStart(6, '0'); if (k === CWP.tint) b.style.outline = '3px solid #00838f'; });
    } else {
      cutBtn = chip('✂️ قصّ المقطع', () => setCut(!cut), 'بيقصّ المنتج ليبيّن مقطع البروفايلات');
    }

    // ---------- الكبس = اسم القطعة ----------
    const ray = new T.Raycaster(), mv = new T.Vector2(); let downAt = null, sel = null;
    r.domElement.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('pointerup', (e) => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
      const rc = r.domElement.getBoundingClientRect(); mv.set((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1); ray.setFromCamera(mv, cam);
      const hits = ray.intersectObjects(root.children, true).filter((x) => x.object.isMesh && x.object.visible && isVis(x.object) && x.object.userData.name);
      const hit = hits.find((x) => !x.object.material.transparent) || hits[0];
      if (sel) { sel.material.emissive && sel.material.emissive.setHex(0); sel = null; }
      if (hit) { sel = hit.object; sel.material = sel.material.clone(); sel.material.emissive.setHex(0x2a5d7a); if (ui.info) ui.info('🔎 ' + sel.userData.name); }
      else if (ui.info) ui.info('');
    });
    const isVis = (o) => { while (o) { if (!o.visible) return false; o = o.parent; } return true; };

    // ---------- الفكّ والحركة ----------
    const exC = new T.Vector3(); { let n = 0; EXP.forEach((o) => { if (!isVis(o) && kind !== 'cw') return; exC.add(o.userData.ex); n++; }); if (n) exC.divideScalar(n * 2); }
    function apply() {
      EXP.forEach((o) => { const tw = o.userData.tw || [0, 1], k = ease(clamp01((t - tw[0]) / Math.max(0.01, tw[1] - tw[0]))); o.position.copy(o.userData.base).addScaledVector(o.userData.ex, k); });
      if (ui.labels) ui.labels(goal ? '🧩 جمّع' : '💥 فكّ القطع', mgoal ? moveLabel[1] : moveLabel[0], !!motionFn);
    }
    const loop = () => {
      api.raf = requestAnimationFrame(loop);
      if (t !== goal) { const t0 = t; t += Math.sign(goal - t) * 0.016; if (Math.abs(goal - t) < 0.018) t = goal;
        const zf = (1 + 0.5 * ease(t)) / (1 + 0.5 * ease(t0)); cam.position.sub(ctl.target).multiplyScalar(zf).add(ctl.target); apply(); }
      if (mt !== mgoal && motionFn) { mt += Math.sign(mgoal - mt) * 0.02; if (Math.abs(mgoal - mt) < 0.022) mt = mgoal; motionFn(mt); apply(); }
      ctl.update(); r.render(scene, cam);
    };
    const api = {
      r, cam, ctl, home, homeT, scene, raf: 0, full: true,
      explode(v) { if (kind === 'cw' && view === 'building' && ui.section) { ui.section(true); return; } if (kind === 'cw' && view === 'building') setCWView('detail'); goal = v == null ? (goal ? 0 : 1) : (v ? 1 : 0); ctl.autoRotate = false; if (goal && cut) setCut(false); },
      move(v) { if (!motionFn) return; mgoal = v == null ? (mgoal ? 0 : 1) : (v ? 1 : 0); ctl.autoRotate = false; },
      reset() { cam.position.copy(home); ctl.target.copy(homeT); ctl.update(); },
      dispose() { cancelAnimationFrame(api.raf); try { r.dispose(); } catch (e) { /* ok */ } },
      setView: setCWView,
    };
    if (motionFn) motionFn(0);
    apply(); loop();
    window.__v3 = { full: true, kind, meshes: meshCount, parts: EXP.length, cat: true, cam, ctl,
      state: () => ({ t, goal, mt, mgoal, cut, view, floors: CWP.floors, bays: CWP.bays, side: CWP.side, tint: CWP.tint, vents: CWP.vents ? VENTS.length : 0, exn: EXP.length }),
      info: () => Object.assign({}, info, { view }), setView: setCWView, setCut,
      pick: (name) => { let f = null; root.traverse((o) => { if (!f && o.isMesh && isVis(o) && o.userData.name && o.userData.name.indexOf(name) > -1) f = o; }); return f ? f.userData.name : null; },
      moved: () => { const p = []; EXP.forEach((o) => { if (o.position.distanceTo(o.userData.base) > 1) p.push(o); }); return p.length; } };
    return api;
  }
  window.TCFULL = { build, TINTS };
})();
