/* =====================================================================================
   🏠 صمم بيتك، غرفتك أو مجلسك - ميرزونا (2026-12-04، وصار بداية سريعة للمصمم 2026-12-05)
   طلب حمدي (2026-12-05): "بدي ادمج كل افكار الثري دي يللي عنا بمكان واحد... المسقط والجملون والسقف المتحرك مع بعض
   بشكل سلس" + "اي شي مكرر... صلحه او الغيه" (ووافق إنو المشهد المنفصل تبع هالأداة ينشال).
   - هلق هالأداة = معالج سريع: نوع المساحة (بيت بطوابق / غرفة / مجلس زجاج)، الأبعاد، الفتحات على كل واجهة وطابق،
     لون الجدران، ونوع السقف (ساندويتش / زجاج ثابت / زجاج سحّاب متحرك / جملون متحرك).
   - بالنهاية "🏗️ ابنيها بالمصمم": بتنبنى كبنود حقيقية بالمصمم (غرفة لكل طابق بمسقطها، وكل فتحة سطر بعرض السعر مع
     تصميمها وسكتشها، والسقف/الجملون)، وبتنفتح بمشهد الثري دي الموحّد تبع المصمم (البناية كاملة + السقف/الجملون).
   - المعاينة هون مسقط 2D (من فوق) بس - الثري دي كلو صار بمكان واحد (المصمم).
   كل الأطوال بالمتر داخل الأداة، وبتنحوّل لملم عند البناء.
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
    arail:{ ar: 'درابزين ألمنيوم',    w: 3.0, h: 1.0, sill: 0,   glaze: false },
    mov:  { ar: 'جدار ودرابزين متحرك', w: 3.0, h: 2.5, sill: 0,   glaze: true }, // 2026-12-05: الغيوتن
    open: { ar: '⬜ جزء مفتوح (بلا جدار)', w: 2.0, h: 3.0, sill: 0, glaze: false }, // 2026-12-05 (حمدي: "ضلع مفتوح او جزء منه")
    scroll:{ ar: 'سيستم سيكرول',      w: 4.0, h: 2.4, sill: 0,   glaze: true }, // 2026-12-05: Seciroll فولدينغ زجاج سنغل بلا عجلات (عرض S-Q-260003)
  };
  const isRail = (k) => k === 'rail' || k === 'arail';
  // 2026-12-05 (حمدي: "بإضافة الفتحة مو مكتوب كل البنود تبعي"): بند من الكتالوج → نوع الفتحة من اسمو
  function kindFromItem(it) {
    const n = (String(it && it.en || '') + ' ' + String(it && it.ar || '')).toLowerCase();
    if (/guillotine|giyotin|غيوتن|غيوتين|مقصلة|movable|درابزين\s*متحرك|جدار\s*متحرك/.test(n)) return 'mov';
    if (/handrail|railing|balustrade|درابزين|هاندريل/.test(n)) return /glass|زجاج/.test(n) ? 'rail' : 'arail';
    if (/seciroll|scroll|سيكرول|سكرول/.test(n)) return 'scroll';
    if (/curtain|واجهة|ستارة/.test(n)) return 'curt';
    if (/fold|فولد/.test(n)) return 'fold';
    if (/sliding\s*door|باب\s*سح/.test(n)) return 'sdoor';
    if (/slid|سحاب|سحب|جرار/.test(n)) return 'sld';
    if (/fixed|ثابت|skylight/.test(n)) return 'fix';
    if (/door|باب/.test(n)) return 'door';
    return 'cas';
  }
  const T = 0.22; // سماكة الجدار

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const r2 = (v) => Math.round(v * 100) / 100;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let uid = 1;

  /* ---------- الحالة ---------- */
  function newState(type) {
    const s = { v: 2, type: type || 'house', W: 10, D: 8, fh: 3, floors: 1, roof: 'sandwich', alu: 'anthracite', glass: 'clear', wallc: 'cream', open: [] };
    applyPreset(s);
    return s;
  }
  function wallLen(s, wall) { return wall === 'front' || wall === 'back' ? s.W : s.D; }
  function mk(s, wall, kind, over) {
    const k = KINDS[kind], L = wallLen(s, wall);
    let w = k.w, h = k.h, sill = k.sill;
    if (kind === 'curt') { w = r2(clamp(L - 0.8, 1, 5)); h = r2(s.fh); }
    if (kind === 'fold' || kind === 'sdoor' || kind === 'scroll') w = r2(Math.min(w, L - 1));
    if (kind === 'open') { w = r2(Math.min(w, L)); h = r2(s.fh); }
    const o = Object.assign({ id: uid++, wall, floor: 1, kind, w, h, sill, c: r2(L / 2), item: -1 }, over || {});
    return o;
  }
  function applyPreset(s) {
    s.open = [];
    if (s.type === 'house') {
      s.W = 10; s.D = 8; s.fh = 3; s.floors = 1; s.roof = 'sandwich';
      s.open.push(mk(s, 'front', 'door', { c: 3 }), mk(s, 'front', 'sld', { c: 6.3, w: 2.0 }), mk(s, 'back', 'sld', { c: 3 }), mk(s, 'back', 'cas', { c: 7 }),
        mk(s, 'left', 'cas', { c: 4 }), mk(s, 'right', 'cas', { c: 4 }));
    } else if (s.type === 'room') {
      s.W = 5; s.D = 4; s.fh = 3; s.floors = 1; s.roof = 'sandwich';
      s.open.push(mk(s, 'front', 'door', { c: 1.3 }), mk(s, 'front', 'sld', { c: 3.5, w: 1.6 }), mk(s, 'back', 'cas', { c: 2.5 }));
    } else {
      s.W = 5; s.D = 4; s.fh = 2.8; s.floors = 1; s.roof = 'slide';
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
      case 'scroll': { const f = (ITEMS || []).findIndex((it) => /seciroll|scroll|سيكرول|سكرول/i.test(String(it.en || '') + ' ' + String(it.ar || ''))); return f >= 0 ? f : pick(/^folding door eu/); }
      case 'arail': return pick(/handrail|railing/, /glass/);
      case 'mov': { const f = (ITEMS || []).findIndex((it) => /guillotine|giyotin|movable|غيوتن|درابزين\s*متحرك|جدار\s*متحرك/i.test(String(it.en || '') + ' ' + String(it.ar || ''))); return f; }
      default: return pick(/^hinged window/);
    }
  }

  /* ---------- الأبعاد: تحقق وتداخل ---------- */
  function fit(s, o) {
    const L = wallLen(s, o.wall), H = s.fh;
    o.floor = clamp(Math.round(o.floor || 1), 1, s.floors);
    if (o.kind === 'open') { // الجزء المفتوح بيوصل للزوايا وبطول الضلع كلّو إذا بدك
      o.w = r2(clamp(+o.w || 0.3, 0.3, L)); o.h = r2(H); o.sill = 0; o.item = -1;
      o.c = r2(clamp(+o.c || L / 2, o.w / 2, L - o.w / 2)); return o;
    }
    o.w = r2(clamp(+o.w || 0.3, 0.3, Math.max(0.3, L - 2 * T - 0.1)));
    o.h = r2(clamp(+o.h || 0.3, 0.3, H));
    o.sill = r2(clamp(+o.sill || 0, 0, Math.max(0, H - o.h)));
    if (isRail(o.kind) || o.kind === 'mov') o.sill = 0;
    const lo = T + o.w / 2 + 0.05, hi = L - T - o.w / 2 - 0.05;
    o.c = r2(clamp(+o.c || L / 2, lo, Math.max(lo, hi)));
    return o;
  }
  function overlaps(s, o) {
    // الدرابزين بيتراكب مع الفتحات عادي، إلا مع الجزء المفتوح (ما بيصيروا تنيناتن بنفس المكان من الضلع)
    const mix = (p) => (!isRail(o.kind) && !isRail(p.kind)) || o.kind === 'open' || p.kind === 'open';
    return s.open.some((p) => p !== o && mix(p) && p.wall === o.wall && p.floor === o.floor
      && Math.abs(p.c - o.c) < (p.w + o.w) / 2 - 0.001 && o.sill < p.sill + p.h - 0.001 && p.sill < o.sill + o.h - 0.001);
  }
  function glassArea(s) { return s.open.filter((o) => KINDS[o.kind].glaze).reduce((a, o) => a + o.w * o.h, 0) + (roofOf(s) !== 'sandwich' ? s.W * s.D : 0); }

  /* ---------- المعاينة: مسقط من فوق (2D) ---------- */
  const ROOFS = { sandwich: 'ساندويتش بانل (ثابت)', glass: 'زجاج ثابت', slide: 'زجاج سحّاب متحرك', louver: 'ألمنيوم شفرات متحرك (لوفر)', gable: 'جملون زجاج متحرك' };
  function roofOf(s) { return ROOFS[s.roof] ? s.roof : (s.roofGlass ? 'glass' : 'sandwich'); }
  function planSVG(s, selId, floor) {
    const P = 26, maxW = 360, maxH = 300, k = Math.min((maxW - 2 * P) / s.W, (maxH - 2 * P) / s.D), w = s.W * k, h = s.D * k;
    const X0 = P, Y0 = P;
    // الواجهة الأمامية تحت، الخلفية فوق، الأيسر يسار، الأيمن يمين (متل ما بتشوفها من فوق والأمامية لعندك)
    const seg = (o) => { const a = (o.c - o.w / 2) * k, b = (o.c + o.w / 2) * k;
      if (o.wall === 'front') return [X0 + a, Y0 + h, X0 + b, Y0 + h];
      if (o.wall === 'back') return [X0 + w - a, Y0, X0 + w - b, Y0];
      if (o.wall === 'left') return [X0, Y0 + a, X0, Y0 + b];
      return [X0 + w, Y0 + h - a, X0 + w, Y0 + h - b]; }; // نفس اتجاه أضلاع المسقط بالمصمم: أمامية ← يمين ← خلفية ← يسار
    const col = (o) => o.kind === 'open' ? '#16a34a' : isRail(o.kind) ? '#0ea5e9' : o.kind === 'mov' ? '#7c3aed' : (o.kind === 'door' || o.kind === 'sdoor' || o.kind === 'fold') ? '#b45309' : '#0a5f93';
    const ops = s.open.filter((o) => (o.floor || 1) === floor).map((o) => { const [x1, y1, x2, y2] = seg(o); const on = o.id === selId, bad = overlaps(s, o);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${bad ? '#f59e0b' : col(o)}" stroke-width="${on ? 9 : 6}" stroke-linecap="butt"${o.kind === 'open' ? ' stroke-dasharray="5 4" data-open="1"' : ''} data-pick="${o.id}" style="cursor:pointer"/>`; }).join('');
    const lab = (t, x, y) => `<text x="${x}" y="${y}" font-size="11" text-anchor="middle" fill="#475569">${t}</text>`;
    return `<svg viewBox="0 0 ${w + 2 * P} ${h + 2 * P}" style="width:100%;max-height:100%;display:block" xmlns="http://www.w3.org/2000/svg">
<rect x="${X0}" y="${Y0}" width="${w}" height="${h}" fill="${roofOf(s) === 'gable' ? '#e0f2fe' : '#f8fafc'}" stroke="#334155" stroke-width="3"/>${ops}
${lab('الأمامية ' + s.W + 'م', X0 + w / 2, Y0 + h + 17)}${lab('الخلفية', X0 + w / 2, Y0 - 8)}${lab('يسار', X0 - 12, Y0 + h / 2)}${lab('يمين', X0 + w + 12, Y0 + h / 2)}${lab(s.D + 'م', X0 + w / 2, Y0 + h / 2)}</svg>`;
  }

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
<div class="hd"><b>🏠 صمم بيتك، غرفتك أو مجلسك - بداية سريعة</b><button class="b" id="hNew">تصميم جديد</button><button class="b" id="hClose">✕ إغلاق</button></div>
<div class="bd"><div class="cv" id="hCv"><div class="tb" id="hFl"></div><div id="hPlan" style="position:absolute;inset:44px 10px 34px 10px;display:flex;align-items:center;justify-content:center"></div><div class="hint">مسقط من فوق (الأمامية لعندك) - اكبس على أي فتحة لتعدّلها. بالآخر «🏗️ ابنيها بالمصمم» بتشوفها ثري دي كاملة.</div></div>
<div class="pn"><div class="tabs"><button data-t="0" class="on">١ المساحة</button><button data-t="1">٢ الفتحات</button><button data-t="2">٣ المظهر</button><button data-t="3">٤ الملخص</button></div><div class="pg" id="hPg"></div></div></div>`;
    document.body.appendChild(wrap);
    const $ = (sel) => wrap.querySelector(sel);
    let S = newState('house'), tab = 0, selId = null, viewFloor = 1;
    let dirty = false;
    // المعاينة (مسقط من فوق) - كبسة على فتحة بتفتحها للتعديل
    function drawPlan() {
      if (viewFloor > S.floors) viewFloor = S.floors;
      const fl = $('#hFl'); fl.innerHTML = S.floors > 1 ? Array.from({ length: S.floors }, (_, k) => `<button class="b${viewFloor === k + 1 ? ' p' : ''}" data-vf="${k + 1}">${k === 0 ? 'الأرضي' : 'الطابق ' + (k + 1)}</button>`).join('') : '';
      fl.querySelectorAll('[data-vf]').forEach((b) => { b.onclick = () => { viewFloor = +b.dataset.vf; drawPlan(); }; });
      const host = $('#hPlan'); host.innerHTML = planSVG(S, selId, viewFloor);
      host.querySelectorAll('[data-pick]').forEach((l) => { l.onclick = () => { selId = +l.dataset.pick; tab = 1; render(); }; });
    }
    const rebuild = () => drawPlan();
    const change = (full) => { dirty = true; if (full) render(); else drawPlan(); };

    const close = () => { if (dirty && !confirm('في تعديلات ما انبنت بالمصمم. بدك تسكّر؟')) return; wrap.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    $('#hClose').onclick = close;
    $('#hNew').onclick = () => { if (dirty && !confirm('تصميم جديد؟ بيتمسح الحالي.')) return; S = newState(S.type); selId = null; dirty = false; tab = 0; viewFloor = 1; render(); };
    wrap.querySelectorAll('.tabs button').forEach((b) => { b.onclick = () => { tab = +b.dataset.t; render(); }; });

    const num = (id, label, v, min, max, step) => `<div><label>${label}</label><input type="number" data-f="${id}" value="${v}" min="${min}" max="${max}" step="${step}" inputmode="decimal"></div>`;
    function itemOptions(sel) {
      return '<option value="-1">— اختار الصنف —</option>' + ITEMS.map((it, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(it.ar || it.en)}</option>`).join('');
    }
    function page0() {
      return `<label>نوع المساحة</label><div class="types">${[['house', 'بيت'], ['room', 'غرفة'], ['majlis', 'مجلس زجاج']].map(([k, n]) => `<button data-type="${k}" class="${S.type === k ? 'on' : ''}">${n}</button>`).join('')}</div>
<div class="muted" style="margin-top:6px">${{ house: 'مبنى بطابق أو أكثر.', room: 'غرفة واحدة.', majlis: 'جدران وسقف زجاج على إطار ألمنيوم، متصل بالبيت من جهة.' }[S.type]}</div>
<div class="g2">${num('W', 'العرض (م) - يمين/يسار', S.W, 1.5, 40, 0.1)}${num('D', 'العمق (م)', S.D, 1.5, 40, 0.1)}${num('fh', 'ارتفاع الطابق (م)', S.fh, 2, 6, 0.05)}${S.type === 'house' ? num('floors', 'عدد الطوابق', S.floors, 1, 4, 1) : ''}</div>

<label>نوع السقف</label><select data-f="roof">${Object.entries(ROOFS).map(([k, v]) => `<option value="${k}"${roofOf(S) === k ? ' selected' : ''}>${v}</option>`).join('')}</select>${roofOf(S) === 'slide' ? '<div class="muted">ألواح زجاج بتنزلق وبتفتح السقف (بتشوفها بتتحرك بالثري دي).</div>' : roofOf(S) === 'gable' ? '<div class="muted">جملون زجاج بوحدات ثابتة ومتحركة فوق آخر طابق.</div>' : ''}
<div class="muted" style="margin-top:8px">الواجهة الأمامية هي يلي بتواجه الكاميرا بالبداية. الأطوال كلها بالمتر.</div>`;
    }
    function page1() {
      const o = S.open.find((x) => x.id === selId);
      const list = S.open.length ? S.open.map((x, i) => `<li data-sel="${x.id}" class="${x.id === selId ? 'on' : ''} ${overlaps(S, x) ? 'bad' : ''}"><span><b>${i + 1}. ${KINDS[x.kind].ar}</b> ${x.kind === 'open' ? x.w + ' م' : x.w + '×' + x.h + ' م'}</span><span class="muted">${WALLS[x.wall]}${S.floors > 1 ? ' - ط' + x.floor : ''}</span></li>`).join('') : '<li class="muted">ما في فتحات</li>';
      let ed = '';
      if (o) {
        const L = wallLen(S, o.wall);
        ed = `<div style="border:1px solid #19a7ff;border-radius:10px;padding:8px;margin-top:8px">
<div class="g2"><div><label>النوع</label><select data-o="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${o.kind === k ? ' selected' : ''}>${v.ar}</option>`).join('')}</select></div>
<div><label>الواجهة</label><select data-o="wall">${Object.entries(WALLS).map(([k, v]) => `<option value="${k}"${o.wall === k ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
${num('w', o.kind === 'open' ? 'طول الجزء المفتوح (م)' : 'العرض (م)', o.w, 0.3, 40, 0.05).replace('data-f', 'data-o')}${o.kind === 'open' ? '' : num('h', 'الارتفاع (م)', o.h, 0.3, 8, 0.05).replace('data-f', 'data-o')}
${(isRail(o.kind) || o.kind === 'mov' || o.kind === 'open') ? '' : num('sill', 'ارتفاع الحافة (م)', o.sill, 0, 6, 0.05).replace('data-f', 'data-o')}${S.floors > 1 ? num('floor', 'الطابق', o.floor, 1, S.floors, 1).replace('data-f', 'data-o') : ''}</div>
<label>المكان على الواجهة: ${o.c} م من البداية</label><input type="range" data-o="c" min="0" max="${L}" step="0.05" value="${o.c}">
${o.kind === 'open' ? `<div class="muted">⬜ هالجزء بيضل مفتوح: بلا جدار ولا تصميم، وما إلو سطر بعرض السعر.</div><button class="b" data-act="fullwall" style="margin-top:6px">↔️ خلّي الضلع كلّو مفتوح (${L} م)</button>` : `<label>الصنف بعرض السعر</label><select data-o="item">${itemOptions(o.item)}</select>`}
${overlaps(S, o) ? '<div class="warn">⚠️ هالفتحة بتتداخل مع فتحة ثانية عالواجهة نفسها.</div>' : ''}
<div style="display:flex;gap:6px;margin-top:8px"><button class="b" data-act="dup">نسخ</button><button class="b r" data-act="del">حذف</button></div></div>`;
      }
      return `<div style="display:flex;gap:6px;align-items:end"><div style="flex:1"><label>إضافة فتحة</label><select id="hAddK"><optgroup label="الأنواع">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.ar}</option>`).join('')}</optgroup>${ITEMS.length ? `<optgroup label="بنودي (كل الكتالوج)">${ITEMS.map((it, i) => `<option value="i:${i}">${esc(it.ar || it.en)}</option>`).join('')}</optgroup>` : ''}</select></div><div style="flex:1"><label>على</label><select id="hAddW">${Object.entries(WALLS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><button class="b p" id="hAdd">＋</button></div>
<ul class="ol">${list}</ul>${ed}`;
    }
    function page2() {
      const sw = (grp, map, cur, color) => `<div class="sw">${Object.entries(map).map(([k, v]) => `<button data-${grp}="${k}" class="${cur === k ? 'on' : ''}"><i style="background:#${(color(v)).toString(16).padStart(6, '0')}"></i>${Array.isArray(v) ? v[0] : v.ar}</button>`).join('')}</div>`;
      return `<label>لون الألمنيوم</label>${sw('alu', ALU, S.alu, (v) => v.hex)}<label>نوع الزجاج</label>${sw('glass', GLASS, S.glass, (v) => v.hex)}<label>لون الجدران</label>${sw('wallc', WALLC, S.wallc, (v) => v[1])}
<div class="muted" style="margin-top:8px">الألوان بتنطبق على البنود بالمصمم وبالثري دي (وفيك تغيّر لون كل بند لحالو بعدين).</div>`;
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
${bad ? `<div class="warn">⚠️ في ${bad} فتحة متداخلة، عدّلها قبل البناء (المتداخلة ما بتنبنى).</div>` : ''}
<div style="overflow:auto;margin-top:8px"><table><thead><tr><th>الصنف</th><th>عرض ملم</th><th>ارتفاع ملم</th><th>عدد</th></tr></thead><tbody>${gs.map((g, i) => `<tr><td><select data-g="${i}" style="min-width:150px">${itemOptions(g.item)}</select><div class="muted">${KINDS[g.kind].ar}</div></td><td>${g.w}</td><td>${g.h}</td><td>${g.qty}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">ما في فتحات</td></tr>'}</tbody></table></div>
<div class="muted" style="margin-top:6px">السقف: ${ROOFS[roofOf(S)]}${roofOf(S) === 'gable' ? ' (بند جملون بالمصمم فوق آخر طابق)' : ''}. كل فتحة بتصير سطر بعرض السعر مع تصميمها وسكتشها، وكل طابق غرفة بمسقطها.</div>
<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="b p" id="hBuild" ${S.open.length ? '' : 'disabled'} title="${S.open.length ? '' : 'ضيف فتحة وحدة عالأقل'}">🏗️ ابنيها بالمصمم وافتح الثري دي</button></div>
<hr style="margin:12px 0;border:0;border-top:1px solid #e2e8f0">
<label>حفظ التصميم على هالجهاز</label><div style="display:flex;gap:6px"><input id="hName" placeholder="اسم التصميم"><button class="b" id="hSave">حفظ</button></div>
${Object.keys(saved).length ? '<label>تصاميم محفوظة</label><ul class="ol">' + Object.keys(saved).map((n) => `<li data-load="${esc(n)}"><span>${esc(n)}</span><button class="b r" data-del="${esc(n)}">حذف</button></li>`).join('') + '</ul>' : ''}`;
    }
    function render() {
      wrap.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', +b.dataset.t === tab));
      $('#hPg').innerHTML = [page0, page1, page2, page3][tab]();
      bind();
      { const so = S.open.find((x) => x.id === selId); if (so) viewFloor = so.floor || 1; }
      drawPlan();
    }
    function fixAll() { S.open.forEach((o) => fit(S, o)); }
    function bind() {
      const pg = $('#hPg');
      pg.querySelectorAll('[data-type]').forEach((b) => { b.onclick = () => { if (S.type === b.dataset.type) return; if (S.open.length && dirty && !confirm('تغيير النوع بيعيد الفتحات الافتراضية. كمّل؟')) return; S = newState(b.dataset.type); selId = null; change(true); }; });
      pg.querySelectorAll('[data-f]').forEach((el) => {
        el.onchange = () => {
          const f = el.dataset.f; let v = el.type === 'checkbox' ? el.checked : (el.tagName === 'SELECT' ? el.value : +el.value);
          if (['W', 'D', 'fh'].includes(f)) v = r2(clamp(v, f === 'fh' ? 2 : 1.5, f === 'fh' ? 6 : 40));
          if (f === 'floors') v = clamp(Math.round(v), 1, 4);
          S[f] = v; if (f === 'floors') S.open.forEach((o) => { if (o.floor > v) o.floor = v; });
          fixAll(); change(true);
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
          if (b.dataset.act === 'fullwall') {
            const me = S.open[i], L = wallLen(S, me.wall);
            const others = S.open.filter((x) => x !== me && x.wall === me.wall && (x.floor || 1) === (me.floor || 1));
            if (others.length && !confirm('عهالواجهة في ' + others.length + ' فتحات - إذا الضلع كلّو صار مفتوح رح ينشالو. متأكد؟')) return;
            S.open = S.open.filter((x) => !others.includes(x));
            me.w = L; me.c = r2(L / 2); fit(S, me);
          }
          else if (b.dataset.act === 'del') { S.open.splice(i, 1); selId = null; }
          else { const c = Object.assign({}, S.open[i], { id: uid++, c: S.open[i].c + S.open[i].w + 0.1 }); fit(S, c); S.open.push(c); selId = c.id; }
          change(true);
        };
      });
      const add = $('#hAdd');
      if (add) add.onclick = () => {
        const kv = $('#hAddK').value, w = $('#hAddW').value;
        const ii = /^i:\d+$/.test(kv) ? +kv.slice(2) : -1, k = ii >= 0 ? kindFromItem(ITEMS[ii]) : kv;
        const n = mk(S, w, k); n.item = ii >= 0 ? ii : guessItem(k);
        // دوّر على مكان فاضي عالواجهة
        const L = wallLen(S, w); let placed = false;
        for (let c = T + n.w / 2 + 0.1; c < L - T - n.w / 2; c += 0.25) { n.c = r2(c); if (!overlaps(S, n)) { placed = true; break; } }
        fit(S, n); S.open.push(n); selId = n.id; change(true);
        if (!placed) $('#hPg').insertAdjacentHTML('afterbegin', '<div class="warn">ما في مكان فاضي عالواجهة، الفتحة تداخلت، حرّكها.</div>');
      };
      ['alu', 'glass', 'wallc'].forEach((g) => pg.querySelectorAll('[data-' + g + ']').forEach((b) => { b.onclick = () => { S[g] = b.dataset[g]; change(true); }; }));
      pg.querySelectorAll('[data-g]').forEach((sel) => {
        sel.onchange = () => {
          const g = groups()[+sel.dataset.g]; if (!g) return;
          S.open.forEach((o) => { if (o.item === g.item && o.kind === g.kind && Math.round(o.w * 100) * 10 === g.w && Math.round(o.h * 100) * 10 === g.h) o.item = +sel.value; });
          render();
        };
      });
      const bld = $('#hBuild');
      if (bld) bld.onclick = () => {
        if (!opts.onBuild) return;
        const bad = S.open.filter((o) => overlaps(S, o)).length;
        if (bad && !confirm('في ' + bad + ' فتحة متداخلة رح تنترك. كمّل؟')) return;
        const spec = JSON.parse(JSON.stringify(S)); spec.roof = roofOf(S); spec.wallHex = '#' + WALLC[S.wallc][1].toString(16).padStart(6, '0');
        spec.open = spec.open.filter((o) => !overlaps(S, S.open.find((x) => x.id === o.id))).map((o) => Object.assign(o, { label: KINDS[o.kind].ar }));
        dirty = false; wrap.remove(); document.removeEventListener('keydown', onKey);
        opts.onBuild(spec);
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
          try { const all = JSON.parse(localStorage.getItem('mzHouse3d') || '{}'); const d = all[li.dataset.load]; if (!d) return; if (!d.roof) d.roof = d.roofGlass ? 'glass' : 'sandwich'; S = d; uid = Math.max(uid, ...S.open.map((o) => o.id + 1), 1); selId = null; tab = 0; render(); rebuild(); } catch (er) {}
        };
      });
      pg.querySelectorAll('[data-del]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); if (!confirm('حذف هالتصميم؟')) return; try { const all = JSON.parse(localStorage.getItem('mzHouse3d') || '{}'); delete all[b.dataset.del]; localStorage.setItem('mzHouse3d', JSON.stringify(all)); } catch (er) {} render(); }; });
    }
    render();
    return { state: () => S, destroy: close };
  }

  root.MzHouse3D = { open, _internals: { kindFromItem, newState, fit, overlaps, glassArea, KINDS, ROOFS, roofOf, planSVG, guessItem, setItems: (i) => { ITEMS = i; } } };
})(typeof window !== 'undefined' ? window : globalThis);
