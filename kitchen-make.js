/* =====================================================================================
   🪚 ميرزونا - تفاصيل تصنيع المطبخ (2026-12-22)
   طلب حمدي: "على هوا القياسات اللي نحن معتمدينها تعطيني تفاصيل الخشب اللي لازم يركب وأنواعه بالسوق، ومقاسات التفصيل:
   كم قطعة حيلزمني، وين كل قطعة مكانها، قديش الأبعاد... تفاصيل التصنيع كاملة، لأنه خبرتنا بالألمنيوم... والدرف الخارجية
   (خشب عم يلمع، خشب بحسه نحاس)... والمفصلات شو هي وشو قياساتها، أو الهيدروليك... ابنيلي هذا الشيء بالسيستم".
   - بيقرا نفس التصميم (المسقط والكباين والشكل) وبيطلع: كل كبينة برقمها ومكانها، قطع الهيكل بمقاس القص (مم) والحفّة،
     الدرف والأدراج بمقاسها وتشطيبها، الإكسسوارات بعددها ومقاسها، ومجموع الألواح والشريط والجولا والوزرة.
   - قواعد البنية (سماكات وفراغات) بأول الملف، وكل رقم مبدئي معلّم ⚠ بالورقة: لازم يتأكد من المورد أو بالموقع.
   - بلا أي سعر (المستودع عام).
   ===================================================================================== */
(function (root) {
  'use strict';
  var K = root.MZK || (typeof require !== 'undefined' ? require('./kitchen-core.js') : null);

  /* ── قواعد البنية (سم). نفس أرقام الثري دي: رجل 10، سفلي 72 بعمق 58، علوي 72 بعمق 35 على ارتفاع 145، عمود 214 ── */
  var R = {
    T: 1.8,        // سماكة لوح الهيكل والدرف
    BACK: 0.4,     // ظهر HDF
    GAP: 0.3,      // فراغ الدرف (3 مم)
    GOLA: 3.0,     // ⚠ مكان بروفيل الجولا L فوق الدرف السفلية وبين الأدراج (C)، حسب البروفيل المعتمد
    GOLA_UP: 3.0,  // ⚠ الأرضية بالعلوي بتطلع لفوق هالقد ليركب بروفيل المسكة تحت الدرفة
    PLINTH: 10, BASE_H: 72, BASE_D: 58, TOP: 4, WALL_Y: 145, UP_H: 72, UP_D: 35, TALL_H: 214,
    RAIL: 10,      // عرض الرابط العلوي بالسفلي
    OVEN: 60, MICRO: 38, LOW_DOOR: 75   // ⚠ فتحة الفرن والميكرويف بالعمود حسب ورقة تركيب الجهاز
  };
  var RUN_N = { A: 'الحيط الأساسي', B: 'الضلع التاني', C: 'الضلع التالت', D: 'الحيط المقابل' };
  var LVL_N = { base: 'تحت', up: 'فوق', tier: 'الصف التاني (لعند السقف)' };
  var COL_N = { white: 'أبيض', anthracite: 'رمادي فحمي', black: 'أسود', champagne: 'شامبين', oak: 'سنديان', walnut: 'جوزي', beige: 'بيج مطفي' };
  /* أسماء الإكسسوارات يلي بالكتالوج ومقاساتها (نفس أكواد «اختيارك») */
  var HW = {
    '813034': ['مفصلة هيدروليك (إغلاق هادئ)', 'كاس 35 مم، فتحة 110°، تركيب فوق الجنب. مركز الكاس 22.5 مم من حافة الدرفة، والمفصلة 10 سم من فوق ومن تحت'],
    '817111': ['زند رفع درفة (هيدروليك غاز)', '⚠ قوته حسب وزن الدرفة (مكتوب جنب كل درفة قلاب)، من جدول المورد'],
    '817121': ['مكنة رفع درفتين (تنطوي لفوق)', 'طقم لكل خزانة، ⚠ حسب ارتفاع الخزانة 72 وعرضها من ورقة المورد'],
    '811627': ['سكة تاندوم 50', 'طول 50 سم لعمق خزانة 58، سحب كامل مع إغلاق هادئ'],
    '821054': ['سكة مع جنب وسط (جناب الدرج معدن)', '⚠ قص الأرضية والظهر حسب كتالوج الجنب (المعادلات تحت)'],
    '26021': ['رجل مع قاعدة 16-10', 'رجل بلاستيك قابلة للتعديل 10 إلى 16 سم، 4 لكل خزانة سفلية'],
    '403194': ['ستاند تعليق جداري', '']
  };

  function r1(v) { return Math.round(v * 10) / 10; }
  function mm(v) { return Math.round(v * 10); }
  function lvlColor(look, lvl) { return lvl === 'up' && look.color2 ? look.color2 : look.color; }

  /* نوع البنية لكل قطعة من الكتالوج */
  function kindOf(m, lvl) {
    var a = K.BY[m.a]; if (!a) return 'none';
    if (m.a === 'filler') return 'filler';
    if (/^(gap|window|hood)$/.test(m.a)) return 'none';
    if (lvl === 'base' && /^(washer|dish|fridge|fridge2|freezer|range|minif)$/.test(m.a)) return 'free';
    if (a.where === 'corner') return 'corner';
    if (m.a === 'tower') return 'tower';
    if (a.where === 'tall') return 'tall';
    return lvl === 'up' ? 'up' : 'base';
  }

  /* الدرف والوجوه لكل نوع (عرض × ارتفاع، سم) */
  function fronts(m, kind, lvl, gola, H) {
    var a = K.BY[m.a], an = a.anim, W = m.w, g = R.GAP, out = [];
    function door(n, w, h, note) { out.push({ n: n, q: 1, w: r1(w), h: r1(h), note: note || '' }); }
    function doors(h, label) { if (W > 60) { door((label || 'درفة') + ' شمال', W / 2 - g, h); door((label || 'درفة') + ' يمين', W / 2 - g, h); } else door(label || 'درفة', W - g, h); }
    if (kind === 'base' || kind === 'corner') {
      var hb = gola ? H - R.GOLA : H - g;
      if (kind === 'corner') { door('درفة الزاوية (مفصلات)', 45 - g, hb); return out; }
      if (an === 'drawers') { var n3 = 3, av = gola ? H - R.GOLA - 2 * R.GOLA : H - 3 * g, each = av / n3;
        for (var i = 0; i < n3; i++) { if (i === 0 && m.a === 'hob') door('وجه ثابت قدام جسم الغاز', W - g, each, 'ما بيسحب'); else door('وجه درج ' + (m.a === 'hob' ? i : i + 1) + (i === 0 ? ' (فوق)' : ''), W - g, each); } return out; }
      if (an === 'wire') { var av2 = gola ? H - R.GOLA - R.GOLA : H - 2 * g; door('وجه درج شبك 1 (فوق)', W - g, av2 / 2); door('وجه درج شبك 2', W - g, av2 / 2); return out; }
      if (an === 'waste' || an === 'pull' || an === 'magic' || an === 'plates' || an === 'flip') { door('وجه السحب', W - g, hb, 'بيتركب عالإكسسوار نفسه'); return out; }
      doors(hb); return out;
    }
    if (kind === 'up') {
      var hu = H - g;
      if (m.a === 'micro' || m.a === 'open') return out;
      if (an === 'bifold') { door('درفة رفع فوقانية', W - g, (H - 2 * g) / 2); door('درفة رفع تحتانية', W - g, (H - 2 * g) / 2); return out; }
      if (an === 'flap' || an === 'lift' || an === 'elift' || an === 'rack') { door('درفة قلاب لفوق', W - g, hu); return out; }
      if (m.a === 'hoodbi') { door('درفة فوق الشفاط (بتنفتح للبربيش)', W - g, H - 9 - g, '⚠ ارتفاع الشفاط المخفي 9 سم حسب الجهاز'); return out; }
      doors(hu); return out;
    }
    if (kind === 'tier') { var lv = K.tierLeaves(W); if (lv === 2) { door('درفة شمال', W / 2 - g, H - g); door('درفة يمين', W / 2 - g, H - g); } else door('درفة', W - g, H - g); return out; }
    if (kind === 'tower') { var lower = R.LOW_DOOR, used = lower + R.OVEN + R.T + R.MICRO + R.T;   // الرف تحت الفرن ضمن الـ 75
      door('درفة تحت الفرن', W - g, lower - g); door('درفة فوق الميكرويف', W - g, H - used - g); return out; }
    if (kind === 'tall') { doors(H - g); return out; }
    return out;
  }

  /* قطع الهيكل لصندوق (سفلي/علوي/عمود/صف تاني) */
  function box(W, H, D, o) {
    var T = R.T, p = [], iw = W - 2 * T;
    function add(n, q, L, Wd, edge, mat, note) { p.push({ n: n, q: q, L: r1(L), W: r1(Wd), edge: edge || '', mat: mat || 'carcass', note: note || '' }); }
    add('جنب', 2, H, D, 'طول قدام');
    add('أرضية', 1, iw, D, 'طول قدام', null, o.bottomNote || '');
    if (o.rails) { if (!o.gola) add('رابط علوي قدام', 1, iw, R.RAIL, 'طول قدام'); add('رابط علوي ورا', 1, iw, R.RAIL, ''); }
    else add('سقف', 1, iw, D, 'طول قدام', null, o.topNote || '');
    (o.fixed || []).forEach(function (f) { add(f[0], 1, iw, D - 2, 'طول قدام', null, f[1]); });
    if (o.shelves) add('رف (بينشال)', o.shelves, iw - 0.2, D - (o.up ? 3 : 5), 'طول قدام');
    if (o.glassShelves) add('رف زجاج 6 مم سيكوريت', o.glassShelves, iw - 0.4, D - 5, 'حواف مصقولة', 'glass');
    if (o.blind) add('لوح أعمى (ورا كباين الضلع)', 1, o.blind, H, 'طول ظاهر', null, 'مثبت قدام الجزء الأعمى');
    if (o.back !== false) add('ظهر HDF 4 مم', 1, W - R.BACK, H - R.BACK, '', 'back', o.backNote || 'بيتسمّر عالخلف');
    return p;
  }

  function weightKg(w, h) { return Math.round(w * h * R.T * 0.00075 * 10) / 10; }   // ⚠ MDF تقريباً 750 كغ/م³

  /* التصميم كامل → تفاصيل التصنيع */
  function make(d, look) {
    look = look || {};
    var gola = look.handle === 'gola', tH = K.tierH(d), cabs = [], fill = [], sides = [];
    var rl = K.runs(d);
    rl.forEach(function (r) {
      var tf = K.tier(d, r);
      ['base', 'up'].forEach(function (lvl) {
        var p = K.runStart(d, r), n = 0;
        (d[lvl][r] || []).forEach(function (m, i) {
          var w = K.footprint(m), kind = kindOf(m, lvl), a = K.BY[m.a], at = p; p += w;
          if (kind === 'none' || kind === 'free') return;
          var id = r + (lvl === 'up' ? 'U' : '') + (++n), place = RUN_N[r] + '، ' + LVL_N[lvl] + '، من ' + r1(at - K.runStart(d, r)) + ' لـ ' + r1(at - K.runStart(d, r) + w) + ' سم';
          var col = lvlColor(look, lvl);
          if (kind === 'filler') { if (lvl === 'up' && K.upOverTallFill(d, r, i)) { n--; return; }
            var tall = lvl === 'base' && K.tallFill(d, r, i), fh = lvl === 'up' ? R.UP_H : tall ? R.TALL_H : R.BASE_H;
            fill.push({ id: id, place: place, w: m.w, h: fh, color: look.color, deep: false, tall: tall });
            return; }
          var c = { id: id, run: r, lvl: lvl, idx: i, code: m.a, name: a.name + ' ' + m.w, place: place, w: m.w, parts: [], fronts: [], hw: [], notes: [], color: col };
          var H, D;
          if (kind === 'base' || kind === 'corner') {
            H = R.BASE_H; D = R.BASE_D; c.size = [m.w, H, D];
            var shelves = (a.anim === 'door' && m.a !== 'sink') ? 1 : 0;
            c.parts = box(m.w, H, D, { rails: true, gola: gola, shelves: shelves, blind: kind === 'corner' ? 45 : 0,
              backNote: m.a === 'sink' ? 'قص فتحة للمي والتصريف بالموقع' : '', bottomNote: m.a === 'sink' ? 'MDF أخضر مقاوم للرطوبة' : '' });
            if (m.a === 'sink') { c.parts.forEach(function (x) { if (x.mat === 'carcass') x.mat = 'mr'; }); c.notes.push('خزانة المغسلة كلها من MDF أخضر مقاوم للرطوبة، وبلا رف (التمديدات)'); }
            if (gola) c.notes.push('بلا مقابض: الرابط الأمامي بينشال وبيتركب بروفيل جولا L، والجنبين بينقصّوا قصّة بمقاس البروفيل ⚠');
            if (kind === 'corner') c.notes.push(m.ng ? 'زاوية عمياء: نصها (45) ورا كباين الضلع، والدرفة 45 عالممر' : 'الزاوية: 15 سم فراغ ميت بالزاوية + نصها (45) ورا كباين الضلع، والدرفة 45 بعدهم');
            if (a.anim === 'drawers') c.notes.push('3 أدراج بجناب معدن: الأرضية = ' + mm(m.w - 2 * R.T - 7.5) + ' × 476 مم، والظهر = ' + mm(m.w - 2 * R.T - 8.7) + ' مم عرض ⚠ (معادلة تاندم بوكس: العرض الداخلي − 75 و− 87، تتأكد من كتالوج الجنب)');
            if (a.anim === 'wire') c.notes.push('درجين شبك جاهزين من المورد بسككهم: الوجوه بس علينا');
            if (a.anim === 'waste') c.notes.push('السطل بيجي بسكته، الوجه بيتركب عليه');
            if (a.where === 'corner' && a.anim !== 'door') c.notes.push('إكسسوار الزاوية (' + a.name + ') بيجي جاهز: مقاسات التركيب من ورقة المورد ⚠');
          } else if (kind === 'up') {
            H = R.UP_H; D = R.UP_D; c.size = [m.w, H, D];
            var glass = m.g && K.glassOk(m), sh = glass ? 0 : (m.a === 'hoodbi' || m.a === 'micro') ? 0 : m.a === 'open' ? 3 : 1;
            c.parts = box(m.w, H, D, { rails: false, up: true, shelves: sh, glassShelves: glass ? 2 : 0, back: m.a !== 'open' ? undefined : false,
              bottomNote: m.a === 'hoodbi' ? 'قص فتحة الشفاط حسب ورقة الجهاز ⚠' : gola ? 'بتطلع ' + R.GOLA_UP + ' سم لفوق لبروفيل المسكة' : '',
              topNote: m.a === 'hoodbi' ? 'فتحة بربيش الطرد Ø15 ⚠' : '' });
            c.hw.push({ n: 'معلاق خزانة علوية', q: 2, size: 'قابل للتعديل، مع سكة تعليق عالحيط' });
            if (glass) c.notes.push('الدرفة إطار ألمنيوم أسود رفيع مع زجاج (شغلنا): مقاس الإطار نفس مقاس الدرفة، وإنارة ليد جوّا');
            if (m.a === 'micro') c.notes.push('خزانة مفتوحة للميكرويف: الفتحة حسب الجهاز ⚠');
          } else if (kind === 'tower') {
            H = R.TALL_H; D = R.BASE_D; c.size = [m.w, H, D];
            c.parts = box(m.w, H, D, { rails: false, shelves: 0,
              fixed: [['رف ثابت تحت الفرن', 'وجهه العلوي على ' + R.LOW_DOOR + ' من تحت الخزانة'], ['رف ثابت بين الفرن والميكرويف', 'فتحة الفرن ' + R.OVEN + ' سم ⚠'], ['رف ثابت فوق الميكرويف', 'فتحة الميكرويف ' + R.MICRO + ' سم ⚠']],
              backNote: 'فتحة تهوية ورا الفرن 50 سم² عالأقل' });
            c.parts.push({ n: 'رف (بينشال) تحت', q: 1, L: r1(m.w - 2 * R.T - 0.2), W: r1(D - 5), edge: 'طول قدام', mat: 'carcass', note: '' });
            c.notes.push('عمود الفرن والميكرويف: قيس الأجهزة قبل القص، وفتحة الفرن الداخلية 56 سم عرض عالأقل (هون ' + r1(m.w - 2 * R.T) + ')');
          } else if (kind === 'tall') {
            H = R.TALL_H; D = R.BASE_D; c.size = [m.w, H, D];
            c.parts = box(m.w, H, D, { rails: false, shelves: a.anim === 'door' ? 4 : 0 });
            if (a.anim !== 'door') c.notes.push('إكسسوار (' + a.name + ') جاهز من المورد ⚠');
          }
          c.fronts = fronts(m, kind, lvl, gola, H);
          c.fronts.forEach(function (f) { f.color = col; f.kg = weightKg(f.w, f.h); f.glass = !!(m.g && K.glassOk(m)); });
          if (a.anim === 'flap' || a.anim === 'lift') c.fronts.forEach(function (f) { f.note = (f.note ? f.note + '، ' : '') + 'وزنها تقريباً ' + f.kg + ' كغ (للزند)'; });
          if (kind === 'base' || kind === 'corner' || kind === 'tower' || kind === 'tall') c.hw.push({ n: 'رجل مع قاعدة 16-10 (26021)', q: 4, size: '' });
          hingeHw(c, m, kind, a);
          cabs.push(c);
        });
      });
      /* الصف التاني فوق العلوي والبراد والعمود */
      if (tH) { var p2 = K.runStart(d, r), n2 = 0, ul = d.up[r] || [];
        ul.forEach(function (m, i) { var w = K.footprint(m), at = p2; p2 += w; if (!tf[i]) return;
          var deep = m.a === 'gap' || (m.a === 'filler' && ((ul[i - 1] && ul[i - 1].a === 'gap') || (ul[i + 1] && ul[i + 1].a === 'gap')));
          var D = deep ? R.BASE_D : R.UP_D, H = m.a === 'gap' || K.upOverTallFill(d, r, i) ? R.WALL_Y + R.UP_H + tH - (R.PLINTH + R.TALL_H) : tH;
          var id = r + 'T' + (++n2), place = RUN_N[r] + '، الصف التاني، من ' + r1(at - K.runStart(d, r)) + ' لـ ' + r1(at - K.runStart(d, r) + w) + ' سم';
          if (m.a === 'filler') { fill.push({ id: id, place: place, w: m.w, h: H, color: look.color, deep: deep }); return; }
          var c = { id: id, run: r, lvl: 'tier', idx: i, code: 'tier', name: 'خزانة الصف التاني ' + r1(w), place: place, w: w, size: [w, H, D], parts: [], fronts: [], hw: [], notes: [], color: look.color };
          c.parts = box(w, H, D, { rails: false, up: true, shelves: H >= 35 ? 1 : 0 });
          c.fronts = fronts({ a: 'udoor', w: w }, 'tier', 'tier', gola, H);
          c.fronts.forEach(function (f) { f.color = look.color; f.kg = weightKg(f.w, f.h); f.glass = false; });
          var lv = K.tierLeaves(w); c.hw.push({ n: 'مفصلة هيدروليك (813034)', q: lv * 2, size: 'كاس 35 مم، 110°' });
          c.hw.push({ n: 'معلاق خزانة علوية', q: 2, size: '' });
          c.notes.push(lv === 1 ? 'درفة وحدة، مفصلتها من جهة ' + (K.tierHinge(d, r, i) === 'S' ? 'أول' : 'آخر') + ' الحيط' : 'درفتين بمفصلات عالجنب');
          if (deep) c.notes.push('فوق ' + (m.a === 'gap' ? 'البراد أو العمود' : 'الفراغ') + ': بعمق 58 وبتبلّش من ' + (R.PLINTH + R.TALL_H) + ' سم عن الأرض');
          if (!deep) c.notes.push('⚠ الارتفاع ' + tH + ' سم مبدئي لحد ما ينقاس السقف');
          cabs.push(c);
        }); }
    });
    /* جوانب العمود الظاهرة فوق الرخامة */
    rl.forEach(function (r) { var l = d.base[r] || [];
      l.forEach(function (m, i) { if (kindOf(m, 'base') !== 'tower' && kindOf(m, 'base') !== 'tall') return;
        [[i - 1, 'الجنب الشمال'], [i + 1, 'الجنب اليمين']].forEach(function (s) { var nb = l[s[0]], j = s[0];
          while (nb && nb.a === 'filler') { j += s[0] < i ? -1 : 1; nb = l[j]; }
          if (nb && K.BY[nb.a].where !== 'tall' && !/^(fridge|fridge2|freezer)$/.test(nb.a)) sides.push({ of: r + ' ' + K.BY[m.a].name, side: s[1], h: R.PLINTH + R.TALL_H, d: R.BASE_D + 2, color: look.color, note: 'ظاهر فوق الرخامة: لوح تلبيس بلون الدرف ' + mm(R.BASE_D + 2) + ' × ' + mm(R.PLINTH + R.TALL_H) + ' مم' }); }); }); });
    return summarize(d, look, cabs, fill, sides, gola, tH);
  }

  function hingeHw(c, m, kind, a) {
    var n = 0, an = a.anim, leaves = m.w > 60 ? 2 : 1;
    if (kind === 'corner') n = 2;
    else if (an === 'door' && m.a !== 'sink') n = leaves * (a.where === 'tall' ? 5 : 2);
    else if (m.a === 'sink') n = leaves * 2;
    else if (an === 'topen' || an === 'trot' || an === 'tdrawer') n = 5;
    else if (m.a === 'flap') n = 2;
    else if (m.a === 'cyl' || m.a === 'hoodbi') n = 2;
    if (kind === 'tower') n = 4;   // درفة تحت (2) وفوق (2)
    if (n) c.hw.push({ n: 'مفصلة هيدروليك (813034)', q: n, size: c.fronts.some(function (f) { return f.glass; }) ? 'للدرفة الألمنيوم: مفصلة إطار ألمنيوم ضيق ⚠' : 'كاس 35 مم، 110°' });
    if (m.a === 'flap') c.hw.push({ n: 'زند رفع درفة (817111)', q: m.w > 60 ? 2 : 1, size: 'بيوقف عالأفقي إذا فوقها صف تاني' });
    if (m.a === 'bifold') c.hw.push({ n: 'مكنة رفع درفتين (817121)', q: 1, size: '' });
    if (m.a === 'drawers' || m.a === 'hob') { var k = m.a === 'drawers' ? 3 : 2; c.hw.push({ n: 'سكة تاندوم 50 (811627)', q: k, size: 'طول 50' }); c.hw.push({ n: 'سكة مع جنب وسط (821054)', q: k, size: '' }); }
    if (!K.VIRTUAL[m.a]) c.hw.push({ n: a.name + ' (' + m.a + ')', q: 1, size: m.w + ' سم' });
    (m.x || []).forEach(function (x) { if (K.ADDONS[x]) c.hw.push({ n: K.ADDONS[x][1] + ' (' + x + ')', q: 1, size: '' }); });
  }

  function summarize(d, look, cabs, fill, sides, gola, tH) {
    var area = { carcass: 0, mr: 0, back: 0, glass: 0 }, edgeC = 0, frontsArea = {}, edgeF = {}, count = 0;
    cabs.forEach(function (c) {
      c.parts.forEach(function (p, k) { p.no = c.id + '-' + (k + 1); count += p.q; area[p.mat] = (area[p.mat] || 0) + p.q * p.L * p.W / 1e4;
        if (/قدام|ظاهر/.test(p.edge)) edgeC += p.q * p.L / 100; });
      c.fronts.forEach(function (f, k) { f.no = c.id + '-د' + (k + 1); count += f.q; var key = f.glass ? 'glass-frame' : f.color;
        frontsArea[key] = (frontsArea[key] || 0) + f.q * f.w * f.h / 1e4; if (!f.glass) edgeF[f.color] = (edgeF[f.color] || 0) + f.q * 2 * (f.w + f.h) / 100; });
    });
    fill.forEach(function (f) { frontsArea[f.color] = (frontsArea[f.color] || 0) + f.w * f.h / 1e4; edgeF[f.color] = (edgeF[f.color] || 0) + 2 * f.h / 100; count += 2; });
    sides.forEach(function (s) { frontsArea[s.color] = (frontsArea[s.color] || 0) + s.h * s.d / 1e4; count += 1; });
    /* الجولا والوزرة (متر) */
    var golaL = 0, golaC = 0, golaU = 0, plinth = 0;
    cabs.forEach(function (c) { var vis = K.BY[c.code] && K.BY[c.code].where === 'corner' ? 45 : c.w;
      if (c.lvl === 'base' && c.size[1] === R.BASE_H) { golaL += vis / 100; if (/^(drawers|hob)$/.test(c.code)) golaC += 2 * c.w / 100; if (c.code === '301004') golaC += c.w / 100; }
      if (c.lvl === 'up' && c.fronts.length) golaU += c.w / 100;
      if (c.lvl === 'base') plinth += (K.BY[c.code] && K.BY[c.code].where === 'corner' ? 45 : c.w) / 100; });
    fill.forEach(function (f) { if (/، تحت،/.test(f.place)) plinth += f.w / 100; });
    var SHEET = 1.22 * 2.44, sheets = function (m2) { return Math.ceil(m2 * 1.15 / SHEET); };
    var hwAll = {}; cabs.forEach(function (c) { c.hw.forEach(function (h) { hwAll[h.n] = (hwAll[h.n] || 0) + h.q; }); });
    return { cabs: cabs, fillers: fill, sides: sides, gola: gola, tierH: tH, look: look,
      totals: { area: area, sheets: { carcass: sheets(area.carcass), mr: sheets(area.mr), back: sheets(area.back) }, frontsArea: frontsArea,
        frontSheets: Object.keys(frontsArea).reduce(function (o, k) { o[k] = sheets(frontsArea[k]); return o; }, {}),
        edgeCarcass: Math.ceil(edgeC * 1.1), edgeFronts: Object.keys(edgeF).reduce(function (o, k) { o[k] = Math.ceil(edgeF[k] * 1.1); return o; }, {}),
        golaL: r1(golaL), golaC: r1(golaC), golaU: r1(golaU), plinth: r1(plinth), pieces: count, hw: hwAll, bom: K.bom(d, {}) } };
  }

  /* ── دليل الخشب والتشطيبات بالسوق (نص ثابت) ── */
  var GUIDE = {
    carcass: [
      ['MDF ملبّس ميلامين 18 مم (وجهين)', 'الهيكل العادي: جناب وأرضيات ورفوف. ثابت ونظيف القص، ولونه من جوّا أبيض أو خشبي فاتح.'],
      ['MDF أخضر مقاوم للرطوبة (MR) 18 مم', 'خزانة المغسلة وأي كبينة جنب الغسالة أو الجلاية. بيتحمل الرطوبة أكتر من العادي بكتير.'],
      ['خشب مضغوط (حبيبي) ميلامين 18 مم', 'أرخص من الـ MDF، بس بينتفخ إذا شرب مي وبراغيه بتفلت أسرع. ما منصحه لتحت المغسلة.'],
      ['خشب معاكس (بلاكاج / Plywood) 18 مم', 'الأقوى ضد الرطوبة والأغلى. حل ممتاز لخزانة المغسلة إذا بدك تزيد الجودة.'],
      ['HDF (مازونيت) 4 مم', 'الظهر لكل الخزائن، بيتسمّر أو بيدخل بمجرى.']
    ],
    fronts: [
      ['ميلامين مطفي (MDF ملبّس)', 'الأرخص، ألوان وعروق خشب كتير، الحفّة شريط ABS بنفس اللون.'],
      ['سوبر مات (مطفي ناعم ما بيعلّم الأصابع)', 'متل البيج المطفي بالتصميم. لوح MDF ملبّس طبقة مطفية خاصة.'],
      ['أكريليك لامع (هاي غلوس)', 'هو «الخشب يلي بيلمع متل المراية». طبقة أكريليك على MDF، الحفّة ليزر أو ABS بنفس اللمعة. بيخدش إذا انمسح بخشونة.'],
      ['لاكيه / دهان UV على MDF', 'دهان بالفرن بأي لون (مطفي أو لامع جداً)، بيتصلّح بالبوليش، وأغلى من الأكريليك.'],
      ['ممبران (PVC حراري)', 'غلاف بلاستيك بيلتف على الحفافي بالحرارة، بيقبل حفر ونقشات على الدرفة.'],
      ['HPL / فورمايكا', 'قوي كتير ضد الخدش والحرارة، مطفي غالباً.'],
      ['قشرة خشب طبيعي (فينير)', 'خشب حقيقي (جوز، سنديان) مدهون. الجوزي بالتصميم ممكن يكون قشرة جوز، أو ميلامين بعروق جوز محفورة (أرخص).'],
      ['ميتاليك (اللي بيبين نحاس أو برونز)', 'إما أكريليك أو ميلامين بطبقة معدنية بلون النحاس والبرونز، أو ألمنيوم مدهون أو مؤنود بلون النحاس على إطار ألمنيوم مع حشوة. هاد الأخير شغلنا بالمعمل.'],
      ['ألمنيوم مع زجاج', 'إطار ألمنيوم رفيع (أسود متل الفيترين بالتصميم) مع زجاج شفاف أو مضبب. من شغلنا، ومفصلته خاصة بالإطار.']
    ]
  };

  /* ── الورقة HTML (للسيستم وللطباعة وللـ PDF) ── */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function html(x, title) {
    var t = x.totals, L = x.look || {}, o = [];
    var colN = function (c) { return COL_N[c] || c || ''; };
    o.push('<div class="mk">');
    o.push('<h1>' + esc(title || 'تفاصيل تصنيع المطبخ') + '</h1>');
    o.push('<p class="mk-n">كل المقاسات <b>بالمليمتر</b> (طول × عرض). الطول باتجاه عروق الخشب. الرقم بأول السطر بينكتب عالقطعة لما تنقص، متل <b>A3-2</b> = الكبينة A3 القطعة 2. الأرقام يلي جنبها ⚠ مبدئية: بتتأكد من المورد أو بالموقع قبل القص.</p>');
    o.push('<h2>الأساس</h2><ul class="mk-l">');
    o.push('<li>الهيكل لوح 18 مم، الظهر HDF 4 مم، فراغ الدرف 3 مم.</li>');
    o.push('<li>السفلي: رجل 10 سم + كبينة 72 سم + رخامة 4 = 86 سم، والعمق 58 (والرخامة 60 مع البروز).</li>');
    o.push('<li>العلوي: 72 سم بعمق 35، وبيبلّش من 145 سم عن الأرض.' + (x.tierH ? ' وفوقه صف تاني ' + x.tierH + ' سم ⚠ (حسب السقف).' : '') + '</li>');
    o.push('<li>العمود: 214 سم + رجل 10 = 224 سم.</li>');
    o.push('<li>الدرف: سفلي ' + esc(colN(L.color)) + '، علوي ' + esc(colN(L.color2 || L.color)) + (x.tierH ? '، الصف التاني ' + esc(colN(L.color)) : '') + '. ' + (x.gola ? 'بلا مقابض: بروفيل جولا ألمنيوم (شغلنا).' : 'مع مقابض.') + '</li></ul>');
    o.push('<h2>المجموع</h2><table class="mk-t"><tr><th>المادة</th><th>المساحة م²</th><th>ألواح 122×244 ⚠</th></tr>');
    o.push('<tr><td>هيكل MDF ميلامين 18</td><td>' + r1(t.area.carcass) + '</td><td>' + t.sheets.carcass + '</td></tr>');
    if (t.area.mr) o.push('<tr><td>MDF أخضر مقاوم للرطوبة 18</td><td>' + r1(t.area.mr) + '</td><td>' + t.sheets.mr + '</td></tr>');
    o.push('<tr><td>ظهر HDF 4</td><td>' + r1(t.area.back) + '</td><td>' + t.sheets.back + '</td></tr>');
    Object.keys(t.frontsArea).forEach(function (k) { o.push('<tr><td>' + (k === 'glass-frame' ? 'درف ألمنيوم وزجاج (إطار)' : 'درف ' + esc(colN(k)) + ' 18') + '</td><td>' + r1(t.frontsArea[k]) + '</td><td>' + (k === 'glass-frame' ? 'شغلنا' : t.frontSheets[k]) + '</td></tr>'); });
    if (t.area.glass) o.push('<tr><td>رفوف زجاج 6 مم</td><td>' + r1(t.area.glass) + '</td><td>شغلنا</td></tr>');
    o.push('</table><p class="mk-n">الألواح تقدير مع 15% هالك. القص الحقيقي من برنامج تقطيع الألواح بالمنشرة.</p>');
    o.push('<table class="mk-t"><tr><th>غير هيك</th><th>الكمية</th></tr>');
    o.push('<tr><td>شريط حفّ للهيكل (PVC 0.4 مم بلون الهيكل)</td><td>' + t.edgeCarcass + ' م</td></tr>');
    Object.keys(t.edgeFronts).forEach(function (k) { o.push('<tr><td>شريط حفّ للدرف ' + esc(colN(k)) + ' (ABS 1 مم)</td><td>' + t.edgeFronts[k] + ' م</td></tr>'); });
    if (x.gola) { o.push('<tr><td>بروفيل جولا L فوق الدرف السفلية</td><td>' + t.golaL + ' م</td></tr>'); if (t.golaC) o.push('<tr><td>بروفيل جولا C بين الأدراج</td><td>' + t.golaC + ' م</td></tr>'); o.push('<tr><td>بروفيل مسكة تحت العلوي</td><td>' + t.golaU + ' م</td></tr>'); }
    o.push('<tr><td>وزرة (قاعدة) ارتفاع 95 مم، ألمنيوم أو بلون الدرف</td><td>' + t.plinth + ' م</td></tr>');
    o.push('<tr><td>عدد القطع الكلي</td><td>' + t.pieces + '</td></tr></table>');
    o.push('<h2>الإكسسوارات</h2><table class="mk-t"><tr><th>القطعة</th><th>العدد</th><th>المقاس والملاحظة</th></tr>');
    Object.keys(t.bom).forEach(function (c) { var nm = HW[c] ? HW[c][0] : K.ADDONS[c] ? K.ADDONS[c][1] : K.BY[c] ? K.BY[c].name + ' ' + K.BY[c].ws.join('/') : c;
      var note = HW[c] ? HW[c][1] : K.BY[c] && K.BY[c].note ? '⚠ ' + K.BY[c].note : '';
      o.push('<tr><td>' + esc(nm) + ' <small>(' + esc(c) + ')</small></td><td>' + t.bom[c] + '</td><td>' + esc(note) + '</td></tr>'); });
    var extra = t.hw['معلاق خزانة علوية'] || 0;
    if (extra) o.push('<tr><td>معلاق خزانة علوية (مو بالكتالوج)</td><td>' + extra + '</td><td>2 لكل خزانة معلقة، مع سكة تعليق</td></tr>');
    var shelfPins = 0; x.cabs.forEach(function (c) { c.parts.forEach(function (p) { if (/بينشال|زجاج/.test(p.n)) shelfPins += 4 * p.q; }); });
    o.push('<tr><td>حامل رف (مسمار رف 5 مم)</td><td>' + shelfPins + '</td><td>4 لكل رف بينشال</td></tr>');
    o.push('</table>');
    o.push('<h2>الكباين</h2>');
    x.cabs.forEach(function (c) {
      o.push('<div class="mk-c"><h3><span class="mk-id">' + esc(c.id) + '</span> ' + esc(c.name) + '</h3><div class="mk-p">' + esc(c.place) + ' · الكبينة ' + mm(c.size[0]) + ' × ' + mm(c.size[1]) + ' × ' + mm(c.size[2]) + ' مم (عرض × ارتفاع × عمق)</div>');
      o.push('<table class="mk-t"><tr><th>#</th><th>القطعة</th><th>عدد</th><th>طول × عرض</th><th>حفّ</th></tr>');
      c.parts.forEach(function (p) { o.push('<tr><td>' + esc(p.no) + '</td><td>' + esc(p.n) + (p.mat === 'back' ? '' : p.mat === 'mr' ? ' <small>MR</small>' : p.mat === 'glass' ? ' <small>زجاج</small>' : '') + (p.note ? '<br><small>' + esc(p.note) + '</small>' : '') + '</td><td>' + p.q + '</td><td>' + mm(p.L) + ' × ' + mm(p.W) + '</td><td>' + esc(p.edge) + '</td></tr>'); });
      c.fronts.forEach(function (f) { o.push('<tr class="mk-f"><td>' + esc(f.no) + '</td><td>' + esc(f.n) + ' <small>' + (f.glass ? 'ألمنيوم وزجاج' : esc(colN(f.color))) + '</small>' + (f.note ? '<br><small>' + esc(f.note) + '</small>' : '') + '</td><td>' + f.q + '</td><td>' + mm(f.h) + ' × ' + mm(f.w) + '</td><td>' + (f.glass ? 'إطار' : '4 جهات') + '</td></tr>'); });
      o.push('</table>');
      if (c.hw.length) o.push('<div class="mk-h">🔩 ' + c.hw.map(function (h) { return esc(h.n) + ' × ' + h.q + (h.size ? ' <small>(' + esc(h.size) + ')</small>' : ''); }).join('، ') + '</div>');
      c.notes.forEach(function (n) { o.push('<div class="mk-x">• ' + esc(n) + '</div>'); });
      o.push('</div>');
    });
    if (x.fillers.length) { o.push('<h2>الفيلرات (حشوات بلون الدرف)</h2><table class="mk-t"><tr><th>#</th><th>مكانها</th><th>طول × عرض مم</th></tr>');
      x.fillers.forEach(function (f) { o.push('<tr><td>' + esc(f.id) + '</td><td>' + esc(f.place) + (f.deep ? ' <small>(بعمق 58)</small>' : '') + (f.tall ? ' <small>(بين عمودين: من فوق الوزرة لـ 224 سم)</small>' : '') + '<br><small>+ قطعة تثبيت ورا ' + mm(f.h) + ' × 80 من الهيكل</small></td><td>' + mm(f.h) + ' × ' + mm(f.w) + '</td></tr>'); });
      o.push('</table>'); }
    if (x.sides.length) { o.push('<h2>الجوانب الظاهرة</h2><table class="mk-t"><tr><th>وين</th><th>طول × عرض مم</th></tr>');
      x.sides.forEach(function (s) { o.push('<tr><td>' + esc(s.of) + '، ' + esc(s.side) + '<br><small>' + esc(s.note) + '</small></td><td>' + mm(s.h) + ' × ' + mm(s.d) + '</td></tr>'); });
      o.push('</table><p class="mk-n">⚠ أي جنب تاني بيطلع بالموقع مو لازق بحيط بيتلبّس بنفس الطريقة.</p>'); }
    o.push('<h2>أنواع الخشب بالسوق: للهيكل</h2><table class="mk-t">' + GUIDE.carcass.map(function (g) { return '<tr><td><b>' + esc(g[0]) + '</b></td><td>' + esc(g[1]) + '</td></tr>'; }).join('') + '</table>');
    o.push('<h2>أنواع الدرف (الوجه الخارجي)</h2><table class="mk-t">' + GUIDE.fronts.map(function (g) { return '<tr><td><b>' + esc(g[0]) + '</b></td><td>' + esc(g[1]) + '</td></tr>'; }).join('') + '</table>');
    o.push('<h2>ترتيب الشغل</h2><ol class="mk-l"><li>قيس المكان والأجهزة (الفرن، الميكرويف، الشفاط، الغاز، المغسلة) وارتفاع السقف.</li><li>قص الهيكل والدرف من الجداول، واكتب رقم كل قطعة عليها.</li><li>حفّ الحفافي (الهيكل من قدام، الدرف 4 جهات).</li><li>احفر كاسات المفصلات (35 مم) بالدرف، وثقوب الرفوف بالجناب.</li><li>جمّع الصناديق (براغي تجميع أو كام)، وسمّر الظهر وانت عم تضبط الزاوية 90°.</li><li>ركّب الأرجل، ظبّط السفلي عالميزان، علّق العلوي عالسكة، وبعدين الصف التاني.</li><li>ركّب الإكسسوارات والسكك والدرف، وظبّط المفصلات. الرخامة آخر شي بعد ما يثبت السفلي.</li></ol>');
    o.push('</div>');
    return o.join('');
  }
  var CSS = '.mk{font-family:Cairo,system-ui,sans-serif;direction:rtl;color:#1d1f23;line-height:1.55}.mk h1{font-size:20px;margin:0 0 6px}.mk h2{font-size:16px;margin:16px 0 6px;border-bottom:2px solid #e3a23b;padding-bottom:2px}.mk h3{font-size:14px;margin:0 0 2px}' +
    '.mk-t{border-collapse:collapse;width:100%;font-size:12.5px;margin:4px 0}.mk-t th,.mk-t td{border:1px solid #d6d9de;padding:3px 5px;text-align:right;vertical-align:top}.mk-t th{background:#f3f4f6}.mk-t small,.mk small{color:#5b616b}.mk-f td{background:#fbf6ec}' +
    '.mk-c{border:1px solid #d6d9de;border-radius:8px;padding:8px;margin:8px 0;break-inside:avoid}.mk-id{background:#1d1f23;color:#fff;border-radius:5px;padding:0 6px;font-family:monospace}.mk-p,.mk-n{font-size:12px;color:#5b616b}.mk-h{font-size:12.5px;margin-top:4px}.mk-x{font-size:12px;color:#7a4b00}.mk-l{font-size:13px;padding-right:18px;margin:4px 0}';

  var api = { R: R, GUIDE: GUIDE, HW: HW, make: make, html: html, CSS: CSS, kindOf: kindOf };
  root.MZKMAKE = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
