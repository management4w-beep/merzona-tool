/* =====================================================================================
   🪟 غيوتن (Giyotin / Guillotine Glass System) - شباك المقصلة القابل للتنظيف - ميرزونا (2026-12-05)
   طلب حمدي: "عندي سيستم جديد اسمو غيوتن... جدار بينزل طبقتين منو حتى يصير متل بلكون او بيرتفع ليصير جدار كامل...
   1 دخل التصميم عالثري دي يفتح ويسكر و مرحلة كيف يتنظف
   2 بدي اقدر اخد كل مقاسات التخصيمات و شو بيلزمني قص ومقاسات تفصيلية كاملة اقدر اطبعها واشتغل عليها و بدي زر بفجرلي
     كل القطع ويكون عندي خيار ويركبها مرحلة مرحلة لحتى تساعدني بالتصنيع"
   + "اعتمد الاكواد تبع ملف البي دي اف" + "بلش بلا تخصيم مبدئيا واعتمد الكتالوج".
   - الأكواد والأوزان من ملف المورّد (Kesim ölçüsü.pdf، محفوظ بـ systems/giyotin/).
   - التخصيمات مبدئياً صفر، وكل سطر بورقة القص إلو خانة تخصيم وكمية قابلة للتعديل (بتنحفظ مع البند، والافتراضي على الجهاز).
   - الكميات من فهمي لمقاطع الكتالوج (D01-D06) - لازم تنراجع مع أول تصنيع.
   ===================================================================================== */
(function (root) {
  'use strict';
  const PROFILES = {
    '6002': { tr: 'Kasa Profili', ar: 'بروفيل الحلق (الإطار) 128×90', kg: 1.556 },
    '6003': { tr: 'Kasa Lameli-Orta', ar: 'شفرة الحلق الوسطى', kg: 0.464 },
    '6012': { tr: 'Kasa Lameli-Dış', ar: 'شفرة الحلق الخارجية', kg: 0.439 },
    '6017': { tr: 'Kasa Kanal Kapak', ar: 'غطاء مجرى الحلق', kg: 0.241 },
    '6014': { tr: 'Motor Kutu Prf.-1', ar: 'بروفيل صندوق الموتور 1', kg: 1.528 },
    '6015': { tr: 'Motor Kutu Prf.-2', ar: 'بروفيل صندوق الموتور 2', kg: 0.502 },
    '6016': { tr: 'Motor Kutu Kapağı', ar: 'غطاء صندوق الموتور', kg: 0.737 },
    '6005': { tr: 'Denizlik', ar: 'العتبة (المزراب التحتاني)', kg: 1.168 },
    '6006': { tr: 'Kapak Profili', ar: 'بروفيل الغطاء', kg: 0.639 },
    '6007': { tr: 'Kaset Profili', ar: 'بروفيل الكاسيت (فوقاني الدرفة)', kg: 0.662 },
    '6011': { tr: 'Kanat Alt Yatay', ar: 'تحتاني الدرفة', kg: 0.709 },
    '6010': { tr: 'Kanat-Düşey', ar: 'قائم الدرفة', kg: 1.156 },
    '6008': { tr: 'Kaset Kenet Prf.', ar: 'تعشيق الكاسيت (بين الدرف)', kg: 0.309 },
    '6004': { tr: 'Kanat-Kasa', ar: 'درفة-حلق (للدرفة الثابتة القلّابة)', kg: 0.497 },
  };
  // سطور ورقة القص: base = W (العرض) / H (الطول) / P (طول الدرفة = H ÷ عدد الدرف)، q(n) = الكمية، step = مرحلة التركيب
  const CUT_ROWS = [
    { k: 'k1', code: '6002', base: 'H', q: (n) => 2, step: 2, where: 'الجنبين' },
    { k: 'k2', code: '6003', base: 'H', q: (n) => 2 * (n - 1), step: 2, where: 'بين سكك الدرف (بكل جنب)' },
    { k: 'k3', code: '6012', base: 'H', q: (n) => 2, step: 2, where: 'الجنبين - من برّا' },
    { k: 'k4', code: '6017', base: 'H', q: (n) => 2, step: 2, where: 'غطاء المجرى بالجنبين' },
    { k: 'm1', code: '6014', base: 'W', q: (n) => 1, step: 1, where: 'صندوق الموتور فوق' },
    { k: 'm2', code: '6015', base: 'W', q: (n) => 2, step: 1, where: 'صندوق الموتور (فوق وتحت)' },
    { k: 'm3', code: '6016', base: 'W', q: (n) => 1, step: 1, where: 'غطاء صندوق الموتور' },
    { k: 's1', code: '6005', base: 'W', q: (n) => 1, step: 3, where: 'العتبة تحت' },
    { k: 's2', code: '6006', base: 'W', q: (n) => 1, step: 3, where: 'الغطاء (تحت صندوق الموتور)' },
    { k: 'p1', code: '6007', base: 'W', q: (n) => n, step: 4, where: 'فوقاني كل درفة' },
    { k: 'p2', code: '6011', base: 'W', q: (n) => n, step: 4, where: 'تحتاني كل درفة' },
    { k: 'p3', code: '6010', base: 'P', q: (n) => 2 * n, step: 4, where: 'قوائم الدرف' },
    { k: 'p4', code: '6008', base: 'W', q: (n) => n - 1, step: 4, where: 'التعشيق بين الدرف' },
    { k: 'p5', code: '6004', base: 'P', q: (n) => 2, step: 7, where: 'جنبين الدرفة الثابتة القلّابة' },
  ];
  // الإكسسوارات (كميات تقديرية لأول نظام - بتنعدّل)
  const ACC = [
    { k: 'a1', tr: 'Tüp Motor', ar: 'موتور أنبوبي', q: () => 1, u: 'قطعة', step: 1 },
    { k: 'a2', tr: 'Tambur', ar: 'طمبور (أسطوانة اللف)', q: () => 1, u: 'قطعة', step: 1 },
    { k: 'a3', tr: 'Dişli', ar: 'ترس (مسنّن)', q: () => 2, u: 'قطعة', step: 1 },
    { k: 'a4', tr: 'Kasnak', ar: 'بكرة', q: () => 2, u: 'قطعة', step: 1 },
    { k: 'a5', tr: 'Zincir', ar: 'جنزير', q: (n, W, H) => +(2 * H / 1000).toFixed(2), u: 'متر', step: 5 },
    { k: 'a6', tr: 'Motor bağlantı ankrajı takım', ar: 'طقم تثبيت وصلة الموتور', q: () => 1, u: 'طقم', step: 1 },
    { k: 'a7', tr: 'Kasa taban adaptör takım', ar: 'طقم أدابتور قاعدة الحلق', q: () => 1, u: 'طقم', step: 3 },
    { k: 'a8', tr: 'Kasa kanat adaptör takım', ar: 'طقم أدابتور حلق-درفة', q: () => 1, u: 'طقم', step: 4 },
    { k: 'a9', tr: 'Baza kapak yan adaptör takım', ar: 'طقم أدابتور جانبي لغطاء القاعدة', q: () => 1, u: 'طقم', step: 3 },
    { k: 'a10', tr: 'Vasistas kanat üst adaptör takım', ar: 'طقم أدابتور علوي للقلّاب', q: () => 1, u: 'طقم', step: 7 },
    { k: 'a11', tr: 'Vasistas kanat alt adaptör takım', ar: 'طقم أدابتور سفلي للقلّاب', q: () => 1, u: 'طقم', step: 7 },
    { k: 'a12', tr: 'Vasistas Makas', ar: 'مقص القلّاب (للتنظيف)', q: () => 2, u: 'قطعة', step: 7 },
    { k: 'a13', tr: 'İkinci Kanat Makas', ar: 'مقص الدرفة التانية', q: () => 2, u: 'قطعة', step: 6 },
    { k: 'a14', tr: 'Kanat Ayar Braketi', ar: 'براكيت ضبط الدرفة', q: (n) => 2 * n, u: 'قطعة', step: 5 },
    { k: 'a15', tr: 'İspanyolet', ar: 'إسبانيوليت (قفل)', q: () => 1, u: 'قطعة', step: 7 },
    { k: 'a16', tr: 'Pim Karşılık', ar: 'مقابل البن', q: () => 2, u: 'قطعة', step: 7 },
    { k: 'a17', tr: 'Mandallı Kol', ar: 'مسكة بلسان', q: () => 1, u: 'قطعة', step: 7 },
    { k: 'a18', tr: 'Gömme Kol', ar: 'مسكة غاطسة', q: () => 1, u: 'قطعة', step: 7 },
    { k: 'a19', tr: 'Kumanda', ar: 'ريموت', q: () => 1, u: 'قطعة', step: 8 },
    { k: 'g1', tr: 'Kasa contası', ar: 'جلدة الحلق', q: (n, W, H) => +(2 * H / 1000).toFixed(2), u: 'متر', step: 2 },
    { k: 'g2', tr: 'Bini contası', ar: 'جلدة التراكب', q: (n, W) => +((n - 1) * W / 1000).toFixed(2), u: 'متر', step: 4 },
    { k: 'g3', tr: 'Sıkıştırma contası', ar: 'جلدة الضغط', q: (n, W) => +(2 * n * W / 1000).toFixed(2), u: 'متر', step: 4 },
    { k: 'g4', tr: 'Yalıtım contası', ar: 'جلدة العزل', q: (n, W) => +(2 * W / 1000).toFixed(2), u: 'متر', step: 3 },
    { k: 'g5', tr: '47x700 Kıl fitil', ar: 'فرشاة (فتيل) 47×700', q: (n, W, H) => +(2 * H / 1000).toFixed(2), u: 'متر', step: 2 },
  ];
  const STEPS = [
    { n: 1, t: 'صندوق الموتور', d: 'قص بروفيلات الصندوق 6014 و6015 (2) والغطاء 6016 بطول العرض. الموتور الأنبوبي جوّا الطمبور، وعالطرفين الترس والبكرة والجنزير وتثبيت وصلة الموتور - بالترتيب.' },
    { n: 2, t: 'الحلق (الجنبين)', d: 'بروفيل الحلق 6002 بالجنبين، وجواته شفرات السكك 6003 بين الدرف و6012 من برّا، وغطاء المجرى 6017. جلدة الحلق والفرشاة.' },
    { n: 3, t: 'العتبة والقاعدة', d: 'العتبة 6005 تحت والغطاء 6006 تحت صندوق الموتور، مع أدابتورات القاعدة. فحص ميزان وتثبيت (أنكراج).' },
    { n: 4, t: 'تجميع الدرف', d: 'كل درفة: فوقاني 6007 + تحتاني 6011 + قائمين 6010 + الزجاج، والتعشيق 6008 بين الدرف. الجلدات وأدابتور حلق-درفة.' },
    { n: 5, t: 'أول درفة متحركة', d: 'تنقعد بسكتها، وبالميزان بينربط الجنزير عالطرفين. براكيتات الضبط.' },
    { n: 6, t: 'الدرفة التانية', d: 'بسكتها التانية مع مقص الدرفة التانية، وربط الجنزير.' },
    { n: 7, t: 'الدرفة الثابتة القلّابة (للتنظيف)', d: 'الدرفة التحتانية مع جنبين 6004، أدابتورات القلّاب فوق وتحت، مقصات القلّاب، الإسبانيوليت والمسكات - بتقلب لجوّا لتنظيف الزجاج من برّا.' },
    { n: 8, t: 'الريموت والمعايرة', d: 'كبسة الرفع لحد ما يسكّر الزجاج كلّو، وبعدين كبسة المعايرة (Kalibre) ورا الريموت.' },
  ];
  const DED_KEY = 'mzGiyDed';
  const r0 = (x) => Math.round(x);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function panelsOf(it) { const n = Math.round(+it.giyPanels || 3); return Math.max(2, Math.min(4, n)); }
  function defaultDed() { try { return JSON.parse(localStorage.getItem(DED_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function dedOf(it) { return Object.assign({}, defaultDed(), (it && it.giyDed) || {}); }
  // الحساب: كل سطر طول = الأساس − التخصيم، والكمية = المحسوبة أو اليدوية
  // 2026-12-05 (حمدي: "عندي مثلا 6.5 متر فبدي اقسمهم ل 3 اقسام كل قسم فيه سيستم"): أقسام بالعرض، كل قسم نظام كامل
  // لحالو (صندوق موتور، حلق، درف، موتور...). it.giyMods = العدد، it.giyModW = عروض يدوية (مم) اختيارية - الباقي بيتقسم بالتساوي.
  function modsOf(it) {
    const W = Math.max(300, +it.width || 3000), m = Math.max(1, Math.min(8, Math.round(+it.giyMods || 1)));
    if (m === 1) return [W];
    const man = Array.isArray(it.giyModW) ? it.giyModW.slice(0, m).map((x) => +x || 0) : [];
    while (man.length < m) man.push(0);
    const fixed = man.filter((x) => x > 0), free = man.filter((x) => !(x > 0)).length;
    const restEach = free ? (W - fixed.reduce((a, b) => a + b, 0)) / free : 0;
    if (free && restEach < 300) return Array.from({ length: m }, () => r0(W / m)); // العروض اليدوية ما بتزبط → بالتساوي
    const out = man.map((x) => (x > 0 ? r0(x) : r0(restEach)));
    const diff = W - out.reduce((a, b) => a + b, 0); out[out.length - 1] += diff; // التقريب عآخر قسم
    return out;
  }
  function calc(it) {
    const ws = modsOf(it);
    const groups = []; ws.forEach((w) => { const g = groups.find((x) => x.w === w); if (g) g.cnt++; else groups.push({ w, cnt: 1 }); });
    const parts = groups.map((g) => Object.assign(calcOne(Object.assign({}, it, { width: g.w })), { cnt: g.cnt }));
    const W = Math.max(300, +it.width || 3000);
    if (ws.length === 1) return Object.assign(parts[0], { W, mods: ws, glasses: [parts[0].glass] });
    const cut = []; parts.forEach((pp) => pp.cut.forEach((r) => {
      const qty = r.qty * pp.cnt, ex = cut.find((x) => x.code === r.code && x.len === r.len && x.k === r.k);
      if (ex) { ex.qty += qty; ex.totM = +(ex.len * ex.qty / 1000).toFixed(2); ex.kg = +(ex.len * ex.qty / 1000 * PROFILES[ex.code].kg).toFixed(2); }
      else cut.push(Object.assign({}, r, { qty, totM: +(r.len * qty / 1000).toFixed(2), kg: +(r.len * qty / 1000 * PROFILES[r.code].kg).toFixed(2), where: r.where + (groups.length > 1 && r.base === 'W' ? ' (قسم ' + r.len + ')' : '') }));
    }));
    const glasses = parts.map((pp) => Object.assign({}, pp.glass, { qty: pp.glass.qty * pp.cnt, m2: +(pp.glass.m2 * pp.cnt).toFixed(2) }));
    const acc = parts[0].acc.map((a) => { const q = parts.reduce((sum, pp) => sum + (pp.acc.find((x) => x.k === a.k).qty * pp.cnt), 0); return Object.assign({}, a, { qty: a.u === 'متر' ? +q.toFixed(2) : q }); });
    const kg = +cut.reduce((t, c) => t + c.kg, 0).toFixed(2);
    return Object.assign({}, parts[0], { W, mods: ws, cut, glasses, glass: glasses[0], acc, kg, allZero: parts.every((pp) => pp.allZero) });
  }
  function calcOne(it) {
    const W = Math.max(300, +it.width || 3000), H = Math.max(300, +it.height || 2500), n = panelsOf(it), D = dedOf(it);
    const P = H / n;
    const baseOf = (b) => (b === 'W' ? W : b === 'H' ? H : P);
    const cut = CUT_ROWS.map((r) => {
      const d = D[r.k] || {}, ded = +d.d || 0, q = (d.q != null && d.q !== '' && isFinite(+d.q)) ? +d.q : r.q(n);
      const len = r0(baseOf(r.base) - ded), p = PROFILES[r.code];
      return { k: r.k, code: r.code, tr: p.tr, ar: p.ar, base: r.base, ded, len, qty: q, totM: +(len * q / 1000).toFixed(2), kg: +(len * q / 1000 * p.kg).toFixed(2), where: r.where, step: r.step };
    });
    const gd = D.gw || {}, gh = D.gh || {};
    const glass = { w: r0(W - (+gd.d || 0)), h: r0(P - (+gh.d || 0)), qty: n, dw: +gd.d || 0, dh: +gh.d || 0 };
    glass.m2 = +(glass.w * glass.h * n / 1e6).toFixed(2);
    const acc = ACC.map((a) => { const d = D[a.k] || {}; const q = (d.q != null && d.q !== '' && isFinite(+d.q)) ? +d.q : a.q(n, W, H); return { k: a.k, tr: a.tr, ar: a.ar, qty: q, u: a.u, step: a.step }; });
    const kg = +cut.reduce((s, c) => s + c.kg, 0).toFixed(2);
    return { W, H, n, P: r0(P), cut, glass, acc, kg, allZero: cut.every((c) => !c.ded) && !glass.dw && !glass.dh };
  }

  /* ---------- الرسمة 2D (المصمم والطباعة) ---------- */
  function svg(it, opts) {
    opts = opts || {};
    const c = calc(it), W = c.W, H = c.H, n = c.n, ws = c.mods;
    const VW = 600, k = Math.min((VW - 80) / W, 520 / H), h = H * k, Y = 30;
    let s = `<svg viewBox="0 0 ${VW} ${h + 100}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;font-family:Tahoma,Arial">`;
    s += `<rect x="0" y="0" width="${VW}" height="${h + 100}" fill="#fff" rx="6"/>`;
    let X = 40; const X0 = 40, wAll = W * k;
    ws.forEach((mw, mi) => {
    const w = mw * k, gl = (c.glasses.find((g) => g.w === r0(mw - (c.glass.dw || 0))) || c.glass);
    const side = 90 * k, box = 152 * k, sill = 22 * k;
    const ih = h - box - sill, ph = ih / n;
    s += `<rect x="${X}" y="${Y}" width="${w}" height="${h}" fill="#e5e7eb" stroke="#111" stroke-width="1.6"/>`;
    s += `<rect x="${X}" y="${Y}" width="${w}" height="${box}" fill="#9ca3af" stroke="#111"/><text x="${X + w / 2}" y="${Y + box / 2 + 4}" font-size="${ws.length > 2 ? 9 : 11}" text-anchor="middle" fill="#111">${ws.length > 1 ? 'قسم ' + (mi + 1) + ' - ' : ''}صندوق الموتور${ws.length > 2 ? '' : ' 6014/6015/6016'}</text>`;
    s += `<rect x="${X}" y="${Y + h - sill}" width="${w}" height="${sill}" fill="#6b7280" stroke="#111"/>`;
    s += `<rect x="${X}" y="${Y}" width="${side}" height="${h}" fill="#9ca3af" stroke="#111"/><rect x="${X + w - side}" y="${Y}" width="${side}" height="${h}" fill="#9ca3af" stroke="#111"/>`;
    for (let i = 0; i < n; i++) {
      const py = Y + box + ih - (i + 1) * ph;
      const fixed = i === 0;
      s += `<rect x="${X + side}" y="${py}" width="${w - 2 * side}" height="${ph}" fill="${fixed ? '#cfe8f3' : '#dbeafe'}" stroke="#1f2937" stroke-width="1.2"/>`;
      s += `<rect x="${X + side + 5}" y="${py + 5}" width="${Math.max(1, w - 2 * side - 10)}" height="${Math.max(1, ph - 10)}" fill="none" stroke="#60a5fa" stroke-width="0.8"/>`;
      s += `<text x="${X + w / 2}" y="${py + ph / 2 + 4}" font-size="${ws.length > 2 ? 8 : 11}" text-anchor="middle" fill="#1e3a8a">${fixed ? (ws.length > 2 ? 'ثابتة قلّابة' : 'ثابتة (قلّابة للتنظيف)') : 'متحركة ' + i} ${gl.w}×${gl.h}</text>`;
      if (!fixed) s += `<path d="M${X + w - side - 16} ${py + ph / 2 + 10} l6 -14 l6 14" fill="none" stroke="#1e3a8a" stroke-width="1.2"/>`;
    }
    if (ws.length > 1) s += `<text x="${X + w / 2}" y="${Y + h + 14}" font-size="11" text-anchor="middle" fill="#0a5f93" font-weight="700" data-giy-mod="${mi}">${mw}</text>`;
    X += w;
    });
    X = X0; const w = wAll;
    const dimY = Y + h + (ws.length > 1 ? 30 : 22);
    s += `<line x1="${X}" y1="${dimY}" x2="${X + w}" y2="${dimY}" stroke="#111"/><text x="${X + w / 2}" y="${dimY + 15}" font-size="13" text-anchor="middle" font-weight="700">${W}</text>`;
    s += `<line x1="${X + w + 18}" y1="${Y}" x2="${X + w + 18}" y2="${Y + h}" stroke="#111"/><text x="${X + w + 24}" y="${Y + h / 2}" font-size="13" font-weight="700" transform="rotate(90 ${X + w + 24} ${Y + h / 2})" text-anchor="middle">${H}</text>`;
    s += `<text x="${VW / 2}" y="${dimY + 34}" font-size="11" fill="#374151" text-anchor="middle">جدار ودرابزين متحرك${ws.length > 1 ? ' - ' + ws.length + ' أقسام' : ''} - ${n} درف (${n - 1} متحركة + 1 ثابتة قلّابة) · الزجاج ${c.glass.w}×${c.glass.h} ×${n}${c.allZero ? ' · التخصيمات صفر (مبدئي)' : ''}</text>`;
    return s + '</svg>';
  }

  /* ---------- ورقة القص للطباعة ---------- */
  function cutSheetHTML(it) {
    const c = calc(it);
    const rows = c.cut.map((r) => `<tr><td><b>${r.code}</b></td><td>${esc(r.ar)}<br><small>${esc(r.tr)}</small></td><td>${r.base === 'W' ? 'العرض' : r.base === 'H' ? 'الطول' : 'طول الدرفة'}${r.ded ? ' − ' + r.ded : ''}</td><td class="n"><b>${r.len}</b></td><td class="n">${r.qty}</td><td class="n">${r.totM}</td><td class="n">${r.kg}</td><td>${esc(r.where)}</td><td class="n">${r.step}</td><td class="ck"></td></tr>`).join('');
    const acc = c.acc.map((a) => `<tr><td>${esc(a.ar)}<br><small>${esc(a.tr)}</small></td><td class="n"><b>${a.qty}</b> ${a.u}</td><td class="n">${a.step}</td><td class="ck"></td></tr>`).join('');
    const steps = STEPS.map((s) => `<li><b>${s.n}. ${esc(s.t)}:</b> ${esc(s.d)}</li>`).join('');
    return `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>ورقة قص جدار ودرابزين متحرك - ${esc(it.label || '')}</title><style>
body{font-family:Tahoma,Arial;margin:14px;color:#111;font-size:12px} h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:14px 0 6px;border-bottom:2px solid #0a5f93}
table{width:100%;border-collapse:collapse} td,th{border:1px solid #9ca3af;padding:4px 5px;text-align:start;vertical-align:top} th{background:#eef2f7} .n{text-align:center;white-space:nowrap} .ck{width:26px}
.warn{background:#fff7ed;border:1px solid #f59e0b;padding:6px 8px;border-radius:6px;margin:6px 0} .grid{display:grid;grid-template-columns:1.1fr 1fr;gap:12px;align-items:start}
@media print{button{display:none} @page{size:A4;margin:10mm}}</style></head><body>
<button onclick="print()" style="float:left;padding:8px 14px;font-size:14px">🖨️ طباعة</button>
<h1>🪟 ورقة القص - جدار ودرابزين متحرك ${esc(it.label || '')}</h1>
<div>المقاس: <b>${c.W} عرض × ${c.H} طول</b> مم${c.mods.length > 1 ? ` · <b>${c.mods.length} أقسام</b> (${c.mods.join(' + ')}) - كل قسم نظام كامل لحالو` : ''} · عدد الدرف: <b>${c.n}</b> (${c.n - 1} متحركة + 1 ثابتة قلّابة) · طول الدرفة الاسمي: ${c.P} مم · وزن الألمنيوم التقريبي: <b>${c.kg} كغ</b></div>
${c.allZero ? '<div class="warn">⚠️ التخصيمات كلها صفر (مبدئياً) - المقاسات اسمية من العرض والطول. عدّل جدول التخصيمات قبل القص الفعلي.</div>' : ''}
<div class="warn">الكميات محسوبة من مقاطع كتالوج المورّد (D01-D06) - راجعها مع أول تصنيع.</div>
<div class="grid"><div>${svg(it)}</div><div><h2>الزجاج</h2><table><tr><th>العرض</th><th>الطول</th><th>العدد</th><th>م²</th></tr>${c.glasses.map((g) => `<tr><td class="n"><b>${g.w}</b></td><td class="n"><b>${g.h}</b></td><td class="n">${g.qty}</td><td class="n">${g.m2}</td></tr>`).join('')}</table>
<h2>مراحل التصنيع والتركيب</h2><ol style="padding-inline-start:18px;margin:0">${steps}</ol></div></div>
<h2>البروفيلات - القص</h2><table><tr><th>الكود</th><th>البروفيل</th><th>الحساب</th><th>طول القص مم</th><th>العدد</th><th>مجموع م</th><th>كغ</th><th>المكان</th><th>مرحلة</th><th>✓</th></tr>${rows}</table>
<h2>الإكسسوارات</h2><table><tr><th>القطعة</th><th>الكمية</th><th>مرحلة</th><th>✓</th></tr>${acc}</table>
<div style="margin-top:10px;color:#6b7280">ميرزونا - ${new Date().toLocaleDateString('en-GB')}</div></body></html>`;
  }
  function printCutSheet(it) {
    const w = window.open('', '_blank'); if (!w) { alert('المتصفح منع النافذة - اسمحلو بالنوافذ المنبثقة'); return null; }
    w.document.open(); w.document.write(cutSheetHTML(it)); w.document.close(); return w;
  }

  /* ---------- جدول التخصيمات ---------- */
  function openDedEditor(it, onSave) {
    const old = document.getElementById('mzGiyDed'); if (old) old.remove();
    const D = dedOf(it), c = calc(it);
    const wrap = document.createElement('div'); wrap.id = 'mzGiyDed';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:100002;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl;font-family:inherit';
    const row = (k, code, name, base, def) => { const d = D[k] || {}; return `<tr><td><b>${code}</b> ${esc(name)}</td><td style="white-space:nowrap">${base} −</td><td><input data-k="${k}" data-f="d" type="number" value="${+d.d || 0}" style="width:70px"></td>${def != null ? `<td><input data-k="${k}" data-f="q" type="number" placeholder="${def}" value="${d.q != null ? d.q : ''}" style="width:60px"></td>` : '<td></td>'}</tr>`; };
    const baseAr = (b) => (b === 'W' ? 'العرض' : b === 'H' ? 'الطول' : 'طول الدرفة');
    wrap.innerHTML = `<div style="background:#fff;border-radius:12px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:14px">
<div style="font-weight:800;font-size:16px;margin-bottom:4px">⚙️ تخصيمات جدار ودرابزين متحرك (مم)</div><div style="font-size:12px;color:#64748b;margin-bottom:8px">طول القص = الأساس − التخصيم. الكمية فاضية = محسوبة لحالها. «احفظ كافتراضي» بيطبّقها على كل بنود الجدار والدرابزين المتحرك الجديدة على هالجهاز.</div>
<table style="width:100%;border-collapse:collapse;font-size:13px"><tr><th style="text-align:start">البروفيل</th><th></th><th>تخصيم</th><th>كمية</th></tr>
${c.cut.map((r) => row(r.k, r.code, r.ar, baseAr(r.base), CUT_ROWS.find((x) => x.k === r.k).q(c.n))).join('')}
${row('gw', '', 'عرض الزجاج', 'العرض', null)}${row('gh', '', 'طول الزجاج', 'طول الدرفة', null)}</table>
<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button id="gdSave" style="flex:1;padding:9px;border:0;border-radius:8px;background:#0a5f93;color:#fff;font-weight:700">✅ احفظ لهالبند</button><button id="gdSaveDef" style="padding:9px;border:1px solid #0a5f93;border-radius:8px;background:#fff;color:#0a5f93;font-weight:700">احفظ كافتراضي</button><button id="gdX" style="padding:9px;border:1px solid #cbd5e1;border-radius:8px;background:#fff">إلغاء</button></div></div>`;
    document.body.appendChild(wrap);
    const collect = () => { const o = {}; wrap.querySelectorAll('input[data-k]').forEach((inp) => { const k = inp.dataset.k, f = inp.dataset.f, v = inp.value.trim(); if (v === '') return; o[k] = o[k] || {}; o[k][f] = +v; }); return o; };
    wrap.querySelector('#gdX').onclick = () => wrap.remove();
    wrap.querySelector('#gdSave').onclick = () => { it.giyDed = collect(); wrap.remove(); onSave && onSave(); };
    wrap.querySelector('#gdSaveDef').onclick = () => { const o = collect(); try { localStorage.setItem(DED_KEY, JSON.stringify(o)); } catch (e) {} it.giyDed = o; wrap.remove(); onSave && onSave(); };
    return wrap;
  }

  /* ---------- الثري دي: فتح/سكر، تنظيف، تفكيك، تركيب مرحلة مرحلة ---------- */
  function buildModel(THREE, it) {
    const ws = modsOf(it); let x0 = -ws.reduce((a, b) => a + b, 0) / 2000;
    let out = null;
    ws.forEach((mw, mi) => {
      const m = buildModule(THREE, Object.assign({}, it, { width: mw }), mi);
      m.root.position.x = x0 + mw / 2000; x0 += mw / 1000;
      if (!out) { out = { root: new THREE.Group(), parts: [], panels: [], dims: Object.assign({}, m.dims, { W: ws.reduce((a, b) => a + b, 0) / 1000, mods: ws.length }) }; }
      out.root.add(m.root); out.parts.push(...m.parts); out.panels.push(...m.panels);
    });
    return out;
  }
  function buildModule(THREE, it, mi) {
    const c = calcOne(it), W = c.W / 1000, H = c.H / 1000, n = c.n;
    const side = 0.09, depth = 0.128, box = 0.152, boxD = 0.15, sill = 0.022;
    const alu = new THREE.MeshStandardMaterial({ color: 0x3b3f44, metalness: 0.5, roughness: 0.42 });
    const alu2 = new THREE.MeshStandardMaterial({ color: 0x55595e, metalness: 0.5, roughness: 0.4 });
    const glassM = new THREE.MeshStandardMaterial({ color: 0x9fc6d6, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const root = new THREE.Group(); const parts = [];
    const add = (geo, mat, x, y, z, step, explode, grp) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; (grp || root).add(m);
      const p = { mesh: m, home: m.position.clone(), step, ex: new THREE.Vector3(explode[0], explode[1], explode[2]) }; parts.push(p); return p; };
    const B = (w, h, d) => new THREE.BoxGeometry(Math.max(0.005, w), Math.max(0.005, h), Math.max(0.005, d));
    // الحلق
    add(B(side, H, depth), alu, -W / 2 + side / 2, H / 2, 0, 2, [-0.5, 0, 0]);
    add(B(side, H, depth), alu, W / 2 - side / 2, H / 2, 0, 2, [0.5, 0, 0]);
    for (let s = 0; s < n - 1; s++) { const z = depth / 2 - (s + 1) * depth / n; add(B(0.012, H - box - sill, 0.006), alu2, -W / 2 + side + 0.006, (H - box + sill) / 2, z, 2, [-0.35, 0, 0]); add(B(0.012, H - box - sill, 0.006), alu2, W / 2 - side - 0.006, (H - box + sill) / 2, z, 2, [0.35, 0, 0]); }
    // صندوق الموتور + الأسطوانة
    add(B(W, box, boxD), alu, 0, H - box / 2, 0, 1, [0, 0.6, 0]);
    const drum = add(new THREE.CylinderGeometry(0.045, 0.045, W - 2 * side, 20), alu2, 0, H - box / 2, 0.01, 1, [0, 0.9, 0.3]); drum.mesh.rotation.z = Math.PI / 2;
    // العتبة والغطاء
    add(B(W, sill, boxD), alu, 0, sill / 2, 0, 3, [0, 0.02, 0.55]); // التفكيك لقدّام (مش تحت الأرض)
    // الدرف: 0 = ثابتة تحت (قلّابة)، 1.. متحركة. كل درفة بسكتها (z)
    const innerW = W - 2 * side, innerH = H - box - sill, ph = innerH / n;
    const panels = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group(); const z = depth / 2 - (i + 0.5) * depth / n; const y0 = sill + i * ph;
      // محور القلب للدرفة الثابتة: الحافة التحتانية
      g.position.set(0, y0, z); root.add(g);
      const fw = 0.045, top = 0.044, bot = 0.03;
      const st = i === 0 ? 7 : 4;
      const ex = (dx, dy, dz) => [dx, dy, dz - 0.25 * (i + 1)];
      add(B(innerW, top, 0.04), alu, 0, ph - top / 2, 0, st, ex(0, 0.18, 0), g);
      add(B(innerW, bot, 0.04), alu, 0, bot / 2, 0, st, ex(0, -0.18, 0), g);
      add(B(fw, ph, 0.04), alu, -innerW / 2 + fw / 2, ph / 2, 0, st, ex(-0.25, 0, 0), g);
      add(B(fw, ph, 0.04), alu, innerW / 2 - fw / 2, ph / 2, 0, st, ex(0.25, 0, 0), g);
      const gl = add(B(innerW - 2 * fw, ph - top - bot, 0.02), glassM, 0, bot + (ph - top - bot) / 2, 0, st, ex(0, 0, -0.15), g); gl.mesh.castShadow = false;
      panels.push({ g, y0, z, i, mi });
    }
    return { root, parts, panels, dims: { W, H, ph, sill, n } };
  }
  function openViewer(it, opts) {
    opts = opts || {};
    const THREE = root.THREE;
    const old = document.getElementById('mzGiyViewer'); if (old) old.remove();
    const wrap = document.createElement('div'); wrap.id = 'mzGiyViewer';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:100001;background:#0f172a;display:flex;flex-direction:column;direction:rtl;font-family:inherit';
    wrap.innerHTML = `<div style="display:flex;gap:6px;align-items:center;padding:8px 10px;background:#0b2433;color:#fff;flex-wrap:wrap">
<b style="flex:1;font-size:15px">🪟 جدار ودرابزين متحرك ${esc(it.label || '')} - ${it.width}×${it.height}</b>
<button data-a="open" class="gb">⬇️ افتح (بلكون)</button><button data-a="close" class="gb">⬆️ سكّر (جدار كامل)</button><button data-a="clean" class="gb" title="الدرف بتنزل أول (درابزين) وبعدين الثابتة التحتانية بتنقلب لجوّا">🧽 وضع التنظيف</button>
<button data-a="explode" class="gb">🔩 فكّك القطع</button><button data-a="steps" class="gb">🧩 ركّب مرحلة مرحلة</button><button data-a="cut" class="gb">🖨️ ورقة القص</button><button data-a="ded" class="gb">⚙️ التخصيمات</button><button data-a="x" class="gb">✕</button></div>
<div id="gyCv" style="flex:1;min-height:0;position:relative"></div>
<div id="gyStep" style="display:none;background:#fff;padding:8px 12px;font-size:14px;align-items:center;gap:8px"><button data-a="prev" class="gb2">→ السابقة</button><div id="gyStepTxt" style="flex:1"></div><button data-a="next" class="gb2">التالية ←</button></div>
<style>#mzGiyViewer .gb{padding:7px 10px;border-radius:8px;border:1px solid #334155;background:#fff;color:#0b2433;font-weight:700;cursor:pointer;font-family:inherit}#mzGiyViewer .gb.on{background:#19a7ff;color:#fff}#mzGiyViewer .gb2{padding:7px 12px;border-radius:8px;border:1px solid #0a5f93;background:#eaf5fc;font-weight:700;cursor:pointer;font-family:inherit}</style>`;
    document.body.appendChild(wrap);
    const host = wrap.querySelector('#gyCv');
    const api = { state: { open: 0, clean: 0, explode: 0, step: 0 }, wrap };
    let renderer = null, raf = 0;
    const close = () => { cancelAnimationFrame(raf); try { renderer && renderer.dispose(); } catch (e) {} wrap.remove(); };
    if (!THREE || !THREE.WebGLRenderer) { host.innerHTML = '<p style="color:#fff;padding:20px">⚠️ مكتبة الثري دي مش محمّلة - ورقة القص والتخصيمات شغالين.</p>'; }
    let model = null, scene, camera, controls;
    if (THREE && THREE.WebGLRenderer) {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = true;
        host.appendChild(renderer.domElement); renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
        scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe9f1);
        scene.add(new THREE.AmbientLight(0xffffff, 0.75)); const sun = new THREE.DirectionalLight(0xffffff, 0.8); sun.position.set(4, 8, 6); sun.castShadow = true; scene.add(sun);
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0xcbbfa8, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
        model = buildModel(THREE, it); scene.add(model.root);
        const R = Math.max(model.dims.W, model.dims.H) * 1.35 + 1;
        camera = new THREE.PerspectiveCamera(45, 1, 0.05, 200); camera.position.set(R * 0.55, model.dims.H * 0.6, R); camera.lookAt(0, model.dims.H / 2, 0);
        if (THREE.OrbitControls) { controls = new THREE.OrbitControls(camera, renderer.domElement); controls.target.set(0, model.dims.H / 2, 0); controls.maxPolarAngle = Math.PI * 0.495; controls.update(); }
      } catch (e) { host.innerHTML = '<p style="color:#fff;padding:20px">⚠️ ' + esc(e.message) + '</p>'; model = null; }
    }
    const target = { open: 0, clean: 0, explode: 0 };
    function apply() {
      if (!model) return; const s = api.state, d = model.dims;
      // فتح: الدرف المتحركة بتنزل ورا الثابتة (بلكون). تنظيف: الثابتة بتقلب لجوّا 25°
      model.panels.forEach((p) => { if (p.i === 0) { p.g.rotation.x = s.clean * 0.44; p.g.position.y = p.y0; } else { p.g.position.y = p.y0 - s.open * (p.y0 - d.sill); } });
      model.parts.forEach((p) => {
        const vis = !s.stepMode || p.step <= s.step; p.mesh.visible = vis;
        p.mesh.position.set(p.home.x + p.ex.x * s.explode, p.home.y + p.ex.y * s.explode, p.home.z + p.ex.z * s.explode);
        if (p.mesh.material && p.mesh.material.emissive) { if (!p._mat) { p._mat = p.mesh.material; } }
        if (s.stepMode && p.step === s.step && p._mat && p._mat.color && p._mat.opacity === 1) { if (!p._hi) p._hi = p._mat.clone(); p._hi.emissive && p._hi.emissive.setHex(0x0b6fb0); if (p._hi.color) p._hi.color.setHex(0x1d8fd8); p.mesh.material = p._hi; } else if (p._mat) p.mesh.material = p._mat;
      });
    }
    function resize() { if (!renderer) return; const w = host.clientWidth || 800, h = host.clientHeight || 500; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    function loop() { raf = requestAnimationFrame(loop); const s = api.state; let moving = false;
      // 2026-12-06 (حمدي: "قاعدة التنظيف ما بيفتح الا لما الشكل بصير درابزين"): التنظيف بالترتيب - الدرف بتنزل أول
      // (بيصير درابزين) وبعدين الثابتة بتنقلب؛ والسكر بالعكس: بترجع الثابتة دغري وبعدين بتطلع الدرف.
      const eff = { open: (target.open < s.open && s.clean > 0.03) ? s.open : target.open, clean: (target.clean > s.clean && s.open < 0.97) ? s.clean : target.clean, explode: target.explode };
      const now = performance.now(), dt = Math.min(0.1, ((now - (api._t || now)) / 1000) || 0.016); api._t = now;
      // 2026-12-06 (حمدي: "الدرف بتنزل وبتطلع عالبطيء اصلا" + "بدي السرعة بطيئة كتير"): متل الموتور الحقيقي -
      // النزول/الطلوع كلّو 8 ثواني بسرعة ثابتة، والقلب للتنظيف 3 ثواني. (__mzGiyTestSpeed للفحوصات بس)
      const TS = root.__mzGiyTestSpeed || 1, SPD = { open: TS / 8, clean: TS / 3 };
      ['open', 'clean', 'explode'].forEach((k) => { const dv = eff[k] - s[k]; if (Math.abs(dv) > 0.002) { s[k] += SPD[k] ? Math.sign(dv) * Math.min(Math.abs(dv), dt * SPD[k]) : dv * Math.min(1, dt * 4.5); moving = true; } else s[k] = eff[k]; });
      apply(); controls && controls.update(); renderer && renderer.render(scene, camera); }
    if (renderer) { resize(); window.addEventListener('resize', resize); loop(); }
    const stepBar = wrap.querySelector('#gyStep'), stepTxt = wrap.querySelector('#gyStepTxt');
    function showStep() { const st = STEPS[api.state.step - 1]; stepTxt.innerHTML = '<b>المرحلة ' + st.n + ' من ' + STEPS.length + ': ' + esc(st.t) + '</b><br><span style="font-size:13px;color:#334155">' + esc(st.d) + '</span>'; apply(); }
    const btn = (a) => wrap.querySelector('[data-a="' + a + '"]');
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'x') return close();
      if (a === 'open') { target.open = 1; target.clean = 0; btn('clean').classList.remove('on'); }
      if (a === 'open' || a === 'close' || a === 'clean') { /* بيمشي بالترتيب من حلقة الرسم */ }
      if (a === 'close') { target.open = 0; target.clean = 0; btn('clean').classList.remove('on'); }
      if (a === 'clean') { target.clean = target.clean ? 0 : 1; if (target.clean) target.open = 1; btn('clean').classList.toggle('on', !!target.clean); }
      if (a === 'explode') { target.explode = target.explode ? 0 : 1; btn('explode').classList.toggle('on', !!target.explode); }
      if (a === 'steps') { api.state.stepMode = !api.state.stepMode; btn('steps').classList.toggle('on', api.state.stepMode); stepBar.style.display = api.state.stepMode ? 'flex' : 'none'; if (api.state.stepMode) { api.state.step = 1; target.explode = 0.35; target.open = 0; target.clean = 0; btn('clean').classList.remove('on'); btn('explode').classList.remove('on'); showStep(); } else { target.explode = 0; apply(); } }
      if (a === 'next' && api.state.step < STEPS.length) { api.state.step++; showStep(); }
      if (a === 'prev' && api.state.step > 1) { api.state.step--; showStep(); }
      if (a === 'cut') printCutSheet(it);
      if (a === 'ded') openDedEditor(it, () => { opts.onChange && opts.onChange(); });
    });
    api.close = close; api.target = target; api.model = model; api.stepsCount = STEPS.length;
    return api;
  }

  root.MzGiyotin = { buildModel, modsOf, calcOne, PROFILES, CUT_ROWS, ACC, STEPS, calc, svg, cutSheetHTML, printCutSheet, openDedEditor, openViewer, panelsOf, DED_KEY };
})(typeof window !== 'undefined' ? window : globalThis);
