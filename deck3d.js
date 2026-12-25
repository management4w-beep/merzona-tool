/* =====================================================================================
   🪵 ميرزونا - الأرضية الخارجية (Outdoor Floor ~2.5 cm / WPC Decking) - 2026-12-13
   طلب حمدي: "نزلت بند جديد اسمو Outdoor Floor ~2.5 cm بدي لما يكون في ارضية وادخل للثري دي يكون موجود رسم ثري دي
   كمان للارضية... اللوح الواحد سماكته 2.5 سم و عرضه 13.5 سم بطول 5 متر... توزع الارضية بالطريقة اللي بتشوفها
   مناسبة... كل قطعة بخيارات متعددة من الاطوال... زر لما اكبسو تتفكك الارضية واقدر شوف مقطع القطعة... ملاقط حديد
   مع برغي... زر اسمو تفكيك وتجميع يتجمع قطعة قطعة لجمالية المشهد"
   - مقطع اللوح متل الفيديو: صفيحة فوق (عليها خطوط/حزوز) و3 أرجل تحت شكلها I (رجل + قدم)، والحزّ الجانبي بين
     الصفيحة والقدم هو مكان الملقط.
   - التركيب (متل تعليمات مصنّعي الـWPC): جسور (Joists) ألمنيوم 40×30 كل ≤35 سم عمودية عالألواح، ملقط ستانلس
     بين كل لوحين فوق كل جسر وبرغي واحد نازل عالجسر، ملقط بداية/نهاية عالأطراف، ووصلة اللوحين (طرف بطرف) دايماً
     فوق جسر مزدوج.
   - التوزيع: الألواح ماشية مع الضلع الأطول (أو حسب الاختيار)، وإذا الطول أكتر من 5 م بتتقص قطع بأطوال مختلفة
     ووصلاتها متداخلة (مش عخط واحد) وكل وصلة فوق جسر، وما في قطعة أقصر من 40 سم.
   كل الأطوال بالملم بالحساب، وبالمتر بالثري دي.
   ===================================================================================== */
(function (root) {
  'use strict';

  const DEF = { boardW: 135, boardT: 25, maxLen: 5000, gap: 5, endGap: 4, joistSp: 350, joistW: 40, joistH: 30, inset: 25, minPiece: 400, kerf: 3, joistBar: 6000 };
  // 2026-12-13: ألوان عينات حمدي (الصورة - مصحّحة اللون): 3 بحزوز ناعمة و2 بعروق خشب محفورة
  const COLORS = {
    teak:     { ar: 'تيك فاتح', en: 'Light teak', hex: 0xa8876f, img: 'deck-color-teak.jpg' },
    walnut:   { ar: 'جوزي بعروق خشب', en: 'Walnut wood-grain', hex: 0x75604f, emboss: true, img: 'deck-color-walnut.jpg' },
    charcoal: { ar: 'فحمي بعروق خشب', en: 'Charcoal wood-grain', hex: 0x45454a, emboss: true, img: 'deck-color-charcoal.jpg' },
    grey:     { ar: 'رمادي', en: 'Grey', hex: 0x6e6560, img: 'deck-color-grey.jpg' },
    coffee:   { ar: 'بني قهوة غامق', en: 'Dark coffee', hex: 0x4d4340, img: 'deck-color-coffee.jpg' },
  };
  const PATTERNS = { stagger: 'متداخل (3 أطوال)', half: 'نصف بنصف', straight: 'وصلات على خط واحد' };
  const DIRS = { auto: 'مع الضلع الأطول', len: 'مع الطول', wid: 'مع العرض' };

  /* ---------- مقطع اللوح (ملم) - x عرض اللوح 0..135، y الارتفاع 0..25 (تحت = 0) ---------- */
  // 2026-12-13: من عينة حمدي (الفيديو): 4 أرجل I تحت، الأرجل الطرفية داخلة شوي فالصفيحة طالعة عنها (هاد الحزّ الجانبي للملقط)،
  // وفوق 8 حزوز ناعمة بالطول
  const LEG = { foot: 6, plate: 9, webHalf: 3.5, footHalf: 10, centers: [14, 49, 86, 121] };
  const GROOVES = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => DEF.boardW * k / 9);
  function profilePts(o) {
    const W = (o && o.boardW) || DEF.boardW, T = (o && o.boardT) || DEF.boardT, k = W / DEF.boardW;
    const f = LEG.foot, pb = T - LEG.plate, wh = LEG.webHalf, fh = LEG.footHalf;
    const P = []; const p = (x, y) => P.push([x, y]);
    p(0, T); p(0, pb);
    LEG.centers.map((c) => c * k).forEach((c) => { p(c - wh, pb); p(c - wh, f); p(c - fh, f); p(c - fh, 0); p(c + fh, 0); p(c + fh, f); p(c + wh, f); p(c + wh, pb); });
    p(W, pb); p(W, T);
    GROOVES.slice().reverse().forEach((g) => { const gx = g * k; p(gx + 1, T); p(gx + 0.6, T - 1.2); p(gx - 0.6, T - 1.2); p(gx - 1, T); });
    return P;
  }

  /* ---------- هندسة المضلع ---------- */
  // تقاطعات الخط v=c مع المضلع (نقاط {u,v}) ← مجالات [a,b] على u
  function cut(poly, c, along) {
    const xs = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const av = along === 'u' ? a.v : a.u, bv = along === 'u' ? b.v : b.u, au = along === 'u' ? a.u : a.v, bu = along === 'u' ? b.u : b.v;
      if ((av <= c && bv > c) || (bv <= c && av > c)) xs.push(au + (c - av) * (bu - au) / (bv - av));
    }
    xs.sort((x, y) => x - y);
    const out = []; for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1) out.push([xs[i], xs[i + 1]]);
    return out;
  }
  function inter(A, B) {
    const out = [];
    A.forEach(([a0, a1]) => B.forEach(([b0, b1]) => { const s = Math.max(a0, b0), e = Math.min(a1, b1); if (e - s > 1) out.push([s, e]); }));
    return out.sort((x, y) => x[0] - y[0]);
  }
  const inAny = (iv, x, pad) => iv.some(([a, b]) => x >= a - (pad || 0) && x <= b + (pad || 0));

  /* ---------- التوزيع ----------
     inp: { L, W } (مستطيل بالملم) أو { poly: [{x,y}] بالملم }، opts: { dir, pattern }
     النتيجة بإحداثيات محلية: u مع الألواح، v بعرض الصفوف. swap = الألواح ماشية مع y الأصلي. */
  function layout(inp, opts) {
    opts = Object.assign({}, DEF, opts || {});
    let src = inp.poly && inp.poly.length >= 3 ? inp.poly.map((p) => ({ x: +p.x, y: +p.y })) : [{ x: 0, y: 0 }, { x: +inp.L || 0, y: 0 }, { x: +inp.L || 0, y: +inp.W || 0 }, { x: 0, y: +inp.W || 0 }];
    const bx = { x0: Math.min(...src.map((p) => p.x)), x1: Math.max(...src.map((p) => p.x)), y0: Math.min(...src.map((p) => p.y)), y1: Math.max(...src.map((p) => p.y)) };
    const sx = bx.x1 - bx.x0, sy = bx.y1 - bx.y0;
    let swap = false;
    if (opts.dir === 'wid') swap = true; else if (opts.dir === 'len') swap = false; else swap = sy > sx * 1.001;
    if (inp.poly && opts.dir === 'len') swap = sy > sx * 1.001; // للمضلع: «مع الطول» = الضلع الأطول
    if (inp.poly && opts.dir === 'wid') swap = !(sy > sx * 1.001);
    // u مع الألواح. بدون قلب: u=x، v=y. مع القلب (دوران 90°): u=y، v=-x ← بالعالم X=-v، Z=u
    const poly = src.map((p) => swap ? { u: p.y, v: -p.x } : { u: p.x, v: p.y });
    const U0 = Math.min(...poly.map((p) => p.u)), U1 = Math.max(...poly.map((p) => p.u)), V0 = Math.min(...poly.map((p) => p.v)), V1 = Math.max(...poly.map((p) => p.v));
    const pitch = opts.boardW + opts.gap;
    // الجسور: خطوط على u (عمودية عالألواح)
    const span = U1 - U0 - 2 * opts.inset, nJ = Math.max(1, Math.ceil(span / opts.joistSp)), sp = span / nJ;
    let jx = []; for (let i = 0; i <= nJ; i++) jx.push(U0 + opts.inset + i * sp);
    // الصفوف
    // عروض الصفوف: كاملة، وإذا ضل شريط ضيق (< 7 سم) منقسمو عالصفين الأطراف (أحلى من شريحة رفيعة بطرف واحد)
    const total = V1 - V0, nF = Math.floor((total + opts.gap) / pitch), rem = total - (nF * pitch - opts.gap);
    let widths = [];
    if (rem < 1) widths = Array(nF).fill(opts.boardW);
    else if (rem >= 70 || nF < 2) { widths = Array(nF).fill(opts.boardW); widths.push(rem - opts.gap); }
    else { const a = (opts.boardW - opts.gap + rem) / 2; widths = [a].concat(Array(nF - 1).fill(opts.boardW), [a]); }
    widths = widths.filter((w) => w >= 15);
    const rows = []; let vCur = V0;
    for (let r = 0; r < widths.length; r++) {
      const vlo = vCur, vhi = Math.min(vlo + widths[r], V1); vCur = vlo + widths[r] + opts.gap; if (vhi - vlo < 15) continue;
      const iv = inter(cut(poly, vlo + 0.5, 'u'), cut(poly, vhi - 0.5, 'u'));
      rows.push({ r: rows.length, vlo, vhi, w: vhi - vlo, ripped: vhi - vlo < opts.boardW - 0.5, iv, pieces: [] });
    }
    // القص: الوصلات فوق جسور، متداخلة حسب النمط
    const firstPref = (r) => opts.pattern === 'straight' ? 1 : opts.pattern === 'half' ? [1, 0.5][r % 2] : [1, 2 / 3, 1 / 3][r % 3];
    const joints = new Set();
    rows.forEach((row) => {
      row.iv.forEach(([a, b]) => {
        if (b - a < 60) return;
        const cuts = []; let cur = a, first = true;
        while (b - cur > opts.maxLen) {
          const want = cur + opts.maxLen * (first ? firstPref(row.r) : 1);
          const hi = Math.min(cur + opts.maxLen, b - opts.minPiece), lo = cur + opts.minPiece;
          const cand = jx.filter((x) => x > lo && x <= hi);
          let x = null;
          if (cand.length) { const le = cand.filter((c) => c <= want + 1); x = le.length ? le[le.length - 1] : cand[0]; }
          else x = Math.min(cur + opts.maxLen, b - opts.minPiece);
          cuts.push(x); cur = x; first = false;
        }
        const ends = [a].concat(cuts, [b]);
        for (let i = 0; i + 1 < ends.length; i++) {
          const u0 = ends[i] + (i > 0 ? opts.endGap / 2 : 0), u1 = ends[i + 1] - (i + 1 < ends.length - 1 ? opts.endGap / 2 : 0);
          row.pieces.push({ u0, u1, len: Math.round(u1 - u0) });
        }
        cuts.forEach((c) => joints.add(Math.round(c * 10) / 10));
      });
    });
    // جسر مزدوج تحت كل وصلة
    const jw = opts.joistW;
    const jUnique = Array.from(joints).sort((a, b) => a - b);
    const joistLines = [];
    jx.forEach((x) => { if (jUnique.some((j) => Math.abs(j - x) < 0.5)) { joistLines.push({ u: x - jw / 2 - 1, dbl: true }); joistLines.push({ u: x + jw / 2 + 1, dbl: true }); } else joistLines.push({ u: x, dbl: false }); });
    jUnique.forEach((j) => { if (!jx.some((x) => Math.abs(j - x) < 0.5)) { joistLines.push({ u: j - jw / 2 - 1, dbl: true }); joistLines.push({ u: j + jw / 2 + 1, dbl: true }); } });
    // مقاطع الجسور (على v) داخل المضلع
    const joists = [];
    joistLines.forEach((jl) => { cut(poly, jl.u, 'v').forEach(([a, b]) => { if (b - a > 40) joists.push({ u: jl.u, v0: a + 10, v1: b - 10, dbl: jl.dbl }); }); });
    // الملاقط: بين كل صفين فوق كل جسر (لما الصفين موجودين فوق الجسر)، وملقط بداية/نهاية عالأطراف
    const clips = [];
    const covers = (row, u) => row.pieces.some((p) => u >= p.u0 + 8 && u <= p.u1 - 8);
    joists.forEach((j) => {
      rows.forEach((row, i) => {
        const nxt = rows[i + 1];
        const vMid = row.vhi + opts.gap / 2;
        if (vMid < j.v0 || vMid > j.v1) { /* الملقط برا الجسر */ }
        else if (nxt && covers(row, j.u) && covers(nxt, j.u)) clips.push({ u: j.u, v: vMid, kind: 'mid', row: row.r });
        else if (covers(row, j.u)) clips.push({ u: j.u, v: row.vhi + 1, kind: 'edge', row: row.r });
        if (i === 0 && covers(row, j.u) && row.vlo >= j.v0 - 1) clips.push({ u: j.u, v: row.vlo - 1, kind: 'edge', row: -1 });
        else if (i > 0 && covers(row, j.u) && !covers(rows[i - 1], j.u) && row.vlo >= j.v0 - 1) clips.push({ u: j.u, v: row.vlo - 1, kind: 'edge', row: row.r - 1 });
      });
    });
    const pieces = []; rows.forEach((row) => row.pieces.forEach((p) => pieces.push(Object.assign({ row: row.r, vlo: row.vlo, vhi: row.vhi, w: row.w, ripped: row.ripped }, p))));
    return { opts, swap, poly, U0, U1, V0, V1, rows, pieces, joists, clips, joints: jUnique, src };
  }

  /* ---------- قائمة القطع والمشتريات ---------- */
  function bom(lay) {
    const o = lay.opts;
    const lens = lay.pieces.map((p) => p.len).filter((l) => l > 0).sort((a, b) => b - a);
    // تعبئة أطوال 5 م (First-Fit Decreasing) مع عرض المنشار
    const bins = [];
    lens.forEach((l) => { const need = l + o.kerf; let b = bins.find((x) => x.left >= need); if (!b) { b = { left: o.maxLen, cuts: [] }; bins.push(b); } b.left -= need; b.cuts.push(l); });
    const groups = {}; lens.forEach((l) => { const k = Math.round(l / 10) * 10; groups[k] = (groups[k] || 0) + 1; });
    const used = lens.reduce((a, b) => a + b, 0), bought = bins.length * o.maxLen;
    const joistMm = lay.joists.reduce((a, j) => a + (j.v1 - j.v0), 0);
    const area = Math.round(polyArea(lay.poly) / 1e4) / 100;
    return {
      areaM2: area, rows: lay.rows.length, ripped: lay.rows.filter((r) => r.ripped).length, rippedW: (lay.rows.find((r) => r.ripped) || {}).w || 0,
      pieces: lens.length, groups: Object.keys(groups).map((k) => ({ len: +k, n: groups[k] })).sort((a, b) => b.len - a.len),
      boards: bins.length, cutPlan: bins.map((b) => b.cuts), wastePct: bought ? Math.round((1 - used / bought) * 1000) / 10 : 0,
      joistM: Math.round(joistMm / 100) / 10, joistBars: Math.ceil(joistMm * 1.05 / o.joistBar), joistLines: lay.joists.length,
      clips: lay.clips.filter((c) => c.kind === 'mid').length, edgeClips: lay.clips.filter((c) => c.kind === 'edge').length,
      screws: lay.clips.length, joints: lay.joints.length,
    };
  }
  function polyArea(P) { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a.u * b.v - b.u * a.v; } return Math.abs(s / 2); }

  /* ---------- رسمة 2D (بطاقة المصمم) ---------- */
  function planSVG(lay, o) {
    o = o || {};
    const W = o.w || 520, H = o.h || 360, pad = 34;
    const du = lay.U1 - lay.U0 || 1, dv = lay.V1 - lay.V0 || 1;
    const s = Math.min((W - 2 * pad) / du, (H - 2 * pad - 22) / dv);
    const X = (u) => pad + (u - lay.U0) * s, Y = (v) => pad + (v - lay.V0) * s;
    const col = '#' + (COLORS[o.color] || COLORS.coffee).hex.toString(16).padStart(6, '0');
    let g = '';
    g += `<path d="M${lay.poly.map((p) => X(p.u).toFixed(1) + ',' + Y(p.v).toFixed(1)).join('L')}Z" fill="#efe9e1" stroke="#9a8f84" stroke-width="1"/>`;
    lay.joists.forEach((j) => { g += `<line x1="${X(j.u).toFixed(1)}" y1="${Y(j.v0).toFixed(1)}" x2="${X(j.u).toFixed(1)}" y2="${Y(j.v1).toFixed(1)}" stroke="#8aa0b4" stroke-width="${j.dbl ? 1.6 : 0.8}" stroke-dasharray="3 2"/>`; });
    lay.pieces.forEach((p) => { g += `<rect x="${X(p.u0).toFixed(1)}" y="${Y(p.vlo).toFixed(1)}" width="${Math.max(0.5, (p.u1 - p.u0) * s).toFixed(1)}" height="${Math.max(0.5, (p.vhi - p.vlo) * s).toFixed(1)}" fill="${col}" fill-opacity="${p.ripped ? 0.55 : 0.78}" stroke="#2b211a" stroke-width="0.4"/>`; });
    const b = bom(lay);
    const Lm = ((lay.swap ? dv : du) / 1000).toFixed(2), Wm = ((lay.swap ? du : dv) / 1000).toFixed(2);
    g += `<text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="12" fill="#333" font-family="Cairo,Tajawal,Arial">أرضية خارجية ${Lm}×${Wm} م · ${b.areaM2} م² · ${b.rows} صف · ${b.pieces} قطعة · ${b.boards} لوح 5م · ${b.screws} ملقط</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px;background:#fff">${g}</svg>`;
  }
  function profileSVG(o) {
    o = o || {};
    const P = profilePts(o), k = o.scale || 4, pad = 40, W = DEF.boardW * k + 2 * pad, H = DEF.boardT * k + 2 * pad + 30;
    const X = (x) => pad + x * k, Y = (y) => pad + (DEF.boardT - y) * k;
    const d = 'M' + P.map(([x, y]) => X(x).toFixed(1) + ',' + Y(y).toFixed(1)).join('L') + 'Z';
    const ar = (x1, y1, x2, y2, t, tx, ty) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#00838f" stroke-width="1.2" marker-start="url(#da)" marker-end="url(#da)"/><text x="${tx}" y="${ty}" font-size="13" fill="#00838f" text-anchor="middle" font-family="Cairo,Tajawal,Arial">${t}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px">
      <defs><marker id="da" markerWidth="8" markerHeight="8" refX="4" refY="4" orient="auto"><path d="M0,4 L8,4 M4,0 L4,8" stroke="#00838f"/></marker></defs>
      <path d="${d}" fill="#7a6553" stroke="#2b211a" stroke-width="1.3"/>
      ${ar(X(0), Y(DEF.boardT) - 16, X(DEF.boardW), Y(DEF.boardT) - 16, '13.5 سم', X(DEF.boardW / 2), Y(DEF.boardT) - 22)}
      ${ar(X(DEF.boardW) + 16, Y(0), X(DEF.boardW) + 16, Y(DEF.boardT), '2.5 سم', X(DEF.boardW) + 32, Y(DEF.boardT / 2) + 4)}
      <text x="${W / 2}" y="${H - 8}" text-anchor="middle" font-size="12" fill="#444" font-family="Cairo,Tajawal,Arial">مقطع اللوح · طول اللوح 5 م · الحزّ الجانبي (بين الصفيحة والقدم) = مكان الملقط</text>
    </svg>`;
  }

  /* ---------- الثري دي ---------- */
  function grainTex(THREE, hex, emboss) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    const base = new THREE.Color(hex);
    x.fillStyle = '#' + base.getHexString(); x.fillRect(0, 0, 256, 64);
    if (emboss) { // عروق خشب محفورة: خطوط متموّجة
      for (let i = 0; i < 70; i++) { const x0 = Math.random() * 256, a = 3 + Math.random() * 9, f = 0.02 + Math.random() * 0.05, ph = Math.random() * 6;
        x.strokeStyle = Math.random() < 0.6 ? `rgba(0,0,0,${0.15 + Math.random() * 0.25})` : `rgba(255,255,255,${0.08 + Math.random() * 0.12})`; x.lineWidth = 0.6 + Math.random() * 1.6; x.beginPath();
        for (let y = 0; y <= 64; y += 2) { const xx = x0 + a * Math.sin(y * f * 6 + ph); if (y) x.lineTo(xx, y); else x.moveTo(xx, y); } x.stroke(); }
    }
    for (let i = 0; i < 900; i++) {
      const px = Math.random() * 256, a = Math.random() * 0.18;
      x.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.6})`;
      x.fillRect(px, 0, Math.random() < 0.8 ? 1 : 2, 64);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (THREE.sRGBEncoding !== undefined) t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    t.repeat.set(1 / (DEF.boardW / 1000), 1);
    return t;
  }
  // build(THREE, lay, { color }) ← { group, ctl } ؛ group بإحداثيات العالم (متر): X,Z من مسقط المدخل، Y لفوق من 0
  function build(THREE, lay, o) {
    o = o || {};
    const mm = (v) => v / 1000, op = lay.opts;
    const grp = new THREE.Group(); grp.name = 'mzDeck';
    const inner = new THREE.Group(); grp.add(inner);
    if (lay.swap) inner.rotation.y = -Math.PI / 2; // محلي (u,v) ← عالم X=-v، Z=u
    const hex = (COLORS[o.color] || COLORS.coffee).hex;
    const boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: grainTex(THREE, hex, (COLORS[o.color] || {}).emboss), roughness: 0.85, metalness: 0, envMapIntensity: 0.35 });
    const capMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(1.35), roughness: 0.95, metalness: 0, envMapIntensity: 0.4 });
    const joistMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.5 });
    const steel = new THREE.MeshStandardMaterial({ color: 0xc9cdd1, roughness: 0.28, metalness: 0.95 });
    // اللوح: مقطع مبثوق طول 1 م (منكبّره بالطول)
    const sh = new THREE.Shape(); profilePts(op).forEach(([x, y], i) => { const X = mm(x), Y = mm(y); if (i) sh.lineTo(X, Y); else sh.moveTo(X, Y); }); sh.closePath();
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, steps: 1 });
    bg.rotateY(Math.PI / 2); bg.translate(0, 0, mm(op.boardW)); // البثق ماشي مع x، عرض اللوح مع z (0..0.135)
    const yB = mm(op.joistH);
    const pieces = [];
    lay.pieces.forEach((p, i) => {
      const m = new THREE.Mesh(bg, [capMat, boardMat]);
      m.castShadow = true; m.receiveShadow = true;
      m.scale.set(mm(p.u1 - p.u0), 1, p.w / op.boardW);
      m.position.set(mm(p.u0), yB, mm(p.vlo));
      m.userData.mzDeckPiece = { kind: 'board', row: p.row, len: p.len };
      inner.add(m); pieces.push({ obj: m, base: m.position.clone(), row: p.row, kind: 'board', u: p.u0 });
    });
    // الجسور (ثابتة)
    lay.joists.forEach((j) => {
      const L = mm(j.v1 - j.v0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(mm(op.joistW), mm(op.joistH), L), joistMat);
      m.position.set(mm(j.u), yB / 2, mm((j.v0 + j.v1) / 2)); m.castShadow = true; m.receiveShadow = true; m.userData.mzDeckPiece = { kind: 'joist' };
      inner.add(m);
    });
    // الملاقط (Instanced): جناحين فوق قدم اللوحين + رجل بالفراغ + برغي (راس + ساق)
    const n = lay.clips.length;
    const parts = [
      { geo: new THREE.BoxGeometry(0.03, 0.002, mm(op.gap + 2 * 8)), dy: mm(LEG.foot) + 0.001 },
      { geo: new THREE.BoxGeometry(0.03, mm(LEG.foot + 1), mm(Math.max(2, op.gap - 1))), dy: mm(LEG.foot + 1) / 2 },
      { geo: new THREE.CylinderGeometry(0.0035, 0.0035, 0.0015, 12), dy: mm(LEG.foot) + 0.0028 },
      { geo: new THREE.CylinderGeometry(0.0018, 0.0018, 0.03, 8), dy: mm(LEG.foot) - 0.012 },
    ].map((q) => { const im = new THREE.InstancedMesh(q.geo, steel, Math.max(1, n)); im.count = n; im.castShadow = true; im.userData.mzDeckPiece = { kind: 'clip' }; inner.add(im); return Object.assign(q, { im }); });
    const M4 = new THREE.Matrix4();
    const clipBase = lay.clips.map((c) => new THREE.Vector3(mm(c.u), yB, mm(c.v)));
    // ترتيب التجميع: صف صف - الألواح (من الشمال لليمين) وبعدين ملاقط هالصف
    const seq = [];
    lay.rows.forEach((row) => {
      pieces.filter((p) => p.row === row.r).sort((a, b) => a.u - b.u).forEach((p) => seq.push(p));
      lay.clips.forEach((c, i) => { if (c.row === row.r || (row.r === 0 && c.row === -1)) seq.push({ clip: i, row: row.r, kind: 'clip', base: clipBase[i] }); });
    });
    const nR = Math.max(1, lay.rows.length);
    const total = seq.length, step = Math.min(0.09, 9 / Math.max(1, total)), dur = 0.55;
    seq.forEach((p, i) => {
      p.s = i * step; p.d = dur;
      const spread = (p.row - (nR - 1) / 2) * 0.02;
      p.off = p.kind === 'board' ? new THREE.Vector3(0, 0.42 + p.row * 0.004, spread) : new THREE.Vector3(0, 0.2, spread);
    });
    const T = total ? seq[total - 1].s + dur : 0;
    const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const ctl = {
      p: T, target: T, total: T, n: total,
      apply() {
        seq.forEach((q) => {
          const k = ease(Math.max(0, Math.min(1, (this.p - q.s) / q.d)));
          const x = q.base.x + q.off.x * (1 - k), y = q.base.y + q.off.y * (1 - k), z = q.base.z + q.off.z * (1 - k);
          if (q.obj) q.obj.position.set(x, y, z);
          else parts.forEach((pt) => { M4.makeTranslation(x, y + pt.dy, z); pt.im.setMatrixAt(q.clip, M4); });
        });
        parts.forEach((pt) => { pt.im.instanceMatrix.needsUpdate = true; });
      },
      tick(dt) { if (Math.abs(this.target - this.p) < 1e-4) return false; const d = this.target - this.p; this.p += Math.sign(d) * Math.min(Math.abs(d), dt * (root.__mzDeckTestSpeed || 1)); this.apply(); return true; },
      toggle() { this.target = this.target > 0 ? 0 : this.total; return this.target > 0 ? 'assemble' : 'explode'; },
      exploded() { return this.p < this.total - 1e-3; },
      state() { return { p: this.p, total: this.total, target: this.target, boards: pieces.length, clips: n, joists: lay.joists.length, y0: pieces[0] ? pieces[0].obj.position.y : null }; },
    };
    ctl.apply();
    grp.userData.mzDeck = ctl;
    return { group: grp, ctl, size: { x: mm(lay.U1 - lay.U0), z: mm(lay.V1 - lay.V0) }, height: mm(op.joistH + op.boardT) };
  }

  // لوحة «مقطع اللوح» + «قائمة القطع» (HTML) - بتنعرض فوق المشهد
  function infoHtml(lay, which) {
    const b = bom(lay);
    if (which === 'section') return `<div style="font-weight:700;margin-bottom:6px">🔍 مقطع لوح الأرضية</div>${profileSVG()}<div style="font-size:12px;line-height:1.7;margin-top:6px">• صفيحة علوية محزّزة، و4 أرجل سفلية (شكل I) للتهوية وتصريف المياه.<br>• يدخل الملقط الستانلس في الحزّ الجانبي بين لوحين، ويُثبَّت ببرغي واحد في الجسر (Joist) بمفك كهربائي، والشدّ يثبّت اللوحين معاً.<br>• الوصلة (طرف إلى طرف) دائماً فوق جسر مزدوج.</div>`;
    const g = b.groups.map((x) => `<tr><td>${(x.len / 1000).toFixed(2)} م</td><td>${x.n}</td></tr>`).join('');
    return `<div style="font-weight:700;margin-bottom:6px">📋 قائمة القطع والمواد</div>
      <div style="font-size:12.5px;line-height:1.8">المساحة: <b>${b.areaM2} م²</b> · الصفوف: <b>${b.rows}</b>${b.ripped ? ` (منها ${b.ripped} مقصوصة بالعرض ${Math.round(b.rippedW / 10)} سم)` : ''}<br>
      ألواح 5 م للشراء: <b>${b.boards}</b> (الهدر ${b.wastePct}%) · قطع بعد القص: <b>${b.pieces}</b><br>
      جسور ألمنيوم 40×30: <b>${b.joistM} م</b> ≈ <b>${b.joistBars}</b> قضيب 6 م (${b.joints} وصلة فوق جسر مزدوج)<br>
      ملاقط ستانلس: <b>${b.clips}</b> + ملاقط بداية/نهاية: <b>${b.edgeClips}</b> · براغي: <b>${b.screws}</b></div>
      <table style="margin-top:6px;border-collapse:collapse;font-size:12px" border="1" cellpadding="3"><tr><th>طول القطعة</th><th>العدد</th></tr>${g}</table>`;
  }

  const API = { DEF, COLORS, PATTERNS, DIRS, profilePts, layout, bom, planSVG, profileSVG, build, infoHtml };
  root.MzDeck = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
