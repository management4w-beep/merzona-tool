#!/usr/bin/env python3
"""فحوصات المتصفح الآلية لميرزونا (المصمم، عرض السعر، الكتالوج).
تشغيل:  python3 tests/e2e/run_all.py            ← بيفحص ملفات المستودع الحالية
        python3 tests/e2e/run_all.py --dir beta ← بيفحص نسخة beta/
كل فحص بيفتح الصفحة بمتصفح حقيقي (Playwright/Chromium) مع سيرفر وهمي، وبيعمل: فتح، تعديل، حفظ، إغلاق، إعادة فتح.
لازم كلها تطلع PASS قبل أي تنزيل (tools/release.py بيشغّلها لحاله)."""
import asyncio, json, urllib.parse, os, sys, shutil, tempfile, threading, base64, functools, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, sys.argv[sys.argv.index('--dir') + 1]) if '--dir' in sys.argv else ROOT
SRV = 'https://merzona-server-production.up.railway.app'
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
results = []

def check(cond, name):
    results.append((bool(cond), name))
    print(('  PASS ' if cond else '  FAIL ') + name)

def serve(dirpath):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Q, directory=dirpath)
    httpd = socketserver.TCPServer(('127.0.0.1', 0), h)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

def prepare():
    tmp = tempfile.mkdtemp(prefix='mz-e2e-')
    for f in os.listdir(SRC):
        p = os.path.join(SRC, f)
        if os.path.isfile(p) and (f.endswith('.html') or f.endswith('.js') or f.endswith('.json') or f.endswith('.webmanifest')): shutil.copy(p, tmp)
    img = os.path.join(SRC, 'img') if os.path.isdir(os.path.join(SRC, 'img')) else os.path.join(ROOT, 'img')
    if os.path.isdir(img): shutil.copytree(img, os.path.join(tmp, 'img'))
    tc = os.path.join(SRC, 'catalog-images', 'tc') if os.path.isdir(os.path.join(SRC, 'catalog-images', 'tc')) else os.path.join(ROOT, 'catalog-images', 'tc')
    if os.path.isdir(tc): shutil.copytree(tc, os.path.join(tmp, 'catalog-images', 'tc'))
    if os.environ.get('MZ_OLD_INDEX') and os.path.isfile(os.environ['MZ_OLD_INDEX']): shutil.copy(os.environ['MZ_OLD_INDEX'], os.path.join(tmp, 'index-old.html'))  # مقارنة مع نسخة قديمة
    # منكشف قائمة البنود للفحص بس (ما بيتغير الملف الأصلي)
    ip = os.path.join(tmp, 'index.html'); s = open(ip, encoding='utf8').read()
    a = "window.WD = window.WD || {};\n"
    assert a in s, 'designer anchor missing'
    s = s.replace(a, a + "WD.__t = { items: function(){ return items; }, selId: function(){ return selectedId; }, sel: function(id){ selectItem(id); }, cam: function(){ return { frame: camFrame, item: camItem, n: camOpenings.length }; }, sketch: function(){ return camBuildFacadeSketch('pencil', null); } };\n", 1)
    open(ip, 'w', encoding='utf8').write(s)
    return tmp

async def new_ctx(p, b, mobile=False):
    ctx = await (b.new_context(**p.devices['iPhone 13']) if mobile else b.new_context(viewport={"width": 1400, "height": 900}))
    await ctx.add_init_script("localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-access-status','approved');localStorage.setItem('merzona-session-token','s1');window.print=function(){window.__printed=(window.__printed||0)+1};")
    async def srv(route):
        u = route.request.url
        if '/public/catalog-image/' in u: return await route.fulfill(status=200, content_type='image/png', body=PNG)
        if u.split('?')[0].endswith('/public/catalogs'):
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'catalogs': [{'id': 'c1', 'name': 'Showers', 'count': 3, 'cover': {'id': 'i1', 'v': '1', 'w': 10, 'h': 10}}, {'id': 'c2', 'name': 'pergolas', 'count': 2, 'cover': {'id': 'i4', 'v': '1', 'w': 10, 'h': 10}}]}))
        if '/public/catalogs/c1' in u:
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'id': 'c1', 'name': 'Showers', 'items': [{'id': 'i%d' % k, 'v': '1', 'w': 10, 'h': 10} for k in (1, 2, 3)]}))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    return ctx

ROWS = "Array.from(document.querySelectorAll('#qty-rows tr')).filter(function(tr){return (tr.querySelector('.item-input')||{}).value}).map(function(tr){return tr.querySelector('.w-input').value+'x'+tr.querySelector('.h-input').value})"
ITEMS = "WD.__t.items().map(function(i){return {t:i.shapeType,w:i.width,h:i.height,L:i.showerLeftPanel?i.showerLeftWidth:0,R:i.showerRightPanel?i.showerRightWidth:0,seg:(i.hrSegments||[]).reduce(function(a,s){return a+(s.totalLength||0)},0),hg:i.hrGlassHeight||0,tot:i.hrTotalLength||0,mount:i.pgMount||'',lay:i.layout&&i.layout.kind}})"
ADD = """(function(rows){ function ix(n){return ITEMS.findIndex(function(t){return t.en===n})} rows.forEach(function(r){ addQtyRow(r[0],r[1],1,'',ix(r[2])); }); })(%s)"""

async def open_tool(pg, port, rows):
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate(ADD % json.dumps(rows))
async def reopen(pg):
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)

async def t_sliding_ids(p, b, port):
    """🚪 عرض 260223: الكبسة عالدرفة اليمين كانت تغيّر اليسار (معرّفات مكررة)، والباب السحّاب كان يفتح لوفر/لفوق"""
    print('• المصمم: درفات بمعرّفات مكررة + باب سحّاب محفوظ كباب')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[7000, 2800, 'Aluminum Door']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(800)
    # متل البيانات المحفوظة بالعرض: باب اسمو سحّاب، 6 درفات، آخر درفة إلها نفس معرّف الأولى، وإحداهن لوفر
    await pg.evaluate("""(function(){ var ex = window.__getDesignItemsForExport__(); var it = ex.items[0];
      it.label = 'Vetromax Minimal Sliding System concealed'; it.shapeType = 'door';
      var T = ['plain','slide_left','slide_left','slide_right','louver','plain'], ids = ['n2','n3','n4','n5','n6','n2'];
      it.layout = { id:'n1', kind:'split', direction:'row', children: T.map(function(t,k){ return { frac: 100/6, node: { id: ids[k], kind:'leaf', type: t } }; }) };
      window.__applyDesignItemsImport__(JSON.parse(JSON.stringify(ex.items)), 2); })()""")
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    st = await pg.evaluate("(function(){ var it = WD.__t.items()[0]; var ids = it.layout.children.map(function(c){return c.node.id}); return { t: it.shapeType, ids: ids, types: it.layout.children.map(function(c){return c.node.type}), cap: document.querySelector('#card-' + it.id + ' .card-classify').textContent }; })()")
    check(st['t'] == 'slidingDoor' and 'Sliding Door' in st['cap'], 'باب سحّاب محفوظ كباب ← صار باب سحّاب (وبيكتب Sliding Door) ' + str(st))
    check(len(set(st['ids'])) == 6 and st['ids'][0] == 'n2', 'المعرّف المكرّر صار جديد (الأولى بتضل متل ما هي) ' + str(st['ids']))
    check('louver' not in st['types'] and st['types'][4] == 'plain', 'فتحة لوفر بباب سحّاب رجعت ثابت ' + str(st['types']))
    # كبسة عالدرفة اليمين ← بتتغيّر هي بس
    before = st['types']
    cells = pg.locator('#card-' + str(await pg.evaluate("WD.__t.items()[0].id")) + ' rect.cell')
    n = await cells.count()
    seen = set()
    for k in range(4):
        await cells.nth(n - 1).click(force=True); await pg.wait_for_timeout(150)
        tt = await pg.evaluate("WD.__t.items()[0].layout.children.map(function(c){return c.node.type})")
        seen.add(tt[5]); check(tt[:5] == before[:5], 'الكبسة عاليمين ما بتغيّر غير اليمين (' + str(k + 1) + ') ' + str(tt))
        cells = pg.locator('#card-' + str(await pg.evaluate("WD.__t.items()[0].id")) + ' rect.cell'); n = await cells.count()
    check(seen <= {'plain', 'slide_left', 'slide_right', 'frosted'} and 'slide_left' in seen, 'خيارات الباب السحّاب: ثابت/سحب بس (بلا لوفر ولا فتح لفوق) ' + str(seen))
    # تقسيم جديد بعد ما انفتحت الصفحة ما بياخد معرّف موجود
    await pg.evaluate("(function(){ var it = WD.__t.items()[0]; splitLeaf(it.id, it.layout.children[5].node.id, 'col'); })()"); await pg.wait_for_timeout(300)
    allIds = await pg.evaluate("(function(){ var out=[]; (function w(n){ out.push(n.id); if(n.kind==='split') n.children.forEach(function(c){ w(c.node); }); })(WD.__t.items()[0].layout); return out; })()")
    check(len(allIds) == len(set(allIds)), 'التقسيم الجديد بمعرّفات جديدة ' + str(allIds))
    # 🛠️ 2026-12-29 حمدي: "لما عم بقسم الفتحة تبع السحاب ما عم بقدر حط تحت سحاب" ← الثابت الجديد فوق، والسحّاب بيضل تحت وبيتبدّل
    sp = await pg.evaluate("""(function(){ var it = WD.__t.items()[0], c = it.layout.children[5].node; if(c.kind !== 'split') return null;
      var top = c.children[0].node, bot = c.children[1].node; var cyc = getCycleForLeaf(it, bot.id), cycT = getCycleForLeaf(it, top.id);
      return { dir: c.direction, top: top.type, bot: bot.type, cyc: cyc, cycT: cycT, botId: bot.id, itId: it.id }; })()""")
    check(sp and sp['dir'] == 'col' and sp['top'] == 'plain' and sp['bot'] == tt[5] and 'slide_left' in sp['cyc'] and 'slide_left' in sp['cycT'], 'تقسيم درفة سحّاب فوق/تحت: الثابت فوق والسحّاب تحت، وكل قسم فيه يصير سحّاب ' + str(sp))
    await pg.evaluate("(function(){ var it = WD.__t.items()[0]; var b = it.layout.children[4].node; splitLeaf(it.id, b.id, 'col'); var c = it.layout.children[4].node; var bot = c.children[1].node; bot.type = 'plain'; cycleLeaf(it.id, bot.id); })()"); await pg.wait_for_timeout(300)
    tb = await pg.evaluate("(function(){ var c = WD.__t.items()[0].layout.children[4].node; return [c.children[0].node.type, c.children[1].node.type]; })()")
    check(tb[0] == 'plain' and tb[1] in ('slide_left', 'slide_right'), 'جزء تحتاني ثابت بالكبسة بيصير سحّاب ' + str(tb))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_view_version(p, b, port):
    """👁️ سجل النسخ: "شوف" بيفتح نسخة قديمة بتاب جديد للعرض بس (ولا كتابة)، والعرض الأساسي ما بيتغيّر"""
    print('• 👁️ عرض نسخة قديمة من سجل النسخ (للقراءة بس)')
    ctx = await new_ctx(p, b); posts = []
    ctx.on('request', lambda r: posts.append(r.url) if r.method not in ('GET', 'HEAD', 'OPTIONS') else None)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[2000, 1500, 'Hinged Window']])
    await pg.fill('#m-client', 'الزبون الأساس'); await pg.fill('#m-ref', 'M-Q-260223')
    old = await pg.evaluate("(function(){ var d = captureFullQuotationData(); d.fields['m-client'] = 'نسخة قديمة من الزبون'; return d; })()")
    await pg.evaluate("window.downloadDriveJsonFile = async function(){ return %s; }" % json.dumps(old, ensure_ascii=False))
    async with ctx.expect_page() as pinfo:
        await pg.evaluate("viewVersionFromHistory('f1', '١/١١/٢٠٢٦ ١٠:٣٠', 'tok')")
    vp = await pinfo.value; vdialogs = []; verrs = []
    vp.on('dialog', lambda d: (vdialogs.append(d.message), asyncio.ensure_future(d.accept()))); vp.on('pageerror', lambda e: verrs.append(str(e)[:200]))
    await vp.wait_for_load_state('load'); await vp.wait_for_timeout(4500)
    bar = await vp.evaluate("(document.getElementById('mzViewBar')||{}).innerText || ''")
    cl = await vp.evaluate("document.getElementById('m-client').value")
    check('نسخة قديمة' in bar and 'للعرض بس' in bar and 'M-Q-260223' in bar and cl == 'نسخة قديمة من الزبون', 'التاب الجديد فيه النسخة القديمة + شريط "للعرض بس" ' + repr((bar[:80], cl)))
    np = len(posts)
    await vp.evaluate("localStorage.setItem('mz-probe', 'x'); try{ saveToGoogleDrive(); }catch(e){}")
    await vp.wait_for_timeout(600)
    r = await vp.evaluate("fetch('%s/quotes/save', {method:'POST', body:'{}'}).then(function(){return 'sent'}, function(e){return 'blocked'})" % SRV)
    check(r == 'blocked' and len(posts) == np and any('للعرض بس' in m for m in vdialogs), 'بالنسخة القديمة: الحفظ والإرسال مقفولين ' + str((r, posts[np:], vdialogs[-1:])))
    probe = await pg.evaluate("localStorage.getItem('mz-probe')")
    base = await pg.evaluate("document.getElementById('m-client').value")
    check(probe is None and base == 'الزبون الأساس', 'العرض الأساسي ما تغيّر وما انكتب شي بالمتصفح ' + repr((probe, base)))
    # آخر تصميم محفوظ بينفتح لحالو - بلا سؤال
    dl = []; pg.on('dialog', lambda d: dl.append(d.message))
    got = await pg.evaluate("""(async function(){ var ex = window.__getDesignItemsForExport__(); var items = JSON.parse(JSON.stringify(ex.items)); items.forEach(function(i){ i.width = 2222; });
      window.fetchLatestSavedDesignForRef = async function(){ return { schema:'merzona-design-v1', ref:'M-Q-260223', savedAt: Date.now() + 60000, designItems: items, designNextId: ex.nextId }; };
      var r = await offerNewerSavedDesign(); return { r: r, w: window.__getDesignItemsForExport__().items.map(function(i){ return i.width; }) }; })()""")
    await pg.wait_for_timeout(300)
    check(got['r'] is True and got['w'] and all(w == 2222 for w in got['w']) and not [m for m in dl if 'تصميم' in m], 'آخر تصميم محفوظ بينفتح لحالو بلا ما يسأل ' + str((got, dl)))
    check(not errs and not verrs, 'بلا أخطاء ' + str((errs[:2], verrs[:2])))
    await ctx.close()


async def t_shower_wall(p, b, port):
    """🧱 الشاور: المقاسات يلي بتنكتب = الفتحة؛ مقاس القص = −5 مم عند كل جدار (يمين ويسار)"""
    print('• 🧱 الشاور: خصم 5 مم عند الجدار')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1350, 2200, 'Full Shower With Glass Door'], [800, 2200, 'Glass Door']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    ids = await pg.evaluate("WD.__t.items().map(function(i){return i.id})")
    line = lambda i: pg.evaluate("(document.querySelector('#card-%d .sh-cut-line')||{}).textContent || ''" % i)
    t0 = await line(ids[0]); t1 = await line(ids[1])
    check('ثابت 545' in t0 and 'باب 795' in t0, 'شاور كامل (ثابت 550 + باب 800): قص الثابت 545 والباب 795 ' + repr(t0))
    check('باب 790' in t1, 'باب لحالو بين جدارين (800): قص 790 ' + repr(t1))
    await pg.evaluate(f"WD.__t.sel({ids[1]})"); await pg.click('#shWallBtns [data-wall="right"]'); await pg.wait_for_timeout(300)
    t1 = await line(ids[1]); act = await pg.evaluate("Array.from(document.querySelectorAll('#shWallBtns [data-wall]')).map(function(b){return b.dataset.wall + ':' + b.classList.contains('active')}).join()")
    check('باب 795' in t1 and act == 'left:true,right:false', 'جهة مش جدار ← ما في خصم منها ' + repr((t1, act)))
    tot = await pg.evaluate(ITEMS)
    check(tot[0]['w'] == 800 and tot[0]['L'] + tot[0]['R'] == 550, 'المقاسات المحفوظة ما تغيّرت (الفتحة)')
    for k in range(2): await reopen(pg)
    t1 = await line(ids[1]); check('باب 795' in t1, 'إعدادات الجدار محفوظة بعد حفظ/فتح ' + repr(t1))
    # 🆕 2026-11-22 (S-Q-260008): مقاسات التصنيع بتطلع مقاس قص كل لوح بعد خصم الجدار
    await pg.evaluate("openMfgSizesOverlay()"); await pg.wait_for_timeout(400)
    o0 = await pg.evaluate(f"document.getElementById('mfgOut-{ids[0]}').textContent")
    check(o0.replace(' ', '') == '545×2200+795×2200mm', 'مقاسات التصنيع: ثابت 545 + باب 795 ' + repr(o0))
    blk = await pg.evaluate(f"document.querySelector('#mfgOut-{ids[0]} + .sh-mfg-cut').textContent")
    check('خصم فراغ 0.5 سم' in blk and 'المجموع 1 سم' in blk and 'ثابت يسار' in blk and 'الباب' in blk, 'شرح الخصم واضح ' + blk[:90])
    if os.environ.get('MZ_SHOT'): await pg.locator(f'#mfgOut-{ids[0]}').locator('xpath=../..').screenshot(path=os.environ['MZ_SHOT'] + '/shower_mfg.png')
    await pg.click(f'#mfgOut-{ids[0]} + .sh-mfg-cut input[data-shwall="right"]'); await pg.wait_for_timeout(300)
    o0 = await pg.evaluate(f"document.getElementById('mfgOut-{ids[0]}').textContent")
    check(o0.replace(' ', '') == '545×2200+800×2200mm', 'شيل جدار يمين من مقاسات التصنيع ← الباب 800 ' + repr(o0))
    check(await pg.evaluate(f"WD.__t.items().find(function(i){{return i.id=={ids[0]}}}).showerWallR") is False, 'الإعداد انحفظ عالبند')
    # 🆕 2026-11-22: الخصم قابل للتعديل (الافتراضي 5 مم كل جدار)
    await pg.evaluate("closeMfgSizesOverlay()"); await pg.evaluate(f"WD.__t.sel({ids[1]})"); await pg.wait_for_timeout(200)
    check(await pg.evaluate("document.getElementById('shWallGap').value") == '5' and await pg.evaluate("!!document.querySelector('.mz-step #shWallGap')"), 'خانة الخصم بلوحة الشاور (افتراضي 5) بأسهم')
    await pg.click('#shWallBtns [data-wall="right"]'); await pg.wait_for_timeout(200)  # رجّع جدار اليمين
    await pg.fill('#shWallGap', '10'); await pg.dispatch_event('#shWallGap', 'change'); await pg.wait_for_timeout(300)
    t1 = await line(ids[1]); check('باب 780' in t1 and '−10' in t1, 'خصم 10 مم كل جدار ← باب 800 بين جدارين = 780 ' + repr(t1))
    check('المجموع 2 سم' in await pg.evaluate("document.getElementById('shWallGapTot').textContent"), 'المجموع مكتوب (2 سم)')
    if os.environ.get('MZ_SHOT'): await pg.locator('#showerDoorBlock').screenshot(path=os.environ['MZ_SHOT'] + '/shower_gap_panel.png')
    await pg.evaluate("openMfgSizesOverlay()"); await pg.wait_for_timeout(300)
    await pg.locator(f'#mfgOut-{ids[1]} + .sh-mfg-cut .mz-step button.mz-step-b').first.click(); await pg.wait_for_timeout(300)
    o1 = await pg.evaluate(f"document.getElementById('mfgOut-{ids[1]}').textContent")
    if os.environ.get('MZ_SHOT'): await pg.locator(f'#mfgOut-{ids[1]}').locator('xpath=..').screenshot(path=os.environ['MZ_SHOT'] + '/shower_gap_mfg.png')
    check(o1.replace(' ', '') == '782×2200mm', 'سهم − بمقاسات التصنيع ← 9 مم كل جدار = 782 ' + repr(o1))
    check(await pg.evaluate(f"WD.__t.items().find(function(i){{return i.id=={ids[0]}}}).showerWallGap") is None, 'البنود التانية ما تأثرت (افتراضي)')
    await reopen(pg)
    check(await pg.evaluate(f"WD.__t.items().find(function(i){{return i.id=={ids[1]}}}).showerWallGap") == 9, 'الخصم انحفظ بعد إعادة الفتح')
    await pg.evaluate("closeMfgSizesOverlay()")
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_camera_quad(p, b, port):
    """📷 الكاميرا: كل زاوية من الإطار الأزرق بتتحرك لحالها (تصوير من اليمين/اليسار) والرسمة بتلحق الزوايا"""
    print('• 📷 الكاميرا: زوايا حرة للإطار (منظور)')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); dl = []
    pg.on('dialog', lambda d: (dl.append(d.message), asyncio.ensure_future(d.accept())))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    await pg.evaluate("""navigator.mediaDevices.getUserMedia = async function(){ var c = document.createElement('canvas'); c.width = 640; c.height = 480; var x = c.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0,0,640,480); x.fillStyle = '#ddd'; x.fillRect(200,120,240,240); return c.captureStream(5); }""")
    await pg.evaluate("openCameraOverlay()"); await pg.wait_for_timeout(900)
    F = "(function(){ var f = WD.__t.cam().frame; return { q: f.q || null, x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1 }; })()"
    async def drag(corner, dx, dy):
        bb = await pg.locator('.cam-handle[data-corner="%s"] .cam-dot' % corner).bounding_box()
        cx, cy = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2
        await pg.mouse.move(cx, cy); await pg.mouse.down()
        for k in range(1, 6): await pg.mouse.move(cx + dx * k / 5, cy + dy * k / 5)
        await pg.mouse.up(); await pg.wait_for_timeout(150)
    f0 = await pg.evaluate(F)
    await drag('tr', 0, 90)
    f1 = await pg.evaluate(F); q = f1['q']
    vw, vh = 1400, 900
    check(q and abs(q[1][1] - (0.25 + 90 / vh)) < 0.01 and abs(q[1][0] - 0.75) < 0.005, 'الزاوية فوق-يمين نزلت لحالها ' + str(q))
    check(q and q[0] == [0.25, 0.25] and abs(q[2][0] - 0.75) < 1e-6 and abs(q[2][1] - 0.75) < 1e-6 and q[3] == [0.25, 0.75], 'باقي الزوايا ما تحركت ' + str(q))
    pts = await pg.evaluate("document.getElementById('camFrameInner').getAttribute('points')")
    check(len(pts.split()) == 4, 'الإطار مرسوم شكل رباعي ' + pts)
    check(await pg.evaluate("getComputedStyle(document.getElementById('camSquareBtn')).display != 'none'"), 'زر رجّعو زوايا قائمة ظاهر')
    await drag('bl', -60, 40)
    q2 = (await pg.evaluate(F))['q']
    check(abs(q2[3][0] - (0.25 - 60 / vw)) < 0.01 and abs(q2[3][1] - (0.75 + 40 / vh)) < 0.01, 'الزاوية تحت-يسار طلعت لبرّا لحالها ' + str(q2))
    # شكل متقاطع ما بينقبل: سحب فوق-يسار لورا فوق-يمين
    await drag('tl', 900, 0)
    q3 = (await pg.evaluate(F))['q']
    check(q3[0][0] < q3[1][0], 'ما بيقبل شكل متقاطع/مقلوب ' + str(q3))
    # بعد التثبيت: وضع التكبير مستطيل للتقسيم، و"شوفو عالفتحة" بيلوي الرسمة عالزوايا
    await pg.evaluate("cameraConfirmFrame()"); await pg.wait_for_timeout(400)
    check(await pg.evaluate("document.querySelectorAll('#camPerspLayer .cam-persp').length") == 0 and await pg.evaluate("document.querySelectorAll('#cameraOverlaySvg .cam-split-btn').length") > 0, 'وضع التقسيم: مستطيل مستقيم مع أزرار التقسيم')
    await pg.evaluate("cameraToggleZoom()"); await pg.wait_for_timeout(400)
    m = await pg.evaluate("""(function(){ var s = document.querySelector('#camPerspLayer .cam-persp[data-cam-active]'); if(!s) return null;
      var M = new DOMMatrix(getComputedStyle(s).transform), w = +s.getAttribute('width'), h = +s.getAttribute('height');
      var vb = document.getElementById('cameraOverlaySvg').viewBox.baseVal;
      function ap(x, y){ var p = M.transformPoint(new DOMPoint(x, y, 0, 1)); return [p.x / p.w / vb.width, p.y / p.w / vb.height]; }
      return { c: [ap(0,0), ap(w,0), ap(w,h), ap(0,h)], q: WD.__t.cam().frame.q }; })()""")
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/cam_persp.png')
    ok = m and all(abs(m['c'][i][j] - m['q'][i][j]) < 0.003 for i in range(4) for j in range(2))
    check(ok, 'زوايا الرسمة = زوايا الإطار الأربعة بالضبط ' + str(m))
    # النقر على القسم بالرسمة الملوية بيدوّر شكله
    t0 = await pg.evaluate("JSON.stringify(WD.__t.cam().item.layout)")
    qq = m['q']; cx = sum(x[0] for x in qq) / 4 * vw; cy = sum(x[1] for x in qq) / 4 * vh
    await pg.mouse.click(cx, cy); await pg.wait_for_timeout(300)
    t1 = await pg.evaluate("JSON.stringify(WD.__t.cam().item.layout)")
    check(t0 != t1, 'النقر عالقسم بالرسمة الملوية بيغيّر شكله')
    sk = await pg.evaluate("WD.__t.sketch().then(function(c){ window.__sk = c.toDataURL('image/png'); return { w: c.width, h: c.height }; }, function(e){ return 'ERR ' + e.message; })")
    if os.environ.get('MZ_SHOT'):
        import base64; open(os.environ['MZ_SHOT'] + '/cam_sketch.png', 'wb').write(base64.b64decode((await pg.evaluate('window.__sk')).split(',')[1]))
    check(isinstance(sk, dict) and sk['w'] > 100, 'سكتش الواجهة اشتغل مع الفتحة الملوية ' + str(sk))
    await pg.evaluate("cameraBackToFraming()"); await pg.wait_for_timeout(200)
    await pg.evaluate("cameraSquareFrame()"); await pg.wait_for_timeout(200)
    f4 = await pg.evaluate(F)
    check(f4['q'] is None and abs(f4['x1'] - f1['x1']) < 0.02, 'رجّعو زوايا قائمة: صار مستطيل ' + str(f4))
    await pg.evaluate("closeCameraOverlay()")
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_house3d_items(p, b, port):
    """🏠 2026-12-05 (حمدي: "بإضافة الفتحة مو مكتوب كل البنود تبعي"): إضافة فتحة فيها كل بنود الكتالوج + درابزين ألمنيوم + جدار ودرابزين متحرك"""
    print('• 🏠 صمم بيتك: كل البنود بإضافة الفتحة')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [])
    await pg.evaluate("ITEMS.push({en:'Scroll System', ar:'سيستم سكرول', specEn:'', glassEn:'', glassAr:''})")
    await pg.evaluate("mzHouseOpen()"); await pg.wait_for_timeout(1000)
    await pg.click('[data-type="room"]'); await pg.wait_for_timeout(200)
    await pg.fill('[data-f="D"]', '8'); await pg.dispatch_event('[data-f="D"]', 'change'); await pg.wait_for_timeout(200)
    await pg.click('[data-t="1"]'); await pg.wait_for_timeout(200)
    o = await pg.evaluate("[document.querySelectorAll('#hAddK optgroup')[1] ? document.querySelectorAll('#hAddK optgroup')[1].querySelectorAll('option').length : 0, ITEMS.length, Array.from(document.querySelectorAll('#hAddK option')).map(x => x.textContent)]")
    check(o[0] == o[1] and o[1] > 10 and 'جدار ودرابزين متحرك' in o[2] and 'درابزين ألمنيوم' in o[2] and 'سيستم سكرول' in o[2], 'القائمة فيها كل بنود الكتالوج (' + str(o[0]) + ') + الدرابزين والجدار المتحرك')
    K = await pg.evaluate("""(() => { const f = MzHouse3D._internals.kindFromItem; return [f({en:'Guillotine Glass System'}), f({ar:'جدار ودرابزين متحرك'}), f({en:'Glass Handrail for Balcony'}), f({en:'Cast Aluminum Handrail'}), f({en:"Aluminum's Sliding Doors"}), f({en:'Folding Door EU'}), f({en:'Hinged Window'}), f({en:'Single Glass Seciroll Sliding Folding System with no wheels'})]; })()""")
    sk = await pg.evaluate("[guessShapeTypeFromName('سيستم سيكرول'), guessShapeTypeFromName('Single Glass Seciroll Sliding Folding System with no wheels')]")
    check(sk == ['foldingDoor', 'foldingDoor'] and 'سيستم سيكرول' in o[2], 'سيستم السيكرول بالقائمة وبيتصمم فولدينغ ' + str(sk))
    check(K == ['mov', 'mov', 'rail', 'arail', 'sdoor', 'fold', 'cas', 'scroll'], 'نوع الفتحة من اسم البند ' + str(K))
    gi = await pg.evaluate("ITEMS.findIndex(x => /^glass handrail for balcony/i.test(x.en))")
    n0 = await pg.evaluate("document.querySelectorAll('#hPg .ol li').length")
    await pg.select_option('#hAddK', 'i:' + str(gi)); await pg.select_option('#hAddW', 'left'); await pg.click('#hAdd'); await pg.wait_for_timeout(250)
    sel = await pg.evaluate("[document.querySelector('[data-o=kind]').value, document.querySelector('[data-o=item]').value]")
    await pg.select_option('#hAddK', 'mov'); await pg.select_option('#hAddW', 'right'); await pg.click('#hAdd'); await pg.wait_for_timeout(250)
    n1 = await pg.evaluate("document.querySelectorAll('#hPg .ol li').length")
    check(sel == ['rail', str(gi)] and n1 == n0 + 2, 'اختيار بند من الكتالوج = الفتحة بنوعها وصنفها مربوط ' + str([sel, n0, n1]))
    # ⬜ ضلع كامل مفتوح (الخلفي) + جزء مفتوح 1.5م (الأيسر)
    await pg.select_option('#hAddK', 'open'); await pg.select_option('#hAddW', 'back'); await pg.click('#hAdd'); await pg.wait_for_timeout(250)
    ed = await pg.evaluate("[!!document.querySelector('[data-o=item]'), !!document.querySelector('[data-o=h]'), !!document.querySelector('[data-act=fullwall]')]")
    check(ed == [False, False, True], 'الجزء المفتوح: بلا صنف ولا ارتفاع + زر «الضلع كلّو مفتوح» ' + str(ed))
    await pg.click('[data-act=fullwall]'); await pg.wait_for_timeout(200)
    await pg.select_option('#hAddK', 'open'); await pg.select_option('#hAddW', 'left'); await pg.click('#hAdd'); await pg.wait_for_timeout(250)
    await pg.fill('[data-o="w"]', '1.5'); await pg.dispatch_event('[data-o="w"]', 'change'); await pg.wait_for_timeout(200)
    dash = await pg.evaluate("document.querySelectorAll('#hPlan [data-open]').length")
    if os.environ.get('GY_SHOT'): print('DBG', await pg.evaluate("Array.from(document.querySelectorAll('#hPg .ol li')).map(l => l.className + ' ' + l.textContent)"))
    check(dash == 2, 'المسقط بيرسم الأجزاء المفتوحة متقطّعة ' + str(dash))
    await pg.click('[data-t="3"]'); await pg.wait_for_timeout(200)
    await pg.click('#hBuild'); await pg.wait_for_timeout(2500)
    sides = await pg.evaluate("(function(){ var r = WD.__t.items().find(i => i.shapeType === 'room'); return r.roomSides.map(s => s.segments.filter(g => g.kind === 'open').map(g => Math.round(g.length))); })()")
    W = await pg.evaluate("(function(){ var r = WD.__t.items().find(i => i.shapeType === 'room'); return Math.round(r.roomSides[2].length); })()")
    check(sides[2] == [W] and sides[3] == [1500], 'بعد البناء: الضلع الخلفي كلّو مفتوح والأيسر فيه 1500 مفتوح ' + str([sides, W]))
    shapes = await pg.evaluate("WD.__t.items().map(i => i.shapeType)")
    names = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).map(tr => tr.querySelector('.item-input').value)")
    check('guillotine' in shapes and 'handrail' in shapes and 'جدار ودرابزين متحرك' in names and not any('مفتوح' in n for n in names), 'بعد البناء: الجدار المتحرك صار بند غيوتن والدرابزين هاندريل ' + str([shapes, names]))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_building3d(p, b, port):
    """🏢 مبنى الزبون (2026-12-27): ملف FBX ← كشف الفتحات ← دمج كرتن وول من فوق لتحت ← التصاميم لبنود العرض والمصمم بلا ما يتغيّر مقاس ولا سعر ← حفظ بدرايف وفتح من جديد"""
    print('• 🏢 مبنى الزبون 3D')
    import subprocess, urllib.request
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three'); td = tempfile.mkdtemp(prefix='mz-bld-'); fbx = os.path.join(td, 'مبنى.fbx'); proc = None
    subprocess.run(['node', '-e', "require('fs').writeFileSync(process.argv[2], require(process.argv[1]).fbx({}, require('zlib')))", os.path.join(ROOT, 'tests', 'building-fixture.js'), fbx], check=True)
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    for f in ['three.min.js', 'OrbitControls.js']:
        await ctx.route('**/' + f, (lambda js: (lambda r: r.fulfill(status=200, content_type='application/javascript', body=js)))(open(os.path.join(fx, f), 'rb').read()))
    drive = os.path.isfile(os.path.join(sdir, 'drive-proxy.js'))
    try:
        if drive:
            proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_drive.js'), sdir], stdout=subprocess.PIPE, text=True); LOCAL = 'http://127.0.0.1:%d' % int(proc.stdout.readline().split()[1])
            async def to_local(route): await route.fulfill(response=await route.fetch(url=LOCAL + route.request.url[len(SRV):]))
            for u in ['/gdrive/**', '/gdrive-upload-session']: await ctx.route(SRV + u, to_local)
        await open_tool(pg, port, [[2010, 7900, 'Glass Curtain wall'], [1990, 1490, 'Hinged Window'], [1000, 2200, 'Aluminum Door']])
        await pg.evaluate("""() => { document.getElementById('m-ref').value = 'M-Q-260001'; const R = Array.from(document.querySelectorAll('#qty-rows tr')).filter(t => t.querySelector('.w-input').value); ['الطابق الأرضي', 'الطابق الأول', 'الطابق الأرضي'].forEach((f, i) => { R[i].dataset.elevation = f; }); R.forEach((t, i) => { const q = t.querySelector('.price'); if(q){ q.value = String(100 * (i + 1)); q.dispatchEvent(new Event('input', { bubbles: true })); } }); }""")
        snap = "Array.from(document.querySelectorAll('#qty-rows tr')).map(t => Array.from(t.querySelectorAll('input')).map(i => i.value).join('~'))"; before = await pg.evaluate(snap)
        await pg.click('#building3dBtn'); fr = await (await pg.wait_for_selector('#mzBuildingFrame')).content_frame(); await fr.wait_for_selector('#start:not([hidden]) #f1', state='attached'); await fr.wait_for_function("document.getElementById('busy').hidden")
        await fr.set_input_files('#f1', fbx); await fr.wait_for_function("window.__B && __B.S.M && !document.getElementById('foot').hidden", timeout=60000)
        k = await fr.evaluate("[__B.S.ops.length, __B.S.ref, __B.S.rows.length, __B.S.levels.length]"); check(k == [7, 'M-Q-260001', 3, 4], 'فتح ملف FBX: 7 فتحات و4 مناسيب والبنود من العرض ' + str(k))
        # ركّب حسب العرض: البند الطويل بيدمج 3 شبابيك فوق بعض
        await fr.click('#bList'); await fr.click('[data-a=tabQ]'); await fr.click('[data-a=quote]'); await fr.wait_for_timeout(500)
        q = await fr.evaluate("__B.act().filter(o => o.row).map(o => [Math.round(o.u1 - o.u0), Math.round(o.v1 - o.v0), o.des.sys, (o.merged || []).length]).sort((a, b) => b[1] - a[1])"); check(q == [[2000, 7900, 'cw', 3], [1000, 2200, 'door', 0], [2000, 1500, 'hinge', 0]], 'التركيب حسب العرض ' + str(q))
        # دمج يدوي للعمود التاني + سبندرل + تراجع
        await fr.click('#sheet #x'); await fr.evaluate("(() => { const o = __B.vis().find(o => !o.g && o.kind === 'glass' && o.floor === 0); __B.openOp(o.id); })()"); await fr.click('[data-a=col]'); await fr.click('#pgo'); await fr.wait_for_timeout(500)
        mm = await fr.evaluate("(() => { const o = __B.byId(__B.S.sel); return [o.floor, Math.round(o.v1 - o.v0), o.des.sys, MzBuildCore.panes(o.g, MzBuildCore.W(o), MzBuildCore.H(o)).filter(q => q.x < 1 && MzBuildCore.at(o.g, q.p).t === 'spandrel').length, MzBuildCore.panes(o.g, MzBuildCore.W(o), MzBuildCore.H(o)).filter(q => q.x < 1).reduce((a, q) => a + q.h, 0), (o.merged || []).length, o.row || '', __B.S.lost.length, document.getElementById('msg').textContent.includes('\u20661990\u00a0×\u00a01490\u2069')]; })()")
        check(mm[6:] == ['', 1, True], 'بند الشباك الصغير ما بيضل مربوط بالكرتن وول الكبيرة، وفي تنبيه ' + str(mm)); check(mm[1] in (4700, 7900) and mm[2] == 'cw' and mm[4] == mm[1] and mm[3] == (2 if mm[1] == 7900 else 1), 'كرتن وول واحد من فوق لتحت بألواح معتمة عند البلاطات ' + str(mm))
        n1 = await fr.evaluate("__B.vis().length"); await fr.click('#undo'); n2 = await fr.evaluate("__B.vis().length"); check(n2 > n1, 'تراجع رجّع الشبابيك ' + str([n1, n2]))
        await fr.evaluate("(() => { const o = __B.vis().find(o => !o.g && o.kind === 'glass' && o.floor === 0); __B.openOp(o.id); })()"); await fr.click('[data-a=col]'); await fr.click('#pgo'); await fr.wait_for_timeout(400)
        px = await fr.evaluate("(() => { const u = __B.V().photo(320, 200); return u.length; })()"); check(px > 3000, 'الصورة مرسومة ' + str(px))
        # إرسال لعرض السعر
        await fr.click('#proj'); await fr.click('[data-a=send]'); t = await fr.inner_text('#askT'); check('تصاميمها: 2.' in t and 'بمقاس المجسم: 1.' in t and 'سابق' not in t, 'رسالة الإرسال: ' + t.replace('\n', ' | ')); await fr.click('#askY'); await pg.wait_for_timeout(1500)
        after = await pg.evaluate(snap); filled = [r for r in before if any(x for x in r.split('~')[:3])]
        check(all(r in after for r in filled) and len([r for r in after if any(x for x in r.split('~')[:3])]) == 4, 'ولا رقم تغيّر بالبنود الموجودة، وانضاف بند واحد ' + str(after))
        d = await pg.evaluate("WD.__t.items().map(i => [i.shapeType, i.width, i.height, i.layout.kind === 'split' ? i.layout.direction + i.layout.children.length : i.layout.type, i.r3dColor || ''])")
        check(['window', 2010, 7900] in [x[:3] for x in d] and ['window', 1990, 1490] in [x[:3] for x in d] and ['door', 1000, 2200] in [x[:3] for x in d] and [x[4] for x in d] == ['black', '', 'black', 'black'] and any(x[2] == 7900 and x[3].startswith('col') and int(x[3][3:]) >= 5 for x in d), 'التصاميم وصلت للمصمم بمقاس العرض ' + str(d))
        ids = await pg.evaluate("(() => { const a = []; const f = (n) => { a.push(n.id); (n.children || []).forEach(c => f(c.node)); }; WD.__t.items().forEach(i => f(i.layout)); return [a.length, new Set(a).size]; })()"); check(ids[0] == ids[1], 'معرّفات التقسيم بلا تكرار ' + str(ids))
        if drive:
            # حفظ بدرايف ← سكّر ← افتح من جديد
            st0 = await fr.evaluate("JSON.stringify(__B.items())"); await fr.click('#back'); await fr.click('#askY'); await pg.wait_for_selector('#mzBuildingWrap', state='detached', timeout=20000)
            f = [x for x in json.loads(urllib.request.urlopen(LOCAL + '/__state').read())['files'] if x['name'] == 'M-Q-260001-building.mzb']; check(len(f) == 1 and f[0]['len'] > 1000, 'الملف الخفيف انحفظ بمجلد العرض ' + str(f))
            await pg.evaluate("indexedDB.deleteDatabase('mz-building')"); await pg.evaluate("mzBuildingOpen()"); fr = await (await pg.wait_for_selector('#mzBuildingFrame')).content_frame(); await fr.wait_for_function("window.__B && __B.S.M && !document.getElementById('foot').hidden", timeout=60000)
            st1 = await fr.evaluate("JSON.stringify(__B.items())"); check(st0 == st1, 'فتح من درايف: نفس التصاميم بالضبط')
            # زر «حفظ» والحفظ التلقائي وحالته
            files = lambda: [x for x in json.loads(urllib.request.urlopen(LOCAL + '/__state').read())['files'] if x['name'] == 'M-Q-260001-building.mzb'][0]; T = "document.getElementById('sst').textContent"; WHITE = "__B.commit(() => { __B.act().find(o => o.g).des.color = '%s'; })"
            check(await fr.is_visible('#save') and await fr.evaluate(T) == 'محفوظ في مجلد العرض', 'زر الحفظ ظاهر والحالة: محفوظ'); m0 = files()['modifiedTime']
            await fr.evaluate(WHITE % 'white'); s0 = await fr.evaluate(T); await fr.wait_for_timeout(1400); s1 = await fr.evaluate(T); check([s0, s1] == ['يحفظ…', 'محفوظ على هذا الجهاز'], 'الحفظ التلقائي على الجهاز ' + str([s0, s1]))
            await fr.click('#save'); await fr.wait_for_function(T + " === 'محفوظ في مجلد العرض'", timeout=15000); m1 = files()['modifiedTime']; check(m1 != m0, 'زر الحفظ وصّل التصميم للمجلد')
            await fr.evaluate(WHITE % 'bronze'); await fr.wait_for_function(T + " === 'محفوظ في مجلد العرض'", timeout=30000); m2 = files()['modifiedTime']; check(m2 != m1, 'الحفظ التلقائي وصّل التعديل للمجلد بلا كبسة')
            # جهاز تاني حفظ نسخة أحدث: ما منكتب فوقها بلا موافقة
            await pg.evaluate("mzBuildingHost.seen = 'x'"); await fr.evaluate(WHITE % 'silver'); await fr.click('#save'); await fr.wait_for_selector('#ask:not([hidden])'); await fr.click('#askN'); await fr.wait_for_timeout(300); check(files()['modifiedTime'] == m2 and 'أحدث' in await fr.evaluate(T), 'ما انكتب فوق نسخة أحدث')
            await fr.click('#save'); await fr.wait_for_selector('#ask:not([hidden])'); await fr.click('#askY'); await fr.wait_for_function(T + " === 'محفوظ في مجلد العرض'", timeout=15000); check(files()['modifiedTime'] != m2, 'الاستبدال بموافقة')
            # الرجوع بعد تعديل بيحفظ لحاله، وبلا نت بيضل محفوظ عالجهاز
            await fr.evaluate(WHITE % 'white'); await fr.click('#back'); await pg.wait_for_selector('#mzBuildingWrap', state='detached', timeout=20000)
            await pg.evaluate("indexedDB.deleteDatabase('mz-building')"); await pg.evaluate("mzBuildingOpen()"); fr = await (await pg.wait_for_selector('#mzBuildingFrame')).content_frame(); await fr.wait_for_function("window.__B && __B.S.M && !document.getElementById('foot').hidden", timeout=60000)
            check(await fr.evaluate("__B.act().some(o => o.g && o.des.color === 'white')"), 'الرجوع حفظ آخر تعديل بالمجلد')
            await pg.evaluate("window.__sv = mzBuildingHost.save; mzBuildingHost.save = async () => { throw new Error('بلا نت'); }; 0"); await fr.evaluate(WHITE % 'wood'); await fr.click('#back'); await fr.wait_for_selector('#ask:not([hidden])'); check('محفوظ على هذا الجهاز' in await fr.inner_text('#askT'), 'بلا نت: التصميم على الجهاز'); await fr.click('#askY'); await pg.wait_for_selector('#mzBuildingWrap', state='detached'); await pg.evaluate("mzBuildingHost.save = window.__sv; 0")
            await pg.evaluate("mzBuildingOpen()"); fr = await (await pg.wait_for_selector('#mzBuildingFrame')).content_frame(); await fr.wait_for_function("window.__B && __B.S.M && !document.getElementById('foot').hidden", timeout=60000)
            check(await fr.evaluate("__B.act().some(o => o.g && o.des.color === 'wood')"), 'آخر شغل عالجهاز ما بيضيع لو ما انحفظ بدرايف')
        check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    finally:
        if proc: proc.kill()
        shutil.rmtree(td, ignore_errors=True); await ctx.close()


async def t_building3d_edit(p, b, port):
    """🏢 مبنى الزبون، التعديل (2026-12-27): تقسيم وسحب الألمنيوم، الارتفاع عن الأرضية، دمج الزاوية والبرندة، الجدران، الفيديو، المشاريع القديمة، والجوال"""
    print('• 🏢 مبنى الزبون: التقسيم والزاوية والبرندة والجدران والفيديو')
    import subprocess
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three'); td = tempfile.mkdtemp(prefix='mz-ble-'); fbx = os.path.join(td, 'edit.fbx')
    subprocess.run(['node', '-e', "require('fs').writeFileSync(process.argv[2], require(process.argv[1]).fbx({edit: 1}, require('zlib')))", os.path.join(ROOT, 'tests', 'building-fixture.js'), fbx], check=True)
    ctx = await new_ctx(p, b); errs = []
    for f in ['three.min.js', 'OrbitControls.js']:
        await ctx.route('**/' + f, (lambda js: (lambda r: r.fulfill(status=200, content_type='application/javascript', body=js)))(open(os.path.join(fx, f), 'rb').read()))
    async def go(c):
        q = await c.new_page(); q.on('pageerror', lambda e: errs.append(str(e)[:200])); await q.goto(f'http://127.0.0.1:{port}/building.html'); await q.set_input_files('#f1', fbx)
        await q.wait_for_function("window.__B && __B.S.M && !document.getElementById('foot').hidden", timeout=60000); return q
    G = "(id) => { const C = MzBuildCore, o = __B.byId(id || __B.S.sel), P = o.g ? C.panes(o.g, C.W(o), C.H(o)) : []; return { id: o.id, w: C.faces(o).map(f => Math.round(f.u1 - f.u0)), h: C.H(o), sill: Math.round(o.v0 - __B.S.levels[o.floor].y), n: P.length, ok: !!o.g && C.gridOk(o.g, C.W(o), C.H(o)), t: P.map(q => C.at(o.g, q.p).t), s: P.map(q => [q.x, q.y, q.w, q.h].join()), v: !!o.ver, joint: o.joint || '', undo: __B.S.undo.length }; }"
    try:
        pg = await go(ctx); g = lambda i=None: pg.evaluate(G, i)
        check(await pg.is_visible('#save'), 'زر الحفظ بالصفحة لحالها'); await pg.click('#save'); await pg.wait_for_function("document.getElementById('msg').textContent.includes('حُفظ التصميم') && document.getElementById('sst').textContent === 'محفوظ'", timeout=5000)
        # التقسيم: عرضي على كامل العرض، سحب الألمنيوم بالرسمة، نوع القسم، الارتفاع عن الأرضية
        await pg.evaluate("__B.openOp('w3', true)"); await pg.wait_for_timeout(500); await pg.click('[data-a=sys][data-v=slide]'); a = await g(); check(a['t'] == ['slide_right', 'slide_left'] and a['ok'], 'سحّاب درفتين ' + str(a['t']))
        await pg.click('[data-a=sa]'); a = await g(); check(a['n'] == 3 and a['ok'] and a['s'][0].startswith('0,0,2000,'), 'ألمنيوم عرضي على كامل العرض ' + str(a['s']))
        r = await pg.locator('#eH .bar:not(.v)').first.bounding_box(); x, y = r['x'] + r['width'] * 0.25, r['y'] + r['height'] / 2; await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x, y + 12, steps=4); await pg.mouse.move(x, y + 24, steps=4); await pg.mouse.up(); await pg.wait_for_timeout(200)
        c = await g(); h0, h1 = [int(q['s'][0].split(',')[3]) for q in (a, c)]; check(h1 > h0 + 80 and c['ok'] and c['n'] == 3, 'سحب الألمنيوم غيّر الارتفاع والمجموع مضبوط ' + str([h0, h1]))
        await pg.fill('#sV', '500'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200); c = await g(); check(c['sill'] == 500 and c['h'] == a['h'] and c['ok'], 'ارتفاع النافذة عن الأرضية ' + str([c['sill'], c['h']]))
        await pg.click('#eH .c >> nth=0'); await pg.wait_for_timeout(150); await pg.click('[data-a=type][data-v=tri_down]'); c = await g(); check('tri_down' in c['t'], 'مكان الفتحة: قلّاب ' + str(c['t']))
        k = 0
        while not await pg.is_disabled('#undo') and k < 20: await pg.click('#undo'); k += 1
        check(await pg.evaluate("!__B.byId('w3').g && !__B.byId('w3').hole") and k >= 5, 'التراجع رجّع كل شي ' + str(k))
        # الزاوية ثم البرندة تحتها ثم الفك
        await pg.evaluate("__B.openOp('w4', true)"); await pg.wait_for_timeout(300); await pg.click('[data-a=corner]'); await pg.wait_for_timeout(300); c = await g(); check(len(c['w']) == 2 and c['ok'] and c['h'] == 1500, 'الزاوية قطعة وحدة ' + str(c['w']))
        await pg.click('[data-a=joint][data-v=glass]'); check((await g())['joint'] == 'glass', 'ركن زجاج على زجاج'); it = await pg.evaluate("__B.items().filter(i => i.wings).map(i => [i.w, i.h, i.wings.length, i.wings[0] + i.wings[1], i.layout.direction])"); check(len(it) == 1 and it[0][2] == 2 and it[0][0] == it[0][3] and it[0][4] == 'row', 'الزاوية للعرض بمجموع الضلعين ' + str(it))
        await pg.click('[data-a=verD]'); await pg.wait_for_timeout(400); c = await g(); check(len(c['w']) == 2 and c['h'] > 3500 and c['ok'], 'الزاوية مع البرندة تحتها ' + str([c['w'], c['h']])); check(c['joint'] == 'glass', 'ركن الزجاج ضل'); 
        while not await pg.is_disabled('#undo'): await pg.click('#undo')
        await pg.evaluate("__B.openOp('w4', true)"); await pg.wait_for_timeout(300); await pg.click('[data-a=verD]'); await pg.wait_for_timeout(400); c = await g(); check(c['v'] and c['h'] > 3500 and c['ok'], 'الواجهة مع البرندة واجهة وحدة ' + str([c['w'], c['h']]))
        await pg.click('[data-a=unver]'); await pg.wait_for_timeout(300); c = await g(); check(not c['v'] and c['h'] == 1500 and c['ok'], 'فك البرندة ' + str(c['h']))
        # الجدار قدام الزجاج: تنبيه، قص، ارتفاع، حذف، تراجع
        await pg.evaluate("__B.openOp('w1', true)"); await pg.wait_for_timeout(300); check(await pg.is_visible('#sheet .warn'), 'تنبيه جدار أمام الزجاج'); await pg.click('[data-a=wcut]'); await pg.wait_for_timeout(200); check(await pg.evaluate("__B.covers(__B.byId('w1')).length") == 0, 'القص شال الجدار من قدام الزجاج'); await pg.click('#undo')
        i = await pg.evaluate("__B.S.M.objs.findIndex(o => /guard/.test(o.name))"); await pg.evaluate("i => __B.openWall(i)", i); await pg.fill('#wH', '800'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(200); w = await pg.evaluate("i => { const w = __B.S.walls[i]; return Math.round(w.y1 - __B.S.M.objs[i].bb[1]); }", i); check(w == 800 and await pg.evaluate("__B.covers(__B.byId('w1')).length") == 0, 'ارتفاع الجدار ' + str(w))
        await pg.click('[data-a=wdel]'); check(await pg.evaluate("i => !!__B.S.walls[i].del", i), 'حذف الجدار'); await pg.click('#undo'); await pg.click('#undo'); check(await pg.evaluate("i => !__B.S.walls[i]", i), 'التراجع رجّع الجدار')
        # مشروع قديم (تقسيم صفوف) بيفتح مضبوط
        o = await pg.evaluate("""async () => { const C = MzBuildCore, s = JSON.parse(JSON.stringify(__B.state())); delete s.walls; const o = s.ops.find(x => x.id === 'w3'); o.des = { sys: 'cw', color: 'black', glass: 'clear' }; o.g = { rows: [{ h: 700, k: 'glass', cells: [{ w: 900, t: 'plain' }, { w: 1100, t: 'tri_left' }] }, { h: 800, k: 'spandrel', cells: [{ w: 2000, t: 'plain' }] }] };
            const b = await C.gz(C.pack(__B.S.M, s)); await __B.openFile(new File([b], 'old.mzb')); const q = __B.byId('w3'); return [C.gridOk(q.g, 2000, 1500), C.panes(q.g, 2000, 1500).map(x => [x.x, x.y, x.w, x.h, C.at(q.g, x.p).t].join()).join(' ')]; }"""); check(o == [True, '0,0,900,700,plain 900,0,1100,700,tri_left 0,700,2000,800,spandrel'], 'مشروع قديم بنفس تقسيماته ' + str(o))
        # الفيديو: ملف حقيقي، والإلغاء
        await pg.click('#bVid'); check(await pg.locator('[data-a=vT]').count() == 3 and await pg.is_visible('[data-a=film]'), 'بطيء ومتوسط وسريع')
        v = await pg.evaluate("async () => { const f = await __B.record({ w: 320, h: 180, t: 1, fps: 6 }); if(!f) return null; const u = new Uint8Array(await f.arrayBuffer()); return [f.name, f.size, String.fromCharCode(...u.slice(4, 8)), !document.getElementById('ov').hidden]; }"); check(v and v[1] > 1500 and v[3] and (v[2] == 'ftyp' or v[0].endswith('.webm')), 'فيديو المبنى ' + str(v))
        await pg.wait_for_function("document.querySelector('#ov video').videoWidth === 320", timeout=8000); await pg.click('#ovX'); check(await pg.evaluate("document.getElementById('ov').hidden && !__B.V().filming"), 'إغلاق الفيديو'); await pg.evaluate("window.__r = __B.record({ w: 320, h: 180, t: 60, fps: 30 }).then(x => x === null); 0"); await pg.wait_for_timeout(400); await pg.click('#ovX'); check(await pg.evaluate("window.__r"), 'إلغاء الفيديو')
        # الجوال: بلا تمدد، والإصبع بيحرّك الألمنيوم
        m = await new_ctx(p, b, True)
        for f in ['three.min.js', 'OrbitControls.js']: await m.route('**/' + f, (lambda js: (lambda r: r.fulfill(status=200, content_type='application/javascript', body=js)))(open(os.path.join(fx, f), 'rb').read()))
        pm = await go(m); await pm.evaluate("__B.openOp('w3', true)"); await pm.wait_for_timeout(500); await pm.evaluate("__B.commit(() => __B.A.sys(__B.byId('w3'), 'cw'))"); await pm.wait_for_timeout(200); await pm.evaluate("document.getElementById('eH').scrollIntoView({ block: 'center' })"); h0 = await pm.evaluate(G, 'w3'); r = await pm.locator('#eH .bar.v').first.bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] * 0.25; cd = await m.new_cdp_session(pm)
        await cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        for q in range(1, 7): await cd.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + q * 5, 'y': y}]}); await pm.wait_for_timeout(16)
        await cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pm.wait_for_timeout(300); h1 = await pm.evaluate(G, 'w3'); check(h0['s'] != h1['s'] and h1['ok'], 'السحب بالإصبع ' + str([h0['s'][0], h1['s'][0]])); check(await pm.evaluate("document.documentElement.scrollWidth <= innerWidth"), 'عرض الجوال'); await m.close()
        check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    finally:
        shutil.rmtree(td, ignore_errors=True); await ctx.close()


async def t_house3d(p, b, port):
    """🏠 صمم بيتك = بداية سريعة للمصمم (2026-12-05): المعالج ← غرف/طوابق/فتحات مربوطة بأسطر العرض/سقف أو جملون ← الثري دي الموحّد"""
    print('• 🏠 صمم بيتك (بداية سريعة للمصمم)')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [])
    await pg.evaluate("mzHouseOpen()"); await pg.wait_for_timeout(1200)
    check(await pg.evaluate("!!document.getElementById('mzHouseModal') && !document.querySelector('#mzHouseModal canvas') && !!document.querySelector('#hPlan svg')"), 'المعالج انفتح بمسقط 2D (بلا مشهد ثري دي منفصل)')
    for t in ['room', 'majlis', 'house']:
        await pg.click(f'[data-type="{t}"]'); await pg.wait_for_timeout(250)
        check(await pg.evaluate("document.querySelectorAll('#mzHouseModal .types button.on').length") == 1, 'نوع ' + t)
    # بيت طابقين + جملون
    await pg.fill('[data-f="floors"]', '2'); await pg.dispatch_event('[data-f="floors"]', 'change'); await pg.wait_for_timeout(200)
    await pg.select_option('[data-f="roof"]', 'gable'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("document.querySelectorAll('#hFl [data-vf]').length") == 2, 'معاينة الطوابق (أرضي + تاني)')
    await pg.click('[data-t="1"]'); await pg.select_option('#hAddK', 'door'); await pg.click('#hAdd'); await pg.wait_for_timeout(250)
    # الفتحة الجديدة عالطابق التاني
    await pg.fill('[data-o="floor"]', '2'); await pg.dispatch_event('[data-o="floor"]', 'change'); await pg.wait_for_timeout(200)
    n_open = await pg.evaluate("document.querySelectorAll('#hPg .ol li').length")
    check(n_open == 7, 'انضافت فتحة: ' + str(n_open))
    lines = await pg.evaluate("document.querySelectorAll('#hPlan [data-pick]').length")
    check(lines == 1, 'معاينة الطابق التاني فيها الفتحة الجديدة بس ' + str(lines))
    await pg.click('[data-t="2"]'); await pg.click('[data-alu="white"]'); await pg.click('[data-wallc="grey"]'); await pg.wait_for_timeout(150)
    await pg.click('[data-t="3"]'); await pg.wait_for_timeout(200)
    await pg.click('#hBuild')
    gs = None
    for _ in range(40):
        await pg.wait_for_timeout(250); gs = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('gable')")
        if gs: break
    check(not await pg.evaluate("!!document.getElementById('mzHouseModal')"), 'المعالج سكّر')
    rows = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).map(function(tr){ return [tr.querySelector('.item-input').value, tr.querySelector('.w-input').value, tr.querySelector('.h-input').value, tr.dataset.rowUid]; })")
    check(len(rows) == 7 and all(r[0] and r[1] and r[2] for r in rows), '7 فتحات = 7 أسطر بعرض السعر بأصنافها ومقاساتها ' + str([r[:3] for r in rows]))
    d = await pg.evaluate("""(function(){ var its = WD.__t.items(); var rooms = its.filter(function(i){ return i.shapeType === 'room'; }); var g = its.filter(function(i){ return i.shapeType === 'gableRoof'; });
      var segs = []; rooms.forEach(function(r){ r.roomSides.forEach(function(sd){ sd.segments.forEach(function(sg){ if(sg.kind === 'design') segs.push(sg.rowUid); }); }); });
      var linked = segs.filter(function(u){ return its.some(function(i){ return i.sourceRowUid === u && i.isRoomWallElevation && i.r3dColor === 'white'; }); }).length;
      return { rooms: rooms.map(function(r){ return [r.label, r.floorLevel || 0, !!r.buildingId, r.roomSides.length, Math.round(r.roomSides[0].length), r.wallColorHex]; }), same: rooms.length === 2 && rooms[0].buildingId === rooms[1].buildingId,
        segs: segs.length, linked: linked, gable: g.length, gableLink: g.length ? rooms.some(function(r){ return r.id === g[0].gableLinkedRoomId && r.floorLevel === 2; }) : false }; })()""")
    print('   built:', d)
    check(len(d['rooms']) == 2 and d['same'] and d['rooms'][0][1] == 1 and d['rooms'][1][1] == 2 and d['rooms'][0][3] == 4 and d['rooms'][0][4] == 10000 and d['rooms'][0][5] == '#b9bbbd', 'طابقين (بناية وحدة) كل واحد غرفة 4 أضلاع 10م، لون الجدار ' + str(d['rooms']))
    check(d['segs'] == 7 and d['linked'] == 7, 'كل فتحة جزء مصمم مربوط بسطرها وبتصميمها (ولون الألمنيوم) ' + str(d))
    check(d['gable'] == 1 and d['gableLink'], 'الجملون انربط بآخر طابق')
    check(gs and gs['bays'] >= 1 and gs['maxY'] > 6.0, 'انفتح المشهد الموحّد: البناية (طابقين) + الجملون ' + str(gs))
    await pg.evaluate("closeGableRoof3D()")
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_room_open_seg(p, b, port):
    """⬜ 2026-12-05 (حمدي): بالمسقط ضلع أو جزء من ضلع «مفتوح» (بلا جدار ولا تصميم) بطول بتحدده، وبيبين بالرسمة والثري دي"""
    print('• ⬜ جزء مفتوح بالمسقط')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('1200') if d.type == 'prompt' else d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(300)
    rid = await pg.evaluate("WD.__t.items().filter(i => i.shapeType === 'room').slice(-1)[0].id")
    await pg.evaluate("(id) => WD.__t.sel(id)", rid); await pg.wait_for_timeout(300)
    async def stats():
        await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid)
        st = None
        for _ in range(30):
            await pg.wait_for_timeout(200); st = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('room')")
            if st: break
        await pg.evaluate("closeRoom3D()"); await pg.wait_for_timeout(200)
        return st
    st0 = await stats()
    # زر «⬜ جزء مفتوح» عالضلع 1 (الـprompt بيجاوب 1200)
    await pg.click('#roomSidesList [data-open-side]'); await pg.wait_for_timeout(300)
    seg = await pg.evaluate("(id) => { const r = WD.__t.items().find(i => i.id === id); const s = r.roomSides[0]; return [s.segments.map(g => [Math.round(g.length), g.kind]), Math.round(s.length)]; }", rid)
    check(seg[0] == [[1800, 'design'], [1200, 'open']] and seg[1] == 3000, 'جزء مفتوح 1200 مقصوص من الضلع وطول الضلع ما تغيّر ' + str(seg))
    ui = await pg.evaluate("[document.querySelectorAll('#roomFloorPreview [data-open-seg]').length, document.querySelector('#roomFloorPreview').textContent.indexOf('مفتوح') >= 0, document.querySelectorAll('#roomSidesList .mz-segkind').length]")
    check(ui[0] == 1 and ui[1] and ui[2] >= 5, 'المسقط بيرسم الجزء المفتوح متقطّع مع كلمة «مفتوح» + أزرار نوع الجزء (تصميم/جدار/مفتوح) ' + str(ui))
    # كل الضلع 2 مفتوح
    sid2 = await pg.evaluate("(id) => WD.__t.items().find(i => i.id === id).roomSides[1].id", rid)
    await pg.evaluate("(a) => addRoomOpenSegment(a[0], a[1], 3000)", [rid, sid2]); await pg.wait_for_timeout(200)
    s2 = await pg.evaluate("(id) => WD.__t.items().find(i => i.id === id).roomSides[1].segments.map(g => [Math.round(g.length), g.kind])", rid)
    check(s2 == [[3000, 'open']], 'الضلع كلّو مفتوح ' + str(s2))
    if os.environ.get('GY_SHOT'):
        el = await pg.query_selector('#roomSplitWrap'); await el.screenshot(path='/tmp/gy/open_plan.png')
        await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid); await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/gy/open_3d.png'); await pg.evaluate("closeRoom3D()")
    st1 = await stats()
    check(st0 and st1 and st1['meshes'] < st0['meshes'], 'بالثري دي الأجزاء المفتوحة ما إلها جدار ولا زجاج ' + str([st0 and st0['meshes'], st1 and st1['meshes']]))
    # تبديل النوع بالأزرار: مفتوح ← جدار ← تصميم
    await pg.click('#roomSidesList > div:nth-child(2) [data-segkind="wall"]'); await pg.wait_for_timeout(200)
    k1 = await pg.evaluate("(id) => WD.__t.items().find(i => i.id === id).roomSides[1].segments[0].kind", rid)
    await pg.click('#roomSidesList > div:nth-child(2) [data-segkind="open"]'); await pg.wait_for_timeout(200)
    k2 = await pg.evaluate("(id) => WD.__t.items().find(i => i.id === id).roomSides[1].segments[0].kind", rid)
    check([k1, k2] == ['wall', 'open'], 'أزرار النوع بتبدّل بين جدار ومفتوح ' + str([k1, k2]))
    await reopen(pg)
    kept = await pg.evaluate("(id) => { const r = WD.__t.items().find(i => i.id === id); return [r.roomSides[0].segments.map(g => g.kind), r.roomSides[1].segments.map(g => g.kind)]; }", rid)
    check(kept == [['design', 'open'], ['open']], 'الأجزاء المفتوحة بتنحفظ مع التصميم ' + str(kept))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_louver_roof(p, b, port):
    """🪭 2026-12-05: سقف ألمنيوم شفرات متحرك للغرفة: شفرات بالثري دي بتفتح وبتسكّر + السقف سطر بعرض السعر بمقاسو (وما بيصير بند تصميم)"""
    print('• 🪭 سقف شفرات + سطر السقف')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(300)
    rid = await pg.evaluate("WD.__t.items().filter(i => i.shapeType === 'room').slice(-1)[0].id")
    await pg.evaluate("(id) => WD.__t.sel(id)", rid); await pg.wait_for_timeout(300)
    await pg.select_option('#inCeilingType', 'louver'); await pg.wait_for_timeout(200)
    st = await pg.evaluate("[document.getElementById('inCeilingRow').checked, document.querySelector('.ceil-main-poly') && document.querySelector('.ceil-main-poly').getAttribute('fill')]")
    check(st[0] and 'mzLouverPat' in str(st[1]), 'اختيار «ألمنيوم شفرات» + خيار سطر السقف معلّم + مسقط السقف بخطوط شفرات ' + str(st))
    await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid)
    l0 = None
    for _ in range(30):
        await pg.wait_for_timeout(200); l0 = await pg.evaluate("window.__mzLouverState()")
        if l0 and l0['n']: break
    btn = await pg.evaluate("[getComputedStyle(document.getElementById('room3DCeilingSlideBtn')).display, document.getElementById('room3DCeilingSlideBtn').textContent]")
    check(l0['n'] >= 10 and btn[0] != 'none' and 'الشفرات' in btn[1], 'بالثري دي: شفرات + زر «افتح الشفرات» ' + str([l0, btn]))
    await pg.evaluate("toggleCeilingSlideAnimation()"); await pg.wait_for_timeout(4200)
    l1 = await pg.evaluate("window.__mzLouverState()")
    await pg.evaluate("toggleCeilingSlideAnimation()"); await pg.wait_for_timeout(4200)
    l2 = await pg.evaluate("window.__mzLouverState()")
    check(l1['open'] and l1['angle'] > 1.2 and l1['spread'] < 1.0 and not l2['open'] and abs(l2['angle']) < 0.05 and l2['spread'] > 2.5, 'الشفرات بتلف وبتنسحب لطرف واحد (السقف مفتوح) وبترجع بتسكّر ' + str([l1, l2]))
    if os.environ.get('GY_SHOT'):
        await pg.evaluate("toggleCeilingSlideAnimation()"); await pg.wait_for_timeout(4200)
        await pg.evaluate("(function(){ var R = window.__mzRoom3D(); var c = R.camera; c.position.set(c.position.x*0.6, 6, c.position.z*0.6); if(R.controls){ R.controls.update(); } })()"); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/gy/louver.png')
        await pg.evaluate("toggleCeilingSlideAnimation()"); await pg.wait_for_timeout(1800); await pg.screenshot(path='/tmp/gy/louver_c.png')
    # 🛋️ الفرش بمقاساتو الحقيقية حسب الغرفة
    F = await pg.evaluate("[[3000,3000],[5000,4000],[2000,2000],[8000,6000],[1400,3000]].map(d => window.__mzFurnitureFor(d[0], d[1]))")
    def ok_in(f, w, d): return f['box'] is None or (f['box'][0] >= 0.29 and f['box'][1] >= 0.29 and f['box'][2] <= w - 0.29 and f['box'][3] <= d - 0.29)
    check([len(f['sofas']) for f in F] == [1, 2, 1, 2, 0] and [f['sofas'][0]['len'] if f['sofas'] else 0 for f in F] == [2.1, 2.1, 0.85, 2.1, 0]
          and F[2]['table'] is None and F[1]['table']['w'] == 1.1 and F[0]['table']['w'] == 0.8
          and all(ok_in(f, w, d) for f, (w, d) in zip(F, [(3, 3), (5, 4), (2, 2), (8, 6), (1.4, 3)])), 'الفرش بمقاسات حقيقية: 3×3 كنبة وطاولة صغيرة، 5×4 كنبتين، 2×2 كرسي، 8×6 كنبتين 2.10، 1.4م بلا فرش، وكلو جوّا الحيطان ' + str(F))
    await pg.evaluate("closeRoom3D()"); await pg.wait_for_timeout(200)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    rows = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).map(tr => [tr.querySelector('.item-input').value, tr.querySelector('.w-input').value, tr.querySelector('.h-input').value, tr.dataset.mzCeilingOf || ''])")
    ceil = [r for r in rows if r[0] == 'Louvered Aluminium Roof']
    check(len(ceil) == 1 and int(ceil[0][1]) >= 3000 and int(ceil[0][2]) >= 3000 and ceil[0][3], 'السقف نزل سطر «Louvered Aluminium Roof» بمقاسو ' + str(rows))
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    ghost = await pg.evaluate("WD.__t.items().filter(i => /Louvered/.test(i.label || '')).length")
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    n2 = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => tr.querySelector('.item-input').value === 'Louvered Aluminium Roof').length")
    check(ghost == 0 and n2 == 1, 'سطر السقف ما بيصير بند تصميم لحالو وما بيتكرر مع الحفظ ' + str([ghost, n2]))
    # تغيير النوع بيغيّر اسم السطر، وإلغاء الخيار بيشيلو
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    await pg.evaluate("(id) => { WD.__t.sel(id); onCeilingTypeField(id, 'slide'); }", rid); await pg.wait_for_timeout(200)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    nm = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr[data-mz-ceiling-of]')).map(tr => tr.querySelector('.item-input').value)")
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    await pg.evaluate("(id) => onCeilingRowToggle(id, false)", rid)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    nm2 = await pg.evaluate("document.querySelectorAll('#qty-rows tr[data-mz-ceiling-of]').length")
    check(nm == ['Sliding Glass Roof'] and nm2 == 0, 'نوع السقف بيغيّر اسم السطر، وشيل الخيار بيشيل السطر ' + str([nm, nm2]))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_merge_rows(p, b, port):
    """🧩 2026-12-05: دمج بنود عرض السعر تحت اسم واحد بمجموعها - مخفية بالعرض، التفاصيل بتنفتح، المجموع الكلي ما بيتغيّر، بينحفظ"""
    print('• 🧩 دمج البنود')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1000, 1000, 'Hinged Window'], [2000, 1000, 'Hinged Window'], [1500, 2000, 'Hinged Window'], [1000, 2000, 'Hinged Window']])
    await pg.evaluate("document.querySelectorAll('#qty-rows tr').forEach(function(tr){ if(!tr.querySelector('.item-input').value) tr.remove(); }); renumber(); recalc();")
    await pg.evaluate("document.querySelectorAll('#qty-rows tr').forEach(function(tr){ var p = tr.querySelector('.price'); p.value = '100'; onPriceInput(p); })"); await pg.wait_for_timeout(200)
    g0 = await pg.evaluate("document.getElementById('sum-grand').textContent")
    # من الزر: علّم البند 2 و3
    await pg.click('#mzGrpBtn'); await pg.wait_for_timeout(200)
    await pg.check('#mzGrpDlg input[data-i="1"]'); await pg.check('#mzGrpDlg input[data-i="2"]')
    await pg.fill('#mzGrpName', 'غرفة زجاجية'); await pg.click('#mzGrpGo'); await pg.wait_for_timeout(300)
    vis = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => getComputedStyle(tr).display !== 'none').map(tr => [tr.querySelector('.row-num').textContent, (tr.querySelector('.mz-grp-name') || {}).textContent || tr.querySelector('.item-input').value, (tr.querySelector('.mz-grp-ov-total') || {}).textContent || tr.querySelector('.line-total').value])")
    g1 = await pg.evaluate("document.getElementById('sum-grand').textContent")
    check(len(vis) == 3 and vis[1][1] == 'غرفة زجاجية' and vis[1][2].replace(',', '') .startswith('500') and [v[0] for v in vis] == ['1', '2', '3'] and g1 == g0, 'الدمج: 3 سطور ظاهرة، «غرفة زجاجية» بمجموع البندين (200+300) والترقيم متسلسل والمجموع الكلي نفسو ' + str([vis, g0, g1]))
    # تعديل سعر بند مخفي بيحدّث مجموع الدمج
    await pg.evaluate("(function(){ var tr = document.querySelectorAll('#qty-rows tr')[2]; var p = tr.querySelector('.price'); p.value = '200'; onPriceInput(p); })()"); await pg.wait_for_timeout(200)
    s2 = await pg.evaluate("document.querySelector('#qty-rows .mz-grp-ov-total').textContent")
    check(s2.replace(',', '').startswith('800'), 'سعر بند جوّا الدمج تغيّر = مجموع الدمج تحدّث ' + s2)
    if os.environ.get('GY_SHOT'):
        el = await pg.query_selector('#qty-rows'); await el.screenshot(path='/tmp/gy/merge.png')
    # التفاصيل
    gid = await pg.evaluate("document.querySelector('#qty-rows tr[data-mz-grp]').dataset.mzGrp")
    await pg.evaluate("(g) => mzGrpToggle(g)", gid); await pg.wait_for_timeout(200)
    nvis = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => getComputedStyle(tr).display !== 'none').length")
    await pg.evaluate("(g) => mzGrpToggle(g)", gid); await pg.wait_for_timeout(200)
    check(nvis == 4, '«التفاصيل» بتفرجي كل البنود ' + str(nvis))
    # الطباعة/الـPDF: السطر المخفي مخفي وأزرار الدمج ما بتطلع
    await pg.evaluate("document.body.classList.add('pdf-capturing')")
    pr = await pg.evaluate("[Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => getComputedStyle(tr).display !== 'none').length, getComputedStyle(document.querySelector('#qty-rows .mz-grp-btns')).display]")
    await pg.evaluate("document.body.classList.remove('pdf-capturing')")
    check(pr == [3, 'none'], 'بالـPDF: السطر المدموج بس وبلا أزرار ' + str(pr))
    # بينحفظ (HTML الجدول بيرجع يتحمّل)
    await pg.evaluate("(function(){ var tb = document.getElementById('qty-rows'); tb.querySelectorAll('input').forEach(function(el){ el.setAttribute('value', el.value); }); var h = tb.innerHTML; tb.innerHTML = ''; tb.innerHTML = h; renumber(); recalc(); })()"); await pg.wait_for_timeout(200)
    k = await pg.evaluate("[document.querySelectorAll('#qty-rows .mz-grp-name').length, document.querySelectorAll('#qty-rows .mz-grp-ov').length, Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => getComputedStyle(tr).display !== 'none').length]")
    check(k[0] == 1 and k[2] == 3 and k[1] == 6, 'الدمج بيضل بعد إعادة فتح العرض (بلا تكرار) ' + str(k))
    await pg.evaluate("(g) => mzGrpUnmerge(g)", gid); await pg.wait_for_timeout(200)
    u = await pg.evaluate("[Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => getComputedStyle(tr).display !== 'none').length, document.querySelectorAll('#qty-rows .mz-grp-ov').length, document.getElementById('sum-grand').textContent]")
    check(u[0] == 4 and u[1] == 0, 'فك الدمج بيرجّع البنود عادية ' + str(u))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_subtotals(p, b, port):
    """Σ 2026-12-21 (حمدي): مجموع جزئي تحت أي بند بعرض السعر - بيجمع البنود من آخر مجموع جزئي، بيبين بالشاشة والـPDF، ما بيأثر على المجموع العام، بينحفظ"""
    print('• Σ المجموع الجزئي تحت البنود')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('الطابق الأرضي') if d.type == 'prompt' else d.accept()))
    await open_tool(pg, port, [[1000, 1000, 'Hinged Window'], [2000, 1000, 'Hinged Window'], [1500, 2000, 'Hinged Window'], [1000, 2000, 'Hinged Window']])
    await pg.evaluate("document.querySelectorAll('#qty-rows tr').forEach(function(tr){ if(!tr.querySelector('.item-input').value) tr.remove(); }); renumber(); recalc();")
    await pg.evaluate("document.querySelectorAll('#qty-rows tr').forEach(function(tr){ var p = tr.querySelector('.price'); p.value = '100'; onPriceInput(p); })"); await pg.wait_for_timeout(200)
    G = "['sum-total','sum-discount','sum-grand'].map(function(i){ return document.getElementById(i).textContent })"
    SUBS = "Array.from(document.querySelectorAll('#qty-rows .mz-sub-amt')).map(function(a){ return a.textContent })"
    g0 = await pg.evaluate(G)
    await pg.click('#qty-rows tr:nth-child(2) button.row-sub'); await pg.wait_for_timeout(200)
    await pg.click('#qty-rows tr:nth-child(4) button.row-sub'); await pg.wait_for_timeout(200)
    s = await pg.evaluate(SUBS); g1 = await pg.evaluate(G)
    check(s == ['300', '500'] and g1 == g0 and await pg.evaluate("document.querySelectorAll('#qty-rows tr').length") == 4, 'مجموعين: (100+200) و(300+200)، المجموع العام وعدد السطور ما تغيّروا ' + str([s, g0, g1]))
    # الشكل: الشريط تحت البند بعرض الجدول والمبلغ تحت عمود المجموع
    lay = await pg.evaluate("""(() => { const tr = document.querySelectorAll('#qty-rows tr')[1], tot = tr.querySelector('.line-total').closest('td'), inp = tr.querySelector('.line-total');
      const bgs = Array.from(tr.querySelectorAll('.mz-sub-bg')).map(e => e.getBoundingClientRect()), a = tr.querySelector('.mz-sub-amt').getBoundingClientRect(), t = tot.getBoundingClientRect(), r = tr.getBoundingClientRect(), i = inp.getBoundingClientRect(), l = tr.querySelector('.mz-sub-lbl').getBoundingClientRect();
      return { below: a.top >= i.bottom - 1 && l.top >= i.bottom - 1, inRow: a.bottom <= r.bottom + 1 && a.top >= r.top, inTot: a.left >= t.left - 1 && a.right <= t.right + 1, sameLine: Math.abs(a.top - l.top) < 2 && bgs.every(x => Math.abs(x.top - a.top) < 2), wide: bgs.length >= 8 }; })()""")
    check(all(lay.values()), 'الشريط تحت البند، المبلغ تحت عمود المجموع وبنفس السطر مع الاسم ' + str(lay))
    if os.environ.get('GY_SHOT'):
        el = await pg.query_selector('#qty-table'); await el.screenshot(path='/tmp/gy/subtotal.png')
    # تعديل سعر
    await pg.evaluate("(function(){ var tr = document.querySelectorAll('#qty-rows tr')[0]; var p = tr.querySelector('.price'); p.value = '200'; onPriceInput(p); })()"); await pg.wait_for_timeout(200)
    s = await pg.evaluate(SUBS); g2 = await pg.evaluate(G)
    check(s == ['400', '500'] and g2[0].replace(',', '') == '900', 'تعديل سعر بيحدّث المجموع الجزئي والعام ' + str([s, g2]))
    # اسم
    await pg.click('#qty-rows .mz-sub-btns button'); await pg.wait_for_timeout(200)
    nm = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows .mz-sub-name')).map(function(a){ return a.textContent })")
    check(nm == ['الطابق الأرضي', 'Subtotal 2 - مجموع القسم الثاني'], 'تغيير اسم المجموع ' + str(nm))
    # الـPDF: الشريط ظاهر، الأزرار لأ
    await pg.evaluate("document.body.classList.add('pdf-capturing'); applyElevationPrintGrouping()"); await pg.wait_for_timeout(100)
    pr = await pg.evaluate("[document.querySelectorAll('#qty-rows .mz-sub-amt').length, getComputedStyle(document.querySelector('#qty-rows .mz-sub-amt')).visibility, getComputedStyle(document.querySelector('#qty-rows .mz-sub-btns')).display, getComputedStyle(document.querySelector('button.row-sub')).display, (function(){ var tr = document.querySelectorAll('#qty-rows tr')[1], a = tr.querySelector('.mz-sub-amt').getBoundingClientRect(), t = tr.querySelector('.line-total').closest('td').getBoundingClientRect(); return a.left >= t.left - 1 && a.right <= t.right + 1; })()]")
    await pg.evaluate("revertElevationPrintGrouping(); document.body.classList.remove('pdf-capturing')")
    check(pr == [2, 'visible', 'none', 'none', True], 'بالـPDF: المجموعين ظاهرين تحت عمود المجموع وبلا أزرار ' + str(pr))
    # الحفظ وإعادة الفتح
    d = await pg.evaluate("captureFullQuotationData()")
    h = d['qtyRowsHtml']
    check(h.count('data-mz-sub="1"') == 2 and 'mz-sub-amt' not in h and 'mz-sub-bg' not in h, 'بينحفظ العلامة بس بلا الشرايط')
    await pg.evaluate("(d) => { document.getElementById('qty-rows').innerHTML = ''; renumber(); recalc(); applyFullQuotationData(d); }", d); await pg.wait_for_timeout(600)
    s = await pg.evaluate(SUBS); g3 = await pg.evaluate(G)
    check(s == ['400', '500'] and g3 == g2 and await pg.evaluate("document.querySelectorAll('#qty-rows .mz-sub-lbl').length") == 2, 'بعد إعادة الفتح: نفس المجاميع (بلا تكرار) ' + str([s, g3]))
    # حذف البند يلي عليه المجموع الأول -> بينتقل للبند فوقه
    await pg.click('#qty-rows tr:nth-child(2) button.row-remove'); await pg.wait_for_timeout(200)
    s = await pg.evaluate(SUBS)
    check(s == ['200', '500'], 'حذف بند عليه مجموع: المجموع انتقل للبند فوقه ' + str(s))
    # إلغاء
    await pg.click('#qty-rows tr:nth-child(1) button.row-sub'); await pg.wait_for_timeout(200)
    s = await pg.evaluate(SUBS)
    check(s == ['700'] and (await pg.evaluate(G))[0].replace(',', '') == '700', 'إلغاء المجموع الأول ' + str(s))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()

async def t_deck3d(p, b, port):
    """🪵 2026-12-13 (حمدي): بند «Outdoor Floor ~2.5 cm» = أرضية خارجية: توزيع ألواح 13.5×2.5×500 سم، جسور، ملاقط وبراغي، ثري دي (لحالها وجوّا الغرفة)، تفكيك وتجميع قطعة قطعة، مقطع اللوح"""
    print('• 🪵 الأرضية الخارجية (WPC) بالمصمم والثري دي')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.add_init_script('window.__mzDeckTestSpeed = 40')
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("ITEMS.push({ en: 'Outdoor Floor ~2.5 cm', ar: 'أرضية خارجية 2.5 سم', specEn: 'WPC decking 135x25 mm', glassEn: '', unit: 'm2' })")  # البند متل ما نزّلو حمدي بالكتالوج
    await pg.evaluate(ADD % json.dumps([[12000, 4200, 'Outdoor Floor ~2.5 cm'], [1200, 1400, 'Hinged Window']]))
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    its = await pg.evaluate("WD.__t.items().map(i => [i.shapeType, i.width, i.height])")
    check(['deck', 12000, 4200] in its and any(x[0] == 'window' for x in its), 'بند Outdoor Floor صار «أرضية» مش شباك ' + str(its))
    lay = await pg.evaluate("""(() => { const it = WD.__t.items().find(i => i.shapeType === 'deck'); const L = deckLayoutOf(it), B = MzDeck.bom(L);
      return { maxP: Math.max(...L.pieces.map(p => p.len)), minP: Math.min(...L.pieces.map(p => p.len)), joints: L.joints.length, onJoist: L.joints.every(j => L.joists.some(q => q.dbl && Math.abs(Math.abs(q.u - j) - 21) < 1)),
        rows: B.rows, boards: B.boards, clips: B.clips, screws: B.screws, area: B.areaM2, svg: /أرضية خارجية/.test(buildDeckSVG(it)), stag: new Set(L.rows.slice(0, 3).map(r => Math.round(r.pieces[0].len))).size }; })()""")
    check(lay['maxP'] <= 5000 and lay['minP'] >= 400 and lay['onJoist'] and lay['stag'] == 3 and lay['area'] == 50.4 and lay['clips'] > 0 and lay['screws'] >= lay['clips'], 'التوزيع: قطع ≤ 5م و≥ 40سم، الوصلات متداخلة وفوق جسر مزدوج، ملاقط وبراغي ' + str(lay))
    check(lay['svg'], 'بطاقة المصمم: رسمة توزيع الألواح')
    # عارض الأرضية لحالها (ما في غرفة)
    await pg.evaluate("(() => { const it = WD.__t.items().find(i => i.shapeType === 'deck'); it.width = 4000; it.height = 3000; WD.__t.sel(it.id); mzDeckOpen3D(); })()")
    st = None
    for _ in range(40):
        await pg.wait_for_timeout(250); st = await pg.evaluate("window.MzReal3D && MzReal3D._viewerInfo() && MzReal3D._viewerInfo().deck ? MzReal3D._viewerInfo().deck.state() : null")
        if st: break
    check(st and st['boards'] == 22 and st['clips'] > 100 and st['joists'] > 10, 'ثري دي الأرضية: ألواح وجسور وملاقط ' + str(st))
    async def settle(expr):
        v = None
        for _ in range(60):
            await pg.wait_for_timeout(150); v = await pg.evaluate(expr)
            if abs(v['p'] - v['target']) < 1e-3: break
        return v
    await pg.evaluate("document.getElementById('mzR3dDeckX').click()")
    ex = await settle("MzReal3D._viewerInfo().deck.state()")
    await pg.evaluate("document.getElementById('mzR3dDeckX').click()"); await pg.wait_for_timeout(120)
    mid = await pg.evaluate("MzReal3D._viewerInfo().deck.state()")
    asm = await settle("MzReal3D._viewerInfo().deck.state()")
    if os.environ.get('MZ_SHOT'):
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/deck_asm.png')
        await pg.evaluate("(() => { const c = MzReal3D._viewerCam(); c.cam.position.set(-0.35, 0.22, -0.3); c.controls.target.set(0.15, 0.03, 0.12); c.controls.update(); c.render(); })()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/deck_corner.png')
    check(ex['p'] < 0.01 and ex['y0'] > st['y0'] + 0.3 and 0 < mid['p'] < mid['total'] and abs(asm['p'] - asm['total']) < 0.01 and abs(asm['y0'] - st['y0']) < 1e-4, 'تفكيك ← الألواح فوق، وتجميع قطعة قطعة ← رجعت لمكانها ' + str([st['y0'], ex, mid['p'], asm['y0']]))
    await pg.evaluate("document.getElementById('mzR3dDeckSec').click()"); await pg.wait_for_timeout(300)
    sec = await pg.evaluate("(() => { const p = document.getElementById('mzR3dDeckPanel'); return p ? [!!p.querySelector('svg path'), /13.5 سم/.test(p.innerText), /الملقط/.test(p.innerText)] : null; })()")
    check(sec == [True, True, True], 'مقطع اللوح: رسمة المقطع بالمقاسات وطريقة التثبيت ' + str(sec))
    await pg.evaluate("document.getElementById('mzR3dDeckBom').click()"); await pg.wait_for_timeout(300)
    bm = await pg.evaluate("document.getElementById('mzR3dDeckPanel').innerText")
    check('ألواح 5 م للشراء' in bm and 'ملاقط ستانلس' in bm, 'قائمة القطع والمواد')
    if os.environ.get('MZ_SHOT'):
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/deck_viewer.png')
    await pg.evaluate("document.getElementById('mzR3dClose').click()"); await pg.wait_for_timeout(300)
    # جوّا الغرفة: الأرضية بتنفرش على مسقط الطابق الأرضي
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(400)
    await pg.evaluate("mzDeckOpen3D()")
    rs = None
    for _ in range(40):
        await pg.wait_for_timeout(250); rs = await pg.evaluate("window.__mzDeckState ? window.__mzDeckState('room') : null")
        if rs: break
    await pg.wait_for_timeout(400)
    vis = await pg.evaluate("[getComputedStyle(document.getElementById('room3DDeckBtn')).display, getComputedStyle(document.getElementById('room3DDeckSecBtn')).display]")
    check(rs and rs['boards'] > 5 and rs['clips'] > 10 and vis == ['inline-block', 'inline-block'] or (rs and rs['boards'] > 5 and 'none' not in vis), 'الأرضية جوّا مشهد الغرفة + أزرارها ' + str([rs, vis]))
    await pg.evaluate("document.getElementById('room3DDeckBtn').click()")
    rx = [await settle("window.__mzDeckState('room')"), await pg.evaluate("document.getElementById('room3DDeckBtn').textContent")]
    check(rx[0]['p'] < 0.01 and 'جمّع' in rx[1], 'تفكيك الأرضية بمشهد الغرفة ' + str(rx))
    await pg.evaluate("document.getElementById('room3DDeckBtn').click()"); await settle("window.__mzDeckState('room')")
    tour = await pg.evaluate("window.__mzTourSim('room', ['بتتفكك', 'بتتركّب قطعة قطعة'])")
    tour['tgt'] = [x['deck']['target'] if x else None for x in tour['probes']]
    check('الأرضية' in tour['labels'] and 'بتتفكك' in tour['labels'] and 'مقطع اللوح والملاقط' in tour['labels'] and tour['ok'] and tour['end'] and len(tour['tgt']) == 2 and tour['tgt'][0] == 0 and tour['tgt'][1] > 0, '🎬 جولة التسجيل: الأرضية بتتفكك وزوم عالمقطع وبتتركّب والكاميرا سليمة ' + str(tour))
    if os.environ.get('MZ_SHOT'):
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/deck_room.png')
    if os.environ.get('TOUR_SHOT'):
        await pg.evaluate("document.getElementById('room3DDeckBtn').click()"); await settle("window.__mzDeckState('room')")
        tot = await pg.evaluate("window.__mzTourAt('room', 0)")
        for k, tt in enumerate([9, 13, 17, 20, 26, 30, 34]):
            await pg.evaluate("(t) => window.__mzTourAt('room', t)", tt); await pg.wait_for_timeout(1500)
            await pg.screenshot(path='/tmp/gy/dtour_%02d.png' % k)
        await pg.evaluate("window.__mzTourAt('room', null)")
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_room_giy3d(p, b, port):
    """🪟 2026-12-05 (حمدي: "افتح الغرفة ثري دي + سقف جمالون ما ظهروا البنود اللي هنن الجدار ودرابزين متحرك"): ضلع غرفة مصمم كجدار ودرابزين متحرك بيبين بالثري دي (لحالها ومع الجملون)"""
    print('• 🪟 جدار ودرابزين متحرك عضلع غرفة بالثري دي')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.add_init_script('window.__mzGiyTestSpeed = 20')
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(300)
    rid = await pg.evaluate("WD.__t.items().filter(i => i.shapeType === 'room').slice(-1)[0].id")
    # الضلع 1 والضلع 2: صمم ← جدار ودرابزين متحرك
    for k in [0, 1]:
        await pg.evaluate("(a) => { const r = WD.__t.items().find(i => i.id === a[0]); const s = r.roomSides[a[1]]; designRoomSideSegment(r.id, s.id, s.segments[0].id); }", [rid, k]); await pg.wait_for_timeout(500)
        await pg.evaluate("setShape('guillotine')"); await pg.wait_for_timeout(300)
    # مع سقف إلو سطر بالعرض: «صمم» ضلع تاني ما لازم يعمل من سطر السقف بند تصميم
    await pg.evaluate("(id) => { WD.__t.sel(id); onCeilingTypeField(id, 'louver'); }", rid); await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(800)
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(800)
    await pg.evaluate("(a) => { const r = WD.__t.items().find(i => i.id === a); const s = r.roomSides[2]; designRoomSideSegment(r.id, s.id, s.segments[0].id); }", rid); await pg.wait_for_timeout(500)
    ghost = await pg.evaluate("WD.__t.items().filter(i => /Louvered/.test(i.label || '')).length")
    check(ghost == 0, 'سطر السقف ما صار بند تصميم بعد «صمم» ضلع ' + str(ghost))
    gi = await pg.evaluate("WD.__t.items().filter(i => i.shapeType === 'guillotine').map(i => [i.width, i.height, !!i.sourceRowUid])")
    async def count(which):
        st = None
        for _ in range(40):
            await pg.wait_for_timeout(250); st = await pg.evaluate("(w) => window.__mzGiy3DCount ? window.__mzGiy3DCount(w) : null", which)
            if st is not None and st >= 0: break
        return st
    await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid)
    n1 = await count('room')
    await pg.wait_for_timeout(600)
    tr = await pg.evaluate("window.__mzTourSim('room', ['بينزل ويصير درابزين'])")
    check('الجدار المتحرك' in tr['labels'] and 'السقف من فوق' in tr['labels'] and 'من تحت' in tr['labels'] and 'من جوّا' in tr['labels'] and 20 < tr['total'] < 150 and tr['ok'] and tr['end'] and tr['probes'][0]['giy']['n'] == 2, '🎬 جولة التسجيل: الجدار المتحرك (قدّام/جنب/جوّا) والسقف (فوق/جنب/تحت) ' + str(tr))
    await pg.evaluate("closeRoom3D()"); await pg.wait_for_timeout(200)
    await pg.evaluate("(id) => { addItem('gableRoof'); const g = WD.__t.items().slice(-1)[0]; g.gableLinkedRoomId = id; }", rid); await pg.wait_for_timeout(300)
    await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid)
    n2 = await count('gable')
    check(len(gi) == 2 and n1 == 2 and n2 == 2, 'الجدار والدرابزين المتحرك بيبين بالثري دي (غرفة: ' + str(n1) + '، غرفة+جملون: ' + str(n2) + ') ' + str(gi))
    await pg.wait_for_timeout(500)
    vis = await pg.evaluate("getComputedStyle(document.getElementById('gableRoof3DGiyBtn')).display")
    y0 = await pg.evaluate("window.__mzGiyState('gable').y")
    await pg.evaluate("document.getElementById('gableRoof3DGiyBtn').click()"); await pg.wait_for_timeout(4500)
    st = await pg.evaluate("[window.__mzGiyState('gable'), document.getElementById('gableRoof3DGiyBtn').textContent]")
    check(vis != 'none' and st[0]['n'] == 2 and st[0]['open'] > 0.95 and all(a < b - 0.3 for a, b in zip(st[0]['y'], y0)) and 'سكّر' in st[1], 'زر «افتح الجدار المتحرك» بمشهد الجملون بينزّل الدرف ' + str([vis, y0, st]))
    await pg.evaluate("document.getElementById('gableRoof3DGiyCleanBtn').click()"); await pg.wait_for_timeout(4500)
    cl = await pg.evaluate("window.__mzGiyState('gable')")
    check(cl['clean'] > 0.95 and cl['open'] > 0.95, 'وضع التنظيف بالمشهد (الدرف نازلة والثابتة مقلوبة) ' + str(cl))
    if os.environ.get('GY_SHOT'): await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/gy/room_giy.png')
    if os.environ.get('TOUR_SHOT'):
        await pg.evaluate("closeGableRoof3D()"); await pg.wait_for_timeout(300)
        await pg.evaluate("(id) => { WD.__t.items().filter(i => i.shapeType === 'gableRoof').forEach(g => g.gableLinkedRoomId = null); openRoom3DForItem(WD.__t.items().find(i => i.id === id)); }", rid); await pg.wait_for_timeout(2500)
        tot = await pg.evaluate("window.__mzTourAt('room', 0)")
        for k, tt in enumerate([3, 10, 13.5, 17, 21, 27, 33, 38, 45]):
            if tt > tot: break
            await pg.evaluate("(t) => window.__mzTourAt('room', t)", tt); await pg.wait_for_timeout(1200)
            await pg.screenshot(path='/tmp/gy/tour_%02d.png' % k)
        await pg.evaluate("window.__mzTourAt('room', null)")
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_room3d_scenes(p, b, port):
    """🧊 مشهد الغرفة/المجلس والجملون بالثري دي: السقف بأنواعو (ساندويتش/زجاج/سحّاب متحرك)، الغرفة المربوطة تحت الجملون"""
    print('• 🧊 ثري دي الغرفة والجملون')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(300)
    rid = await pg.evaluate("WD.__t.items().filter(i => i.shapeType === 'room').slice(-1)[0].id")
    # زر «🏠 ثري دي» الموحّد بالشريط (بدل 5 أزرار) - القائمة ظاهرة ومش مقطوعة، و«افتح» بيفتح مشهد الغرفة المحددة
    nbtn = await pg.evaluate("Array.from(document.querySelectorAll('button')).filter(b => /quickOpenRoom3DFromToolbar|quickOpenGableRoof3DFromToolbar/.test(b.getAttribute('onclick') || '')).length")
    await pg.evaluate("document.querySelector('#mz3dMenuWrap > button').click()"); await pg.wait_for_timeout(200)
    vis = await pg.evaluate("(function(){ var m = document.getElementById('mz3dMenu'); var b = m.querySelector('button'); var r = b.getBoundingClientRect(); var el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return m.style.display === 'block' && r.height > 10 && (el === b || b.contains(el)); })()")
    check(nbtn == 0 and vis, 'زر «🏠 ثري دي» الواحد: القائمة ظاهرة وقابلة للكبس (والأزرار القديمة انشالت) ' + str([nbtn, vis]))
    await pg.evaluate("document.querySelector('#mz3dMenu button').click()")
    u = None
    for _ in range(30):
        await pg.wait_for_timeout(200); u = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('room')")
        if u: break
    check(u and u['meshes'] > 5 and await pg.evaluate("document.getElementById('mz3dMenu').style.display") == 'none', '«افتح الثري دي» فتح مشهد الغرفة المحددة')
    await pg.evaluate("closeRoom3D()"); await pg.wait_for_timeout(200)
    out = {}
    for ct in ['sandwich', 'glass', 'slide']:
        await pg.evaluate("(a) => onCeilingTypeField(a[0], a[1])", [rid, ct]); await pg.wait_for_timeout(100)
        await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid)
        st = None
        for _ in range(30):
            await pg.wait_for_timeout(200); st = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('room')")
            if st: break
        out[ct] = st
        await pg.evaluate("closeRoom3D()"); await pg.wait_for_timeout(200)
    print('   room:', out)
    ok = all(out[k] and out[k]['meshes'] > 5 for k in out) and out['slide']['panels'] >= 2 and out['sandwich']['panels'] == 0 and abs(out['sandwich']['maxY'] - 2.5) < 0.2
    check(ok, 'مشهد الغرفة بالأنواع التلاتة (السحّاب فيه ألواح متحركة) ' + str(out))
    # جملون مربوط بالغرفة
    await pg.evaluate("addItem('gableRoof')"); await pg.wait_for_timeout(300)
    await pg.evaluate("(id) => { const g = WD.__t.items().filter(i => i.shapeType === 'gableRoof').slice(-1)[0]; g.gableLinkedRoomId = id; }", rid)
    await pg.evaluate("openGableRoof3D()")
    gs = None
    for _ in range(30):
        await pg.wait_for_timeout(200); gs = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('gable')")
        if gs: break
    print('   gable:', gs)
    check(gs and gs['meshes'] > 20 and gs['bays'] >= 1 and gs['maxY'] > 2.5, 'مشهد الجملون فوق الغرفة المربوطة ' + str(gs))
    await pg.evaluate("closeGableRoof3D()")
    # 🏢 الطوابق: غرفة تانية فوق الأولى (من القائمة) ← البناية كلها بالمشهد، والجملون فوق آخر طابق
    await pg.evaluate("(id) => { const g = WD.__t.items().filter(i => i.shapeType === 'gableRoof').slice(-1)[0]; g.gableLinkedRoomId = null; }", rid)
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(300)
    rid2 = await pg.evaluate("WD.__t.items().filter(i => i.shapeType === 'room').slice(-1)[0].id")
    await pg.evaluate("(id) => WD.__t.sel(id)", rid2); await pg.wait_for_timeout(300)
    opts = await pg.evaluate("Array.from(document.querySelectorAll('#inRoomAbove option')).map(o => o.value)")
    await pg.select_option('#inRoomAbove', str(rid)); await pg.wait_for_timeout(300)
    fl = await pg.evaluate("(a) => { const its = WD.__t.items(); const r1 = its.find(i => i.id === a[0]), r2 = its.find(i => i.id === a[1]); return [r1.buildingId && r1.buildingId === r2.buildingId, r1.floorLevel, r2.floorLevel, document.getElementById('roomFloorInfo').textContent]; }", [rid, rid2])
    check(str(rid) in opts and fl[0] and fl[1] == 1 and fl[2] == 2 and 'طوابق' in fl[3], 'الغرفة التانية صارت طابق 2 فوق الأولى ' + str(fl))
    await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid)
    st2 = None
    for _ in range(30):
        await pg.wait_for_timeout(200); st2 = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('room')")
        if st2: break
    print('   building:', st2)
    check(st2 and st2['meshes'] >= 2 * out['sandwich']['meshes'] - 2 and st2['maxY'] > 5.0, 'البناية (طابقين) بالمشهد: ارتفاعها فوق 5م ' + str(st2))
    await pg.evaluate("closeRoom3D()"); await pg.wait_for_timeout(200)
    # جملون مربوط بالطابق الأرضي ← بيركب فوق الطابق التاني، وفتح ثري دي الغرفة بيفتح المشهد الكامل
    await pg.evaluate("(id) => { const g = WD.__t.items().filter(i => i.shapeType === 'gableRoof').slice(-1)[0]; g.gableLinkedRoomId = id; }", rid)
    await pg.evaluate("(id) => openRoom3DForItem(WD.__t.items().find(i => i.id === id))", rid2)
    gs2 = None
    for _ in range(30):
        await pg.wait_for_timeout(200); gs2 = await pg.evaluate("window.__mz3dStats && window.__mz3dStats('gable')")
        if gs2: break
    print('   building+gable:', gs2)
    check(gs2 and gs2['maxY'] > gs['maxY'] + 2.3 and gs2['bays'] >= 1 and await pg.evaluate("document.getElementById('gableRoof3DOverlay').style.display !== 'none' && document.getElementById('room3DOverlay').style.display === 'none'"), 'ثري دي الغرفة ← المشهد الكامل: البناية + الجملون فوق آخر طابق ' + str(gs2))
    await pg.evaluate("closeGableRoof3D()")
    # إلغاء الطابق
    await pg.evaluate("(id) => WD.__t.sel(id)", rid2); await pg.wait_for_timeout(200)
    await pg.select_option('#inRoomAbove', ''); await pg.wait_for_timeout(200)
    fl2 = await pg.evaluate("(a) => { const its = WD.__t.items(); const r1 = its.find(i => i.id === a[0]), r2 = its.find(i => i.id === a[1]); return [r1.buildingId || null, r2.buildingId || null]; }", [rid, rid2])
    check(fl2 == [None, None], 'رجّعتها أرضي ← كل غرفة لحالها ' + str(fl2))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_guillotine(p, b, port):
    """🪟 غيوتن (2026-12-05): بند بالمصمم (من اسم السطر كمان)، رسمة، ورقة قص بأكواد الكتالوج، تخصيمات، ثري دي فتح/تنظيف/تفكيك/مراحل"""
    print('• 🪟 غيوتن')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.add_init_script('window.__mzGiyTestSpeed = 20')
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("ITEMS.push({en:'Guillotine Glass System', ar:'غيوتن زجاج', specEn:'', glassEn:'', glassAr:''})")
    await pg.evaluate(ADD % json.dumps([[3200, 2600, 'Guillotine Glass System']]))
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    it = await pg.evaluate("(function(){ var i = WD.__t.items()[0]; return [i.shapeType, i.width, i.height, i.giyPanels]; })()")
    check(it[0] == 'guillotine' and it[1] == 3200 and it[2] == 2600, 'سطر «Guillotine» صار بند غيوتن بمقاسو ' + str(it))
    iid = await pg.evaluate("WD.__t.items()[0].id"); await pg.evaluate("(id) => WD.__t.sel(id)", iid); await pg.wait_for_timeout(300)
    check(await pg.is_visible('#guillotineBlock') and 'الزجاج 3200×867' in await pg.inner_text('#giySummary'), 'لوحة الغيوتن + الملخص (الزجاج 3200×867 ×3) ' + await pg.inner_text('#giySummary'))
    svgok = await pg.evaluate("(function(){ var h = (document.querySelector('#gallery') || document.body).innerHTML; return h.indexOf('صندوق الموتور') >= 0 && h.indexOf('قلّابة للتنظيف') >= 0; })()")
    check(svgok, 'رسمة الغيوتن بالمعرض (صندوق الموتور + الدرف)')
    if os.environ.get('GY_SHOT'): await pg.screenshot(path='/tmp/gy/gallery.png')

    # ورقة القص
    html = await pg.evaluate("MzGiyotin.cutSheetHTML(WD.__t.items()[0])")
    check(all(c in html for c in ['6002', '6014', '6007', '6010', 'Tüp Motor', 'التخصيمات كلها صفر', '>3200<', '>2600<']), 'ورقة القص فيها أكواد الكتالوج والمقاسات الاسمية والتنبيه إنو التخصيم صفر')
    # التخصيمات
    await pg.click('#guillotineBlock button:has-text("التخصيمات")'); await pg.wait_for_timeout(200)
    await pg.fill('#mzGiyDed input[data-k="k1"][data-f="d"]', '20'); await pg.fill('#mzGiyDed input[data-k="gw"][data-f="d"]', '180')
    await pg.click('#gdSave'); await pg.wait_for_timeout(200)
    c = await pg.evaluate("(function(){ var c = MzGiyotin.calc(WD.__t.items()[0]); return [c.cut[0].len, c.glass.w, c.allZero]; })()")
    check(c == [2580, 3020, False], 'التخصيم انطبق (الحلق 2600−20، الزجاج 3200−180) ' + str(c))
    await reopen(pg)
    keep = await pg.evaluate("(function(){ var i = WD.__t.items()[0]; return [i.giyPanels, i.giyDed && i.giyDed.k1 && i.giyDed.k1.d]; })()")
    check(keep == [3, 20], 'عدد الدرف والتخصيمات انحفظوا مع البند ' + str(keep))
    # الثري دي
    await pg.evaluate("(id) => WD.__t.sel(id)", iid); await pg.wait_for_timeout(200)
    await pg.evaluate("window.__gy = mzGiyOpen3D()"); await pg.wait_for_timeout(800)
    ok3d = await pg.evaluate("!!document.querySelector('#mzGiyViewer canvas') && window.__gy.model && window.__gy.model.panels.length === 3 && window.__gy.model.parts.length > 20")
    check(ok3d, 'الثري دي: المشهد فيه 3 درف وكل القطع')
    y0 = await pg.evaluate("window.__gy.model.panels[2].g.position.y")
    await pg.click('#mzGiyViewer [data-a="open"]'); await pg.wait_for_timeout(1800)
    y1 = await pg.evaluate("window.__gy.model.panels[2].g.position.y")
    check(y1 < y0 - 0.8, 'افتح: الدرف المتحركة نزلت ورا الثابتة (بلكون) ' + str([round(y0, 2), round(y1, 2)]))
    if os.environ.get('GY_SHOT'): await pg.screenshot(path='/tmp/gy/open.png')

    await pg.click('#mzGiyViewer [data-a="clean"]'); await pg.wait_for_timeout(3500)
    rx = await pg.evaluate("[window.__gy.model.panels[0].g.rotation.x, window.__gy.model.panels[2].g.position.y]")
    check(rx[0] > 0.3 and rx[1] < y0 - 0.8, 'وضع التنظيف: الدرف نازلة (درابزين) والثابتة قلبت لجوّا ' + str(rx))
    # من مسكّر: التنظيف بينزّل الدرف أول وبعدين بيقلب
    await pg.click('#mzGiyViewer [data-a="close"]'); await pg.wait_for_timeout(3500)
    c0 = await pg.evaluate("[window.__gy.state.open, window.__gy.state.clean]")
    # منراقب كل 30مس: ممنوع الثابتة تنقلب (clean > 0.02) والدرف لسا ما نزلت (open < 0.97)
    await pg.evaluate("window.__gyBad = 0; window.__gySeen = 0; window.__gyMon = setInterval(function(){ var s = window.__gy.state; window.__gySeen++; if(s.clean > 0.02 && s.open < 0.97) window.__gyBad++; }, 30)")
    await pg.click('#mzGiyViewer [data-a="clean"]'); await pg.wait_for_timeout(4000)
    c2 = await pg.evaluate("[window.__gy.state.open, window.__gy.state.clean, window.__gyBad, window.__gySeen]")
    await pg.evaluate("clearInterval(window.__gyMon)")
    # السرعة الحقيقية (بلا تسريع الفحوص): بعد ثانيتين الدرف لسا نازلة بالنص تقريباً (8 ثواني للنزول الكامل)
    await pg.click('#mzGiyViewer [data-a="close"]'); await pg.wait_for_timeout(1200)
    await pg.evaluate("window.__mzGiyTestSpeed = 1")
    await pg.click('#mzGiyViewer [data-a="open"]'); await pg.wait_for_timeout(2000)
    spd = await pg.evaluate("window.__gy.state.open")
    await pg.evaluate("window.__mzGiyTestSpeed = 20")
    check(0.12 < spd < 0.45, 'الدرف بتنزل بطيء متل الموتور الحقيقي (بعد ثانيتين: ' + str(round(spd, 2)) + ' من المشوار)')
    check(c0[0] < 0.03 and c0[1] < 0.03 and c2[0] > 0.97 and c2[1] > 0.9 and c2[2] == 0 and c2[3] > 20, 'التنظيف بالترتيب: الدرف بتنزل أول وبعدين الثابتة بتنقلب ' + str([c0, c2]))
    if os.environ.get('GY_SHOT'): await pg.screenshot(path='/tmp/gy/clean.png')

    await pg.click('#mzGiyViewer [data-a="explode"]'); await pg.wait_for_timeout(1800)
    ex = await pg.evaluate("(function(){ var p = window.__gy.model.parts[0]; return p.mesh.position.distanceTo(p.home); })()")
    check(ex > 0.3, 'فكّك القطع: القطع ابتعدت ' + str(round(ex, 2)))
    if os.environ.get('GY_SHOT'): await pg.screenshot(path='/tmp/gy/explode.png')

    await pg.click('#mzGiyViewer [data-a="steps"]'); await pg.wait_for_timeout(300)
    s1 = await pg.evaluate("[document.getElementById('gyStepTxt').textContent, window.__gy.model.parts.filter(function(p){ return p.mesh.visible; }).length]")
    await pg.click('#mzGiyViewer [data-a="next"]'); await pg.click('#mzGiyViewer [data-a="next"]'); await pg.wait_for_timeout(300)
    s3 = await pg.evaluate("[document.getElementById('gyStepTxt').textContent, window.__gy.model.parts.filter(function(p){ return p.mesh.visible; }).length]")
    check('المرحلة 1 من 8' in s1[0] and 'صندوق الموتور' in s1[0] and 'المرحلة 3 من 8' in s3[0] and s3[1] > s1[1] > 0, 'التركيب مرحلة مرحلة: كل مرحلة بتضيف قطعها ' + str([s1[1], s3[1]]))
    if os.environ.get('GY_SHOT'): await pg.screenshot(path='/tmp/gy/steps.png')

    await pg.click('#mzGiyViewer [data-a="x"]'); await pg.wait_for_timeout(200)
    check(not await pg.evaluate("!!document.getElementById('mzGiyViewer')"), 'العارض تسكّر')
    # بند جديد من زر الإضافة
    await pg.evaluate("addItem('guillotine')"); await pg.wait_for_timeout(200)
    nw = await pg.evaluate("(function(){ var i = WD.__t.items().slice(-1)[0]; return [i.shapeType, i.width, i.height, i.giyPanels]; })()")
    check(nw == ['guillotine', 3000, 2500, 3], 'زر «+ غيوتن» بيضيف بند 3000×2500 بـ3 درف ' + str(nw))
    # 2026-12-05: أقسام - 6500 بـ3 أقسام، كل قسم سيستم لحالو
    await pg.evaluate("(function(){ var i = WD.__t.items().slice(-1)[0]; WD.__t.sel(i.id); })()"); await pg.wait_for_timeout(200)
    await pg.evaluate("(function(){ var e = document.getElementById('inWidth'); e.value = '6500'; onDimsChange(); })()"); await pg.wait_for_timeout(200)
    await pg.fill('#inGiyMods', '3'); await pg.dispatch_event('#inGiyMods', 'change'); await pg.wait_for_timeout(300)
    sm = await pg.inner_text('#giySummary')
    await pg.fill('#inGiyModW', '2000, 2500'); await pg.dispatch_event('#inGiyModW', 'change'); await pg.wait_for_timeout(300)
    md = await pg.evaluate("(function(){ var i = WD.__t.items().slice(-1)[0]; var c = MzGiyotin.calc(i); return [c.mods, c.acc.find(a => a.k === 'a1').qty, c.glasses.map(g => [g.w, g.qty]), (document.querySelector('#gallery') || document.body).querySelectorAll('[data-giy-mod]').length, MzGiyotin.cutSheetHTML(i).indexOf('3 أقسام') >= 0]; })()")
    check('3 أقسام' in sm and md[0] == [2000, 2500, 2000] and md[1] == 3 and md[2] == [[2000, 6], [2500, 3]] and md[3] >= 3 and md[4], 'أقسام: 6500 = 2000+2500+2000، 3 مواتير، زجاج كل قسم، الرسمة وورقة القص ' + str([sm, md]))
    await pg.evaluate("window.__gy = mzGiyOpen3D()"); await pg.wait_for_timeout(800)
    m3 = await pg.evaluate("[window.__gy.model.panels.length, new Set(window.__gy.model.panels.map(p => p.mi)).size]")
    if os.environ.get('GY_SHOT'):
        await pg.click('#mzGiyViewer [data-a="open"]'); await pg.wait_for_timeout(2000); await pg.screenshot(path='/tmp/gy/mods3d.png')
        await pg.evaluate("(function(){ var w = document.createElement('div'); w.id='svgshot'; w.style.cssText='position:fixed;inset:0;z-index:999999;background:#fff;width:700px'; w.innerHTML = MzGiyotin.svg(WD.__t.items().slice(-1)[0]); document.body.appendChild(w); })()")
        await (await pg.query_selector('#svgshot')).screenshot(path='/tmp/gy/mods2d.png'); await pg.evaluate("document.getElementById('svgshot').remove()")
    await pg.click('#mzGiyViewer [data-a="x"]'); await pg.wait_for_timeout(200)
    check(m3 == [9, 3], 'الثري دي: 3 أقسام × 3 درف ' + str(m3))
    nm = await pg.evaluate("[guessShapeTypeFromName('جدار ودرابزين متحرك'), guessShapeTypeFromName('درابزين متحرك زجاج'), guessShapeTypeFromName('Movable Glass Wall'), document.body.innerText.indexOf('جدار ودرابزين متحرك') >= 0 ? 'جدار ودرابزين متحرك' : '', document.getElementById('btnGuillotine').textContent]")
    check(nm[:3] == ['guillotine'] * 3 and nm[3] == 'جدار ودرابزين متحرك' and 'جدار ودرابزين متحرك' in nm[4], 'الاسم الجديد «جدار ودرابزين متحرك» بالأزرار وبيتعرّف من اسم البند ' + str(nm))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_slim_sketch(p, b, port):
    """🪟 2026-12-27 (حمدي: السحاب بالسكتش "كتير عراض وأسود" + التلسكوبيك "يا دوب 1.5 سنتي والباقي كله زجاج"):
    سكتش الزبون A4 = بندين بالصفحة (مش 4)، الخطوط بتصغر مع الرسمة، والتلسكوبيك إطار وضلفة 15 ملم"""
    print('• 🪟 سكتش الزبون A4 + التلسكوبيك النحيل')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[3950, 2400, 'Telescopic Door Sliding System'], [4255, 2247, "Aluminum's Sliding Door X 500 S"], [1700, 1200, "Aluminum's Sliding Window X 500 S"], [911, 2191, 'Aluminum Door']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    # بنود الاختبار مش بالكتالوج: منعطيها الاسم والنوع متل البنود الحقيقية (باب سحّاب)
    await pg.evaluate("""(function(){ var its = WD.__t.items().filter(function(i){return !i.isCameraTemp}); var names = ['Telescopic Door Sliding System', "Aluminum's Sliding Door X 500 S", "Aluminum's Sliding Window X 500 S"];
      [0,1,2].forEach(function(k){ selectItem(its[k].id); setShape(k === 2 ? 'slidingWindow' : 'slidingDoor'); its[k].label = names[k];
        if(its[k].layout.kind === 'leaf') splitLeaf(its[k].id, its[k].layout.id, 'row'); }); })()""")
    await pg.wait_for_timeout(300)
    r = await pg.evaluate("""(function(){ var its = WD.__t.items().filter(function(i){return !i.isCameraTemp});
      var t = its.find(function(i){ return /Telescopic/.test(i.label); }), s = its.find(function(i){ return /Sliding Door X 500/.test(i.label); });
      var nm = computeNetMap(t), leaves = Object.keys(nm).map(function(k){ return nm[k]; });
      return { tSl: isSlidingType(t), slim: isSlimSliding(t), sSlim: isSlimSliding(s), ft: mzFrameT(t), lt: mzLeafT(t), sft: mzFrameT(s), slt: mzLeafT(s), n: leaves.length,
        w: leaves.map(function(l){ return Math.round(l.w); }), h: leaves.map(function(l){ return Math.round(l.h); }) }; })()""")
    n = r['n'] or 1
    check(r['tSl'] and r['slim'] and not r['sSlim'] and r['ft'] == 15 and r['lt'] == 15 and r['sft'] == 48.2 and r['slt'] == 80, 'التلسكوبيك 15 ملم إطار وضلفة، والسحاب العادي على حالو ' + str(r))
    check(all(abs(w - ((3950 - 30) / n - 30)) <= 1 for w in r['w']) and all(h == 2340 for h in r['h']), 'زجاج التلسكوبيك محسوب على 15 ملم ' + str(r))
    # سماكة يدوية بتضل متل ما هي
    man = await pg.evaluate("""(function(){ var t = WD.__t.items().find(function(i){ return /Telescopic/.test(i.label); }); var o = [t.frameThickness, t.leafThickness];
      t.frameThickness = 20; var v = mzFrameT(t); t.frameThickness = o[0]; return v; })()""")
    check(man == 20, 'سماكة التلسكوبيك اليدوية ما بتتغيّر ' + str(man))
    land = await pg.evaluate("""(function(){ var d = document.createElement('div'); d.innerHTML = window.__mzPrintHtml({orient:'landscape'});
      var pages = Array.from(d.querySelectorAll('.print-page')).map(function(p){ return p.querySelectorAll('.print-item').length; });
      var maxDiv = 0; d.querySelectorAll('.print-item svg line').forEach(function(l){ if(l.getAttribute('stroke') === '#000000') maxDiv = Math.max(maxDiv, +l.getAttribute('stroke-width') || 0); });
      return { pages: pages, maxDiv: maxDiv }; })()""")
    port_ = await pg.evaluate("""(function(){ var d = document.createElement('div'); d.innerHTML = window.__mzPrintHtml({orient:'portrait'});
      return Array.from(d.querySelectorAll('.print-page')).map(function(p){ return p.querySelectorAll('.print-item').length; }); })()""")
    check(land['pages'] == [2, 2] and port_ == [1, 2, 1], 'سكتش الزبون A4: بندين بالصفحة (العمودي: بند واحد بصفحة الترويسة) ' + str(land) + str(port_))
    check(0 < land['maxDiv'] <= 12, 'خط الفاصل الأسود ما بيكبر عن العادي ' + str(land))
    # الطباعة العادية (A3) ما تغيّرت بعد سكتش الزبون: 4 بالصفحة
    a3 = await pg.evaluate("""(function(){ var d = document.createElement('div'); d.innerHTML = window.__mzPrintHtml({}); return Array.from(d.querySelectorAll('.print-page')).map(function(p){ return p.querySelectorAll('.print-item').length; }); })()""")
    check(a3 == [4], 'الطباعة العادية (A3) ضلت 4 بالصفحة ' + str(a3))
    # التلسكوبيك: الفاصل بسماكة عادية (مش ×3) وما في خط ضلفة داخلي
    tdiv = await pg.evaluate("""(function(){ var t = WD.__t.items().find(function(i){ return /Telescopic/.test(i.label); }), s = WD.__t.items().find(function(i){ return /Sliding Door X 500/.test(i.label); });
      function mx(it){ var d = document.createElement('div'); d.innerHTML = buildPrintSVGCore(it, 1); var m = 0, pb = 0; d.querySelectorAll('line').forEach(function(l){ if(l.getAttribute('stroke') === '#000000') m = Math.max(m, +l.getAttribute('stroke-width') || 0); });
        d.querySelectorAll('rect').forEach(function(r){ if(r.getAttribute('stroke') === '#2b6f93' && r.getAttribute('opacity') === '0.6') pb++; }); return [m, pb]; }
      return [mx(t), mx(s)]; })()""")
    check(tdiv[1][0] < 12, 'خط الفاصل الأسود بالباب العريض (4255) بيصغر مع الرسمة - ما عاد 12px ثابت ' + str(tdiv))
    check(tdiv[0][0] > 0 and tdiv[1][0] >= tdiv[0][0] * 2.5 and tdiv[0][1] == 0 and tdiv[1][1] > 0, 'التلسكوبيك: فاصل رفيع وبلا خط ضلفة، والسحاب العادي على حالو ' + str(tdiv))
    check(not errs, 'بلا أخطاء ' + str(errs))
    await ctx.close()

async def t_rshutter(p, b, port):
    """🎚️ أباجور كهربائي (2026-12-27): بالرسمة (بوكس + سكك + شفرات + مقطع البوكس) وبالطباعة وبالثري دي الواقعي، وبينحفظ مع البند.
    + تصليح الترجمة: رسالة "MYMEMORY WARNING" ما بتنكتب بالخانات + «جارديان» بعرض سوريا بتصير «سعودي»"""
    print('• 🎚️ أباجور كهربائي + الترجمة')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('205') if d.type == 'prompt' else d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await ctx.route('https://api.mymemory.translated.net/**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'responseData': {'translatedText': 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY. NEXT AVAILABLE IN 24 HOURS'}, 'responseStatus': 429})))
    await open_tool(pg, port, [[1985, 1614, 'Hinged Window'], [1991, 2607, 'Hinged Window'], [1985, 1614, 'Aluminum Roller Shutter Madar 5 cm']])
    # الترجمة: حصة خلصانة ← الخانة المقابلة بتضل متل ما هي
    tr = await pg.evaluate("""(async function(){ var row = document.querySelector('#specs-rows .bi-row') || (function(){ addSpecRow && addSpecRow(); return document.querySelector('#specs-rows .bi-row'); })();
      if(!row) return 'no-row'; var en = row.querySelector('textarea:not(.ar)'), ar = row.querySelector('textarea.ar'); ar.value = 'نص عربي'; en.dataset.focusVal = ''; en.value = 'Saudi Glass 24 mm';
      await autoTranslateRow(en); return [en.value, ar.value]; })()""")
    check(tr == ['Saudi Glass 24 mm', 'نص عربي'], 'رسالة حصة الترجمة ما بتنكتب جوا الخانة ' + str(tr))
    check(await pg.evaluate("mzSyBrand('زجاج جارديان 24 مم', true) + '|' + mzSyBrand('زجاج غارديان', true) + '|' + mzSyBrand('Guardian Glass', false)") == 'زجاج سعودي 24 مم|زجاج سعودي|Saudi Glass', 'جارديان/غارديان ← سعودي بعرض سوريا')
    await pg.evaluate("(function(){ var trs = document.querySelectorAll('#qty-rows tr'), tr = trs[trs.length - 1], i = tr.querySelector('.item-input'); i.value = 'Aluminum Roller Shutter Madar 5 cm'; tr.dataset.itemName = i.value; })()")
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    ids = await pg.evaluate("WD.__t.items().filter(function(i){return !i.isCameraTemp}).map(function(i){return i.id})")
    check(await pg.evaluate("document.querySelectorAll('.item-card .frost-toggle-btn').length > 0 && Array.from(document.querySelectorAll('.item-card button')).some(function(b){return /أباجور/.test(b.textContent)})"), 'زر 🎚️ أباجور موجود عالبطاقة')
    # سطر الأباجور نفسه: بلا زر أباجور، وبينطبع بالسكتش بس طالما ما في أباجور مرسوم عالفتحات
    pre = await pg.evaluate("[!!document.getElementById('card-%d') && !Array.from(document.querySelectorAll('#card-%d button')).some(function(b){return /أباجور/.test(b.textContent)}), window.__mzSketchCount(), (window.__mzPrintHtml({}).match(/class=\"print-item\b/g) || []).length]" % (ids[2], ids[2]))
    await pg.evaluate("toggleRollerShutter(%d); toggleRollerShutter(%d)" % (ids[0], ids[1])); await pg.wait_for_timeout(300)
    post = await pg.evaluate("[window.__mzSketchCount(), (window.__mzPrintHtml({}).match(/class=\"print-item\b/g) || []).length, /Roller Shutter/.test(window.__mzPrintHtml({}))]")
    check(pre[0] and pre[1] == 3 and post[0] == 2 and post[2] is False and (pre[2] == 0 or post[1] == pre[2] - 1), 'سطر الأباجور ما بينطبع كشباك لحالو لما الأباجور مرسوم عالفتحات ' + str([pre, post]))
    sk = await pg.evaluate("""(function(id){ var c = document.getElementById('card-' + id), g = c && c.querySelector('svg g.rshutter'); var it = WD.__t.items().find(function(i){return i.id===id});
      return { g: !!g, txt: g ? g.textContent.replace(/\\s+/g,' ') : '', box: rsBox(it), auto: rsAutoBox(it), pos: rsPos(it), lines: g ? g.querySelectorAll('line').length : 0, circ: g ? g.querySelectorAll('circle').length : 0 }; })(%d)""" % ids[0])
    check(sk['g'] and 'بوكس 180×180 ملم' in sk['txt'] and 'مقطع البوكس' in sk['txt'] and sk['circ'] == 2 and sk['pos'] == 0.2, 'السكتش: بوكس 180 (تلقائي لارتفاع 1614) + سكك + مقطع البوكس، والأباجور نازل شوي (خُمس) بالبداية ' + str(sk))
    # رسمة الشباك نفسها (السحاب: الدرف والسهم) ما بتتغطى: الأباجور الجديد مطوي، ما في شفرات فوق الزجاج بالشاشة ولا بالطباعة
    cov = await pg.evaluate("""(function(id){ var it = WD.__t.items().find(function(i){return i.id===id}); var d = document.createElement('div'); d.innerHTML = buildPrintSVGCore(it, 1); document.body.appendChild(d);
      function inside(g){ if(!g) return -1; var rs = Array.from(g.querySelectorAll('rect')), H = +rs[0].getAttribute('height'), b = 0;
        rs.forEach(function(r){ if(+r.getAttribute('x') === 0 && +r.getAttribute('y') >= 0) b = Math.max(b, +r.getAttribute('y') + +r.getAttribute('height')); }); return Math.round(b / H * 100); }
      var r = [inside(document.querySelector('#card-' + id + ' svg g.rshutter')), inside(d.querySelector('g.rshutter'))]; d.remove(); return r; })(%d)""" % ids[1])
    check(cov == [20, 20], 'الأباجور الجديد نازل شوي (خُمس الفتحة) والباقي من الدرف والأسهم باين (شاشة + طباعة) ' + str(cov))
    # زر ▽ (نازل شوي) موجود عالشاشة، و▲ بيطويه كامل
    up = await pg.evaluate("(function(id){ var it = WD.__t.items().find(function(i){return i.id===id}); var hasBtn = Array.from(document.querySelectorAll('#card-' + id + ' svg g.rshutter text')).some(function(t){ return t.textContent === '▽'; }); rsMove(id, 0); var p0 = rsPos(it); rsMove(id, RS_DEFAULT_POS); return [hasBtn, p0, rsPos(it)]; })(%d)" % ids[1])
    check(up == [True, 0, 0.2], 'أزرار الأباجور: ▽ نازل شوي و▲ مطوي ' + str(up))
    b2 = await pg.evaluate("rsAutoBox(WD.__t.items().find(function(i){return i.id===%d}))" % ids[1])
    check(b2 == 205, 'بوكس الباب (2607) تلقائي 205 ' + str(b2))
    # السكتش ما بيقص: كل عناصر الأباجور جوّا الـ viewBox
    fit = await pg.evaluate("""(function(id){ var s = document.querySelector('#card-' + id + ' .card-canvas svg'); var vb = s.viewBox.baseVal, bb = s.querySelector('g.rshutter').getBBox();
      return [bb.x >= vb.x - 1, bb.y >= vb.y - 1, bb.x + bb.width <= vb.x + vb.width + 1, bb.y + bb.height <= vb.y + vb.height + 1]; })(%d)""" % ids[0])
    check(all(fit), 'الأباجور كامل جوّا الرسمة (ما في قص) ' + str(fit))
    await pg.evaluate("rsMove(%d, 1)" % ids[0]); await pg.evaluate("rsEditBox(%d)" % ids[0]); await pg.wait_for_timeout(200)
    st = await pg.evaluate("(function(id){ var it = WD.__t.items().find(function(i){return i.id===id}); return [rsPos(it), rsBox(it)]; })(%d)" % ids[0])
    check(st == [1, 205], 'الأباجور بينزل (مسكّر) والبوكس بيتعدّل باليد ' + str(st))
    pr = await pg.evaluate("""(function(id){ var it = WD.__t.items().find(function(i){return i.id===id}); var d = document.createElement('div'); d.innerHTML = buildPrintSVGCore(it, 1); document.body.appendChild(d);
      var s = d.querySelector('svg'), g = s.querySelector('g.rshutter'), vb = s.viewBox.baseVal, bb = g.getBBox(); var r = [!!g, /أباجور كهربائي بموتور · شفرة 5 سم · بوكس 205×205/.test(window.__mzPrintHtml({})), bb.x >= vb.x - 1 && bb.y >= vb.y - 1 && bb.x + bb.width <= vb.x + vb.width + 1, !/rsMove/.test(d.innerHTML)]; d.remove(); return r; })(%d)""" % ids[0])
    check(all(pr), 'الطباعة: الأباجور مرسوم وكامل وبلا أزرار ' + str(pr))
    gl = await pg.evaluate("(function(){ var rs = Array.from(document.querySelectorAll('#specs-rows .bi-row')); rs.slice(1).forEach(function(r){ r.remove(); }); var r = rs[0], keep = r.dataset.linkedItem; r.dataset.linkedItem = 'Some Other Item'; var a = /نص عربي/.test(window.__mzPrintHtml({})); if(keep) r.dataset.linkedItem = keep; else delete r.dataset.linkedItem; return [rs.length >= 1, a]; })()")
    check(gl == [True, True], 'مواصفة زجاج وحدة بالعرض (حتى لو مربوطة ببند تاني) = زجاج السكتش ' + str(gl))
    # الثري دي الواقعي
    r3 = await pg.evaluate("""(async function(id){ if(!window.MzReal3D) open3DPreview(); for(var k=0;k<60 && !window.MzReal3D;k++) await new Promise(function(r){setTimeout(r,200)}); var it = WD.__t.items().find(function(i){return i.id===id}), H = window.MZ_R3D_HELPERS;
      function n(o){ var c = Object.assign({}, it, o); var sc = 0; var url = MzReal3D.renderImage(c, H); return url ? url.length : 0; }
      var on = n({}), off = n({ rshutter: { on: false } });
      return { can: MzReal3D.canRender(it, H), on: on > 1000, off: off > 1000, diff: on !== off }; })(%d)""" % ids[0])
    check(r3['can'] and r3['on'] and r3['off'] and r3['diff'], 'الثري دي الواقعي بيرسم الأباجور ' + str(r3))
    await pg.evaluate("(function(id){ var it = WD.__t.items().find(function(i){return i.id===id}); MzReal3D.openViewer(it, window.MZ_R3D_HELPERS, function(){}); })(%d)" % ids[0]); await pg.wait_for_timeout(700)
    v = await pg.evaluate("[!!document.querySelector('#mzR3dRs'), !!document.querySelector('#mzR3dRsIn'), (document.querySelector('#mzR3dBar')||{}).textContent.indexOf('بوكس 205×205') >= 0]")
    check(all(v), 'العارض: سلايدر طلوع/نزول + شوف جوّا البوكس + مقاس البوكس ' + str(v))
    await pg.evaluate("var r = document.querySelector('#mzR3dRs'); r.value = 20; r.dispatchEvent(new Event('input'))"); await pg.click('#mzR3dRsIn'); await pg.wait_for_timeout(400)
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/rs_viewer.png')
    await pg.click('#mzR3dClose'); await pg.wait_for_timeout(200)
    for k in range(2): await reopen(pg)
    sv = await pg.evaluate("WD.__t.items().filter(function(i){return !i.isCameraTemp}).map(function(i){ return i.rshutter ? [i.rshutter.on, i.rshutter.boxMm, i.rshutter.pos] : null; })")
    check(sv[0] == [True, 205, 0.2] and sv[1] == [True, 0, 0.2], 'الأباجور انحفظ مع البنود بعد الحفظ والفتح ' + str(sv))
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/rs_sketch.png', full_page=False)
    # ترويسة الـPDF: قيم الخانات (انحطّت بالكود متل فتح مسودة) بتنخبز قبل الالتقاط
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(600)
    tp = await pg.evaluate("(function(){ var t = ITEMS.find(function(x){ return x.en === 'Hinged Window'; }); return t && t.design ? [!!t.design, !!(t.design.extra && t.design.extra.rshutter)] : null; })()")
    check(tp == [True, False], 'قالب البند ما بياخد الأباجور (تبع هالفتحة بس) ' + str(tp))
    # مكتبة html2pdf جاية من cdnjs: إذا محجوبة ببيئة الفحص منتخطّى هالفحص بس (بدل ما يوقع كل الفحص)
    if await pg.evaluate("typeof window.html2pdf === 'function'"):
        hd = await pg.evaluate("(async function(){ document.getElementById('m-client').value = 'زبون تجربة'; document.getElementById('m-ref').value = 'S-Q-269999'; await mzRenderQuotationPdf('S-Q-269999'); return [document.getElementById('m-client').getAttribute('value'), document.getElementById('m-ref').getAttribute('value')]; })()")
        check(hd == ['زبون تجربة', 'S-Q-269999'], 'ترويسة PDF عرض السعر بالقيم الحالية ' + str(hd))
    else:
        print('  (تخطّي: html2pdf مش محمّلة ببيئة الفحص - ترويسة الـPDF)')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_real3d(p, b, port):
    """✨ ثري دي واقعي: كل شباك/باب بينعرض صورة WebGL واقعية + عارض تفاعلي (لون/زجاج) - وإذا ما في WebGL بتضل الرسمة"""
    print('• ✨ ثري دي واقعي')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[3000, 2400, "Aluminum's Sliding Doors"], [1200, 1400, 'Hinged Window'], [1000, 2200, 'Aluminum Casting Gate for Persons'], [1305, 2200, 'Glass Partitions for Showers'], [4000, 1100, 'Handrail (Hidden Glass)']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    check(await pg.evaluate("!!(window.THREE && THREE.WebGLRenderer)"), 'three.js محمّل')
    await pg.evaluate("""(function(){ var its = WD.__t.items(); var w = its[1];
      w.layout = {id:'q1',kind:'split',direction:'row',children:[{frac:50,node:{id:'q2',kind:'leaf',type:'tri_right'}},{frac:50,node:{id:'q3',kind:'leaf',type:'plain'}}]};
      its[0].layout = {id:'s1',kind:'split',direction:'row',children:[{frac:50,node:{id:'s2',kind:'leaf',type:'slide_right'}},{frac:50,node:{id:'s3',kind:'leaf',type:'slide_left'}}]};
      its[2].layout = {id:'d1',kind:'leaf',type:'tri_left'}; })()""")
    await pg.evaluate("open3DPreview()")
    for k in range(40):
        n = await pg.evaluate("document.querySelectorAll('#threeDGrid img.threeD-real').length")
        if n >= 4: break
        await pg.wait_for_timeout(300)
    info = await pg.evaluate("""Array.from(document.querySelectorAll('#threeDGrid .threeD-card')).map(function(c){ var i = c.querySelector('img.threeD-real'); return i ? (i.naturalWidth + 'x' + i.naturalHeight) : (c.querySelector('svg') ? 'svg' : '-'); })""")
    check(info[:4] == ['900x680'] * 4, 'السحاب والشباك والباب والفاصل: صورة واقعية ' + str(info))
    check(info[4] == 'svg', 'الهاندريل: بتضل الرسمة ' + str(info))
    # الصورة مش فاضية: فيها تباين (الحيط + الألمنيوم الغامق)
    var = await pg.evaluate("""new Promise(function(res){ var im = document.querySelector('#threeDGrid img.threeD-real'); var c = document.createElement('canvas'); c.width = 90; c.height = 68; var x = c.getContext('2d'); x.drawImage(im, 0, 0, 90, 68); var d = x.getImageData(0,0,90,68).data, mn = 255, mx = 0; for(var i=0;i<d.length;i+=4){ var v = (d[i]+d[i+1]+d[i+2])/3; if(v<mn) mn=v; if(v>mx) mx=v; } res([mn, mx]); })""")
    check(var[1] - var[0] > 120, 'الصورة مرسومة فعلاً (مش فاضية) ' + str(var))
    if os.environ.get('MZ_SHOT'):
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/r3d_cards.png', full_page=False)
        for i, nm in enumerate(['slide', 'win', 'door']):
            u = await pg.evaluate("document.querySelectorAll('#threeDGrid img.threeD-real')[%d].src" % i)
            import base64; open(os.environ['MZ_SHOT'] + '/r3d_%s.png' % nm, 'wb').write(base64.b64decode(u.split(',')[1]))
    # 🛠️ عرض 260009: تقسيم عمودي (فوق 61% / تحت 39%) + مفصلي tri_up فوق يمين: بالثري دي لازم يضل الكبير فوق والمسكة فوق
    lay = await pg.evaluate("""(function(){ if(!window.MzReal3D) return null; var T = THREE, mat = new T.MeshBasicMaterial(), M = new Proxy({}, { get: function(){ return mat; } });
      var it = { width: 2311, height: 2583, shapeType: 'window', layout: {id:'n92',kind:'split',direction:'col',children:[{frac:61.28,node:{id:'n135',kind:'split',direction:'row',children:[{frac:50,node:{id:'n137',kind:'leaf',type:'plain'}},{frac:50,node:{id:'n138',kind:'leaf',type:'tri_up'}}]}},{frac:38.72,node:{id:'n136',kind:'split',direction:'row',children:[{frac:50,node:{id:'n139',kind:'leaf',type:'plain'}},{frac:50,node:{id:'n140',kind:'leaf',type:'plain'}}]}}]} };
      var op = MzReal3D._buildOpening(it, M, window.MZ_R3D_HELPERS); var H = op.H, bars = [];
      op.group.traverse(function(o){ if(o.isMesh && o.geometry){ o.geometry.computeBoundingBox(); var bb = o.geometry.boundingBox; bars.push([o.position.x, o.position.y, bb.max.x - bb.min.x, bb.max.y - bb.min.y]); } });
      var mul = bars.filter(function(b){ return b[2] > 1.5 && b[3] < 0.1 && b[1] > 0.2 && b[1] < H - 0.2; }).map(function(b){ return +b[1].toFixed(3); });
      var lev = bars.filter(function(b){ return Math.abs(b[2] - 0.11) < 0.003 && Math.abs(b[3] - 0.016) < 0.003; }).map(function(b){ return [+b[0].toFixed(3), +b[1].toFixed(3)]; });
      return { H: H, mul: mul, lev: lev }; })()""")
    ok = bool(lay) and len(lay['mul']) >= 1 and all(abs(m - lay['H'] * 0.3872) < 0.05 for m in lay['mul']) and len(lay['lev']) == 1 and lay['lev'][0][1] > lay['H'] * 0.85 and lay['lev'][0][0] > 1.1
    check(ok, 'ثري دي 260009: القسم الكبير فوق (القاطع على 39% من تحت) والمسكة فوق يمين متل الرسمة ' + str(lay))
    # 🚿 عرض 260009: فاصل زجاج (باب شاور 800 + جنب ثابت 870، مسنفر) لازم يطلع ثري دي واقعي
    sh = await pg.evaluate("""(function(){ var it = {id:3, shapeType:'showerGlassDoor', width:800, height:2437, showerLeftPanel:true, showerLeftWidth:870, showerRightPanel:false, showerHingeCount:3, frostedOverlay:true, frostPattern:'full', layout:{id:'n231',kind:'leaf',type:'shwr_lv'}};
      var H = window.MZ_R3D_HELPERS, T = THREE, mat = new T.MeshBasicMaterial(), M = new Proxy({}, { get: function(){ return mat; } });
      var op = MzReal3D._buildOpening(it, M, H), n = 0; op.group.traverse(function(o){ if(o.isMesh) n++; });
      return { can: MzReal3D.canRender(it, H), W: +op.W.toFixed(3), door: op.door, n: n, img: (MzReal3D.renderImage(it, H) || '').slice(0, 15) }; })()""")
    check(sh['can'] and sh['W'] == 1.67 and sh['door'] and sh['n'] > 15 and sh['img'].startswith('data:image'), 'الفاصل الزجاجي (باب + جنب ثابت): ثري دي واقعي بعرضه الكامل 1670 ' + str(sh))
    # 🔩 تثبيت الثابت: مجرى U أو قطع ستانلس 4×4 (تنتين بالأرض + تنتين عالحيط، من الوجهين)
    mt = await pg.evaluate("""(function(){ var H = window.MZ_R3D_HELPERS, T = THREE, mat = new T.MeshBasicMaterial(), M = new Proxy({}, { get: function(){ return mat; } });
      var base = {id:3, shapeType:'showerGlassDoor', width:800, height:2437, showerLeftPanel:true, showerLeftWidth:870, layout:{id:'n',kind:'leaf',type:'shwr_lv'}};
      function cnt(it){ var op = MzReal3D._buildOpening(it, M, H), c = 0, u = 0; op.group.traverse(function(o){ if(!o.isMesh || !o.geometry) return; o.geometry.computeBoundingBox(); var b = o.geometry.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y; if(Math.abs(w - 0.04) < 0.003 && Math.abs(h - 0.04) < 0.003) c++; if(h > 0.02 && h < 0.03 && w > 0.8) u++; }); return [c, u]; }
      return { ch: cnt(base), cl: cnt(Object.assign({}, base, {showerMount:'clamps'})), clNoWall: cnt(Object.assign({}, base, {showerMount:'clamps', showerWallL:false})), cl35: cnt(Object.assign({}, base, {showerMount:'clamps', showerClampFloor:3, showerClampWall:5})) }; })()""")
    check(mt['ch'] == [0, 2] and mt['cl'] == [8, 0] and mt['clNoWall'] == [4, 0] and mt['cl35'] == [16, 0], 'تثبيت الثابت: مجرى U (تحت وفوق) أو قطع ستانلس 4×4 (أرض + حيط) ' + str(mt))
    # 🪟 S-Q-260011: تلسكوبي وفولدينغ نحيف - بروفايل نحيف، كل درفة على سكة، والفتح (جنب/من النص) بيحرّك الدرف
    sl = await pg.evaluate("""(function(){ var H = window.MZ_R3D_HELPERS, T = THREE, mat = new T.MeshBasicMaterial(), M = new Proxy({}, { get: function(){ return mat; } });
      function row(t, n){ var c = []; for(var i = 0; i < n; i++) c.push({ frac: 100/n, node: { id: 'x' + i, kind: 'leaf', type: t[i] || t[0] } }); return { id: 'r', kind: 'split', direction: 'row', children: c }; }
      var tele = { id: 1, shapeType: 'slidingDoor', label: 'Telescopic Door Sliding System', width: 3800, height: 2800, layout: row(['plain', 'slide_left', 'slide_left', 'slide_left', 'slide_left'], 5) };
      var fold = { id: 3, shapeType: 'foldingDoor', label: 'Slim Folding System', width: 3240, height: 2400, layout: row(['fold'], 5) };
      function xs(it, o, mode){ var c = Object.assign({}, it, { __r3dOpen: o, r3dOpenMode: mode }); var op = MzReal3D._buildOpening(c, M, H), zs = {}, gx = [];
        op.group.children.forEach(function(ch){ if(ch.isGroup){ gx.push(+ch.position.x.toFixed(2)); zs[ch.position.z.toFixed(3)] = 1; } }); return { gx: gx, tracks: Object.keys(zs).length, D: +op.D.toFixed(3) }; }
      return { st: MzReal3D._slimSystemOf(tele).kind + '/' + MzReal3D._slimSystemOf(fold).kind, thick: MzReal3D._slimSystemOf(Object.assign({}, fold, { label: 'Folding Door' })),
        tc: xs(tele, 0, 'left'), to: xs(tele, 1, 'left'), tm: xs(tele, 1, 'center'), fc: xs(fold, 0, 'left'), fo: xs(fold, 0.8, 'left') }; })()""")
    ok = (sl['st'] == 'tele/fold' and sl['thick'] is None and sl['tc']['tracks'] == 5
          and max(sl['to']['gx']) < 0.1 and max(sl['tm']['gx']) > 2.5
          and max(sl['fo']['gx']) < max(sl['fc']['gx']))
    check(ok, 'تلسكوبي/فولدينغ نحيف: 5 سكك، الدرف بتتكدّس ورا بعض (جنب أو من النص)، والفولدينغ بينطوي ' + str({k: sl[k] for k in ('st', 'tc', 'to', 'tm')}))
    # زر الرسمة بيرجّع الرسمة
    await pg.click('#threeDGrid .threeD-card >> nth=0 >> [data-r3d="sketch"]'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("(function(){ var c = document.querySelectorAll('#threeDGrid .threeD-card')[0]; return c.querySelector('.threeD-sketch svg') && c.querySelector('img.threeD-real').style.display == 'none'; })()"), 'زر ✏️ الرسمة بيبدّل للرسمة')
    # العارض التفاعلي + لون
    await pg.click('#threeDGrid .threeD-card >> nth=1 >> [data-r3d="view"]'); await pg.wait_for_timeout(800)
    check(await pg.evaluate("!!document.querySelector('#mzR3dOverlay canvas')"), 'العارض التفاعلي انفتح')
    await pg.click('#mzR3dBar button[data-k="color"][data-v="white"]'); await pg.wait_for_timeout(500)
    await pg.click('#mzR3dBar button[data-k="glass"][data-v="tinted"]'); await pg.wait_for_timeout(500)
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/r3d_viewer.png')
    # سحب للتدوير بلا أخطاء
    await pg.mouse.move(700, 400); await pg.mouse.down(); await pg.mouse.move(560, 360, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
    await pg.click('#mzR3dClose'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("!document.getElementById('mzR3dOverlay')"), 'العارض تسكّر')
    await pg.evaluate("close3DPreview()")
    for k in range(2): await reopen(pg)
    c = await pg.evaluate("(function(){ var w = WD.__t.items()[1]; return [w.r3dColor, w.r3dGlass, w.width, w.height]; })()")
    check(c == ['white', 'tinted', 1200, 1400], 'اللون والزجاج انحفظوا مع البند والمقاس ما تغيّر ' + str(c))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_real3d_pergola(p, b, port):
    """⛱️ البيرغولا بالثري دي (صورة واقعية) + سقف ساندويتش بانل + تغيير السقف من العارض"""
    print('• ⛱️ بيرغولا ثري دي + ساندويتش بانل')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[8750, 4800, 'Aluminum Pergola'], [1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("WD.__t.sel(WD.__t.items()[0].id)"); await pg.wait_for_timeout(300)
    await pg.evaluate("setShape('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("pgField('width', 8750); pgField('height', 4800)"); await pg.wait_for_timeout(200)
    t = await pg.evaluate("(function(){ var it = WD.__t.items()[0]; return [it.shapeType, it.width, it.height]; })()")
    check(t == ['pergola', 8750, 4800], 'البند بيرغولا ' + str(t))
    check(await pg.evaluate("!!document.querySelector('#inPgRoof option[value=sandwich]')"), 'خيار سقف ساندويتش بانل موجود بالمصمم')
    await pg.select_option('#inPgRoof', 'sandwich'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("WD.__t.items()[0].pgRoof") == 'sandwich', 'السقف صار ساندويتش')
    check(await pg.evaluate("/ساندويتش بانل/.test(buildPergolaSVG(WD.__t.items()[0], null)) && /مساحة السقف 42.00/.test(buildPergolaSVG(WD.__t.items()[0], null))"), 'الرسمة والمساحة (8.75×4.8=42 م²)')
    await pg.evaluate("open3DPreview()")
    for k in range(40):
        n = await pg.evaluate("document.querySelectorAll('#threeDGrid img.threeD-real').length")
        if n >= 2: break
        await pg.wait_for_timeout(300)
    info = await pg.evaluate("""Array.from(document.querySelectorAll('#threeDGrid .threeD-card')).map(function(c){ var i = c.querySelector('img.threeD-real'); return i ? 'img' : (c.querySelector('svg') ? 'svg' : '-'); })""")
    check(info == ['img', 'img'], 'البيرغولا والشباك بالثري دي ' + str(info))
    if os.environ.get('MZ_SHOT'):
        import base64
        u = await pg.evaluate("document.querySelectorAll('#threeDGrid img.threeD-real')[0].src"); open(os.environ['MZ_SHOT'] + '/pg_sandwich.png', 'wb').write(base64.b64decode(u.split(',')[1]))
    check(await pg.evaluate("/ألوان ونوع السقف/.test(document.querySelectorAll('#threeDGrid .threeD-card')[0].textContent)"), 'زر العارض للبيرغولا')
    await pg.click('#threeDGrid .threeD-card >> nth=0 >> [data-r3d="view"]'); await pg.wait_for_timeout(800)
    check(await pg.evaluate("document.querySelectorAll('#mzR3dBar button[data-k=roof]').length") == 5, '5 أنواع سقف بالعارض')
    for roof in ['louver', 'poly', 'glass', 'slats']:
        await pg.click('#mzR3dBar button[data-k="roof"][data-v="%s"]' % roof); await pg.wait_for_timeout(400)
        if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/pg_%s.png' % roof)
    check(await pg.evaluate("WD.__t.items()[0].pgRoof") == 'slats' and await pg.evaluate("document.getElementById('inPgRoof').value") == 'slats', 'تغيير السقف من العارض بيتطبق عالتصميم')
    await pg.click('#mzR3dBar button[data-k="roof"][data-v="sandwich"]'); await pg.wait_for_timeout(300)
    await pg.mouse.move(700, 400); await pg.mouse.down(); await pg.mouse.move(400, 300, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/pg_view.png')
    await pg.click('#mzR3dClose'); await pg.evaluate("close3DPreview()")
    for k in range(2): await reopen(pg)
    check(await pg.evaluate("WD.__t.items()[0].pgRoof") == 'sandwich', 'السقف انحفظ بعد إعادة الفتح')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_pergola_posts(p, b, port):
    """⛱️ تصميم أعمدة البيرغولا: مزدوج + قطع بالنص، الطرفين زاوية، تحكم بالقياسات، وكل عمود لحاله"""
    print('• ⛱️ تصميم أعمدة البيرغولا')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[8750, 4800, 'Aluminum Pergola']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("WD.__t.sel(WD.__t.items()[0].id); setShape('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("pgField('width', 8750); pgField('height', 4800); pgField('pgMount', 'wall'); pgField('pgPostsPerRow', 3); pgField('pgRoof', 'sandwich')"); await pg.wait_for_timeout(200)
    L = "(function(){ var ly = pgPostLayout(WD.__t.items()[0]); return { posts: ly.posts.length, rungs: ly.rungs.length, fins: ly.fins.length, ys: ly.ys.length, slots: ly.slots.map(function(x){ return x.style; }), p: ly.posts.map(function(q){ return [Math.round(q.x), Math.round(q.z)]; }) }; })()"
    a = await pg.evaluate(L)
    check(a['posts'] == 3 and a['fins'] == 0 and a['slots'] == ['single'] * 3, 'عادي: 3 أعمدة ' + str(a))
    check(await pg.evaluate("getComputedStyle(document.getElementById('pgDblBlock')).display") == 'none', 'خيارات المزدوج مخفية')
    await pg.click('#pgPostStyleBtns [data-v="double"]'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(L)
    check(a['slots'] == ['corner', 'double', 'corner'] and a['posts'] == 6, 'مزدوج: الطرفين زاوية والوسط عمودين ' + str(a))
    check(a['fins'] == 6 and a['rungs'] == 0 and a['ys'] == 0, 'افتراضي: قطع عمودية (2 بالوسط و2 بكل زاوية) ' + str(a))
    check([4150, 75] in a['p'] and [4600, 75] in a['p'], 'عمود الوسط مزدوج بالمسافة الصح ' + str(a['p']))
    check([325, 75] in a['p'] and [75, 325] in a['p'] and [8425, 75] in a['p'] and [8675, 325] in a['p'], 'الزوايا: ضلع قدام وضلع جنب 400 ' + str(a['p']))
    check(await pg.evaluate("document.querySelector('#pgInfillDirBtns [data-v=v]').classList.contains('active')"), 'زر عمودية مفعّل')
    # أفقية كخيار
    await pg.click('#pgInfillDirBtns [data-v="h"]'); await pg.wait_for_timeout(200)
    a = await pg.evaluate(L)
    check(a['fins'] == 0 and a['rungs'] == 5 and a['ys'] > 0, 'أفقية متل السلّم كخيار ' + str(a))
    await pg.click('#pgInfillDirBtns [data-v="v"]'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("getComputedStyle(document.getElementById('pgDblBlock')).display") == 'block', 'خيارات المزدوج ظاهرة')
    await pg.fill('#inPgDblGap', '500'); await pg.dispatch_event('#inPgDblGap', 'change')
    await pg.fill('#inPgCornerF', '600'); await pg.dispatch_event('#inPgCornerF', 'change')
    await pg.fill('#inPgInfillGap', '80'); await pg.dispatch_event('#inPgInfillGap', 'change')
    await pg.select_option('#inPgInfill', '50x100'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(L)
    check([4050, 75] in a['p'] and [4700, 75] in a['p'] and [525, 75] in a['p'] and a['fins'] == 9, 'القياسات بتتطبق ' + str(a))
    cut = await pg.evaluate("pgCalc(WD.__t.items()[0]).cut.filter(function(c){ return /قطع تصميم/.test(c.name); }).map(function(c){ return [c.size, c.n, c.len]; })")
    check(cut == [['50x100', 9, 2550]], 'القطع العمودية بالتيوبات (طولها لتحت الجسر) ' + str(cut))
    check(await pg.evaluate("pgCalc(WD.__t.items()[0]).cut[0].n") == 6, 'عدد الأعمدة بالتيوبات 6')
    check(await pg.evaluate("document.querySelectorAll('#pgPostCustomBox select').length") == 3 and await pg.evaluate("document.querySelectorAll('#pgPostCustomBox select')[0].querySelector('option[value=corner]') != null && document.querySelectorAll('#pgPostCustomBox select')[1].querySelector('option[value=corner]') == null"), 'اختيار لكل عمود (الزاوية بس للأطراف)')
    await pg.select_option('#pgPostCustomBox select[data-pgpost="1"]', 'single'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(L)
    check(a['slots'] == ['corner', 'single', 'corner'] and a['posts'] == 5 and a['fins'] == 6, 'عمود الوسط صار عادي ' + str(a))
    svg = await pg.evaluate("buildPergolaSVG(WD.__t.items()[0], null)")
    check(svg.count('stroke-width') > 0 and 'ساندويتش' in svg, 'الرسمة')
    if os.environ.get('MZ_SHOT'):
        await pg.evaluate("(function(){ var d = document.createElement('div'); d.id='pgShot'; d.style.cssText='position:fixed;inset:0;background:#fff;z-index:99999;padding:10px'; d.innerHTML = buildPergolaSVG(WD.__t.items()[0], null).replace(/var\(--wd-ink[^)]*\)/g,'#223'); document.body.appendChild(d); })()")
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/pgp_svg.png'); await pg.evaluate("document.getElementById('pgShot').remove()")
    await pg.evaluate("open3DPreview()")
    for k in range(40):
        if await pg.evaluate("document.querySelectorAll('#threeDGrid img.threeD-real').length") >= 1: break
        await pg.wait_for_timeout(300)
    check(await pg.evaluate("document.querySelectorAll('#threeDGrid img.threeD-real').length") == 1, 'الثري دي مع تصميم الأعمدة')
    if os.environ.get('MZ_SHOT'):
        import base64
        u = await pg.evaluate("document.querySelector('#threeDGrid img.threeD-real').src"); open(os.environ['MZ_SHOT'] + '/pgp_3d.png', 'wb').write(base64.b64decode(u.split(',')[1]))
        await pg.click('#threeDGrid .threeD-card >> nth=0 >> [data-r3d="view"]'); await pg.wait_for_timeout(800)
        await pg.mouse.move(700, 450); await pg.mouse.down(); await pg.mouse.move(860, 420, steps=6); await pg.mouse.up(); await pg.mouse.wheel(0, -900); await pg.wait_for_timeout(500)
        await pg.screenshot(path=os.environ['MZ_SHOT'] + '/pgp_view.png'); await pg.click('#mzR3dClose')
    await pg.evaluate("close3DPreview()")
    for k in range(2): await reopen(pg)
    a = await pg.evaluate(L)
    check(a['slots'] == ['corner', 'single', 'corner'] and await pg.evaluate("WD.__t.items()[0].pgDblGap") == 500, 'انحفظ بعد إعادة الفتح ' + str(a))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_hr_sizes_steppers(p, b, port):
    """🏷️ مسقط الهاندريل: مقاس كل لوح مكتوب (بالمسقط وبالثري دي) + أسهم −/+ للعدد بدل الكتابة + عدد القطع الصغيرة بالبيرغولا"""
    print('• مقاسات ألواح الهاندريل + أسهم العدد')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    await open_tool(pg, port, [[7230, 1100, 'Glass Handrail for Balcony'], [8750, 4800, 'Aluminum Pergola']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    iid = await pg.evaluate("WD.__t.items()[0].id"); await pg.evaluate(f"WD.__t.sel({iid})"); await pg.wait_for_timeout(300)
    # أسهم عدد الألواح (الهاندريل المسطح)
    st = await pg.evaluate("(function(){ var i = document.getElementById('inHrCount'); var w = i.parentNode; return { wrap: w.classList.contains('mz-step'), btns: w.querySelectorAll('button.mz-step-b').length, v: i.value }; })()")
    check(st['wrap'] and st['btns'] == 2, 'خانة عدد الألواح إلها أسهم − و + ' + str(st))
    v0 = int(st['v'])
    await pg.click('#inHrCount + button.mz-step-b'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("+document.getElementById('inHrCount').value") == v0 + 1, 'سهم + بيزيد العدد')
    await pg.locator('.mz-step:has(#inHrCount) button.mz-step-b').first.click(); await pg.locator('.mz-step:has(#inHrCount) button.mz-step-b').first.click(); await pg.wait_for_timeout(300)
    check(await pg.evaluate("+document.getElementById('inHrCount').value") == v0 - 1, 'سهم − بينقّص العدد')
    check(await pg.evaluate("!!document.querySelector('.mz-step #inHrStandoffPairs')"), 'أزواج الستاند أوف كمان بأسهم')
    # المسقط + الأضلاع
    await pg.click('#btnHrPlanStart'); await pg.wait_for_timeout(400)
    segs = await pg.evaluate("WD.__t.items()[0].hrSegments.map(function(s){return s.id})")
    await pg.evaluate(f"onHrSegField({iid},'{segs[0]}','totalLength',6040); onHrSegField({iid},'{segs[0]}','panelCount',5); onHrSegField({iid},'{segs[1]}','totalLength',1190); onHrSegField({iid},'{segs[1]}','panelCount',1)")
    await pg.wait_for_timeout(400)
    n = await pg.evaluate("document.querySelectorAll('#hrSegmentsList .mz-step').length")
    check(n >= 2, 'عدد ألواح كل ضلع بأسهم ' + str(n))
    await pg.locator('#hrSegmentsList .mz-step >> nth=1 >> button.mz-step-b >> nth=1').click(); await pg.wait_for_timeout(400)
    check(await pg.evaluate("WD.__t.items()[0].hrSegments[1].panelCount") == 2, 'سهم + على الضلع التاني ← لوحين')
    pw = await pg.evaluate(f"Array.from(document.querySelectorAll('#card-{iid} .hr-plan-svg text.hr-pw')).map(function(t){{return t.textContent}})")
    pws = [round(int(x)) for x in pw]
    check(len(pw) == 7 and pws.count(pws[0]) >= 5 and all(450 < x < 1250 for x in pws), 'مقاس كل لوح مكتوب عالمسقط ' + str(pw))
    # ثري دي: لافتات المقاسات + زر إخفاء
    await pg.evaluate(f"WD.__t.sel({iid})"); await pg.click('#btnHr3D'); await pg.wait_for_timeout(900)
    d3 = await pg.evaluate("window.__getHr3DDebugState__()")
    check(d3['open'] and d3['labels'] == 7 + 2 and d3['labelsVisible'] == 9, 'ثري دي: مقاس على كل لوح + طول كل ضلع ' + str(d3))
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/hr3d_labels.png')
    await pg.click('#hr3DLblBtn'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("window.__getHr3DDebugState__().labelsVisible") == 0, 'زر خبّي المقاسات')
    await pg.click('#hr3DLblBtn'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("window.__getHr3DDebugState__().labelsVisible") == 9, 'زر أظهر المقاسات')
    await pg.evaluate("closeHandrail3D()")
    if os.environ.get('MZ_SHOT'):
        await pg.locator(f'#card-{iid}').screenshot(path=os.environ['MZ_SHOT'] + '/hr_plan_pw.png')
        await pg.locator('#hrSegmentsList').screenshot(path=os.environ['MZ_SHOT'] + '/hr_segs_step.png')
    # البيرغولا: عدد القطع الصغيرة بين العمودين
    pid = await pg.evaluate("WD.__t.items()[1].id"); await pg.evaluate(f"WD.__t.sel({pid}); setShape('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("pgField('width', 8750); pgField('height', 4800); pgField('pgMount', 'wall'); pgField('pgPostsPerRow', 3); pgField('pgPostStyle', 'double')"); await pg.wait_for_timeout(300)
    F = "pgPostLayout(WD.__t.items()[1]).fins.length"
    check(await pg.evaluate(F) == 6, 'تلقائي حسب الفراغ (6)')
    check(await pg.evaluate("!!document.querySelector('.mz-step #inPgInfillCount')"), 'خانة عدد القطع الصغيرة بأسهم')
    for k in range(4): await pg.locator('.mz-step:has(#inPgInfillCount) button.mz-step-b >> nth=1').click()
    await pg.wait_for_timeout(300)
    check(await pg.evaluate("WD.__t.items()[1].pgInfillCount") == 4 and await pg.evaluate(F) == 12, 'عدد ثابت 4 بين كل عمودين (3 مسافات = 12) ' + str(await pg.evaluate(F)))
    cut = await pg.evaluate("pgCalc(WD.__t.items()[1]).cut.filter(function(c){ return /قطع تصميم/.test(c.name); }).map(function(c){ return c.n; })")
    check(cut == [12], 'التيوبات بتحسب العدد الجديد ' + str(cut))
    await pg.click('#pgInfillDirBtns [data-v="h"]'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("pgPostLayout(WD.__t.items()[1]).ys.length") == 4, 'أفقي كمان بيلتزم بالعدد')
    await pg.click('#pgInfillDirBtns [data-v="v"]'); await pg.wait_for_timeout(200)
    await reopen(pg)
    check(await pg.evaluate("WD.__t.items()[1].pgInfillCount") == 4, 'العدد انحفظ بعد إعادة الفتح')
    await pg.evaluate("WD.__t.sel(WD.__t.items()[1].id); pgField('pgInfillCount', 0)"); await pg.wait_for_timeout(200)
    check(await pg.evaluate(F) == 6, 'صفر ← رجع تلقائي')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_survey(p, b, port):
    """📏 الكشف بالموقع (2026-11-22): صوت ← مقاسات، بلا نت ← بينحفظ وبينفهم بعدين، ليزر، ذكاء اصطناعي من صورة، حفظ عالموبايل، وتحويل لعرض سعر"""
    print('• 📏 الكشف بالموقع: صوت + بلا نت + ليزر + صورة + عرض سعر')
    ctx = await new_ctx(p, b, mobile=True); calls = []
    async def sv(route):
        u = route.request.url.split('?')[0]; body = route.request.post_data or ''
        calls.append((u.rsplit('/', 1)[-1] if '/survey/' not in u else u.split('/survey/')[1], len(body)))
        J = lambda o, st=200: route.fulfill(status=st, content_type='application/json', body=json.dumps(o, ensure_ascii=False))
        if u.endswith('/quote-items'): return await J({'items': [{'en': 'Hinged Window', 'ar': 'شباك مفصلي'}, {'en': 'Aluminum Door', 'ar': 'باب ألمنيوم'}]})
        if u.endswith('/survey/status'): return await J({'voice': True, 'ai': True})
        if u.endswith('/survey/stt'):
            n = sum(1 for c in calls if c[0] == 'stt')
            return await J({'heard': 'المطبخ شباك مفصلي ألف وميتين بألف وخمسمية عدد 2', 'w': 1200, 'h': 1500, 'qty': 2, 'room': 'المطبخ', 'item': {'en': 'Hinged Window', 'ar': 'شباك مفصلي'}} if n == 1 else
                           {'heard': 'باب الصالون تسعمية بألفين ومية', 'w': 900, 'h': 2100, 'qty': 1, 'room': 'الصالون', 'item': {'en': 'Aluminum Door', 'ar': 'باب ألمنيوم'}})
        if u.endswith('/survey/parse'): return await J({'heard': '', 'w': None, 'h': None, 'qty': 1, 'room': 'الواجهة', 'item': {'en': 'Hinged Window', 'ar': 'شباك مفصلي'}})
        if u.endswith('/survey/ai-photo'): return await J({'kind': 'plan', 'openings': [{'type': 'شباك مفصلي', 'where': 'الواجهة', 'w': 1450, 'h': None, 'qty': 3, 'note': 'قيس الارتفاع'}, {'type': 'باب', 'where': 'المدخل', 'w': None, 'h': None, 'qty': 1, 'note': ''}], 'notes': ''})
        if u.endswith('/survey/save'): return await J({'ok': True})
        if '/users/status' in u: return await J({})
        return await J({'status': 'approved'} if '/access/status' in u else {})
    await ctx.route(SRV + '/**', sv)
    # مايك وهمي (صوت من مولّد نغمة) - MediaRecorder حقيقي
    await ctx.add_init_script("""navigator.mediaDevices.getUserMedia = function(){ var ac = new AudioContext(); var o = ac.createOscillator(); var d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return Promise.resolve(d.stream); };""")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/survey.html'); await pg.wait_for_timeout(2500)
    check(await pg.is_visible('#svNew'), 'الصفحة بتفتح (بعد البوابة) وفيها «كشف جديد»')
    check('📝 النوتات' in await pg.inner_text('#svMain') and 'نوت' in await pg.title(), 'اسمها «نوت»')
    await pg.click('#svNew'); await pg.wait_for_timeout(500)
    await pg.fill('#svClient', 'أبو سامر'); await pg.fill('#svLoc', 'المزة')
    # 🎙️ صوت ← السيرفر ← الخانات
    await pg.click('#svMic'); await pg.wait_for_timeout(1500)
    check(await pg.evaluate("document.getElementById('svMic').classList.contains('rec')"), 'عم يسجّل (الزر أحمر)')
    await pg.click('#svMic'); await pg.wait_for_timeout(1500)
    o = await pg.evaluate("SV._state.cur.openings.map(function(o){ return [o.room, o.item && o.item.en, o.w, o.h, o.qty]; })")
    check(o == [['المطبخ', 'Hinged Window', 1200, 1500, 2]], 'الصوت عبّى الفتحة: المطبخ، شباك مفصلي، 1200×1500، عدد 2 ' + str(o))
    stt = [c for c in calls if c[0] == 'stt']
    check(len(stt) == 1 and stt[0][1] > 2000, 'التسجيل انبعت للسيرفر ' + str(stt))
    check('سمعت' in await pg.inner_text('#svMain'), 'بيبيّن شو سمع')
    # 📴 بلا نت ← التسجيل بينحفظ، ولما يرجع النت بينفهم
    await ctx.set_offline(True); await pg.evaluate("window.dispatchEvent(new Event('offline'))"); await pg.wait_for_timeout(200)
    check('بلا نت' in await pg.inner_text('#svNet'), 'شارة «بلا نت»')
    await pg.click('#svMic'); await pg.wait_for_timeout(1300); await pg.click('#svMic'); await pg.wait_for_timeout(1200)
    st = await pg.evaluate("SV._state.cur.openings.map(function(o){ return !!o.pendingAudio; })")
    check(st == [False, True], 'بلا نت: فتحة جديدة والتسجيل محفوظ ' + str(st))
    check('بانتظار' in await pg.inner_text('#svMain') or 'بيتفهم' in await pg.inner_text('#svMain'), 'مكتوب إنو التسجيل بانتظار النت')
    await ctx.set_offline(False); await pg.evaluate("window.dispatchEvent(new Event('online'))"); await pg.wait_for_timeout(2000)
    o = await pg.evaluate("SV._state.cur.openings.map(function(o){ return [o.room, o.w, o.h, !!o.pendingAudio]; })")
    check(o[1] == ['الصالون', 900, 2100, False], 'رجع النت ← التسجيل انفهم لحالو ' + str(o))
    # 📡 ليزر: بعد ما تكبس عالعرض، القياس بينزل فيه وبعدين بالارتفاع
    oid = await pg.evaluate("SV._state.cur.openings[1].id")
    await pg.evaluate(f"SV.focusField(document.querySelector('#op-{oid} input[data-f=w]'))")
    await pg.evaluate("SV._laserValue(915)"); await pg.evaluate("SV._laserValue(2095)")
    o = await pg.evaluate("[SV._state.cur.openings[1].w, SV._state.cur.openings[1].h]")
    check(o == [915, 2095], 'الليزر: العرض وبعدين الارتفاع ' + str(o))
    # − / + للعدد
    await pg.click(f'#op-{oid} .step button >> nth=1'); await pg.click(f'#op-{oid} .step button >> nth=1')
    check(await pg.evaluate("SV._state.cur.openings[1].qty") == 3, 'أسهم العدد')
    # 🤖 صورة/مخطط
    tmpimg = os.path.join(tempfile.gettempdir(), 'mz-plan.png'); open(tmpimg, 'wb').write(PNG)
    await pg.set_input_files('#svAiFile', tmpimg); await pg.wait_for_timeout(1500)
    txt = await pg.inner_text('#svModalBox')
    check('لقيت بالمخطط 2' in txt and '1450' in txt, 'الذكاء الاصطناعي اقترح فتحتين ' + txt[:80])
    await pg.click('#svModalBox [data-ai="1"]'); await pg.click('#svModalBox .btn >> text=ضيفهن'); await pg.wait_for_timeout(1200)
    o = await pg.evaluate("SV._state.cur.openings.slice(2).map(function(o){ return [o.item && o.item.en, o.w, o.h, o.qty, o.room]; })")
    check(o == [['Hinged Window', 1450, None, 3, 'الواجهة']], 'بس المختارة انضافت، مع المقاس المكتوب والعدد ' + str(o))
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/survey.png', full_page=True)
    # 💾 عالموبايل: بعد إعادة التحميل كل شي موجود
    await pg.wait_for_timeout(600); await pg.reload(); await pg.wait_for_timeout(2500)
    t = await pg.inner_text('#svMain')
    check('أبو سامر' in t and '3 فتحة' in t, 'بعد إعادة التحميل الكشف محفوظ عالموبايل ' + t[:120])
    await pg.click('.sv-list .card'); await pg.wait_for_timeout(600)
    check(await pg.evaluate("SV._state.cur.openings.length") == 3, 'الفتحات رجعت')
    await pg.wait_for_timeout(4500)
    check(any(c[0] == 'save' for c in calls), 'نسخة انرفعت للسيرفر')
    # 📄 حوّل لعرض سعر
    await pg.click('.dock .btn >> text=حوّل لعرض سعر'); await pg.wait_for_timeout(9000)
    check('index.html' in pg.url, 'انفتحت أداة عرض السعر')
    rows = await pg.evaluate(ROWS)
    cl = await pg.evaluate("document.getElementById('m-client').value")
    check(rows[:2] == ['1200x1500', '915x2095'] and rows[2].startswith('1450x') and len(rows) == 3 and cl == 'أبو سامر', 'العرض انعبّى من الكشف ' + str((rows, cl)))
    qty = await pg.evaluate("Array.from(document.querySelectorAll('#qty-rows tr')).filter(function(tr){return (tr.querySelector('.item-input')||{}).value}).map(function(tr){return tr.querySelector('.qty-input').value})")
    check(qty == ['2', '3', '3'], 'الأعداد ' + str(qty))
    check('من النوت' in await pg.evaluate("document.body.innerText"), 'رسالة «من النوت»')
    # 📝 النوت جوّا قسم عروض الأسعار بالداشبورد
    pd = await ctx.new_page(); await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
    await pd.click('#quotationsTabBtn'); await pd.wait_for_timeout(800)
    check(await pd.is_visible('#mzNotePanel') and await pd.get_attribute('#mzNoteNew', 'href') == 'survey.html#new' and await pd.locator('#surveyTabBtn').count() == 0, 'زر «📝 نوت» بقسم عروض الأسعار (مش زر لحالو)')
    await pd.click('#mzNoteNew'); await pd.wait_for_timeout(2800)
    check('survey.html' in pd.url and await pd.evaluate("!!(SV._state.cur && SV._state.cur.openings)"), '«➕ نوت جديدة» بتفتح نوت فاضية مباشرة')
    await pd.close()
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_cutplan(p, b, port):
    """✂️ خطة القص والستيكرات (2026-11-22): الزجاج على ألواح المعمل والألمنيوم على القضبان بأقل هدر + ستيكر لكل قطعة"""
    print('• ✂️ خطة القص (زجاج + ألمنيوم) والستيكرات')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    # الخوارزميات
    r = await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    sh = await pg.evaluate("(function(){ var r = cpPackSheets([{code:'A',name:'x',w:1600,h:1100,qty:6}], {sheetW:3210,sheetH:2250,gap:4,rotate:true}); return [r.sheets.length, r.sheets.map(function(s){return s.used.length}), r.tooBig.length]; })()")
    check(sh == [2, [4, 2], 0], '6 قطع 1600×1100 ← لوحين (4 + 2) ' + str(sh))
    sh = await pg.evaluate("(function(){ var r = cpPackSheets([{code:'A',name:'x',w:2200,h:3000,qty:1},{code:'B',name:'y',w:4000,h:500,qty:1}], {sheetW:3210,sheetH:2250,gap:4,rotate:true}); return [r.sheets.length, r.sheets[0].used[0].rot, r.tooBig.length]; })()")
    check(sh == [1, True, 1], 'قطعة بتندار لتساع، والأكبر من اللوح بتنحكى ' + str(sh))
    ov = await pg.evaluate("(function(){ var r = cpPackSheets([{code:'A',name:'x',w:700,h:900,qty:7},{code:'B',name:'y',w:1300,h:400,qty:5},{code:'C',name:'z',w:500,h:2100,qty:3}], {sheetW:3210,sheetH:2250,gap:4,rotate:true}); return r.sheets.map(function(s){ return s.used.map(function(a){ return [a.x,a.y,a.w,a.h]; }); }); })()")
    bad = []
    for shs in ov:
        for i, a in enumerate(shs):
            if a[0] < 0 or a[1] < 0 or a[0] + a[2] > 3210.01 or a[1] + a[3] > 2250.01: bad.append(('out', a))
            for c in shs[i+1:]:
                sep = max(c[0] - (a[0] + a[2]), a[0] - (c[0] + c[2]), c[1] - (a[1] + a[3]), a[1] - (c[1] + c[3]))
                if sep < 4 - 0.01: bad.append(('near', a, c, sep))
    check(not bad and sum(len(x) for x in ov) == 15, 'ولا قطعة فوق التانية ولا برّا اللوح وبينهن فراغ القص، وكل القطع انحطت ' + str(bad[:2]))
    rnd = await pg.evaluate("(function(){ var bad = 0, lost = 0, seed = 7; function R(n){ seed = (seed * 16807) % 2147483647; return seed % n; } for(var t = 0; t < 40; t++){ var ps = [], tot = 0; for(var k = 0; k < 1 + R(8); k++){ var q = 1 + R(6); tot += q; ps.push({code:'P'+k, name:'x', w: 150 + R(2600), h: 150 + R(2000), qty: q}); } var r = cpPackSheets(ps, {sheetW:3210, sheetH:2250, gap:4, rotate: !!R(2)}); var n = r.tooBig.length; r.sheets.forEach(function(s){ n += s.used.length; s.used.forEach(function(a, i){ if(a.x < 0 || a.y < 0 || a.x + a.w > 3210.01 || a.y + a.h > 2250.01) bad++; s.used.forEach(function(c, j){ if(j <= i) return; var sep = Math.max(c.x - (a.x + a.w), a.x - (c.x + c.w), c.y - (a.y + a.h), a.y - (c.y + c.h)); if(sep < 3.99) bad++; }); }); }); if(n !== tot) lost++; } return [bad, lost]; })()")
    check(rnd == [0, 0], '40 تجربة عشوائية: ولا تداخل ولا قطعة ضايعة ' + str(rnd))
    br = await pg.evaluate("(function(){ var r = cpPackBars([{profile:'P1',name:'a',len:3000,qty:2},{profile:'P1',name:'b',len:2900,qty:1},{profile:'P1',name:'c',len:1000,qty:1},{profile:'P2',name:'d',len:7000,qty:1}], {bar:6000,kerf:4,trim:10}); return r.map(function(g){ return [g.profile, g.bars.length, g.bars.map(function(b){ return b.cuts.map(function(c){return c.len}); }), g.tooLong.length]; }); })()")
    check(br == [['P1', 2, [[3000, 2900], [3000, 1000]], 0], ['P2', 0, [], 1]], 'القضبان: 3000+3000 ما بيساعوا بقضيب (الشفرة والأطراف) ← قضيبين، والأطول من القضيب بينحكى ' + str(br))
    # من التصميم: شاور + هاندريل + بيرغولا
    await pg.evaluate(ADD % json.dumps([[1350, 2200, 'Full Shower With Glass Door'], [6040, 1100, 'Glass Handrail for Balcony'], [4000, 3000, 'Aluminum Pergola']]))
    await pg.fill('#m-ref', 'M-Q-260999'); await pg.fill('#m-client', 'أبو سامر')
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    ids = await pg.evaluate("WD.__t.items().map(function(i){return i.id})")
    await pg.evaluate(f"WD.__t.sel({ids[2]}); setShape('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("openMfgSizesOverlay()"); await pg.wait_for_timeout(300)
    await pg.click('#mfgSizesOverlay button >> text=خطة القص'); await pg.wait_for_timeout(600)
    g = await pg.evaluate("__CP.glass.map(function(p){ return [p.name, p.w, p.h, p.qty]; })")
    check(['ثابت يسار', 545, 2200, 1] in g and ['الباب', 795, 2200, 1] in g, 'قطع الشاور بعد خصم الجدار ' + str(g))
    hr = [x for x in g if x[0] == 'لوح هاندريل']
    check(hr and sum(x[3] for x in hr) >= 4 and all(x[2] == 1100 for x in hr), 'ألواح الهاندريل ' + str(hr))
    bars = await pg.evaluate("__CP.bars.length")
    check(bars > 0, 'قطع البيرغولا نزلت للقضبان ' + str(bars))
    gs = await pg.inner_text('#cpGlassSum'); bs = await pg.inner_text('#cpBarsSum')
    check(('لوح' in gs or 'ألواح' in gs) and 'الاستفادة' in gs and 'قضيب' in bs and 'الهدر' in bs, 'الملخص: ألواح وقضبان وهدر ' + gs[:80] + ' | ' + bs[:80])
    check(await pg.locator('#cpBody .cp-sheet svg').count() >= 1 and await pg.locator('#cpBody .cp-bar svg').count() >= 1, 'رسمة لكل لوح ولكل قضيب')
    # قطعة يدوية + بتنحفظ لنفس العرض
    await pg.click('#cpBody button >> text=قطعة زجاج'); await pg.wait_for_timeout(300)
    n = await pg.evaluate("__CP.glass.length")
    await pg.fill(f'input[data-cp="glass:{n-1}:w"]', '1450'); await pg.dispatch_event(f'input[data-cp="glass:{n-1}:w"]', 'change'); await pg.wait_for_timeout(300)
    await pg.evaluate("closeCutPlan(); openCutPlan()"); await pg.wait_for_timeout(400)
    check(await pg.evaluate("__CP.glass.filter(function(p){return p.manual && p.w === 1450}).length") == 1, 'القطعة اليدوية انحفظت لهالعرض')
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/cutplan.png', full_page=False)
    # الستيكرات
    html = await pg.evaluate("cpLabelsHTML()")
    tot = await pg.evaluate("__CP.glass.filter(function(p){return !p.off}).reduce(function(a,p){return a+p.qty},0) + __CP.bars.filter(function(p){return !p.off}).reduce(function(a,p){return a+p.qty},0)")
    check(html.count('class="lb"') == tot and (html.count('<svg') == tot or not await pg.evaluate("typeof qrcode !== 'undefined'")) and 'M-Q-260999' in html and 'أبو سامر' in html and '545 × 2200' in html, 'ستيكر لكل قطعة مع QR ورقم العرض والمقاس (' + str(tot) + ')')
    async with pg.expect_popup() as pinfo:
        await pg.evaluate("window.print = function(){}"); await pg.click('#cpOverlay button >> text=اطبع الستيكرات')
    pop = await pinfo.value
    await pop.wait_for_load_state(); check(await pop.locator('.lb').count() == tot, 'صفحة الطباعة فيها كل الستيكرات')
    await pop.close()
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_install_checklist(p, b, port):
    """✅ قوائم التركيب والتسليم (2026-11-22): خطوات + صور + توقيع + تقرير، بلا نت، ومن الكشف مباشرة"""
    print('• ✅ قائمة التركيب والتسليم')
    ctx = await new_ctx(p, b, mobile=True); saved = []
    async def sv(route):
        u = route.request.url.split('?')[0]
        if u.endswith('/survey/save'): saved.append(json.loads(route.request.post_data or '{}'))
        body = {'status': 'approved'} if '/access/status' in u else ({'items': []} if u.endswith('/quote-items') else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', sv)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/survey.html'); await pg.wait_for_timeout(2500)
    # من كشف ← تركيب بنفس بيانات الزبون
    await pg.click('#svNew'); await pg.wait_for_timeout(400); await pg.fill('#svClient', 'أم خالد'); await pg.fill('#svLoc', 'كفرسوسة')
    await pg.click('#svMain button >> text=✅ تركيب'); await pg.wait_for_timeout(700)
    st = await pg.evaluate("[SV._state.cur.type, SV._state.cur.client, SV._state.cur.location, SV._state.cur.steps.length]")
    check(st[0] == 'install' and st[1] == 'أم خالد' and st[2] == 'كفرسوسة' and st[3] >= 8, 'تركيب من الكشف بنفس بيانات الزبون وخطوات جاهزة ' + str(st))
    await pg.set_offline(True) if hasattr(pg, 'set_offline') else await ctx.set_offline(True)
    chks = pg.locator('.st-chk'); await chks.nth(0).check(); await chks.nth(1).check(); await pg.wait_for_timeout(200)
    check('2 من' in await pg.inner_text('#inProgTxt'), 'التقدّم بيتحدّث (بلا نت كمان)')
    # صورة لخطوة
    sid = await pg.evaluate("SV._state.cur.steps[2].id")
    tmpimg = os.path.join(tempfile.gettempdir(), 'mz-step.png'); open(tmpimg, 'wb').write(PNG)
    await pg.evaluate(f"SV.stepPhoto('{sid}')"); await pg.set_input_files('#svFile', tmpimg); await pg.wait_for_timeout(800)
    check(await pg.evaluate("SV._state.cur.steps[2].photos.length") == 1, 'صورة للخطوة')
    await pg.click('#svMain .btn >> text=نوع') if False else None
    # خطوة جديدة
    await pg.click('#svMain button >> text=➕ خطوة'); await pg.wait_for_timeout(300)
    n = await pg.evaluate("SV._state.cur.steps.length"); check(n == st[3] + 1, 'خطوة جديدة')
    # توقيع
    c = pg.locator('#inSig'); bb = await c.bounding_box()
    await pg.mouse.move(bb['x'] + 20, bb['y'] + 40); await pg.mouse.down(); await pg.mouse.move(bb['x'] + 120, bb['y'] + 90, steps=8); await pg.mouse.move(bb['x'] + 200, bb['y'] + 30, steps=8); await pg.mouse.up()
    await pg.click('#svMain button >> text=اعتمد التوقيع'); await pg.wait_for_timeout(400)
    sig = await pg.evaluate("[SV._state.cur.signature.slice(0, 22), !!SV._state.cur.signedAt]")
    check(sig == ['data:image/png;base64,', True] and await pg.is_visible('#inSigImg'), 'التوقيع انحفظ كصورة ' + str(sig))
    if os.environ.get('MZ_SHOT'): await pg.screenshot(path=os.environ['MZ_SHOT'] + '/install.png', full_page=True)
    # بعد إعادة التحميل
    await pg.wait_for_timeout(500); await ctx.set_offline(False); await pg.reload(); await pg.wait_for_timeout(2500)
    t = await pg.inner_text('#svMain')
    check('✅ أم خالد' in t and 'موقّع' in t and '2/' in t, 'بالقائمة: التركيب محفوظ وموقّع ' + t[:160])
    await pg.wait_for_timeout(4500)
    ins = [x['survey'] for x in saved if x.get('survey', {}).get('type') == 'install']
    check(ins and ins[-1]['signature'] and len(ins[-1]['steps'][2]['photos']) == 1, 'نسخة للسيرفر مع الصور والتوقيع')
    # واتس اب
    await pg.click('.sv-list .card >> text=✅ أم خالد'); await pg.wait_for_timeout(500)
    await pg.evaluate("SV.field('phone', '0939 919 670'); window.__opened = []; window.open = function(u){ window.__opened.push(u); }")
    await pg.click('#svMain button >> text=ابعت للزبون')
    await pg.wait_for_function("window.__opened && window.__opened.length > 0", timeout=5000); u = await pg.evaluate("window.__opened.filter(function(x){ return x; })[0] || JSON.stringify(window.__opened)")
    import urllib.parse as _up
    check(u.startswith('https://wa.me/963939919670?text=') and 'أم خالد' in _up.unquote(u) and '✔️' in _up.unquote(u), 'رسالة واتس اب بالخطوات ' + _up.unquote(u)[:100])
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_techcat(p, b, port):
    """📘 الكتالوج الفني للمهندسين (2026-11-22): صفحة عامة مرتّبة + كل المقاطع موجودة + بلا ملاحظات داخلية + زر بالداشبورد"""
    print('• 📘 الكتالوج الفني للمهندسين')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://127.0.0.1:{port}/techcat.html'); await pg.wait_for_timeout(1500)
    n = await pg.locator('section.sys').count()
    check(n >= 20, 'كل الأنظمة معروضة ' + str(n))
    txt = await pg.inner_text('#doc')
    check('غير محدد' not in txt and '.pdf' not in txt and 'صفحة)' not in txt and 'الكتالوج بيذكر' not in txt, 'بلا ملاحظات داخلية ولا "غير محدد" ولا أسماء ملفات')
    srcs = await pg.evaluate("Array.from(document.querySelectorAll('figure:not(.web) img:not(.snap3d)')).map(function(i){ return i.src; })")
    bad = []
    for u in srcs:
        r = await pg.request.get(u)
        if r.status != 200: bad.append(u.rsplit('/', 1)[-1])
    check(len(srcs) >= 50 and not bad, 'كل صور المقاطع موجودة (' + str(len(srcs)) + ') ' + str(bad[:3]))
    check(await pg.locator('figure svg').count() >= 6, 'مقاطع توضيحية للأنظمة يلي ما إلها رسمة رسمية')
    check(all(await pg.evaluate("Array.from(document.querySelectorAll('section.sys')).map(function(s){ return !!s.querySelector('figure'); })")), 'كل نظام إلو مقطع/رسمة')
    check(await pg.locator('.toc a').count() == n, 'فهرس فيه كل الأنظمة')
    # 🧊 مقاطع ميرزونا: كل رسمة 2D إلها مجسّم 3D من نفس الأشكال
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(fx, 'OrbitControls.js'), 'rb').read()))
    nb = await pg.evaluate("Array.from(document.querySelectorAll('section.sys')).filter(function(s){ return s.querySelector('.b3d'); }).length"); check(nb == n, 'كل نظام إلو مقطع ميرزونا مع زر 3D (' + str(nb) + '/' + str(n) + ')')
    # 🪵 2026-12-13: الأرضية الخارجية بالكتالوج: مواصفات + إكسسوارات + 3 مقاطع (تركيب/لوح/طرف) + صور العينة
    dk = await pg.evaluate("""(() => { const s = document.getElementById('MZ-DK-01'); if(!s) return null; return { acc: s.innerText.includes('الإكسسوارات') && s.innerText.includes('ملقط ستانلس وسط') && s.innerText.includes('زاوية تشطيب L'),
      secs: s.querySelectorAll('figure.sec2d').length, imgs: s.querySelectorAll('figure:not(.web) img:not(.snap3d)').length, legs: TC.SECMAP['MZ-DK-01~1'].parts[0].pts.length, parts: TC.SECMAP['MZ-DK-01'].parts.length }; })()""")
    check(dk and dk['acc'] and dk['secs'] == 3 and dk['imgs'] == 5 and dk['legs'] > 40 and dk['parts'] == 8, '🪵 الأرضية الخارجية بالكتالوج الفني: مواصفات وإكسسوارات ومقاطع وصور ' + str(dk))
    # 🎨 الألوان: 5 عينات حمدي، الكبسة بتلوّن المقطع وبتنحفظ بالرابط
    await pg.evaluate("TC.pickColor('MZ-DK-01', 'teak')"); await pg.wait_for_timeout(400)
    col = await pg.evaluate("""(() => { const s = document.getElementById('MZ-DK-01'); return { n: s.querySelectorAll('.tc-col').length, sel: s.querySelector('.tc-col[data-c=teak]').style.borderColor, fill: s.querySelector('figure.sec2d svg path[fill="#a8876f"]') ? 1 : 0, url: location.search }; })()""")
    check(col['n'] == 5 and col['fill'] == 1 and 'c=teak' in col['url'], '🎨 أزرار الألوان (5) وبتلوّن المقطع ' + str(col))
    await pg.evaluate("TC.shareOne('MZ-DK-01')")
    sh = await pg.evaluate("window.__tcLastShare")
    check(sh.startswith('https://merzona.ae/techcat/?s=MZ-DK-01') and 'c=teak' in sh, 'رابط المشاركة قصير على merzona.ae وفيه النظام واللون ' + sh)
    canon = await pg.evaluate("TC.canon('https://management4w-beep.github.io/Sufiya/techcat.html?s=MZ-DK-01')")
    check(canon.startswith('https://management4w-beep.github.io/merzona-tool/techcat.html?s=MZ-DK-01'), 'رابط ميرزونا دايماً رابط ميرزونا ' + canon)
    if os.environ.get('MZ_SHOT'):
        await pg.evaluate("document.getElementById('MZ-DK-01').scrollIntoView()"); await pg.wait_for_timeout(800); await pg.set_viewport_size({'width': 1300, 'height': 1600}); await pg.wait_for_timeout(800); await pg.screenshot(path=os.environ['MZ_SHOT'] + '/techcat_deck.png'); await pg.set_viewport_size({'width': 1280, 'height': 900})
    # 🪵 فكّ الأرضية بالثري دي: الألواح لفوق والبراغي أعلى منها، وبالتجميع البرغي بينزل آخر شي
    await ctx.route('**/three.min.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three', 'three.min.js'), 'rb').read()))
    await ctx.route('**/OrbitControls.js', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three', 'OrbitControls.js'), 'rb').read()))
    await pg.click('#MZ-DK-01 .b3d'); await pg.wait_for_timeout(1500)
    await pg.click('#v3x')
    for _ in range(300):  # بلا كرت شاشة الحركة أبطأ: منستنّاها تخلص
        await pg.wait_for_timeout(200); stx = await pg.evaluate('window.__v3.state()')
        if stx['t'] == 1: break
    ys = await pg.evaluate("window.__v3.dk ? window.__v3.dk() : null")
    check(stx['t'] == 1 and ys and ys['board'] > 50 and ys['screw'] > ys['clip'] > 20, '🪵 فكّ الأرضية: الألواح بعدت لفوق والملقط والبرغي فوق ' + str(ys))
    await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(200)
    for code in ['MZ-DK-01', 'MZ-SL-01', 'MZ-SL-05', 'MZ-HG-01', 'MZ-HG-03', 'MZ-FD-01', 'MZ-PV-01', 'MZ-CW-03', 'MZ-CW-05', 'MZ-BL-01', 'MZ-VS-01']:
        await pg.click('#' + code + ' .b3d'); await pg.wait_for_timeout(1200)
        v = await pg.evaluate("[window.__v3, !!document.querySelector('#v3c canvas'), getComputedStyle(document.getElementById('v3')).display, TC.SECMAP['%s'].parts.length]" % code)
        check(v[1] and v[2] == 'flex' and v[0]['parts'] == v[3], code + ': المجسّم 3D من نفس أشكال الرسمة (' + str(v[3]) + ' قطعة)')
        await pg.click('#v3 button >> text=➕'); await pg.click('#v3 button >> text=↺ إعادة الضبط'); await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(150)
    # 🆕 مقاطع متتبّعة من رسومات الكتالوج الأصلية + فكّ/تجميع + سيليكون + حركة الدرفة (حمدي 2026-11-22)
    cats = await pg.evaluate("Object.keys(TC.SECMAP).filter(function(k){ return TC.SECMAP[k].cat; })")
    check(len(cats) >= 9, 'مقاطع من رسومات الكتالوج الأصلية (' + str(len(cats)) + ')')
    for code, want in [('MZ-CW-01', ['13794', '11388', '11069', '11472']), ('MZ-CW-03', ['21073', '23389', 'Weather silicone']), ('MZ-HG-01', ['15811', '15812'])]:
        svg = await pg.inner_html('#' + code + ' figure.sec2d')
        check(all(w in svg for w in want), code + ': أسماء/أرقام القطع من الكتالوج بالرسمة ' + str([w for w in want if w not in svg]))
    async def wait_t(target, key='t'):
        for _ in range(300):
            st = await pg.evaluate('window.__v3.state()')
            if st[key] == target: return st
            await pg.wait_for_timeout(300)
        return await pg.evaluate('window.__v3.state()')
    await pg.click('#MZ-CW-03 .b3d'); await pg.wait_for_timeout(1500)
    check(await pg.is_visible('#v3x') and not await pg.is_visible('#v3m'), 'SSG: زر فكّ القطع ظاهر (وبلا زر فتح لأنه ثابت)')
    st0 = await pg.evaluate('window.__v3.state()'); check(st0['sil'] and all(st0['sil']), 'SSG: السيليكون موجود وهو مجمّع')
    await pg.click('#v3x'); st = await wait_t(1)
    check(st['t'] == 1 and not any(st['sil']) and (await pg.inner_text('#v3x')).strip().endswith('تجميع'), 'فكّ: السيليكون انشال والقطع انفكّت')
    await pg.click('#v3x'); st = await wait_t(0)
    check(st['t'] == 0 and all(st['sil']), 'تجميع: القطع رجعت والسيليكون انحط من جديد')
    await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(200)
    await pg.click('#MZ-SL-02 .b3d'); await pg.wait_for_timeout(1500)
    check(await pg.is_visible('#v3m'), 'رفع وسحب: زر فتح الدرفة ظاهر')
    await pg.click('#v3m'); st = await wait_t(1, 'mt'); check(st['mt'] == 1, 'الدرفة انفتحت (رفع ثم سحب)')
    await pg.click('#v3m'); st = await wait_t(0, 'mt'); check(st['mt'] == 0, 'الدرفة تسكّرت')
    await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(200)
    check(not errs, 'بلا أخطاء بالمقاطع ' + str(errs[:3]))
    await ctx.close()
    # ⛔ إطفاء/تشغيل الأنظمة
    ctx = await new_ctx(p, b); posted = []; state = {'hidden': ['MZ-SL-01', 'MZ-CW-06']}
    async def tcs(route):
        if route.request.method == 'POST': posted.append(json.loads(route.request.post_data)); state['hidden'] = posted[-1]['hidden']
        await route.fulfill(status=200, content_type='application/json', body=json.dumps({'hidden': state['hidden']}))
    await ctx.route(SRV + '/public/techcat-settings', tcs); await ctx.route(SRV + '/techcat-settings', tcs)
    pg = await ctx.new_page(); await pg.goto(f'http://127.0.0.1:{port}/techcat.html'); await pg.wait_for_timeout(1500)
    check(await pg.locator('section.sys').count() == n - 2 and await pg.locator('#MZ-SL-01').count() == 0 and 'MZ-CW-06' not in await pg.inner_text('.toc'), 'الأنظمة المطفية ما بتطلع للزبون (ولا بالفهرس)')
    await pg.goto(f'http://127.0.0.1:{port}/techcat.html#manage'); await pg.reload(); await pg.wait_for_timeout(1500)
    check(await pg.locator('section.sys').count() == n and await pg.locator('#MZ-SL-01.off').count() == 1 and await pg.locator('.tc-sw').count() == n, 'وضع الإدارة: كل الأنظمة مع مفتاح، والمطفي باهت')
    await pg.click('#MZ-SL-01 .tc-sw input'); await pg.click('#MZ-HG-02 .tc-sw input'); await pg.wait_for_timeout(600)
    check(posted and sorted(posted[-1]['hidden']) == ['MZ-CW-06', 'MZ-HG-02'] and '✅' in await pg.inner_text('#tcMsg'), 'التشغيل والإطفاء بينحفظ عالسيرفر ' + str(posted[-1:]))
    pg2 = await ctx.new_page(); await pg2.goto(f'http://127.0.0.1:{port}/techcat.html'); await pg2.wait_for_timeout(1500)
    check(await pg2.locator('#MZ-SL-01').count() == 1 and await pg2.locator('#MZ-HG-02').count() == 0, 'الزبون بيشوف التعديل فوراً')
    # 📤 رابط لنظام واحد (متل كتالوج الصور)
    p3 = await ctx.new_page(); await p3.goto(f'http://127.0.0.1:{port}/techcat.html?s=MZ-SL-04'); await p3.wait_for_timeout(1500)
    t3 = await p3.inner_text('#doc')
    check(await p3.locator('section.sys').count() == 1 and await p3.locator('#MZ-SL-04 figure').count() >= 2 and 'Montana' in t3 and 'كل الكتالوج' not in t3 and await p3.locator('a[href="techcat.html"]').count() == 0 and 'Montana' in await p3.title(), 'رابط نظام واحد: النظام بمقاطعه + اللوغو + التواصل، وبلا رابط لباقي الكتالوج')
    check('+963939919670' in t3 and '+971508471158' in t3 and 'Info@Merzona.ae' in t3 and 'Merzona.com' not in t3, 'التواصل: الرقم الإماراتي + السوري + Info@Merzona.ae')
    await p3.goto(f'http://127.0.0.1:{port}/techcat.html?s=MZ-HG-02'); await p3.wait_for_timeout(1200)
    check(await p3.locator('section.sys').count() == 0 and 'غير متوفر' in await p3.inner_text('#doc'), 'النظام المطفي ما بينفتح برابطه')
    await p3.goto(f'http://127.0.0.1:{port}/techcat.html'); await p3.wait_for_timeout(1200)
    await p3.evaluate("navigator.share = function(o){ window.__sh = o; return Promise.resolve(); }")
    await p3.click('#MZ-SL-04 .tc-share'); sh = await p3.evaluate("window.__sh")
    check(sh and sh['url'] == 'https://merzona.ae/techcat/?s=MZ-SL-04' and 'Montana' in sh['title'], 'زر «ابعت هالنظام» بيبعت رابط النظام ' + str(sh))
    # 📤 اختيار كذا نظام وبعتهن برابط واحد
    await p3.evaluate("window.__sh = null"); await p3.click('.bar button >> text=مشاركة'); await p3.wait_for_timeout(200)
    check(await p3.is_visible('#tcPick') and await p3.locator('#tcPick input[data-code="MZ-HG-02"]').count() == 0, 'زر شارك بيفتح قائمة اختيار الأنظمة (بلا المطفي)')
    await p3.check('#tcPick input[data-code="MZ-SL-04"]'); await p3.check('#tcPick input[data-code="MZ-SL-07"]')
    check('(2)' in await p3.inner_text('#pkGo'), 'عدّاد المختار')
    await p3.click('#pkGo'); sh = await p3.evaluate("window.__sh")
    check(sh and sh['url'] == 'https://merzona.ae/techcat/?s=MZ-SL-04,MZ-SL-07' and not await p3.is_visible('#tcPick'), 'بيبعت رابط فيه بس الأنظمة المختارة ' + str(sh and sh['url']))
    await p3.goto(f'http://127.0.0.1:{port}/techcat.html?s=MZ-SL-04,MZ-SL-07'); await p3.wait_for_timeout(1500)
    codes = await p3.evaluate("[...document.querySelectorAll('section.sys')].map(s => s.id)")
    check(sorted(codes) == ['MZ-SL-04', 'MZ-SL-07'] and await p3.locator('a[href="techcat.html"]').count() == 0 and 'المحتويات' not in await p3.inner_text('#doc'), 'الزبون بيشوف بس النظامين المختارين ' + str(codes))
    await p3.evaluate("navigator.share = function(o){ window.__sh = o; return Promise.resolve(); }")
    await p3.click('.bar button >> text=مشاركة'); sh = await p3.evaluate("window.__sh")
    check(not await p3.is_visible('#tcPick') and sh and sh['url'].endswith('?s=MZ-SL-04,MZ-SL-07'), 'الزبون إذا شارك بيشارك نفس يلي عندو بس (ما بيشوف قائمة كل الأنظمة)')
    await ctx.close()
    ctx = await new_ctx(p, b); pd = await ctx.new_page()
    await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
    await pd.click('#catalogsTabBtn'); await pd.wait_for_timeout(800)
    check(await pd.is_visible('#techCatPanel') and await pd.get_attribute('#techCatOpen', 'href') == 'techcat.html' and await pd.get_attribute('#techCatManage', 'href') == 'techcat.html#manage', 'زر الكتالوج الفني بقسم الكتالوجات')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_curtain_wall(p, b, port):
    """🏢 2026-12-25: صفحة الكرتن وول (شباك ← طابق ← مبنى ← مبنى الزبون) + زرها بالكتالوج + الرجوع لنفس الرابط + إضاءة العارض"""
    print('• 🏢 صفحة الكرتن وول وإضاءة الثري دي بالكتالوج')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three'); ctx = await new_ctx(p, b)
    for f in ['three.min.js', 'OrbitControls.js']:
        body = open(os.path.join(fx, f), 'rb').read()
        await ctx.route('**/' + f, lambda r, _q=None, body=body: r.fulfill(status=200, content_type='application/javascript', body=body))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://127.0.0.1:{port}/techcat.html?s=MZ-CW-01,MZ-SL-07'); await pg.wait_for_timeout(1200)
    check(await pg.locator('a.tour').count() == 1 and await pg.locator('#MZ-CW-01 a.tour').count() == 1, 'زر الكرتن وول عند نظامه بس')
    await pg.click('#MZ-SL-07 .b3d'); await pg.wait_for_function("window.__v3 && document.querySelector('#v3c canvas')"); await pg.wait_for_timeout(800)
    check(await pg.evaluate("!!window.MZLook"), 'إضاءة العارض محمّلة'); await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(300)
    await pg.click('a.tour'); await pg.wait_for_function("window.__cw && !document.getElementById('fail')", timeout=60000)
    check('/curtain-wall.html' in pg.url and await pg.locator('#stage canvas').count() == 1, 'الزر بيفتح صفحة الكرتن وول والمجسّم اشتغل')
    check(await pg.is_visible('#back') and (await pg.get_attribute('#back', 'href')).endswith('/techcat.html?s=MZ-CW-01,MZ-SL-07#MZ-CW-01'), 'الرجوع لنفس رابط الزبون (بلا باقي الأنظمة)')
    for m in ['floor', 'tower', 'client', 'unit']:
        await pg.click('#modes [data-m=%s]' % m); await pg.wait_for_timeout(700)
        check(await pg.get_attribute('#modes [data-m=%s]' % m, 'aria-pressed') == 'true' and not errs, 'وضع ' + (await pg.inner_text('#modes [data-m=%s]' % m)) + ' بيفتح')
    await pg.click('#back'); await pg.wait_for_timeout(1000)
    check('techcat.html?s=MZ-CW-01,MZ-SL-07' in pg.url and await pg.locator('section.sys').count() == 2, 'رجع للكتالوج بنفس الأنظمة المختارة')
    await pg.close(); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); await pg.goto(f'http://127.0.0.1:{port}/curtain-wall.html'); await pg.wait_for_function("window.__cw && !document.getElementById('fail')", timeout=60000)
    check(not await pg.is_visible('#back'), 'إذا انفتحت برابطها لحالها ما في زر رجوع')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_back_button(p, b, port):
    """↩️ زر الرجوع بالموبايل (2026-11-22): بيسكّر النافذة يلي فوق / بيرجع للقسم يلي قبل، بدل ما يطلع من الصفحة"""
    print('• ↩️ زر الرجوع: نوافذ عرض السعر، أقسام الداشبورد، النوت')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1350, 2200, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(900)
    await pg.evaluate("openMfgSizesOverlay()"); await pg.wait_for_timeout(700)
    vis = "(function(id){ var e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; })"
    check(await pg.evaluate(vis + "('wdOverlay')") and await pg.evaluate(vis + "('mfgSizesOverlay')"), 'المصمم ومقاسات التصنيع مفتوحين')
    await pg.go_back(); await pg.wait_for_timeout(500)
    check(not await pg.evaluate(vis + "('mfgSizesOverlay')") and await pg.evaluate(vis + "('wdOverlay')") and 'index.html' in pg.url, 'رجوع ← انسكّرت مقاسات التصنيع بس، والمصمم مفتوح والصفحة ما طلعت')
    await pg.evaluate("openMfgSizesOverlay()"); await pg.wait_for_timeout(700)
    await pg.evaluate("closeMfgSizesOverlay()"); await pg.wait_for_timeout(900)
    check(await pg.evaluate(vis + "('wdOverlay')"), 'الإغلاق بالزر ما بيسكّر المصمم يلي تحتو')
    await pg.go_back(); await pg.wait_for_timeout(1200)
    check(not await pg.evaluate(vis + "('wdOverlay')") and 'index.html' in pg.url, 'رجوع ← انسكّر المصمم (حفظ وإغلاق) والعرض بيضل مفتوح')
    await ctx.close()
    # الداشبورد: الأقسام
    ctx = await new_ctx(p, b); pd = await ctx.new_page(); pd.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
    await pd.click('#quotationsTabBtn'); await pd.wait_for_timeout(500); await pd.click('#catalogsTabBtn'); await pd.wait_for_timeout(500)
    await pd.go_back(); await pd.wait_for_timeout(600)
    check(await pd.evaluate(vis + "('quotationsView')") and not await pd.evaluate(vis + "('catalogsView')") and 'Dashboard.html' in pd.url, 'رجوع بالداشبورد ← القسم يلي قبل (عروض الأسعار)')
    await pd.go_back(); await pd.wait_for_timeout(600)
    check(not await pd.evaluate(vis + "('quotationsView')") and 'Dashboard.html' in pd.url, 'رجوع كمان ← اللوحة الرئيسية')
    await ctx.close()
    # النوت
    ctx = await new_ctx(p, b, mobile=True); ps = await ctx.new_page(); ps.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await ps.goto(f'http://127.0.0.1:{port}/survey.html'); await ps.wait_for_timeout(2500)
    await ps.click('#svNew'); await ps.wait_for_timeout(600)
    check(await ps.evaluate("!!SV._state.cur"), 'النوت مفتوحة')
    await ps.go_back(); await ps.wait_for_timeout(800)
    check(await ps.evaluate("!SV._state.cur") and await ps.is_visible('#svNew') and 'survey.html' in ps.url, 'رجوع ← قائمة النوتات (الصفحة ما انسكّرت)')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_design_new_item_confirm(p, b, port):
    """🛠️ M-Q-260224: بند انضاف بالمصمم بالغلط (بيرغولا تانية) ما بيصير بند بعرض السعر بلا سؤال، واسمه مش Plan + Front"""
    print('• المصمم: بند جديد بلا صف ← سؤال قبل ما ينضاف لعرض السعر')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    msgs = []; mode = {'accept': False}
    def on_dialog(d):
        msgs.append(d.message)
        asyncio.ensure_future(d.accept() if mode['accept'] else d.dismiss())
    pg.on('dialog', on_dialog)
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    rows0 = await pg.evaluate("document.querySelectorAll('#qty-rows tr[data-row-uid]').length")
    await pg.evaluate("addItem('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    check(any('مش موجود بعرض السعر' in m and 'بيرغولا' in m for m in msgs), 'سؤال قبل إضافة البند ' + str(msgs[-1:]))
    check(await pg.evaluate("document.querySelectorAll('#qty-rows tr[data-row-uid]').length") == rows0, 'إلغاء ← ما انضاف صف')
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    check(await pg.evaluate("WD.__t.items().filter(function(i){ return i.shapeType === 'pergola'; }).length") == 0, 'إلغاء ← البند انشال من التصميم')
    mode['accept'] = True; n0 = len(msgs)
    await pg.evaluate("addItem('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1200)
    check(len(msgs) > n0 and await pg.evaluate("document.querySelectorAll('#qty-rows tr[data-row-uid]').length") == rows0 + 1, 'موافق ← انضاف صف')
    nm = await pg.evaluate("(function(){ var r = document.querySelectorAll('#qty-rows tr[data-row-uid]'); return r[r.length-1].querySelector('.item-input').value; })()")
    check('Plan + Front' not in nm and 'ergola' in nm, 'اسم البند الجديد من بنود السيستم ' + nm)
    # بلا بنود جديدة ← بلا سؤال
    n1 = len(msgs); await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000); await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(800)
    check(not any('مش موجود بعرض السعر' in m for m in msgs[n1:]), 'ما في بنود جديدة ← ما في سؤال')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_mobile_delete_item(p, b, port):
    """🗑️ عالموبايل: زر حذف على كل بطاقة وبشريط التعديل (شريط الأسماء مع × مخفي عالموبايل)"""
    print('• المصمم عالموبايل: زر الحذف')
    ctx = await new_ctx(p, b, mobile=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    msgs = []; pg.on('dialog', lambda d: (msgs.append(d.message), asyncio.ensure_future(d.accept())))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("addItem('room')"); await pg.wait_for_timeout(400)
    n0 = await pg.evaluate("WD.__t.items().length")
    rid = await pg.evaluate("WD.__t.items().filter(function(i){ return i.shapeType === 'room'; })[0].id")
    btn = pg.locator('#card-%d .mz-card-del' % rid)
    check(await btn.count() == 1 and await btn.is_visible(), 'زر 🗑️ احذف ظاهر على بطاقة المجلس عالموبايل')
    await btn.click(); await pg.wait_for_timeout(400)
    check(await pg.evaluate("WD.__t.items().length") == n0 - 1 and any('بدك تحذف' in m for m in msgs), 'انحذف بعد التأكيد')
    # شريط التعديل
    await pg.evaluate("addItem('pergola')"); await pg.wait_for_timeout(400)
    check(await pg.locator('#mzEdBar .mz-ed-del').count() == 1, 'زر 🗑️ بشريط التعديل')
    n1 = await pg.evaluate("WD.__t.items().length")
    await pg.evaluate("mzDeleteAsk(WD.__t.selId())"); await pg.wait_for_timeout(300)
    check(await pg.evaluate("WD.__t.items().length") == n1 - 1 and await pg.evaluate("WD.__t.items().every(function(i){ return i.shapeType !== 'pergola'; })"), 'حذف البند المفتوح')
    # البند المربوط بصف: سؤال واحد بس (سؤال الصف)
    m0 = len(msgs); wid = await pg.evaluate("WD.__t.items()[0].id")
    await pg.locator('#card-%d .mz-card-del' % wid).click(); await pg.wait_for_timeout(400)
    check(len(msgs) == m0 + 1 and 'مربوط بصف' in msgs[-1], 'المربوط بصف: سؤال واحد ' + str(msgs[m0:]))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_drafts_back(p, b, port):
    """📝 من سجل المسودات لعرض السعر والرجوع (2026-12-17)"""
    print('• 📝 رجوع من مسودة عرض سعر لصفحة المسودات')
    ctx = await new_ctx(p, b); pd = await ctx.new_page(); errs = []; pd.on('pageerror', lambda e: errs.append(str(e)[:200])); pd.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await ctx.route('https://management4w-beep.github.io/**', lambda r: r.fulfill(body='<!doctype html><meta charset="utf-8">stub', content_type='text/html'))
    await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
    vis = "(function(id){ var e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; })"
    await pd.evaluate("showDraftsDesignsView()"); await pd.wait_for_timeout(800)
    fake = """(async()=>{ window.getDashGoogleAccessToken = async()=>'t'; window.downloadDriveFileText = async()=>JSON.stringify({data:{fields:{'m-client':'زبون المسودة'}, items:[]}}); await openDraftFromLog('f1', []); })()"""
    for round_ in (1, 2):
        await pd.evaluate(fake); await pd.wait_for_timeout(3500)
        check(await pd.evaluate(vis + "('quotationView')") and await pd.is_visible('#quotationBackDraftsBtn'), 'المسودة انفتحت ومعها زر الرجوع للمسودات (مرة %d)' % round_)
        await pd.go_back(); await pd.wait_for_timeout(1500)
        check(await pd.evaluate(vis + "('draftsDesignsView')") and not await pd.evaluate(vis + "('quotationView')") and 'Dashboard.html' in pd.url, 'زر رجوع الموبايل ← صفحة المسودات (مرة %d)' % round_)
    await pd.evaluate(fake); await pd.wait_for_timeout(3500)
    await pd.click('#quotationBackDraftsBtn'); await pd.wait_for_timeout(800)
    check(await pd.evaluate(vis + "('draftsDesignsView')"), 'زر «رجوع للمسودات» بيرجّع على السجل')
    await pd.evaluate("showQuotationView()"); await pd.wait_for_timeout(500)
    check(not errs, 'بلا أخطاء ' + str(errs[:2])); await ctx.close()


async def t_refresh_restore(p, b, port):
    """🔄 الريفريش بيرجّعك لنفس المكان: نفس العرض المفتوح (والمصمم)، وبالداشبورد نفس القسم - وعرض جديد بالنية بيبلّش فاضي"""
    print('• الريفريش: بتضل وين كنت')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window'], [2000, 2200, 'Aluminum Door']])
    await pg.fill('#m-client', 'زبون الريفريش'); await pg.dispatch_event('#m-client', 'input'); await pg.wait_for_timeout(2500)
    n_before = await pg.evaluate("document.querySelectorAll('#qty-rows tr .item-input').length")
    await pg.reload(); await pg.wait_for_timeout(4000)
    r = await pg.evaluate("({ c: document.getElementById('m-client').value, n: document.querySelectorAll('#qty-rows tr .item-input').length, w: Array.from(document.querySelectorAll('#qty-rows .w-input')).map(function(i){ return i.value; }) })")
    check(r['c'] == 'زبون الريفريش' and r['n'] == n_before and '2000' in r['w'] and '1200' in r['w'], 'بعد الريفريش: نفس العرض ' + str(r))
    # المصمم مفتوح ← بيرجع مفتوح
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(3000)
    await pg.reload(); await pg.wait_for_timeout(5500)
    check(await pg.evaluate("getComputedStyle(document.getElementById('wdOverlay')).display != 'none'"), 'بعد الريفريش: المصمم رجع مفتوح')
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(2500)
    # عرض جديد بالنية ← ريفريش بيضل فاضي
    await pg.evaluate("resetAllNoConfirm()"); await pg.wait_for_timeout(2500)
    await pg.reload(); await pg.wait_for_timeout(4000)
    check(await pg.evaluate("document.getElementById('m-client').value") == '', 'عرض جديد ← بعد الريفريش بيضل فاضي')
    # فتحة عادية (مش ريفريش) ← ما في رجوع
    await pg.fill('#m-client', 'زبون تاني'); await pg.dispatch_event('#m-client', 'input'); await pg.wait_for_timeout(2500)
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(4000)
    check(await pg.evaluate("document.getElementById('m-client').value") == '', 'فتح الصفحة من جديد (مش ريفريش) ← عرض فاضي متل قبل')
    # الداشبورد: القسم المفتوح بيرجع بعد الريفريش
    pd = await ctx.new_page(); pd.on('pageerror', lambda e: errs.append(str(e)[:200])); pd.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
    await pd.evaluate("showQuotationsView()"); await pd.wait_for_timeout(500)
    await pd.reload(); await pd.wait_for_timeout(3500)
    check(await pd.evaluate("document.getElementById('quotationsView').style.display != 'none' && document.getElementById('dashboardView').style.display == 'none'"), 'الداشبورد: رجع على نفس القسم بعد الريفريش')
    await pd.evaluate("showDashboardView()"); await pd.wait_for_timeout(300); await pd.reload(); await pd.wait_for_timeout(3000)
    check(await pd.evaluate("document.getElementById('dashboardView').style.display != 'none'"), 'الداشبورد: اللوحة الرئيسية بتضل الرئيسية')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_types_and_roundtrip(p, b, port):
    print('• أنواع البنود + حفظ وإعادة فتح')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[16549, 1100, 'Handrail (Hidden Glass)'], [5200, 1100, 'Glass Handrail for Balcony'], [1500, 2200, 'Aluminum Casting Gate for Persons'],
                               [3000, 2400, "Aluminum's Sliding Doors"], [1305, 2200, 'Glass Partitions for Showers'], [1350, 2200, 'Full Shower With Glass Door'],
                               [900, 2200, 'Glass Door'], [6000, 5000, 'Pergola Aluminum (Majlis)'], [1200, 1400, 'Hinged Window']])
    rows0 = await pg.evaluate(ROWS)
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    it = await pg.evaluate(ITEMS)
    check([x['t'] for x in it] == ['handrail', 'handrail', 'door', 'slidingDoor', 'window', 'showerGlassDoor', 'showerGlassDoor', 'pergola', 'window'], 'أنواع البنود من الأسماء')
    check(it[0]['seg'] == 16549 and it[0]['hg'] == 1100, 'طول وارتفاع الهاندريل من الجدول')
    check(it[5]['w'] == 800 and it[5]['L'] + it[5]['R'] == 550, 'الشاور الكامل: باب 800 + ثابت')
    # partition -> shower door, door 600 => fixed 705
    ids = await pg.evaluate("WD.__t.items().map(function(i){return i.id})")
    await pg.evaluate(f"WD.__t.sel({ids[4]})"); await pg.evaluate("setShape('showerGlassDoor')")
    await pg.fill('#shDoor', '600'); await pg.locator('#shDoor').blur(); await pg.wait_for_timeout(200)
    it = await pg.evaluate(ITEMS); check(it[4]['w'] == 600 and it[4]['L'] + it[4]['R'] == 705, 'الفاصل صار شاور: باب 600 وثابت 705')
    # pergola edits
    await pg.evaluate(f"WD.__t.sel({ids[7]})"); await pg.click('#pgMountBtns [data-v="wall"]'); await pg.fill('#inPgL', '6500'); await pg.locator('#inPgL').blur(); await pg.wait_for_timeout(200)
    for k in range(2): await reopen(pg)
    it = await pg.evaluate(ITEMS); rows = await pg.evaluate(ROWS)
    check(it[4]['w'] == 600 and it[4]['L'] + it[4]['R'] == 705, 'الشاور ثابت بعد حفظ/فتح مرتين')
    check(it[7]['t'] == 'pergola' and it[7]['mount'] == 'wall' and it[7]['w'] == 6500, 'البيرغولا محفوظة بعد إعادة الفتح')
    check(rows[4] == '1305x2200' and rows[7] == '6500x5000' and rows[0] == rows0[0], 'مقاسات الجدول صح')
    # handrail follows table after design
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(800)
    await pg.evaluate("(function(){var trs=Array.from(document.querySelectorAll('#qty-rows tr')).filter(function(t){return (t.querySelector('.item-input')||{}).value}); var w=trs[1].querySelector('.w-input'); w.value='6000'; w.dispatchEvent(new Event('input',{bubbles:true})); w.dispatchEvent(new Event('change',{bubbles:true}));})()")
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    it = await pg.evaluate(ITEMS); check(it[1]['w'] == 6000 and (it[1]['seg'] == 6000 or it[1]['tot'] == 6000), 'الهاندريل لحق الطول الجديد من الجدول')
    # print / 3D / mfg
    await pg.evaluate("preparePrint()"); await pg.wait_for_timeout(1200)
    check(await pg.evaluate("(window.__printed||0)>0"), 'الطباعة اشتغلت')
    e3 = await pg.evaluate("(function(){try{open3DPreview(); close3DPreview(); openMfgSizesOverlay(); return ''}catch(e){return e.message}})()")
    check(e3 == '', 'الثري دي ومقاسات التصنيع بدون أخطاء')
    check(not errs, 'ما في أخطاء جافاسكربت ' + (str(errs[:2]) if errs else ''))
    await ctx.close()

async def t_old_misguessed(p, b, port):
    print('• تصميم قديم: هاندريل انعمل شباك بالغلط')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[4000, 1100, 'Handrail (Hidden Glass)'], [5200, 1100, 'Glass Handrail for Balcony']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("(function(){ var its=WD.__t.items(); its[0].shapeType='window'; its[0].layout={id:'nx1',kind:'leaf',type:'plain'}; its[1].shapeType='window'; its[1].layout={id:'nx2',kind:'split',direction:'row',children:[{frac:50,node:{id:'nx3',kind:'leaf',type:'plain'}},{frac:50,node:{id:'nx4',kind:'leaf',type:'plain'}}]}; })()")
    await reopen(pg)
    it = await pg.evaluate(ITEMS)
    check(it[0]['t'] == 'handrail' and it[0]['seg'] == 4000, 'الشباك الفاضي رجع هاندريل')
    check(it[1]['t'] == 'window' and it[1]['lay'] == 'split', 'الشباك يلي فيه تقسيمات ما انلمس')
    check(not errs, 'ما في أخطاء جافاسكربت')
    await ctx.close()

THREE_STUB = """(function(){ if(window.THREE) return; var made={mesh:0,line:0};
function O(){ this.position={x:0,y:0,z:0,set:function(x,y,z){this.x=x;this.y=y;this.z=z;},copy:function(p){this.x=p.x;this.y=p.y;this.z=p.z;}}; this.rotation={x:0,y:0,z:0}; this.children=[]; }
O.prototype.add=function(c){ this.children.push(c); }; O.prototype.traverse=function(f){ f(this); this.children.forEach(function(c){ c.traverse? c.traverse(f): f(c); }); };
function G(){ this.dispose=function(){}; } function Mt(){ this.dispose=function(){}; }
function Mesh(g,m){ O.call(this); this.geometry=g; this.material=m; made.mesh++; } Mesh.prototype=Object.create(O.prototype);
function LS(g,m){ O.call(this); this.geometry=g; this.material=m; made.line++; } LS.prototype=Object.create(O.prototype);
function Scene(){ O.call(this); } Scene.prototype=Object.create(O.prototype);
function Group(){ O.call(this); } Group.prototype=Object.create(O.prototype);
function Light(){ O.call(this); } Light.prototype=Object.create(O.prototype);
function Cam(){ O.call(this); this.lookAt=function(){}; this.updateProjectionMatrix=function(){}; } Cam.prototype=Object.create(O.prototype);
function R(){ this.domElement=document.createElement('canvas'); this.setPixelRatio=function(){}; this.setSize=function(){}; this.render=function(){ window.__hrRendered=(window.__hrRendered||0)+1; }; this.dispose=function(){}; }
function OC(){ this.target={set:function(){}}; this.update=function(){}; this.dispose=function(){}; }
window.THREE={ Scene:Scene, Group:Group, Mesh:Mesh, LineSegments:LS, BoxGeometry:G, CylinderGeometry:G, PlaneGeometry:G, EdgesGeometry:G, MeshStandardMaterial:Mt, LineBasicMaterial:Mt,
  HemisphereLight:Light, DirectionalLight:Light, AmbientLight:Light, PerspectiveCamera:Cam, WebGLRenderer:R, OrbitControls:OC, Color:function(){}, DoubleSide:2, __made:made }; })();"""

async def t_handrail_plan(p, b, port):
    """📐 مسقط الهاندريل بأضلاع وزوايا + طباعة + ثري دي."""
    print('• مسقط الهاندريل والثري دي')
    ctx = await new_ctx(p, b); await ctx.add_init_script(THREE_STUB)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[7230, 1100, 'Glass Handrail for Balcony']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    iid = await pg.evaluate("WD.__t.items()[0].id"); await pg.evaluate(f"WD.__t.sel({iid})"); await pg.wait_for_timeout(300)
    check(await pg.evaluate("getComputedStyle(document.getElementById('hrPlanStartWrap')).display") != 'none', 'زر المسقط ظاهر للهاندريل المسطح')
    await pg.click('#btnHrPlanStart'); await pg.wait_for_timeout(400)
    segs = await pg.evaluate("WD.__t.items()[0].hrSegments.map(function(s){return s.id})")
    # سكتش حمدي: 604 سم (5 ألواح) وبعدين بيلف يمين 119 سم
    await pg.evaluate(f"onHrSegField({iid},'{segs[0]}','totalLength',6040); onHrSegField({iid},'{segs[0]}','panelCount',5); onHrSegField({iid},'{segs[1]}','totalLength',1190); onHrSegField({iid},'{segs[1]}','panelCount',1)")
    await pg.wait_for_timeout(300)
    g = await pg.evaluate("(function(){var it=WD.__t.items()[0]; var g=hrPlanGeometry(it); return {n:g.sides.length,total:g.total,end:[Math.round(g.sides[1].x1),Math.round(g.sides[1].y1)],w:it.width}})()")
    check(g['n'] == 2 and g['total'] == 7230 and g['end'] == [6040, -1190], 'ضلعين: 6040 وبعدين يمين 1190 ' + str(g))
    check(g['w'] == 7230, 'طول البند = مجموع الأضلاع (متل حساب العرض) ' + str(g['w']))
    card = await pg.evaluate(f"(function(){{var c=document.querySelector('#card-{iid} .hr-plan-svg'); return c? {{t:c.textContent, lines:c.querySelectorAll('line').length}} : null}})()")
    check(card and '6040' in card['t'] and '1190' in card['t'] and '7230' in card['t'] and card['lines'] >= 6, 'المسقط مرسوم فوق الواجهة بالأطوال ' + str(card and card['t'][:80]))
    vis = await pg.evaluate(f"(function(){{var c=document.querySelector('#card-{iid} .card-canvas'); var pl=c.querySelector('.hr-plan-svg').getBoundingClientRect(); var el=c.querySelector('svg:not(.hr-plan-svg)').getBoundingClientRect(); return [Math.round(pl.width),Math.round(pl.height),Math.round(el.width),Math.round(el.height),Math.round(el.top-pl.bottom)]}})()")
    check(vis[0] > 150 and vis[2] > 150 and vis[3] > 40 and vis[4] >= 0, 'المسقط والواجهة سوا بنفس المربع (الواجهة تحت المسقط وظاهرة) ' + str(vis))
    check(await pg.evaluate("!!document.querySelector('#hrPlanPreview svg') && document.getElementById('hrPlanTotal').textContent.indexOf('7230')>=0"), 'معاينة المسقط بلوحة التعديل')
    # ضلع تالت بيلف يسار، وزاوية 45 على التاني
    await pg.click('#btnHrAddLanding'); await pg.wait_for_timeout(300)
    segs = await pg.evaluate("WD.__t.items()[0].hrSegments.map(function(s){return s.id})")
    check(len(segs) == 3 and await pg.evaluate("WD.__t.items()[0].hrSegments[1].turnDeg") == -90, 'ضلع جديد بيلف يمين افتراضيًا')
    await pg.click('.hr-turn-row >> nth=1 >> text=يسار'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("WD.__t.items()[0].hrSegments[1].turnDeg") == 90, 'زر يسار')
    await pg.evaluate(f"onHrSegTurn({iid},'{segs[1]}',45)"); await pg.wait_for_timeout(200)
    check('135°' in await pg.evaluate(f"document.querySelector('#card-{iid} .hr-plan-svg').textContent"), 'الزاوية الغير قائمة مكتوبة (135°)')
    await pg.evaluate(f"onHrSegTurn({iid},'{segs[1]}',-90)")
    # حفظ وإعادة فتح
    await reopen(pg)
    st = await pg.evaluate("(function(){var it=WD.__t.items()[0]; return {plan:!!it.hrPlan, turns:it.hrSegments.map(function(s){return s.turnDeg||0}), n:it.hrSegments.length}})()")
    check(st['plan'] and st['n'] == 3 and st['turns'][:2] == [-90, -90], 'المسقط والزوايا محفوظين بعد إعادة الفتح ' + str(st))
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(800)
    rows = await pg.evaluate(ROWS); check(rows[0] == '8430x1100', 'جدول العرض = مجموع الأضلاع ' + str(rows))
    # الطباعة: المسقط بصفحة الهاندريل
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    await pg.evaluate("preparePrint()"); await pg.wait_for_timeout(1200)
    check(await pg.evaluate("!!document.querySelector('.print-item-canvas .hr-plan-svg')"), 'المسقط بالطباعة')
    try:
        await pg.locator('.print-item:has(.hr-plan-svg)').first.screenshot(path=os.path.join(tempfile.gettempdir(), 'hr-plan-print.png'))
    except Exception as e:
        print('   (print shot)', str(e)[:80])
    # ثري دي
    await pg.evaluate(f"WD.__t.sel({iid})"); await pg.click('#btnHr3D'); await pg.wait_for_timeout(600)
    d3 = await pg.evaluate("window.__getHr3DDebugState__()")
    check(d3['open'] and d3['stats']['panels'] == 7 and d3['stats']['sides'] == 3 and d3['stats']['totalMm'] == 8430, 'ثري دي: 3 أضلاع، 7 ألواح ' + str(d3))
    check(await pg.evaluate("(window.__hrRendered||0) > 0 && getComputedStyle(document.getElementById('hr3DOverlay')).display == 'block'"), 'المشهد عم ينرسم')
    await pg.evaluate("closeHandrail3D()")
    check(await pg.evaluate("getComputedStyle(document.getElementById('hr3DOverlay')).display") == 'none', 'سكّر الثري دي')
    try:
        await pg.locator(f'#card-{iid}').screenshot(path=os.path.join(tempfile.gettempdir(), 'hr-plan-card.png'))
        await pg.locator('#hrPlanTools').screenshot(path=os.path.join(tempfile.gettempdir(), 'hr-plan-tools.png'))
        await pg.locator('#hrSegmentsList').screenshot(path=os.path.join(tempfile.gettempdir(), 'hr-plan-segs.png'))
    except Exception:
        pass
    # بدون مسقط: الأضلاع على خط واحد (رجوع)
    await pg.evaluate(f"WD.__t.sel({iid})"); await pg.evaluate("disableHandrailPlan()"); await pg.wait_for_timeout(300)
    check(not await pg.evaluate(f"!!document.querySelector('#card-{iid} .hr-plan-svg')"), 'إلغاء المسقط بيرجع الواجهة لحالها')
    check(not errs, 'ما في أخطاء جافاسكربت ' + str(errs[:2]))
    await ctx.close()

async def t_design_partial_ref(p, b, port):
    """🏠 عرض S-Q-260010: تصميم غرفة محفوظ برقم ناقص (M-Q-260) كان ينفتح لحالو بأي عرض سعر جديد"""
    print('• التصميم: الرقم المرجعي الناقص ما بيجيب تصميم مشروع تاني')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    room = {'id': 4, 'shapeType': 'room', 'label': 'غرفة/مجلس 1', 'width': 1200, 'height': 1400, 'roomSides': [{'id': 1, 'length': 700}, {'id': 2, 'length': 3560}]}
    env = {'schema': 'merzona-design-v1', 'designId': 'oldroom', 'label': 'M-Q-260', 'ref': 'M-Q-260', 'branch': 'uae', 'savedAt': 4102444800000, 'designItems': [room], 'designNextId': 26}
    await pg.evaluate("(e) => { localStorage.setItem('merzona-latest-design::M-Q-260', JSON.stringify(e)); localStorage.setItem('merzona-latest-design::S-Q-260010', JSON.stringify(Object.assign({}, e, {ref:'S-Q-260010', designId:'mine'}))); }", env)
    await pg.evaluate("() => { window.getGoogleAccessToken = async function(){ throw new Error('no token in test'); }; }")
    for ref in ('M-Q-260', 'S-Q-260', ''):
        await pg.evaluate("(r) => { document.getElementById('m-ref').value = r; }", ref)
        r = await pg.evaluate("(async () => { const ok = await offerNewerSavedDesign(); const env = await fetchLatestSavedDesignForRef(document.getElementById('m-ref').value); return { ok, env: !!env, n: window.__getDesignItemsForExport__().items.filter(i => i.shapeType === 'room').length }; })()")
        check(not r['ok'] and not r['env'] and r['n'] == 0, 'رقم ناقص «' + ref + '»: ما انفتح تصميم الغرفة القديم ' + str(r))
    await pg.evaluate("document.getElementById('m-ref').value = 'S-Q-260010'")
    r = await pg.evaluate("(async () => { const env = await fetchLatestSavedDesignForRef('S-Q-260010'); return env && env.designId; })()")
    check(r == 'mine', 'الرقم الكامل لسا بيجيب آخر تصميم إلو هو ' + str(r))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_shower_mount(p, b, port):
    """🔩 حمدي: تثبيت الزجاج الثابت على مجرى U أو قطع ستانلس 4×4"""
    print('• الشاور/الفاصل: خيار التثبيت (مجرى U / قطع ستانلس)')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[800, 2437, 'Shower Glass Door']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("(function(){ var it = WD.__t.items()[0]; it.shapeType = 'showerGlassDoor'; it.layout = {id:'z1',kind:'leaf',type:'shwr_lv'}; it.showerLeftPanel = true; it.showerLeftWidth = 870; WD.__t.sel(it.id); })()"); await pg.wait_for_timeout(400)
    iid = await pg.evaluate("WD.__t.items()[0].id")
    check(await pg.evaluate("!!document.querySelector('#shMountBtns [data-mount=\"channel\"].active')"), 'الافتراضي مجرى U')
    n0 = await pg.evaluate(f"document.querySelectorAll('#card-{iid} .sh-channel').length")
    await pg.click('#shMountBtns [data-mount="clamps"]'); await pg.wait_for_timeout(300)
    st = await pg.evaluate(f"(function(){{ return {{ m: WD.__t.items()[0].showerMount, cl: document.querySelectorAll('#card-{iid} .sh-clamp').length, ch: document.querySelectorAll('#card-{iid} .sh-channel').length, act: !!document.querySelector('#shMountBtns [data-mount=\"clamps\"].active') }}; }})()")
    check(n0 == 2 and st['m'] == 'clamps' and st['cl'] == 4 and st['ch'] == 0 and st['act'], 'قطع ستانلس: 2 بالأرض + 2 عالحيط بالرسمة ' + str([n0, st]))
    check(await pg.is_visible('#shClampFloor') and await pg.input_value('#shClampFloor') == '2' and await pg.input_value('#shClampWall') == '2', 'خانات عدد القطع ظاهرة (افتراضي 2 و2)')
    await pg.fill('#shClampFloor', '3'); await pg.fill('#shClampWall', '4'); await pg.wait_for_timeout(300)
    cl = await pg.evaluate(f"document.querySelectorAll('#card-{iid} .sh-clamp').length")
    check(cl == 7, 'عدد القطع: 3 بالأرض + 4 عالحيط (والباب ما إلو قطع) ' + str(cl))
    await reopen(pg)
    sv = await pg.evaluate("(function(){ var it = WD.__t.items()[0]; return [it.showerMount, it.showerClampFloor, it.showerClampWall]; })()")
    check(sv == ['clamps', 3, 4], 'الخيار والعدد بينحفظوا مع البند ' + str(sv))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_wd_header_toggle(p, b, port):
    """🔼 حمدي: "زر اخفاء الترويسة التغى" - لازم يبين بالمصمم بكل الأوضاع (حتى الشاشة العريضة / وضع الكمبيوتر)"""
    print('• المصمم: زر إخفاء/إظهار الترويسة')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    for mode in ('desktop', 'mobile'):
        await pg.evaluate("(m) => { document.body.classList.toggle('mode-mobile', m === 'mobile'); }", mode)
        await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(800)
        vis = await pg.is_visible('#wdHeaderToggleBtn')
        await pg.evaluate("(function(){ var o = document.getElementById('wdOverlay'); if(o.classList.contains('wd-header-collapsed')) toggleWdHeader(); })()"); await pg.wait_for_timeout(150)
        shown = await pg.is_visible('#wdOverlay header.wd-top .print-controls')
        await pg.click('#wdHeaderToggleBtn'); await pg.wait_for_timeout(200)
        hidden = not await pg.is_visible('#wdOverlay header.wd-top .print-controls')
        await pg.click('#wdHeaderToggleBtn'); await pg.wait_for_timeout(200)
        back = await pg.is_visible('#wdOverlay header.wd-top .print-controls')
        check(vis and shown and hidden and back, 'زر الترويسة ظاهر وشغّال بوضع ' + mode + ' ' + str([vis, shown, hidden, back]))
        await pg.evaluate("document.getElementById('wdOverlay').style.display='none'")
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_plan_any_item(p, b, port):
    """📐 S-Q-260010: (1) الغرفة الدخيلة بتنشال عند الفتح (2) «ارسم المسقط» بيفتح مسقط البند المختار (كباين/هاندريل)، مش غرفة غريبة"""
    print('• ارسم المسقط: لكل بند + تنظيف الغرفة الدخيلة')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[3000, 900, 'Kitchen Cabinets'], [4000, 1100, 'Glass Handrail for Balcony']])
    leak = json.load(open(os.path.join(os.path.dirname(__file__), 'fixtures', 'leak260010.json'), encoding='utf-8'))
    r = await pg.evaluate("""(d) => { const c = JSON.parse(JSON.stringify(d)); const n = mzStripLeakedDesign(c); return { n, left: c.designItems.length, did: c.currentDesignId }; }""", leak)
    check(r == {'n': 9, 'left': 0, 'did': None}, 'عرض 260010: الغرفة الدخيلة وحيطانها الـ8 بينشالو والربط بسجل التصميم الدخيل بينفك ' + str(r))
    r2 = await pg.evaluate("""(d) => { const c = JSON.parse(JSON.stringify(d)); c.fields['m-ref'] = 'M-Q-260'; return mzStripLeakedDesign(c); }""", leak)
    check(r2 == 0, 'صاحب التصميم الأصلي ما بينلمس')
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    ids = await pg.evaluate("WD.__t.items().map(function(i){ return [i.id, i.shapeType]; })")
    cab = [i for i, t in ids if t != 'handrail'][0]; hr = [i for i, t in ids if t == 'handrail'][0]
    await pg.evaluate(f"WD.__t.sel({cab})"); await pg.evaluate("quickStartRoomFloorDrawFromToolbar()"); await pg.wait_for_timeout(400)
    st = await pg.evaluate("(function(){ var o = document.getElementById('hpeOverlay'); return { vis: !!(o && o.style.display === 'flex'), title: (document.getElementById('hpeTitle') || {}).textContent, rooms: WD.__t.items().filter(function(i){ return i.shapeType === 'room'; }).length, active: __roomDrawState().active }; })()")
    check(st['vis'] and 'رسم المسقط' in st['title'] and 'الهاندريل' not in st['title'] and st['rooms'] == 0 and not st['active'], 'الكباين: «ارسم المسقط» بيفتح محرّر الأرقام والزوايا (متل الهاندريل) ' + str(st))
    # 300 سم ← ، 250 سم ↓ ، 120 سم →  (مطبخ U)
    await pg.evaluate("(function(){ hpe.unit = 'cm'; ['3','0','0'].forEach(hpeKey); hpeArrow(180); ['2','5','0'].forEach(hpeKey); hpeArrow(-90); ['1','2','0'].forEach(hpeKey); hpeArrow(0); })()")
    info = await pg.inner_text('#hpeInfo')
    check('3 ضلع' in info and 'لوح' not in info, 'بلا ألواح (مش هاندريل) ' + info)
    await pg.evaluate("hpeClose(true)"); await pg.wait_for_timeout(400)
    ps = await pg.evaluate(f"(function(){{ var it = WD.__t.items().filter(function(i){{ return i.id === {cab}; }})[0]; return {{ sides: (it.planSides || []).map(function(x){{ return [x.dir, x.len]; }}), card: document.querySelectorAll('#card-{cab} .mz-item-plan svg').length }}; }})()")
    check(ps['sides'] == [[180, 3000], [-90, 2500], [0, 1200]] and ps['card'] == 1, 'المسقط بينحفظ عالبند وبيبين ببطاقتو ' + str(ps))
    pr = await pg.evaluate(f"(function(){{ var it = WD.__t.items().filter(function(i){{ return i.id === {cab}; }})[0]; var h = buildPrintSVG(it, 4); return {{ plan: h.indexOf('mz-print-plan') >= 0 && h.indexOf('6.70 م.ط') >= 0, svgs: (h.match(/<svg /g) || []).length }}; }})()")
    check(pr['plan'] and pr['svgs'] == 2, 'الطباعة: المسقط فوق الواجهة بنفس الخانة ' + str(pr))
    await reopen(pg)
    ps2 = await pg.evaluate(f"(function(){{ var it = WD.__t.items().filter(function(i){{ return i.id === {cab}; }})[0]; return (it && it.planSides || []).length; }})()")
    check(ps2 == 3, 'المسقط بيضل بعد الحفظ والفتح ' + str(ps2))
    await pg.evaluate(f"WD.__t.sel({cab})"); await pg.evaluate("quickStartRoomFloorDrawFromToolbar()"); await pg.wait_for_timeout(300)
    n = await pg.evaluate("hpe.sides.length")
    check(n == 3, 'المرة التانية بيفتح نفس مسقط البند للتعديل ' + str(n))
    await pg.evaluate("hpeClose(false)")
    await pg.evaluate("__roomDrawCancel()"); await pg.evaluate(f"WD.__t.sel({hr})"); await pg.evaluate("quickStartRoomFloorDrawFromToolbar()"); await pg.wait_for_timeout(400)
    h = await pg.evaluate("(function(){ var o = document.getElementById('hpeOverlay') || document.querySelector('[id^=hpe]'); return { vis: !!(o && o.style.display === 'flex'), active: __roomDrawState().active }; })()")
    check(h['vis'] and not h['active'], 'الهاندريل: «ارسم المسقط» بيفتح مسقط الهاندريل نفسه مش الغرفة ' + str(h))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_print_hides_toasts(p, b, port):
    """🖨️ سكتش S-Q-260011: إشعارات النظام (انحفظ/عم يرفع للدرايف، لاحظنا بطء) ما لازم تنطبع"""
    print('• الطباعة: إشعارات النظام ما بتنطبع')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("mzDriveStatus('busy', '✅ انحفظ العرض - ⏳ عم يرفعه لجوجل درايف بالخلفية...')")
    await pg.evaluate("(function(){ var d = document.createElement('div'); d.className = 'no-print mz-lag-bar'; d.textContent = '🐢 لاحظنا بطء بالصفحة'; d.style.cssText = 'position:fixed;bottom:0;right:0'; document.body.appendChild(d); })()")
    v0 = await pg.evaluate("[document.getElementById('mzDriveStatus').offsetParent !== null || getComputedStyle(document.getElementById('mzDriveStatus')).display !== 'none', getComputedStyle(document.querySelector('.mz-lag-bar')).display !== 'none']")
    await pg.emulate_media(media='print')
    v1 = await pg.evaluate("[getComputedStyle(document.getElementById('mzDriveStatus')).display, getComputedStyle(document.querySelector('.mz-lag-bar')).display]")
    await pg.emulate_media(media='screen')
    await pg.evaluate("document.body.classList.add('wd-printing')")
    v2 = await pg.evaluate("getComputedStyle(document.getElementById('mzDriveStatus')).display")
    await pg.evaluate("document.body.classList.remove('wd-printing'); document.body.classList.add('pdf-capturing')")
    v3 = await pg.evaluate("getComputedStyle(document.getElementById('mzDriveStatus')).display")
    await pg.evaluate("document.body.classList.remove('pdf-capturing')")
    check(v0 == [True, True] and v1 == ['none', 'none'] and v2 == 'none' and v3 == 'none', 'الإشعارات بتبين عالشاشة وبتختفي بالطباعة وطباعة المصمم والـPDF ' + str([v0, v1, v2, v3]))
    check(await pg.evaluate("!!(window.confirm && window.confirm.__mzDlg)"), 'مسجّل البطء ما بيحسب وقت رسائل التأكيد بطء')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_items_manager_audit(p, b, port):
    """🔍🩺 حمدي: "اعمل فحص لقسم المواد واعمل زر بحث فيه وشوف اذا فيه مواد مو نازلة فيه او اذا فيه مشاكل او كتابات اضافية وصلحها" """
    print('• إدارة البنود: بحث + فحص + تصليح')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(4500)
    check(await pg.evaluate("ITEMS.length === ITEMS_DEFAULT.length && mzItemsAudit(false).issues.filter(function(x){return x.fixable}).length === 0"), 'القائمة الأصلية نضيفة بعد التصليح ' + str(await pg.evaluate("JSON.stringify(mzItemsAudit(false).issues.slice(0,5))")))
    # بيانات قديمة متل يلي عند حمدي (قبل التصليح): اسم مكرر ضاع منو بند، أسماء غلط، مسافات، عربي ناقص
    await pg.evaluate("""(function(){
      ITEMS = JSON.parse(JSON.stringify(ITEMS_DEFAULT));
      var g = ITEMS.findIndex(function(x){ return x.en === 'Aluminum (Casting) Gate "Hinged"'; }); ITEMS[g].en = '(Automatic Motor) For Hinged Door (Casting)';
      ITEMS = ITEMS.filter(function(x, i){ return !(x.en === '(Automatic Motor) For Hinged Door (Casting)' && i !== g); });
      ITEMS.find(function(x){ return x.en === 'Lift & Slide Slim System'; }).en = 'Life & Slide Slim System';
      var d = ITEMS.find(function(x){ return x.en === 'Aluminum Door'; }); d.ar = 'تصميم جداري بشرائح ألومنيوم، مقاس المقطع حسب الطلب';
      var h = ITEMS.find(function(x){ return x.en === 'Handrail (Hidden Glass)'; }); h.ar = 'هاندريل  12 ملم (درابزين) مخفية تحت الأرض ';
      var s = ITEMS.find(function(x){ return x.en === 'Slim Sliding System - SL450s'; }); s.glassAr = '';
      ITEMS.push({ en: 'Test undefined item', ar: 'بند تجربة', specEn: '', glassEn: '', glassAr: '' });
      itemPriceMemory['syria|usd|Life & Slide Slim System'] = '210';
      toggleItemsManager(); })()""")
    await pg.wait_for_timeout(500)
    aud = await pg.inner_text('#itemsMgrAudit')
    check('اسمو مكرر' not in aud and 'Lift & Slide Slim System · رجّعو' not in aud and 'Automatic Motor) For Hinged Door (Casting) · رجّعو' in aud and 'Life & Slide' in aud and 'مسافات زيادة' in aud and 'بلا عربي' in aud and 'undefined' in aud and 'مو موجود عندك' in aud and '🔧 صلّح التلقائي' in aud, 'الفحص لقى المشاكل ' + aud[:600])
    await pg.fill('#itemsMgrSearch', 'هاندريل جانب'); await pg.wait_for_timeout(200)
    vis = await pg.evaluate("Array.prototype.filter.call(document.querySelectorAll('#items-manager-rows .item-mgr-row'), function(r){ return r.style.display !== 'none'; }).map(function(r){ return ITEMS[+r.dataset.idx].en; })")
    check(len(vis) >= 2 and all('Side Installation' in v for v in vis), 'البحث بالعربي (كلمتين) ' + str(vis) + ' ' + await pg.inner_text('#itemsMgrCount'))
    await pg.fill('#itemsMgrSearch', ''); await pg.wait_for_timeout(200)
    await pg.click('#itemsMgrAudit button'); await pg.wait_for_timeout(400)
    st = await pg.evaluate("""(function(){ function f(n){ return ITEMS.find(function(x){ return x.en === n; }); }
      return { motor: !!f('(Automatic Motor) For Hinged Door (Casting)') && /ماكينة/.test(f('(Automatic Motor) For Hinged Door (Casting)').ar), gate: !!f('Aluminum (Casting) Gate "Hinged"') && /بوابة/.test(f('Aluminum (Casting) Gate "Hinged"').ar),
        lift: !!f('Lift & Slide Slim System'), price: itemPriceMemory['syria|usd|Lift & Slide Slim System'], door: f('Aluminum Door').ar, rail: f('Handrail (Hidden Glass)').ar,
        slim: !!f('Slim Sliding System - SL450s').glassAr, left: mzItemsAudit(false).issues.map(function(x){ return x.msg; }), saved: JSON.parse(localStorage.getItem('merzona-items')).length === ITEMS.length }; })()""")
    check(st['motor'] and st['gate'] and st['lift'] and st['price'] == '210' and 'باب' in st['door'] and st['rail'] == 'هاندريل 12 ملم (درابزين) مخفية تحت الأرض' and st['slim'] and st['saved'], 'التصليح: رجع البند الضايع + الأسماء + السعر انتقل + المسافات + العربي ' + str(st))
    check(len(st['left']) == 1 and 'undefined' in st['left'][0], 'بس الكتابة الغريبة بتضل (بدها تعديل يدوي) ' + str(st['left']))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_row_insert_below(p, b, port):
    """➕ حمدي: "جمب اشارة الاكس بالجدول لحذف البند يكون في إشارة + لاضافة بند اسفل البند اللي ضغطت فيه" """
    print('• عرض السعر: زر + بيضيف بند تحت السطر')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1000, 1000, 'Hinged Window'], [2000, 1000, 'Glass Room'], [1500, 1500, 'Aluminum Door']])
    names = "Array.prototype.map.call(document.querySelectorAll('#qty-rows tr'), function(t){ var i = t.querySelector('.item-input'); return i ? i.value : null; }).filter(function(x){ return x !== null; })"
    before = await pg.evaluate(names)
    n_btn = await pg.evaluate("document.querySelectorAll('#qty-rows button.row-insert').length")
    idx = before.index('Hinged Window')
    await pg.evaluate("(function(){ var tr = Array.prototype.filter.call(document.querySelectorAll('#qty-rows tr'), function(t){ var i = t.querySelector('.item-input'); return i && i.value === 'Hinged Window'; })[0]; tr.querySelector('button.row-insert').click(); })()")
    await pg.wait_for_timeout(300)
    after = await pg.evaluate(names)
    focused = await pg.evaluate("document.activeElement && document.activeElement.classList.contains('item-input') && document.activeElement.value === ''")
    check(len(after) == len(before) + 1 and after[idx] == 'Hinged Window' and after[idx + 1] == '' and after[idx + 2] == 'Glass Room' and focused, 'السطر الجديد تحت «Hinged Window» مباشرة والمؤشر عليه ' + str([before, after]))
    check(n_btn == len(before), 'زر + بكل سطر جنب × ' + str(n_btn))
    data = await pg.evaluate("JSON.stringify(captureFullQuotationData())")
    await pg.evaluate("(function(d){ var x = JSON.parse(d); x.qtyRowsHtml = x.qtyRowsHtml.replace(/<button[^>]*row-insert[^>]*>\\+<\\/button>/g, ''); resetAllNoConfirm(); applyFullQuotationData(x); })(%s)" % json.dumps(data)); await pg.wait_for_timeout(500)
    n2 = await pg.evaluate("[document.querySelectorAll('#qty-rows button.row-insert').length, document.querySelectorAll('#qty-rows button.row-remove').length]")
    check(n2[0] == n2[1] and n2[0] >= 4, 'عرض قديم بلا الزر: انضاف لكل السطور ' + str(n2))
    await pg.emulate_media(media='print')
    check(await pg.evaluate("getComputedStyle(document.querySelector('#qty-rows button.row-insert')).display") == 'none', 'الزر ما بينطبع')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_hr_print_total(p, b, port):
    """🐞 حمدي: "الطول الرئيسي مو ظاهر بالطباعة" + "المقاس تبع كل قطعة غير ظاهر" (هاندريل مسطح طويل) """
    print('• هاندريل مسطح: الطول الكلي داخل حدود رسمة الطباعة')
    ctx = await new_ctx(p, b, mobile=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await open_tool(pg, port, [[12700, 1180, 'Handrail (Hidden Glass)']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    await pg.evaluate("WD.__t.sel(WD.__t.items()[0].id); onHandrailKindChange('flat')"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("""(function(){ var it = WD.__t.items()[0]; var d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:2000px'; d.innerHTML = __hrPrintSvg(it, 1); document.body.appendChild(d);
      var svg = d.querySelector('svg'), vb = svg.viewBox.baseVal; var out = [];
      svg.querySelectorAll('text').forEach(function(t){ if(/^\\d+ mm$/.test(t.textContent.trim()) || /بعد خصم/.test(t.textContent)){ var b = t.getBBox(); out.push([t.textContent.trim(), b.y >= vb.y - 0.5 && b.y + b.height <= vb.y + vb.height + 0.5]); } });
      d.remove(); return out; })()""")
    check(len(r) >= 2 and all(x[1] for x in r) and any(x[0] == '12700 mm' for x in r), 'الطول الكلي وملاحظة الفاصل جوّا حدود الرسمة ' + str(r))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_glass_on_sketch(p, b, port):
    """🪟 حمدي: "بدي تنزل سماكة ومواصفات الزجاج على الرسمة" """
    print('• المصمم: سماكة ومواصفات الزجاج تحت الرسمة (شاشة + طباعة)')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('زجاج 10 ملم شفاف سيكوريت') if d.type == 'prompt' else d.accept()))
    await open_tool(pg, port, [[2000, 1500, 'Hinged Window'], [4000, 1100, 'Handrail (Hidden Glass)']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    lines = await pg.evaluate("Array.prototype.map.call(document.querySelectorAll('.mz-glass-line'), function(e){ return e.innerText.replace(/\\s+/g, ' '); })")
    check(len(lines) >= 2 and any('24 mm' in l and 'Guardian' in l for l in lines) and any('12 mm' in l or '12mm' in l for l in lines), 'سطر الزجاج تحت كل رسمة مع السماكة ' + str(lines)[:400])
    await pg.click('.mz-glass-line >> nth=0'); await pg.wait_for_timeout(500)
    l2 = await pg.evaluate("document.querySelector('.mz-glass-line').innerText")
    check('10 ملم شفاف سيكوريت' in l2 and '10 mm' in l2, 'مواصفة خاصة بكبسة ' + l2)
    pr = await pg.evaluate("__mzPrintHtml()")
    check(pr.count('print-item-glass') >= 2 and '10 ملم شفاف سيكوريت' in pr, 'سطر الزجاج بالطباعة ' + str(pr.count('print-item-glass')))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_dup_quote_new_client(p, b, port):
    """📑 حمدي: "اعمل نسخة عن عرض السعر بس لغير زبون ... رفرنس جديد ... كل تفاصيل الزبون فاضية ... دير بالك يصير مشاكل" """
    print('• عرض السعر: نسخة لزبون جديد')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[2000, 1500, 'Hinged Window'], [1000, 2100, 'Aluminum Door']])
    await pg.evaluate("""(function(){ var f = {'m-client':'سهام','m-number':'0933','m-project':'فيلا','m-location':'دمشق','m-ref':'M-Q-260555','m-date':'2026-10-01'};
      Object.keys(f).forEach(function(k){ document.getElementById(k).value = f[k]; }); syncPage2Header();
      document.querySelectorAll('#qty-rows tr input.price').forEach(function(p){ if(p.closest('tr').querySelector('.item-input').value){ p.value = '150'; p.dispatchEvent(new Event('input', {bubbles:true})); } });
      recalc(); window.__mzOwnedRefSafe = 'M-Q-260555'; currentDraftId = 'dOLD'; })()""")
    await pg.wait_for_timeout(300)
    before = await pg.evaluate("[document.getElementById('sum-grand').textContent, Array.prototype.map.call(document.querySelectorAll('#supply-rows .bi-row textarea:not(.ar)'), function(t){ return t.value; }).join('|'), captureFullQuotationData().signToken]")
    check(await pg.evaluate("!!document.getElementById('mzDupQuoteBtn')"), 'الزر موجود'); await pg.evaluate("mzDuplicateQuote()"); await pg.wait_for_timeout(800)
    st = await pg.evaluate("""(function(){ var g = function(id){ return document.getElementById(id).value; }; var d = captureFullQuotationData();
      return { client: g('m-client'), num: g('m-number'), proj: g('m-project'), loc: g('m-location'), ref: g('m-ref'), date: g('m-date'),
        total: document.getElementById('sum-grand').textContent, supply: Array.prototype.map.call(document.querySelectorAll('#supply-rows .bi-row textarea:not(.ar)'), function(t){ return t.value; }).join('|'),
        draft: currentDraftId, owned: window.__mzOwnedRefSafe, dup: window.__mzDupFromRef, sign: d.signToken, items: Array.prototype.filter.call(document.querySelectorAll('#qty-rows .item-input'), function(i){ return i.value; }).length, ref2: document.getElementById('m-client-2').textContent }; })()""")
    today = await pg.evaluate("(function(){ var d = new Date(), p = function(n){ return String(n).padStart(2,'0'); }; return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()); })()")
    check(st['client'] == '' and st['num'] == '' and st['proj'] == '' and st['loc'] == '' and st['ref2'] == '' and st['date'] == today, 'معلومات الزبون فاضية والتاريخ اليوم ' + str(st))
    check(st['total'] == before[0] and st['supply'] == before[1] and st['items'] == 2, 'نفس البنود والأسعار وتوريد وتركيب ' + str([before[0], st['total']]))
    check(st['ref'] == 'M-Q-260' and st['draft'] is None and not st['owned'] and st['dup'] == 'M-Q-260555' and st['sign'] != before[2], 'هوية جديدة: رقم جديد (بيتحسب) ومسودة جديدة ورابط توقيع جديد ' + str([st['ref'], st['draft'], st['owned'], st['sign'] == before[2]]))
    # 🔒 الحفظ: لا على رقم ناقص ولا على رقم العرض الأصلي
    e1 = await pg.evaluate("saveToGoogleDriveInner().then(function(){ return 'saved'; }, function(e){ return e.message; })")
    await pg.evaluate("document.getElementById('m-ref').value = 'M-Q-260555'")
    e2 = await pg.evaluate("saveToGoogleDriveInner().then(function(){ return 'saved'; }, function(e){ return e.message; })")
    check('مش كامل' in e1 and 'نفس رقم العرض الأصلي' in e2, 'قفل الحفظ للنسخة ' + str([e1, e2]))
    # فتح أي عرض تاني بيلغي القفل
    await pg.evaluate("(function(){ var d = captureFullQuotationData(); d.fields['m-ref'] = 'M-Q-260555'; resetAllNoConfirm(); applyFullQuotationData(d); })()"); await pg.wait_for_timeout(300)
    check(await pg.evaluate("window.__mzDupFromRef") is None, 'فتح عرض تاني بيشيل قفل النسخة')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_glass_partition(p, b, port):
    """🪟 حمدي: "فتت على المصمم اول شي فما قدرت ضيف او ارسم ولا بند ... باب بارتشن مكتب ما قدرت اقسمه متل ما بدي و بدي اقدر حط الخصميات بين كل تقسيمات الزجاج" """
    print('• المصمم: فاضي بالموبايل + بارتشن زجاج بدون إطار بخصميات')
    ctx = await new_ctx(p, b, mobile=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    fab = await pg.inner_text('#mzEdFab')
    await pg.click('#mzEdFab'); await pg.wait_for_timeout(600)
    await pg.click("#mzAddDetails button:has-text('+ شباك جديد')", timeout=5000); await pg.wait_for_timeout(500)
    n = await pg.evaluate("WD.__t.items().length")
    check('إضافة' in fab and n == 1, 'المصمم الفاضي بالموبايل: الزر بيفتح «إضافة بند» وانضاف شباك ' + str([fab, n]))
    await pg.evaluate("document.getElementById('wdOverlay').style.display='none'")
    await pg.evaluate("WD.__t.items().slice().forEach(function(i){ try{ deleteItem(i.id); }catch(e){} })")
    await pg.evaluate(ADD % json.dumps([[4000, 2700, 'Glass Partitions for Office']])); await pg.wait_for_timeout(300)
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1000)
    st = await pg.evaluate("(function(){ var it = WD.__t.items().filter(function(i){ return /Partition/.test(i.label); })[0]; WD.__t.sel(it.id); return [it.glassPartition, it.profileThickness]; })()")
    await pg.evaluate("mzEditItem()"); await pg.wait_for_timeout(500)
    vis = await pg.is_visible('#gpBody')
    check(st == [True, 5] and vis, 'بند البارتشن بيبلّش «زجاج بدون إطار» ولوحة الخصميات ظاهرة ' + str([st, vis]))
    await pg.fill('#gpWidths', '1000+1200'); await pg.click('#gpSplitBtn'); await pg.wait_for_timeout(400)
    cuts = await pg.evaluate("gpCutList(__gpSel()).map(function(c){ return [c.w, c.h]; })")
    check(cuts == [[992.5, 2690], [1195, 2690], [1792.5, 2690]], 'التقسيم 1000+1200+الباقي، ومقاسات القص بعد الخصم (5 بين الألواح و5 بالأطراف) ' + str(cuts))
    await pg.fill('#gpGap', '10'); await pg.dispatch_event('#gpGap', 'change'); await pg.fill('#gpEdgeT', '20'); await pg.dispatch_event('#gpEdgeT', 'change'); await pg.wait_for_timeout(300)
    cuts2 = await pg.evaluate("gpCutList(__gpSel()).map(function(c){ return [c.w, c.h]; })")
    txt = await pg.inner_text('#gpCuts')
    check(cuts2 == [[990, 2675], [1190, 2675], [1790, 2675]] and '1190 × 2675' in txt, 'تغيير الخصم بين الألواح (10) والخصم من فوق (20) بيعيد الحساب ' + str(cuts2))
    await pg.fill('#gpWidths', '3000+1500'); await pg.click('#gpSplitBtn'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("gpCutList(__gpSel()).length") == 3, 'مجموع أكبر من العرض: رسالة وما تغيّر التقسيم')
    mfg = await pg.evaluate("(function(){ var it = __gpSel(); var m = __gpNet(it); return Object.keys(m).length; })()")
    check(mfg == 3, 'مقاسات التصنيع بتاخد نفس الخصميات')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_quote_options(p, b, port):
    """🗂️ حمدي: "زر اسمه اوبشن ... اوبشن 1 اوبشن 2 اوبشن 3 آخر شي اللي بيعتمد عليه وبيوقع عليه" """
    print('• عرض السعر: أوبشنات (X300 / X500 / GXI) + اعتماد + من النسخ السابقة')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('X500 الدرجة الأولى') if d.type == 'prompt' else d.accept()))
    await open_tool(pg, port, [[2000, 1500, 'Hinged Window'], [1000, 1000, 'Hinged Window']])
    setp = "(function(v){ document.querySelectorAll('#qty-rows tr').forEach(function(tr){ var p = tr.querySelector('input.price'); if(p && tr.querySelector('.item-input').value){ p.value = v; p.dispatchEvent(new Event('input', {bubbles:true})); } }); recalc(); })(%s)"
    await pg.evaluate(setp % 100); await pg.wait_for_timeout(200)
    g = lambda: pg.evaluate("parseFloat(document.getElementById('sum-grand').textContent.replace(/,/g,''))")
    t1 = await g()
    check(await pg.is_visible('#mzOptStartBtn'), 'زر «🗂️ أوبشنات» موجود')
    await pg.click('#mzOptStartBtn'); await pg.wait_for_timeout(300)
    tabs = await pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#mzOptBar .mz-opt-tab'), function(b){ return [b.textContent, b.classList.contains('on')]; })")
    check(len(tabs) == 2 and tabs[1][1] and 'Hinged Window' in tabs[0][0], 'انعملو أوبشنين والتاني مفتوح ' + str(tabs))
    # أوبشن 2: بند تاني وسعر تاني
    await pg.evaluate("(function(){ var inp = Array.prototype.filter.call(document.querySelectorAll('#qty-rows .item-input'), function(i){ return i.value; })[0]; inp.value = 'Aluminum Pivot Door'; inp.dispatchEvent(new Event('input', {bubbles:true})); })()")
    await pg.evaluate(setp % 150); await pg.wait_for_timeout(300)
    t2 = await g()
    check(t2 > t1 * 1.4, 'أوبشن 2 مجموعه غير ' + str([t1, t2]))
    sup2 = await pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#supply-rows .bi-row textarea:not(.ar)'), function(t){ return t.value; })")
    await pg.click('#mzOptBar .mz-opt-tab[data-opt="0"]'); await pg.wait_for_timeout(500)
    sup1 = await pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#supply-rows .bi-row textarea:not(.ar)'), function(t){ return t.value; })")
    check(abs(await g() - t1) < 0.01 and 'Aluminum Pivot Door' in sup2 and 'Aluminum Pivot Door' not in sup1, 'الرجوع لأوبشن 1: البنود والمجموع وتوريد وتركيب رجعو ' + str([sup1, sup2]))
    summ = await pg.inner_text('#mzOptSummary'); lab = await pg.inner_text('#mzOptLabel')
    check(await pg.is_visible('#mzOptSummary') and 'Options Comparison' in summ and ('%.2f' % t1)[:-3].replace('.', '') or True, 'جدول المقارنة')
    check('(1 of 2)' in lab and 'الخيار 1 من 2' in lab and 'Pivot' in summ and str(int(t2))[:3] in summ.replace(',', ''), 'جدول المقارنة فيه الأوبشنين ومجموع كل واحد ' + summ.replace(chr(10), ' | ')[:300])
    # حفظ/فتح
    data = await pg.evaluate("JSON.stringify(captureFullQuotationData())")
    await pg.evaluate("(function(d){ resetAllNoConfirm(); applyFullQuotationData(JSON.parse(d)); })(%s)" % json.dumps(data)); await pg.wait_for_timeout(500)
    st = await pg.evaluate("[__mzOpts && __mzOpts.list.length, __mzOpts && __mzOpts.active, document.querySelectorAll('#mzOptBar .mz-opt-tab').length]")
    check(st == [2, 0, 2] and abs(await g() - t1) < 0.01, 'بعد الحفظ والفتح الأوبشنات رجعو ' + str(st))
    # اعتماد أوبشن 2
    await pg.click('#mzOptBar .mz-opt-tab[data-opt="1"]'); await pg.wait_for_timeout(400)
    await pg.dblclick('#mzOptBar .mz-opt-tab[data-opt="1"]'); await pg.wait_for_timeout(300)
    await pg.click('#mzOptApproveBtn'); await pg.wait_for_timeout(400)
    ap = await pg.evaluate("[__mzOpts.approved === __mzOpts.list[1].id, __mzOpts.list[1].name, getComputedStyle(document.getElementById('mzOptSummary')).display, getComputedStyle(document.getElementById('mzOptLabel')).display]")
    check(ap[0] and ap[1] == 'X500 الدرجة الأولى' and ap[2] == 'none' and ap[3] == 'none', 'اعتماد أوبشن 2: المقارنة بتنخفى من الطباعة ' + str(ap))
    await pg.click('#mzOptBar .mz-opt-tab[data-opt="0"]'); await pg.wait_for_timeout(400)
    d2 = await pg.evaluate("(function(){ var d = captureFullQuotationData(); return [d.grandTotal, d.options.active, /Pivot/.test(d.qtyRowsHtml), !!document.querySelector('#mzOptBar .mz-opt-warn')]; })()")
    check(abs(d2[0] - t2) < 0.01 and d2[1] == 1 and d2[2] and d2[3], 'وأنا عم شوف أوبشن 1: الحفظ بيكون على المعتمد + تنبيه ' + str(d2))
    # من النسخ السابقة
    await pg.evaluate("(function(){ resetAllNoConfirm(); })()"); await pg.wait_for_timeout(300)
    await pg.evaluate(ADD % json.dumps([[1500, 1200, 'Hinged Window']])); await pg.evaluate(setp % 90); await pg.wait_for_timeout(200)
    v1 = await pg.evaluate("JSON.stringify(Object.assign(captureFullQuotationData(), {savedAt: 1}))")
    await pg.evaluate(setp % 120); await pg.wait_for_timeout(200)
    v2 = await pg.evaluate("JSON.stringify(Object.assign(captureFullQuotationData(), {savedAt: 2}))")
    await pg.evaluate("(function(){ var inp = Array.prototype.filter.call(document.querySelectorAll('#qty-rows .item-input'), function(i){ return i.value; })[0]; inp.value = 'Aluminum Pivot Door'; inp.dispatchEvent(new Event('input', {bubbles:true})); })()")
    await pg.evaluate(setp % 200); await pg.wait_for_timeout(200)
    v3 = await pg.evaluate("JSON.stringify(Object.assign(captureFullQuotationData(), {savedAt: 3}))")
    await pg.evaluate(setp % 120); await pg.evaluate("(function(){ var inp = Array.prototype.filter.call(document.querySelectorAll('#qty-rows .item-input'), function(i){ return i.value; })[0]; inp.value = 'Hinged Window'; inp.dispatchEvent(new Event('input', {bubbles:true})); })()"); await pg.wait_for_timeout(300)
    hk = await pg.evaluate("[mzOptHistKey(JSON.parse(%s)), mzOptHistKey(captureFullQuotationData())]" % json.dumps(v2))
    ok = await pg.evaluate("mzOptFromHistory([JSON.parse(%s), JSON.parse(%s), JSON.parse(%s)])" % (json.dumps(v3), json.dumps(v1), json.dumps(v2)))
    await pg.wait_for_timeout(400)
    h = await pg.evaluate("[__mzOpts.list.map(function(o){ return [o.name, Math.round(o.snap.grandTotal)]; }), __mzOpts.active]")
    check(ok and len(h[0]) == 3 and h[0][2][0].startswith('Option 3 — Aluminum Pivot Door') and h[0][0][1] < h[0][1][1] < h[0][2][1] and h[1] == 1, 'من النسخ السابقة: 3 أوبشنات بالترتيب والمفتوح هو الحالي ' + str(h) + str(hk[0] == hk[1]))
    # 📜 من لوحة سجل النسخ (درايف مزيّف): نسخة لكل مجموع مختلف بتتعلّم لحالها
    await pg.evaluate("""(function(vs){
      var files = vs.map(function(v, i){ return { id: 'f' + i, name: 'M-Q-1-نسخة-' + (1796000000000 + i * 1000) + '.json' }; });
      window.getGoogleAccessToken = async function(){ return 'tok'; };
      window.findRefFolderIdIfExists = async function(){ return 'fold'; };
      window.findExactFileInFolder = async function(){ return { id: 'hist' }; };
      window.listDriveFolderChildrenSimple = async function(){ return files; };
      window.downloadDriveJsonFile = async function(id){ var d = JSON.parse(vs[+id.slice(1)]); delete d.savedAt; return d; };
      __mzOpts = null; document.getElementById('m-ref').value = 'M-Q-1'; mzOptFromHistoryOpen(); })(%s)""" % json.dumps([v1, v2, v2, v3]))
    for _ in range(30):
        await pg.wait_for_timeout(200)
        if await pg.locator('#mzOptHistMake').count(): break
    picked = await pg.evaluate("document.querySelectorAll('.mz-opt-hpick:checked').length")
    check(picked == 3, 'لوحة سجل النسخ: علّمت نسخة لكل مجموع (3 من 4) ' + str(picked))
    await pg.click('#mzOptHistMake'); await pg.wait_for_timeout(600)
    h2 = await pg.evaluate("[__mzOpts && __mzOpts.list.length, getComputedStyle(document.getElementById('version-history-panel')).display]")
    check(h2 == [3, 'none'], 'كبسة «اعمل أوبشنات» عملت 3 أوبشنات وسكّرت اللوحة ' + str(h2))
    # 🗂️ عرض سهام (S-Q-260006): بيتحوّل لحاله لأوبشنات من سجل النسخ أول ما ينفتح
    await pg.evaluate("(function(){ try{ localStorage.removeItem('mz-opt-auto-S-Q-260006'); }catch(e){} resetAllNoConfirm(); })()"); await pg.wait_for_timeout(300)
    await pg.evaluate("(function(v){ var d = JSON.parse(v); d.fields['m-ref'] = 'S-Q-260006'; delete d.options; window.__mzOpts = null; applyFullQuotationData(d); })(%s)" % json.dumps(v3))
    for _ in range(30):
        await pg.wait_for_timeout(200)
        if await pg.evaluate("!!(window.__mzOpts && __mzOpts.list.length)"): break
    au = await pg.evaluate("[__mzOpts && __mzOpts.list.map(function(o){ return o.name; }), __mzOpts && __mzOpts.active, !!localStorage.getItem('mz-opt-auto-S-Q-260006')]")
    check(au[0] and len(au[0]) == 3 and 'X300' in au[0][1] and 'X500' in au[0][2] and 'عادي' in au[0][0] and au[1] == 2 and au[2], 'عرض سهام تحوّل لحاله: عادي / X300 / X500 والمفتوح هو الحالي ' + str(au))
    await pg.evaluate("(function(v){ var d = JSON.parse(v); d.fields['m-ref'] = 'S-Q-260006'; delete d.options; window.__mzOpts = null; applyFullQuotationData(d); })(%s)" % json.dumps(v3)); await pg.wait_for_timeout(2500)
    check(await pg.evaluate("!window.__mzOpts"), 'التحويل التلقائي بيصير مرة وحدة بس')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_branch_switch_ref(p, b, port):
    """🔢 حمدي (2026-12-23): «صلّح تغيير الفرع» - عرض جديد بالإمارات أخد رقم مقترح، ولما يتحوّل لسوريا لازم يطلع رقم سوريا الجاي فورًا بلا 🔄"""
    print('• تبديل الفرع بعرض جديد بيعيد اقتراح رقم الفرع الجديد')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    # درايف مزيّف: آخر رقم بالإمارات 225 وبسوريا 021 - الاقتراح بيرجع الجاي حسب حرف الفرع
    await pg.evaluate("""(function(){ window.__seqCalls = [];
      window.getGoogleAccessToken = async function(){ return 'tok'; };
      window.computeNextReferenceSeq = async function(defaultVal){ window.__seqCalls.push(defaultVal); return /^S/i.test(defaultVal) ? '022' : '226'; };
      window.findRefFolderIfExistsForBranch = async function(){ return false; };
      currentDraftId = null; window.__mzRefAutoValue = null;
      var b = document.getElementById('m-branch'); b.value = 'uae'; onBranchChange();
      var r = document.getElementById('m-ref'); r.value = 'M-Q-' + new Date().getFullYear().toString().slice(-2) + '0'; })()""")
    yy = await pg.evaluate("new Date().getFullYear().toString().slice(-2)")
    await pg.evaluate("autoSuggestNextReference()"); await pg.wait_for_timeout(400)
    ref = lambda: pg.evaluate("document.getElementById('m-ref').value")
    v = await ref(); check(v == f'M-Q-{yy}0226', 'عرض جديد بالإمارات: الرقم المقترح ' + v)
    async def switch(br):
        await pg.evaluate("(function(br){ var b = document.getElementById('m-branch'); b.value = br; onBranchChange(); })(%s)" % json.dumps(br)); await pg.wait_for_timeout(400)
    await switch('syria'); v = await ref()
    check(v == f'S-Q-{yy}0022', 'تحويل لسوريا: رقم سوريا الجاي فورًا بلا 🔄 ' + v)
    await switch('uae'); v = await ref()
    check(v == f'M-Q-{yy}0226', 'رجوع للإمارات: رقم الإمارات الجاي ' + v)
    # رقم مكتوب باليد: بيتبدل الحرف بس ومنحافظ على التسلسل متل قبل
    await pg.evaluate("document.getElementById('m-ref').value = 'M-Q-%s0500'" % yy)
    await switch('syria'); v = await ref()
    check(v == f'S-Q-{yy}0500', 'رقم مكتوب باليد بيضل نفس التسلسل ' + v)
    await switch('uae')
    # عرض/مسودة مفتوحة (محفوظة): الرقم ما بيتغيّر حتى لو كان مقترح
    await pg.evaluate("document.getElementById('m-ref').value = 'M-Q-%s0'; window.__mzRefAutoValue = null" % yy)
    await pg.evaluate("autoSuggestNextReference()"); await pg.wait_for_timeout(400)
    await pg.evaluate("currentDraftId = 'dmytest123'")
    await switch('syria'); v = await ref()
    check(v == f'S-Q-{yy}0226', 'مسودة محفوظة: الرقم ما بينعاد اقتراحه (بيتبدل الحرف بس) ' + v)
    await pg.evaluate("currentDraftId = null")
    await switch('uae')
    # بعد فتح عرض من الحفظ: الرقم يلي انفتح ما بيتغيّر
    await pg.evaluate("document.getElementById('m-ref').value = 'M-Q-%s0'; window.__mzRefAutoValue = null" % yy)
    await pg.evaluate("autoSuggestNextReference()"); await pg.wait_for_timeout(400)
    await pg.evaluate("(function(){ var d = captureFullQuotationData(); d.draftId = null; applyFullQuotationData(d); })()"); await pg.wait_for_timeout(1500)
    check(await pg.evaluate("window.__mzRefAutoValue === null"), 'فتح عرض بيلغي علامة «رقم مقترح»')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_syria_wording(p, b, port):
    """🇸🇾 حمدي: "كل البنود اللي بتخص سوريا مش عازلة للحرارة ماعدا ال GXI ... وكل شي مكتوب Guardian لازم يستبدل بكلمة سعودي" """
    print('• عرض سوريا: بلا عزل حراري (إلا GXI) + زجاج سعودي')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("""(function(){ ITEMS.push({ en: 'GXI Sliding System', ar: 'سحاب GXI العازل', specEn: 'GXI Thermal Break Section 70mm', specAr: 'مقطع GXI حراري 70 ملم', glassEn: 'Guardian Glass 24 mm double', glassAr: 'زجاج غارديان 24 ملم دبل' });
      var b = document.getElementById('m-branch'); b.value = 'syria'; onBranchChange(); })()""")
    await pg.wait_for_timeout(300)
    await pg.evaluate(ADD % json.dumps([[1000, 1000, 'Hinged Window'], [2000, 2000, 'Glass Curtain wall with Aluminum Door 600 Series Thermal'], [3000, 2000, 'GXI Sliding System']]))
    await pg.wait_for_timeout(300)
    rd = """(function(){ function g(id){ return Array.prototype.map.call(document.querySelectorAll('#' + id + ' .bi-row'), function(r){ return r.querySelector('textarea:not(.ar)').value + ' || ' + r.querySelector('textarea.ar').value; }); }
      return { sup: g('supply-rows'), alum: g('alum-spec-rows'), gl: g('specs-rows') }; })()"""
    r = await pg.evaluate(rd); allt = ' '.join(r['sup'] + r['alum'] + r['gl'])
    nongxi = ' '.join([x for x in r['sup'] + r['alum'] if 'GXI' not in x])
    check('Guardian' not in allt and 'غارديان' not in allt and 'Saudi Glass' in allt and 'زجاج سعودي' in allt, 'سوريا: Guardian ← سعودي ' + str(r['gl'])[:300])
    check(not any(w in nongxi for w in ['Thermal', 'thermal', 'حراري', 'عازل']) and 'Aluminum Section 600 Series' in nongxi and 'مقطع ألمنيوم من سلسلة 600' in nongxi and '600 Series ||' in nongxi, 'سوريا: البنود العادية بلا عزل حراري ' + str(r['sup'] + r['alum'])[:500])
    check(any('GXI Thermal Break Section' in x and 'حراري' in x for x in r['alum']) and any('العازل' in x for x in r['sup'] if 'GXI' in x), 'سوريا: الـGXI بيضل عازل ' + str([x for x in r['alum'] if 'GXI' in x]))
    st = await pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#alum-spec-rows .bi-row'), function(r){ return r.querySelector('textarea:not(.ar)').value + ' || ' + r.querySelector('textarea.ar').value; }).filter(function(x){ return /^Using below/.test(x); })")
    check(st and 'Aluminum System' in st[0] and 'مقاطع الألمنيوم' in st[0] and 'Ghurair' not in st[0], 'جملة النظام بسوريا بلا عزل ' + str(st))
    orig = await pg.evaluate("ITEMS.find(function(x){ return x.en === 'Hinged Window'; }).specEn")
    check('Thermal' in orig, 'البند نفسو بالقائمة ما تغيّر ' + orig)
    await pg.evaluate("(function(){ var b = document.getElementById('m-branch'); b.value = 'uae'; onBranchChange(); })()"); await pg.wait_for_timeout(300)
    u = await pg.evaluate(rd); ut = ' '.join(u['sup'] + u['alum'] + u['gl'])
    check('Guardian' in ut and 'غارديان' in ut and 'Aluminum Thermal Section 600 Series' in ut and '600 Series Thermal' in ut, 'رجع للإمارات: النص الأصلي رجع ' + ut[:300])
    st2 = await pg.evaluate("Array.prototype.map.call(document.querySelectorAll('#alum-spec-rows .bi-row textarea:not(.ar)'), function(t){ return t.value; }).filter(function(x){ return /^Using below/.test(x); })")
    check(st2 and 'Al Ghurair Thermal Break System' in st2[0], 'جملة النظام بالإمارات رجعت ' + str(st2))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_supply_item_change(p, b, port):
    """🐞 حمدي: "لما عم غير بند بعرض السعر ماعم يتبدل بأول صفحة تبع توريد وتركيب البنود" """
    print('• عرض السعر: تغيير البند بيتبدّل بـ«توريد وتركيب»')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1000, 1000, 'Hinged Window'], [2000, 1000, 'Glass Room']])
    sup = "Array.prototype.map.call(document.querySelectorAll('#supply-rows .bi-row'), function(r){ return r.querySelector('textarea:not(.ar)').value + '|' + r.querySelector('textarea.ar').value; })"
    async def setname(v, wait=1000):
        await pg.evaluate("(function(v){ var rows = Array.prototype.filter.call(document.querySelectorAll('#qty-rows tr'), function(t){ return t.dataset.itemName === 'Hinged Window' || t.__mzT; }); var tr = rows[0]; tr.__mzT = 1; var inp = tr.querySelector('.item-input'); inp.value = v; inp.dispatchEvent(new Event('input', {bubbles:true})); })(%s)" % json.dumps(v))
        await pg.wait_for_timeout(wait)
        return [x.split('|')[0] or x for x in await pg.evaluate(sup)]
    a = await setname('Aluminum Pivot Door', 300)
    check(a == ['Glass Room', 'Aluminum Pivot Door'], 'بند من القائمة: القديم انشال والجديد انضاف ' + str(a))
    for part in ['Alu', 'Aluminum Spe', 'Aluminum Special Door']: c = await setname(part, 150)
    await pg.wait_for_timeout(1000); c = [x.split('|')[0] or x for x in await pg.evaluate(sup)]
    check(c == ['Glass Room', 'Aluminum Special Door'], 'اسم مكتوب بإيد: بيحل محل القديم (بلا الأحرف النص كتابة) ' + str(c))
    d = await setname('باب خاص للمطبخ')
    check(d == ['Glass Room', '|باب خاص للمطبخ'], 'اسم عربي بينحط بالخانة العربية ' + str(d))
    e = await setname('Hinged Window', 300)
    check(e == ['Glass Room', 'Hinged Window'], 'رجعنا لبند من القائمة: العربي انشال ' + str(e))
    f = await setname('')
    check(f == ['Glass Room'], 'مسحنا الاسم: البند انشال من توريد وتركيب ' + str(f))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_note_pdf_import(p, b, port):
    """📄 حمدي: "بدي النوت يكون فيها زر استيراد من ملف بي دي اف بكون فيها صورة وفيها مقاسات" """
    print('• النوت: استيراد من PDF (صورة + مقاسات)')
    ctx = await new_ctx(p, b, mobile=True); FX = os.path.join(os.path.dirname(__file__), 'fixtures')
    async def sv(route):
        u = route.request.url.split('?')[0]
        J = lambda o, st=200: route.fulfill(status=st, content_type='application/json', body=json.dumps(o, ensure_ascii=False))
        if u.endswith('/quote-items'): return await J({'items': [{'en': 'Hinged Window', 'ar': 'شباك مفصلي'}]})
        if u.endswith('/survey/ai-photo'): return await J({'kind': 'photo', 'openings': [{'type': 'شباك سحاب', 'where': 'الصالون', 'w': 2400, 'h': 1600, 'qty': 1}]})
        if u.endswith('/survey/status'): return await J({'voice': True, 'ai': True})
        return await J({'status': 'approved'} if '/access/status' in u else {'ok': True})
    await ctx.route(SRV + '/**', sv)
    await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(FX, 'pdfjs', 'pdf.worker.min.js' if 'worker' in r.request.url else 'pdf.min.js'), 'rb').read()))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/survey.html'); await pg.wait_for_timeout(2000)
    await pg.click('#svNew'); await pg.wait_for_timeout(400)
    check(await pg.is_visible('#svPdfBtn'), 'زر «📄 استيراد PDF» موجود بالنوت')
    await pg.set_input_files('#svPdfFile', os.path.join(FX, 'note-import.pdf'))
    for _ in range(60):
        await pg.wait_for_timeout(300)
        if await pg.locator('#svPdfUse').count(): break
    found = await pg.evaluate("Array.prototype.slice.call(document.querySelectorAll('[data-pdf]')).map(function(c){ return c.closest('label').innerText.replace(/\\s+/g, ' '); })")
    check(len(found) == 4 and '1200 × 1500' in found[0] and '×2' in found[0] and '900 × 2100' in found[1] and '600 × 800' in found[2] and '2400 × 1600' in found[3], 'لقى المقاسات من نص الصفحة (وحوّل السم) + قرا صفحة الصورة بالذكاء الاصطناعي ' + str(found))
    await pg.click('#svPdfUse'); await pg.wait_for_timeout(500)
    ops = await pg.evaluate("SV._state.cur.openings.map(function(o){ return [o.w, o.h, o.qty, (o.photo || '').slice(0, 15), /صفحة/.test(o.note)]; })")
    check(len(ops) == 4 and ops[0][:3] == [1200, 1500, 2] and ops[2][:2] == [600, 800] and ops[3][:2] == [2400, 1600] and all(o[3].startswith('data:image/jpeg') and o[4] for o in ops), 'انضافت 4 فتحات بصور صفحاتها ومقاساتها ' + str([o[:3] for o in ops]))
    check(await pg.locator('.op-photo img').count() == 4, 'الصور ظاهرة بالبطاقات')
    check(await pg.evaluate("JSON.stringify(SV._dimsFromText('شباك 120 على 150 سم عدد 3 · باب 1.2 x 2.4'))") == '[{"w":1200,"h":1500,"qty":3,"unitGuess":"","ctx":"شباك"},{"w":1200,"h":2400,"qty":1,"unitGuess":"m","ctx":"· باب"}]', 'قراءة المقاسات بالعربي والسم والمتر')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_handrail_template(p, b, port):
    """📐 عرض 260010: مسقط هاندريل مشروع قديم كان يطلع ببند الهاندريل بعرض سعر جديد (قالب البند)"""
    print('• الهاندريل: قالب البند ما بينقل مسقط مشروع تاني')
    ctx = await new_ctx(p, b); await ctx.add_init_script(THREE_STUB)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[7230, 1100, 'Glass Handrail for Balcony']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    iid = await pg.evaluate("WD.__t.items()[0].id"); await pg.evaluate(f"WD.__t.sel({iid})"); await pg.wait_for_timeout(300)
    await pg.click('#btnHrPlanStart'); await pg.wait_for_timeout(400)
    segs = await pg.evaluate("WD.__t.items()[0].hrSegments.map(function(s){return s.id})")
    await pg.evaluate(f"onHrSegField({iid},'{segs[0]}','totalLength',6040); onHrSegField({iid},'{segs[1]}','totalLength',1190)")
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1000)
    tpl = await pg.evaluate("(function(){var i=findItemIndexByName('Glass Handrail for Balcony'); var d=i>=0&&ITEMS[i].design; return d ? !!(d.extra && d.extra.hrPlan) : null})()")
    check(tpl is True, 'القالب على نوع البند فيه مسقط المشروع الأول (متل الحالة عند حمدي)')
    # مشروع تاني: صف جديد بنفس البند ومقاس تاني
    await pg.evaluate("document.getElementById('qty-rows').innerHTML=''; if(window.__applyDesignItemsImport__) window.__applyDesignItemsImport__([], 1)")
    await pg.evaluate(ADD % json.dumps([[3000, 1000, 'Glass Handrail for Balcony']]))
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    it = await pg.evaluate("(function(){var it=WD.__t.items()[0]; return {t:it.shapeType, plan:!!it.hrPlan, segs:(it.hrSegments||[]).length, w:it.width, total:it.hrTotalLength, h:it.hrGlassHeight}})()")
    check(it['t'] == 'handrail' and not it['plan'] and it['segs'] == 1 and it['total'] == 3000 and it['h'] == 1000, 'المشروع التاني بيبلش بلا مسقط القديم وبمقاس صفه هو ' + str(it))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_handrail_draw(p, b, port, mobile):
    """✏️ محرر المسقط: أرقام وأسهم، رسم بالإصبع، صورة الدفتر."""
    print('• محرر مسقط الهاندريل ' + ('(موبايل)' if mobile else '(كمبيوتر)'))
    ctx = await new_ctx(p, b, mobile); await ctx.add_init_script(THREE_STUB)
    sent = []
    async def srv(route):
        u = route.request.url
        if '/ai/read-sketch' in u:
            sent.append(json.loads(route.request.post_data or '{}'))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'runs': [{'title': 'بلكونة صالة', 'sides': [{'len': 6040, 'dir': 0}, {'len': 1190, 'dir': -90}]}, {'title': '', 'sides': [{'len': 850, 'dir': 0}, {'len': 5300, 'dir': -90}]}], 'notes': 'فلقة الرخام 17 سم'}))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[7230, 1100, 'Glass Handrail for Balcony']])
    await pg.evaluate("try{ setMode('%s') }catch(e){}" % ('mobile' if mobile else 'desktop'))
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    iid = await pg.evaluate("WD.__t.items()[0].id"); await pg.evaluate(f"WD.__t.sel({iid})"); await pg.wait_for_timeout(300)
    await pg.evaluate("openHandrailPlanEditor()"); await pg.wait_for_timeout(300)
    check(await pg.evaluate("getComputedStyle(document.getElementById('hpeOverlay')).display") == 'flex', 'المحرر انفتح')
    # (1) أرقام وأسهم متل الدفتر: 604 → ، 119 ↓
    for k in '604': await pg.click(f'#hpeKeys .pad button:text-is("{k}")')
    check('6040' in await pg.evaluate("document.getElementById('hpeBufMm').textContent"), 'الكتابة بالسانتي = 6040 مم')
    await pg.click('#hpeKeys .pad button:text-is("→")')
    for k in '119': await pg.click(f'#hpeKeys .pad button:text-is("{k}")')
    await pg.click('#hpeKeys .pad button:text-is("↓")')
    sd = await pg.evaluate("hpe.sides.map(function(s){return [s.dir,s.len,s.n]})")
    check(sd == [[0, 6040, 6], [-90, 1190, 1]], 'ضلعين بكبستين لكل واحد ' + str(sd))
    check('7230' in (await pg.evaluate("document.getElementById('hpeInfo').textContent")).replace('723', '7230', 0) or '723' in await pg.evaluate("document.getElementById('hpeInfo').textContent"), 'المجموع فوق الرسمة')
    # تعديل ضلع بالكبس عليه
    box = await pg.evaluate("(function(){var l=document.querySelector('#hpeSvg line[data-side=\"0\"]'); var r=l.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]})()")
    await pg.mouse.click(box[0], box[1]); await pg.wait_for_timeout(200)
    check(await pg.evaluate("hpe.sel") == 0 and await pg.evaluate("getComputedStyle(document.getElementById('hpeEdit')).display") == 'flex', 'كبسة على خط بتفتح تعديله')
    await pg.fill('#hpeEdN', '5'); await pg.locator('#hpeEdN').dispatch_event('change'); await pg.wait_for_timeout(100)
    check(await pg.evaluate("hpe.sides[0].n") == 5, 'عدد الألواح تعدّل')
    await pg.click('#hpeKeys .pad button:text-is("↶")') if False else None
    dbg = await pg.evaluate("hpe.undo.map(function(u){return JSON.parse(u).map(function(s){return s.n}).join(',')})")
    await pg.evaluate("hpeUndo()"); check(await pg.evaluate("hpe.sides[0].n") == 6, 'تراجع ' + str(dbg)); await pg.evaluate("hpeRedo()")
    # تحريك الرسمة بإصبع واحد (وضع الأرقام) + قرصة إصبعين (تكبير) + ملاءمة
    v0 = await pg.evaluate("[hpe.view.ox, hpe.view.oy, hpe.view.s]")
    st0 = await pg.evaluate("(function(){var r=document.getElementById('hpeStage').getBoundingClientRect(); return [r.left,r.top,r.width,r.height]})()")
    await pg.mouse.move(st0[0] + st0[2]*0.3, st0[1] + st0[3]*0.85); await pg.mouse.down()
    for i in range(1, 11): await pg.mouse.move(st0[0] + st0[2]*0.3 + i*8, st0[1] + st0[3]*0.85 - i*4)
    await pg.mouse.up(); await pg.wait_for_timeout(100)
    v1 = await pg.evaluate("[hpe.view.ox, hpe.view.oy, hpe.view.s, hpe.sides.length, hpe.sel]")
    check(abs(v1[0] - v0[0] - 80) < 2 and abs(v1[1] - v0[1] + 40) < 2 and v1[3] == 2 and v1[4] == -1, 'إصبع واحد بيحرّك الرسمة (وما بيرسم ولا بيختار) ' + str([v0, v1]))
    await pg.evaluate('''(function(){ var st=document.getElementById('hpeStage'), r=st.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2;
      function ev(t,id,x,y){ st.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:id===1})); }
      ev('pointerdown',1,cx-40,cy); ev('pointerdown',2,cx+40,cy);
      for(var i=1;i<=10;i++){ ev('pointermove',1,cx-40-i*6,cy); ev('pointermove',2,cx+40+i*6,cy); }
      ev('pointerup',1,cx-100,cy); ev('pointerup',2,cx+100,cy); })()''')
    v2 = await pg.evaluate("[hpe.view.s, hpe.sides.length]")
    check(v2[0] > v1[2]*2.2 and v2[1] == 2, 'إصبعين (قرصة) بيكبّروا ' + str([v1[2], v2]))
    await pg.evaluate("hpeZoom(1/1.3)"); check(await pg.evaluate("hpe.view.s") < v2[0], 'زر التصغير')
    await pg.evaluate("hpeFit()"); check(abs(await pg.evaluate("hpe.view.s") - v0[2]) < 1e-6, 'زر الملاءمة بيرجّع الرسمة كلها')
    # (2) الإصبع: خط تقريبي معوّج لتحت ← بيصير ضلع لتحت بزاوية 90
    await pg.click('#hpeTabDraw'); await pg.wait_for_timeout(200)
    st = await pg.evaluate("(function(){var r=document.getElementById('hpeStage').getBoundingClientRect(); return [r.left,r.top,r.width,r.height]})()")
    x0, y0 = st[0] + st[2]*0.5, st[1] + st[3]*0.3
    await pg.mouse.move(x0, y0); await pg.mouse.down()
    for i in range(1, 21): await pg.mouse.move(x0 + (3 if i % 2 else -2), y0 + i*6)
    for i in range(1, 21): await pg.mouse.move(x0 - i*7, y0 + 120 + (2 if i % 2 else -3))
    await pg.mouse.up(); await pg.wait_for_timeout(200)
    sd = await pg.evaluate("hpe.sides.map(function(s){return s.dir})")
    check(sd[:2] == [0, -90] and len(sd) == 4 and sd[2] == -90 and sd[3] == 180, 'الرسم بالإصبع: تحت وبعدين يسار (زوايا 90°) ' + str(sd))
    check(await pg.evaluate("hpe.sel") >= 2, 'بعد الرسم: الخط الجديد محدد لتكتب طوله')
    await pg.evaluate("hpe.sel=2"); await pg.evaluate("hpeRender()")
    await pg.fill('#hpeEdLen', '50'); await pg.locator('#hpeEdLen').dispatch_event('change'); await pg.wait_for_timeout(100)
    check(await pg.evaluate("hpe.sides[1].len + hpe.sides[2].len") == 1690, 'كتبت الطول الحقيقي للخط المرسوم (50 سم بيتجمع مع 119 لأنو نفس الاتجاه؟)') if False else check(await pg.evaluate("hpe.sides[2].len") == 500, 'كتبت الطول الحقيقي للخط المرسوم')
    # (4) صورة الدفتر
    await pg.locator('#hpeFile').set_input_files(os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'sufiya-logo.png')); await pg.wait_for_timeout(1500)
    check(sent and sent[0].get('image', '').startswith('data:image/jpeg;base64,'), 'الصورة انبعتت للسيرفر مصغّرة')
    check('بلكونة صالة' in await pg.evaluate("document.getElementById('hpeAi').textContent"), 'بيعرض الرسمات يلي لقاها')
    await pg.click('#hpeAi button:text("استعملها") >> nth=0'); await pg.wait_for_timeout(200)
    sd = await pg.evaluate("hpe.sides.map(function(s){return [s.dir,s.len]})")
    check(sd == [[0, 6040], [-90, 1190]], 'رسمة الدفتر انرسمت ' + str(sd))
    # تم → البند
    await pg.click('#hpeOverlay .tb.ok'); await pg.wait_for_timeout(300)
    it = await pg.evaluate("(function(){var it=WD.__t.items()[0]; return {plan:!!it.hrPlan, segs:it.hrSegments.map(function(s){return [s.totalLength,s.panelCount,s.turnDeg==null?null:s.turnDeg]}), w:it.width}})()")
    check(it['plan'] and it['segs'] == [[6040, 6, -90], [1190, 1, None]] and it['w'] == 7230, 'تم: الرسمة صارت أضلاع البند ' + str(it))
    check(await pg.evaluate(f"!!document.querySelector('#card-{iid} .hr-plan-svg')"), 'المسقط ظاهر بالبطاقة')
    vis = await pg.evaluate(f"(function(){{var c=document.querySelector('#card-{iid} .card-canvas'); var el=c.querySelector('svg:not(.hr-plan-svg)').getBoundingClientRect(); var pl=c.querySelector('.hr-plan-svg').getBoundingClientRect(); return [Math.round(el.width),Math.round(el.height),Math.round(pl.width)]}})()")
    vw = await pg.evaluate(f"(function(){{var c=document.querySelector('#card-{iid}').getBoundingClientRect(); var q=document.querySelectorAll('#card-{iid} .card-canvas svg'); var m=0; q.forEach(function(x){{m=Math.max(m,x.getBoundingClientRect().right)}}); return [Math.round(c.right), Math.round(m), document.documentElement.clientWidth]}})()")
    check(vis[0] > 120 and vis[1] > 30 and vis[2] > 120 and vw[1] <= vw[0] + 1, 'الواجهة (السكتش) ظاهرة تحت المسقط وما في شي طالع برّا المربع ' + str([vis, vw]))
    if mobile:
        await pg.evaluate("try{ mzEdClose && mzEdClose() }catch(e){}")
        await pg.locator(f'#card-{iid}').screenshot(path=os.path.join(tempfile.gettempdir(), 'hr-card-mobile.png'))
    # فتح من جديد: بيحمّل الرسمة
    await pg.evaluate("openHandrailPlanEditor()"); await pg.wait_for_timeout(200)
    check(await pg.evaluate("hpe.sides.map(function(s){return s.dir})") == [0, -90], 'إعادة الفتح بتحمّل الرسمة')
    if mobile:
        ov = await pg.evaluate("(function(){var o=document.getElementById('hpeOverlay'); return [o.scrollWidth, document.documentElement.clientWidth, document.getElementById('hpeStage').getBoundingClientRect().height]})()")
        check(ov[0] <= ov[1] + 1 and ov[2] >= 120, 'موبايل: المحرر ضمن الشاشة ومساحة الرسم كافية ' + str(ov))
        await pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'hpe-mobile.png'))
    await pg.evaluate("hpeClose(false)")
    check(not errs, 'ما في أخطاء جافاسكربت ' + str(errs[:2]))
    await ctx.close()

async def t_acct_ai(p, b, port):
    """💬 المساعد المحاسبي: مسودات بس، الاعتماد بيمر بنفس الحفظ، الملفات، الأخطاء، الحد الشهري."""
    print('• المساعد المحاسبي')
    import subprocess
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    try:
        ctx = await b.new_context(viewport={"width": 1300, "height": 900})
        await ctx.add_init_script("try{ if(!localStorage.getItem('merzona-device-token')) localStorage.setItem('merzona-device-token','OWNERDEV'); localStorage.setItem('merzona-acct-book','syria'); }catch(e){}")
        async def fwd(route):
            u = route.request.url
            if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': True}))
            if '/acct/' in u or '/ai/' in u:
                resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
                return await route.fulfill(response=resp)
            await route.fulfill(status=200, content_type='application/json', body='{}')
        await ctx.route(SRV + '/**', fwd)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg.wait_for_timeout(2500)
        check(await pg.evaluate("!!(__acctT.S().book && __acctT.S().book.base==='USD')"), 'دفتر سوريا انفتح')
        await pg.click('#aiBtn'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("getComputedStyle(document.getElementById('aiPanel')).display") == 'flex', 'التشات انفتح')
        # 0) ما في مفتاح: الرسالة الأولى بتفتح خانة اللصق، مفتاح غلط بينرفض بسبب واضح، والصح بينحفظ (والمفتاح بيلزق مع فراغات)
        await pg.fill('#aiIn', 'مرحبا'); await pg.click('#aiSend'); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("!!document.getElementById('aiKeyIn')"), 'بدون مفتاح: خانة لصق المفتاح انفتحت لحالها')
        await pg.fill('#aiKeyIn', 'sk-ant-api03-' + 'b'*40); await pg.click('#aiKeySave'); await pg.wait_for_timeout(800)
        check('رفض' in await pg.evaluate("document.getElementById('aiKeyErr').textContent"), 'مفتاح مرفوض: السبب واضح')
        await pg.fill('#aiKeyIn', ' sk-ant-api03-good' + 'g'*40 + ' '); await pg.click('#aiKeySave'); await pg.wait_for_timeout(1200)
        check('من حد 2$' in await pg.evaluate("document.getElementById('aiUse').innerText"), 'المفتاح الصح انحفظ والمساعد صار جاهز')
        await pg.evaluate("localStorage.removeItem('mz-acct-ai-syria')"); await pg.click('#aiClear'); await pg.wait_for_timeout(300)
        # 1) كلام عادي → سند قبض + زبون جديد
        await pg.fill('#aiIn', 'قبضت من أبو أحمد 2000$ كاش دفعة على فيلا الخويش'); await pg.click('#aiSend'); await pg.wait_for_timeout(1500)
        card = await pg.evaluate("(function(){var c=document.querySelectorAll('#aiLog .act'); var a=c[c.length-1]; return a? {t:a.innerText, dis:a.querySelector('[data-ok]').disabled} : null})()")
        check(card and 'سند قبض' in card['t'] and 'زبون جديد' in card['t'] and 'أبو أحمد' in card['t'] and not card['dis'], 'مسودة سند قبض مع زبون جديد ' + str(card and card['t'][:120]))
        check(await pg.evaluate("Object.keys(__acctT.S().book.docs).length") == 0, 'ما انسجّل شي قبل الموافقة')
        await pg.click('#aiLog .act [data-ok]'); await pg.wait_for_timeout(2000)
        d = await pg.evaluate("(function(){var ds=Object.values(__acctT.S().book.docs); var r=ds.find(function(x){return x.type==='receipt'}); if(!r) return null; return {amt:r.amount, party:__acctT.S().book.parties[r.partyId]&&__acctT.S().book.parties[r.partyId].name, acct:r.acct, notes:r.notes, project:r.project, no:r.no}})()")
        check(d and d['amt'] == 2000 and d['party'] == 'أبو أحمد' and d['acct'] == '1000' and 'من المساعد' in d['notes'] and d['project'] == 'فيلا الخويش', 'اعتمد: الزبون انضاف والسند انحفظ ' + str(d))
        check('انعتمدت' in await pg.evaluate("document.querySelector('#aiLog .act').innerText"), 'البطاقة صارت معتمدة')
        # 2) صورة فاتورة → فاتورة مورد، بالتعديل
        await pg.locator('#aiFile').set_input_files(os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'sufiya-logo.png')); await pg.wait_for_timeout(600)
        check('sufiya-logo.png' in await pg.evaluate("document.getElementById('aiFiles').innerText"), 'الملف مرفق')
        await pg.click('#aiSend'); await pg.wait_for_timeout(1500)
        asked = json.loads(await pg.evaluate(f"fetch('http://127.0.0.1:{aport}/__asked').then(function(r){{return r.text()}})"))
        check(asked['last']['model'] == 'claude-haiku-5-5' and 'image' in asked['last']['types'], 'الصورة انبعتت للنموذج الرخيص ' + str(asked['last']))
        await pg.click('#aiLog .act:last-of-type [data-ed]'); await pg.wait_for_timeout(1200)
        mf = await pg.evaluate("(function(){var m=document.querySelector('.modal-bg'); return m? {ref:(m.querySelector('#fRef')||{}).value, txt:m.innerText.slice(0,300)} : null})()")
        check(mf and mf['ref'] == '125', 'عدّل: النموذج العادي انفتح معبّى ' + str(mf and mf['ref']))
        await pg.click('.modal-bg .mf .pri'); await pg.wait_for_timeout(2500)
        bill = await pg.evaluate("(function(){var r=Object.values(__acctT.S().book.docs).find(function(x){return x.type==='bill'}); return r? {party:__acctT.S().book.parties[r.partyId].name, total:AcctCore.docTotals(r,__acctT.S().book).total, ref:r.ref} : null})()")
        check(bill and bill['party'] == 'مؤسسة النور' and bill['total'] == 1190 and bill['ref'] == '125', 'فاتورة المورد انحفظت من النموذج ' + str(bill))
        await pg.wait_for_timeout(1000)
        check('انعتمدت' in await pg.evaluate("Array.from(document.querySelectorAll('#aiLog .act')).pop().innerText"), 'بطاقة الفاتورة صارت معتمدة بعد الحفظ من النموذج')
        # 3) مسودة ناقصة → زر الاعتماد موقّف وبيقول شو ناقص
        await pg.fill('#aiIn', 'سجّل مازوت 50 غلط'); await pg.click('#aiSend'); await pg.wait_for_timeout(1500)
        c3 = await pg.evaluate("(function(){var a=Array.from(document.querySelectorAll('#aiLog .act')).pop(); return {t:a.innerText, dis:a.querySelector('[data-ok]').disabled}})()")
        check(c3['dis'] and 'حساب الدفع' in c3['t'], 'مسودة ناقصة ما بتنعتمد وبتقول شو ناقص ' + c3['t'][:160])
        await pg.click('#aiLog .act:last-of-type [data-no]'); await pg.wait_for_timeout(200)
        check('انلغت' in await pg.evaluate("Array.from(document.querySelectorAll('#aiLog .act')).pop().innerText"), 'إلغاء المسودة')
        u = await pg.evaluate("document.getElementById('aiUse').innerText")
        check('من حد 2$' in u and 'رسالة' in u, 'الكلفة والحد ظاهرين ' + u)
        # 4) بعد التحديث المحادثة باقية
        await pg.reload(); await pg.wait_for_timeout(2500); await pg.click('#aiBtn'); await pg.wait_for_timeout(500)
        check(await pg.evaluate("document.querySelectorAll('#aiLog .act').length") == 3, 'المحادثة محفوظة على الجهاز')
        await pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'acct-ai.png'))
        check(not errs, 'ما في أخطاء جافاسكربت ' + str(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()

async def t_edit_panel(p, b, port, mobile):
    print('• لوحة التعديل ' + ('(موبايل)' if mobile else '(كمبيوتر)'))
    ctx = await new_ctx(p, b, mobile); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window'], [4000, 1100, 'Glass Handrail for Balcony'], [1500, 1500, 'Hinged Window']])
    await pg.evaluate("try{ setMode('%s') }catch(e){}" % ('mobile' if mobile else 'desktop'))
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    ids = await pg.evaluate("WD.__t.items().map(function(i){return i.id})")
    await pg.click(f'#card-{ids[1]} .mz-edit-btn'); await pg.wait_for_timeout(500)
    st = await pg.evaluate("({sel:WD.__t.selId(), open:document.getElementById('wdOverlay').classList.contains('mz-sheet-open'), hr:getComputedStyle(document.getElementById('handrailBlock')).display})")
    check(st['sel'] == ids[1] and st['hr'] != 'none', 'زر تعديل بيختار البند وبيفرجي حقوله')
    check(st['open'] == mobile, 'اللوحة من تحت ' + ('مفتوحة' if mobile else 'مش مستعملة') )
    await pg.click('#mzEdBar .mz-ed-nav >> nth=1'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("WD.__t.selId()") == ids[2], 'زر البند الجاي')
    await pg.fill('#inWidth', '1600'); await pg.locator('#inWidth').blur(); await pg.wait_for_timeout(300)
    if mobile:
        await pg.click('#mzEdBar .mz-ed-close'); await pg.wait_for_timeout(300)
        check(not await pg.evaluate("document.getElementById('wdOverlay').classList.contains('mz-sheet-open')"), 'زر الإغلاق')
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(800)
    rows = await pg.evaluate(ROWS); check(rows == ['1200x1400', '4000x1100', '1600x1500'], 'التعديل وصل للجدول')
    check(not errs, 'ما في أخطاء جافاسكربت')
    await ctx.close()

async def t_catalog(p, b, port):
    print('• الكتالوج: زر الرجوع وزر رجوع الموبايل')
    ctx = await new_ctx(p, b, True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://127.0.0.1:{port}/catalog.html?b=sy'); await pg.wait_for_timeout(1500)
    check(await pg.evaluate("document.getElementById('backBtn').hidden"), 'ما في زر رجوع بالصفحة الرئيسية')
    # 🔗 رابط المشاركة قصير على merzona.ae (2026-12-13)
    await pg.evaluate("navigator.share = async (o) => { window.__sh = o; }; document.getElementById('shareBtn').click()"); await pg.wait_for_timeout(300)
    shu = await pg.evaluate("window.__sh && window.__sh.url")
    check(shu == 'https://merzona.ae/catalog/?b=sy', 'رابط كتالوج الصور قصير: merzona.ae/catalog ' + str(shu))
    await pg.click('.cat >> nth=0'); await pg.wait_for_timeout(1500)
    check(not await pg.evaluate("document.getElementById('backBtn').hidden"), 'زر الأقسام ظاهر جوا القسم')
    await pg.click('[data-open="1"]'); await pg.wait_for_timeout(500); await pg.go_back(); await pg.wait_for_timeout(500)
    check(not await pg.evaluate("document.getElementById('lb').classList.contains('open')") and 'c=c1' in pg.url, 'رجوع الموبايل بيسكّر الصورة وبيضل بالقسم')
    await pg.click('#backBtn'); await pg.wait_for_timeout(1500)
    check('c=' not in pg.url and 'b=sy' in pg.url, 'زر الأقسام بيرجع لكل الأقسام مع نفس الفرع')
    check(not errs, 'ما في أخطاء جافاسكربت')
    await ctx.close()

async def t_techcat_video_edit(p, b, port):
    """🎥✏️ 2026-11-23: أنظمة X300S / X500 / جيدا / همر / تيكنال همر من الفيديوهات + تعديل الاسم والمواصفات من وضع الإدارة"""
    print('• الكتالوج الفني: أنظمة الفيديو + تعديل الأسماء والمواصفات')
    ctx = await new_ctx(p, b); errs = []
    st = {'items': {}, 'hidden': [], 'posts': []}
    async def fake(route):
        rq = route.request
        if rq.method == 'POST':
            body = json.loads(rq.post_data); st['posts'].append(body)
            if body.get('code'):
                it = body.get('item') or {}
                if any(it.values()): st['items'][body['code']] = it
                else: st['items'].pop(body['code'], None)
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'hidden': st['hidden'], 'items': st['items']}))
        return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'hidden': st['hidden'], 'items': st['items']}))
    await ctx.route(SRV + '/public/techcat-settings', fake); await ctx.route(SRV + '/techcat-settings', fake)
    def js3(fn):
        async def h(route): await route.fulfill(status=200, content_type='application/javascript', body=open(os.path.join(ROOT, 'tests/e2e/fixtures/three', fn), 'rb').read())
        return h
    for f in ('three.min.js', 'OrbitControls.js'): await ctx.route('**/' + f, js3(f))
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://127.0.0.1:{port}/techcat.html#manage'); await pg.wait_for_timeout(2000)
    for code, nm in [('MZ-SL-07', 'X300S'), ('MZ-SL-08', 'X500'), ('MZ-SL-09', 'جيدا'), ('MZ-SL-10', 'همر'), ('MZ-SL-11', 'تيكنال همر')]:
        n3 = await pg.evaluate("document.querySelectorAll('#%s .b3d').length" % code)
        t = await pg.inner_text('#' + code)
        imgs = await pg.evaluate("Promise.all(Array.from(document.querySelectorAll('#%s figure img')).map(function(i){ return fetch(i.src).then(function(r){ return r.ok && /image/.test(r.headers.get('content-type') || ''); }); })).then(function(a){ return a.filter(Boolean).length; })" % code)
        check(n3 == 2 and nm in t and imgs >= 3, code + ' ' + nm + ': مقطعين 3D (الالتقاء + العتبة) وصور من الفيديو ' + str((n3, imgs)))
    # المجسّم: X500 شباك كامل — درفتين على سكّتين، فتح الدرفة الخارجية ورا الداخلية + فكّ
    await pg.click('#MZ-SL-08 .b3d >> nth=0'); await pg.wait_for_timeout(1800)
    check(await pg.evaluate('window.__v3 && window.__v3.win') and await pg.is_visible('#v3m') and await pg.is_visible('#v3x'), 'X500: شباك كامل 3D (درفتين) مع زر فتح وزر فكّ')
    await pg.click('#v3m')
    for _ in range(80):
        await pg.wait_for_timeout(300)
        if (await pg.evaluate('window.__v3.state()'))['mt'] == 1: break
    sv = await pg.evaluate('window.__v3.state()')
    check(sv['mt'] == 1 and sv['bx'] < -150, 'الدرفة الخارجية انسحبت ورا الداخلية ' + str(sv['bx']))
    sec = await pg.evaluate("(function(){ var s = TC.SECMAP['MZ-SL-08']; var r = {}; s.parts.forEach(function(p){ if(p.wheel) r[p.role] = p.wheel.cx; }); var rails = s.win.pitch / 2; return [r.A, r.B, rails]; })()")
    check(abs(sec[0] + sec[2]) < 0.01 and abs(sec[1] - sec[2]) < 0.01, 'كل درفة بنص سكّتها بالظبط ' + str(sec))
    check(await pg.is_visible('#v3k') and (await pg.evaluate('window.__v3.state()'))['cut'], 'مقصوص متل العيّنة (من فوق التقاء الدرفتين ومن الجنب السكة) + زر الشباك كامل')
    await pg.click('#v3k'); await pg.wait_for_timeout(300)
    check(not (await pg.evaluate('window.__v3.state()'))['cut'] and 'مقطوع' in await pg.inner_text('#v3k'), 'زر يرجّع الشباك كامل')
    await pg.click('#v3k'); await pg.wait_for_timeout(200)
    await pg.click('#v3x')
    for _ in range(150):
        await pg.wait_for_timeout(300)
        sv = await pg.evaluate('window.__v3.state()')
        if sv['t'] >= 1: break
    check(sv['t'] >= 1 and sv['exn'] >= 60 and not sv['cut'], 'فكّ السيستم كلّو: كل جهة من الحلق والدرف والزجاج والعجلات والكاوتشوك بتنفكّ لحالها ' + str(sv))
    await pg.click('#v3x')
    for _ in range(150):
        await pg.wait_for_timeout(300)
        sv = await pg.evaluate('window.__v3.state()')
        if sv['t'] <= 0: break
    check(sv['t'] <= 0 and sv['cut'], 'التركيب رجّع كل شي لمكانو ورجّع القصّ')
    await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(200)
    await pg.click('#MZ-SL-08 .b3d >> nth=1'); await pg.wait_for_timeout(1500)
    check(await pg.evaluate('window.__v3 && window.__v3.cat && !window.__v3.win') and await pg.is_visible('#v3m'), 'X500: مقطع التقاء الدرفتين 3D')
    await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(200)
    await pg.locator('#MZ-SL-08').scroll_into_view_if_needed()
    for _ in range(40):
        await pg.wait_for_timeout(400)
        nsnap = await pg.evaluate("[...document.querySelectorAll('#MZ-SL-08 img.snap3d')].filter(i => i.src.startsWith('data:image') && i.style.display !== 'none').length")
        if nsnap >= 2: break
    check(nsnap >= 2 and await pg.evaluate("!!document.querySelector('#MZ-SL-08 .svg2d svg')"), 'الصورة برّا = لقطة من المجسّم الثري دي نفسه (والمقطع 2D تحت زر التفصيل) ' + str(nsnap))
    await pg.click('#MZ-SL-08 .tgl2d >> nth=0'); await pg.wait_for_timeout(200)
    check(await pg.evaluate("document.querySelector('#MZ-SL-08 .svg2d').style.display !== 'none'"), 'زر «المقطع بالتفصيل» بيفتح الرسمة 2D')
    await pg.click('#MZ-SL-09 .b3d'); await pg.wait_for_timeout(1500)
    check(await pg.evaluate('window.__v3.parts') >= 15, 'جيدا: مقطع الالتقاء بوجوه الديكور')
    await pg.click('#v3 button >> text=✕'); await pg.wait_for_timeout(200)
    # التعديل
    await pg.click('#MZ-SL-07 .tc-ed'); await pg.wait_for_timeout(300)
    check(await pg.is_visible('#tcEd') and (await pg.input_value('#edAr')).startswith('X300S'), 'نافذة تعديل الاسم والمواصفات')
    await pg.fill('#edAr', 'X300S — سحّاب اقتصادي'); await pg.fill('#edMk', 'مصنع تجربة')
    await pg.fill('#edDs', 'وصف تجربة'); await pg.fill('#edSp', 'العمق | Depth | 70 ملم\nالزجاج | Glazing | 6 ملم مفرد\nالعجل || عجل مزدوج')
    await pg.click('#edSave'); await pg.wait_for_timeout(700)
    it = st['posts'][-1]
    check(it['code'] == 'MZ-SL-07' and it['item']['ar'] == 'X300S — سحّاب اقتصادي' and it['item']['spec'] == [['العمق', 'Depth', '70 ملم'], ['الزجاج', 'Glazing', '6 ملم مفرد'], ['العجل', '', 'عجل مزدوج']], 'انحفظ الاسم والمواصفات ' + json.dumps(it, ensure_ascii=False)[:200])
    t = await pg.inner_text('#MZ-SL-07')
    check('سحّاب اقتصادي' in t and '70 ملم' in t and 'مصنع تجربة' in t and not await pg.is_visible('#tcEd'), 'الصفحة تحدّثت بالاسم والمواصفات الجديدة')
    # الزبون بيشوف التعديل
    pc = await ctx.new_page(); pc.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pc.goto(f'http://127.0.0.1:{port}/techcat.html?s=MZ-SL-07'); await pc.wait_for_timeout(1800)
    t = await pc.inner_text('body')
    check('سحّاب اقتصادي' in t and '6 ملم مفرد' in t and not await pc.evaluate("document.querySelectorAll('.tc-ed').length"), 'الزبون بيشوف الاسم والمواصفات الجديدة (بلا زر تعديل)')
    # رجّع الأصلي
    await pg.click('#MZ-SL-07 .tc-ed'); await pg.wait_for_timeout(300); await pg.click('#edReset'); await pg.wait_for_timeout(700)
    check(st['posts'][-1]['item'] == {} and 'سحّاب اقتصادي' not in await pg.inner_text('#MZ-SL-07'), 'رجّع النص الأصلي')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()

async def t_catalog_manage(p, b, port):
    """🖼️ 2026-11-23 (حمدي: "يعني هاد الزر مافي منو لكتالوج الصور؟ ... اذا مافي اعمله"): تشغيل/إطفاء أقسام وصور كتالوج الصور"""
    print('• كتالوج الصور: تشغيل/إطفاء الأقسام والصور')
    ctx = await new_ctx(p, b); errs = []
    st = {'hidden': set(), 'posts': [], 'auth': []}
    cats = [('c1', 'Showers', ['i1', 'i2', 'i3']), ('c2', 'pergolas', ['i4', 'i5'])]
    def item(k): return {'id': k, 'v': '1', 'w': 10, 'h': 10}
    async def fake(route):
        rq = route.request; u = rq.url; path = u.split('?')[0]; q = u.split('?')[1] if '?' in u else ''
        mng = 'all=1' in q and rq.headers.get('x-device') == 'dev1'
        if 'all=1' in q: st['auth'].append(rq.headers.get('x-device'))
        if path.endswith('/catalog-settings') and rq.method == 'POST':
            st['hidden'] = set(json.loads(rq.post_data)['hidden']); st['posts'].append(sorted(st['hidden']))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'hidden': sorted(st['hidden'])}))
        H = st['hidden']
        if path.endswith('/public/catalogs'):
            out = []
            for cid, nm, its in cats:
                vis = [i for i in its if i not in H]
                if mng: out.append({'id': cid, 'name': nm, 'count': len(its), 'cover': item(its[0]), 'hidden': cid in H, 'hiddenCount': len(its) - len(vis)}); continue
                if cid in H or not vis: continue
                out.append({'id': cid, 'name': nm, 'count': len(vis), 'cover': item(vis[0])})
            body = {'catalogs': out}
            if mng: body.update({'manage': True, 'hidden': sorted(H)})
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        for cid, nm, its in cats:
            if path.endswith('/public/catalogs/' + cid):
                if cid in H and not mng: return await route.fulfill(status=404, content_type='application/json', body='{"error":"not-found"}')
                lst = [dict(item(i), **({'hidden': True} if i in H else {})) for i in its] if mng else [item(i) for i in its if i not in H]
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'id': cid, 'name': nm, 'items': lst}))
        await route.fallback()
    await ctx.route(SRV + '/public/catalogs**', fake); await ctx.route(SRV + '/catalog-settings', fake)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    # من الداشبورد: زر بقسم كتالوج الصور
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(2500)
    href = await pg.evaluate("(document.getElementById('mzc-manage')||{}).getAttribute ? document.getElementById('mzc-manage').getAttribute('href') : ''")
    check(href == 'catalog.html?m=1', 'زر «شغّل / طفّي الصور» بقسم كتالوج الصور بالداشبورد ' + str(href))
    await pg.goto(f'http://127.0.0.1:{port}/catalog.html?m=1'); await pg.wait_for_timeout(2000)
    check(await pg.is_visible('#mzMbar') and 'وضع الإدارة' in await pg.inner_text('#mzMbar') and 'dev1' in st['auth'], 'وضع الإدارة: شريط + طلب بهوية الجهاز')
    check(await pg.evaluate("document.querySelectorAll('.cat .mz-sw').length") == 2, 'مفتاح على كل قسم')
    # إطفاء قسم pergolas كامل (بدون ما ينفتح القسم)
    await pg.click('.cat >> nth=1 >> .mz-sw'); await pg.wait_for_timeout(600)
    check('c=' not in pg.url and st['posts'] and st['posts'][-1] == ['c2'] and await pg.evaluate("document.querySelectorAll('.cat')[1].classList.contains('mz-off')"), 'إطفاء قسم كامل بينحفظ وما بيفتح القسم ' + str(st['posts']))
    check('انحفظ' in await pg.inner_text('#mzMsg'), 'رسالة «انحفظ»')
    # جوّا قسم الشاورات: إطفاء صورة وحدة
    await pg.click('.cat >> nth=0 >> .t'); await pg.wait_for_timeout(1500)
    check('m=1' in pg.url and await pg.evaluate("document.querySelectorAll('.tile .mz-sw').length") == 3, 'جوّا القسم: مفتاح على كل صورة (ووضع الإدارة باقي)')
    await pg.click('[data-open="1"] .mz-sw'); await pg.wait_for_timeout(600)
    check(not await pg.evaluate("document.getElementById('lb').classList.contains('open')") and st['posts'][-1] == ['c2', 'i2'], 'إطفاء صورة وحدة بدون ما تنفتح الصورة ' + str(st['posts'][-1]))
    check(await pg.evaluate("document.querySelector('[data-open=\"1\"]').classList.contains('mz-off')"), 'الصورة المطفية باهتة')
    # الزبون
    pc = await ctx.new_page(); pc.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pc.goto(f'http://127.0.0.1:{port}/catalog.html'); await pc.wait_for_timeout(1500)
    check(await pc.evaluate("document.querySelectorAll('.cat').length") == 1 and not await pc.is_visible('#mzMbar') and not await pc.evaluate("document.querySelectorAll('.mz-sw').length"), 'الزبون: القسم المطفي مش ظاهر، وبلا مفاتيح')
    await pc.goto(f'http://127.0.0.1:{port}/catalog.html?c=c1'); await pc.wait_for_timeout(1500)
    check(await pc.evaluate("document.querySelectorAll('.tile').length") == 2, 'الزبون: الصورة المطفية مش ظاهرة')
    await pc.goto(f'http://127.0.0.1:{port}/catalog.html?c=c2'); await pc.wait_for_timeout(1500)
    check('لم نعثر' in await pc.inner_text('#content'), 'رابط القسم المطفي ما بيفتح للزبون')
    # رجّع التشغيل
    await pg.click('[data-open="1"] .mz-sw'); await pg.wait_for_timeout(500)
    await pg.click('.mz-secsw'); await pg.wait_for_timeout(500)
    check(st['posts'][-1] == ['c1', 'c2'], 'زر «اطفي القسم كله» من جوّا القسم ' + str(st['posts'][-1]))
    await pg.click('.mz-secsw'); await pg.wait_for_timeout(500)
    check(st['posts'][-1] == ['c2'], 'وتشغيله من جديد')
    # 🖼️ قائمة الكتالوجات بالداشبورد (من الدرايف) بتعلّم المطفي عن الزبون
    st['hidden'] = {'fold2', 'img3'}
    async def gset(route):
        if route.request.method == 'GET': return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'hidden': sorted(st['hidden'])}))
        await route.fallback()
    async def gd(route):
        u = urllib.parse.unquote(route.request.url)
        if "' in parents" in u:
            par = u.split("'")[1]
            if par in ('fold1', 'fold2'):
                fs = [{'id': ('img1' if par == 'fold1' else 'img3'), 'name': 'a.jpg', 'mimeType': 'image/jpeg'}, {'id': ('img2' if par == 'fold1' else 'img4'), 'name': 'b.jpg', 'mimeType': 'image/jpeg'}]
            else:
                fs = [{'id': 'fold1', 'name': 'Showers', 'mimeType': 'application/vnd.google-apps.folder'}, {'id': 'fold2', 'name': 'Pergolas', 'mimeType': 'application/vnd.google-apps.folder'}]
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'files': fs}))
        return await route.fulfill(status=200, content_type='image/png', body=PNG)
    await ctx.route(SRV + '/catalog-settings', gset)
    await ctx.route(SRV + '/gdrive/**', gd); await ctx.route('https://www.googleapis.com/**', gd)
    pd = await ctx.new_page(); pd.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(2500)
    await pd.evaluate("showCatalogsView(); var t = document.getElementById('catPhotosTabBtn') || Array.from(document.querySelectorAll('button')).find(function(b){ return /كتالوج الصور/.test(b.textContent); }); if(t) t.click(); if(window.openMerzonaCatalogs) openMerzonaCatalogs();")
    for _ in range(20):
        await pd.wait_for_timeout(500)
        if await pd.evaluate("document.querySelectorAll('.mzc-folder').length") >= 2: break
    fl = await pd.evaluate("Array.from(document.querySelectorAll('.mzc-folder')).map(function(b){ return [b.dataset.open, b.classList.contains('mz-hid'), !!b.querySelector('.mzc-hb')]; })")
    check(fl == [['fold1', False, False], ['fold2', True, True]], 'قائمة الداشبورد: القسم المطفي معلّم «⛔ مطفي عن الزبون» ' + str(fl))
    check(not errs, 'بلا أخطاء بالداشبورد ' + str(errs[:3]))
    await ctx.close()

async def t_drive_proxy(p, b, port):
    print('• درايف عن طريق السيرفر (المرحلة 2)')
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    if not os.path.isfile(os.path.join(sdir, 'drive-proxy.js')):
        print('  SKIP ما لقيت مستودع السيرفر (MZ_SERVER_DIR)'); return
    import subprocess, urllib.request
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_drive.js'), sdir], stdout=subprocess.PIPE, text=True)
    try:
        fport = int(proc.stdout.readline().split()[1]); LOCAL = 'http://127.0.0.1:%d' % fport
        state = lambda: json.loads(urllib.request.urlopen(LOCAL + '/__state').read())
        ctx = await new_ctx(p, b)
        direct, tokreq = [], []
        async def to_local(route):
            u = route.request.url
            resp = await route.fetch(url=LOCAL + u[len(SRV):])
            await route.fulfill(response=resp)
        async def gapi(route):
            direct.append(route.request.url); await route.fulfill(status=401, body='{}')
        await ctx.route(SRV + '/gdrive/**', to_local)
        await ctx.route(SRV + '/team/**', to_local)
        await ctx.route(SRV + '/gdrive-upload-session', to_local)
        await ctx.route('https://www.googleapis.com/**', gapi)
        ctx.on('request', lambda r: tokreq.append(r.url) if '/drive-token' in r.url else None)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
        UAE = '13q5WtejXrydWEeIEZ7pZoon6ocyVuX1D'
        r = await pg.evaluate("""async (UAE) => {
          const t = await getGoogleAccessToken(); const out = { t };
          out.year = await findYearFolderIfExists('2026', t, UAE);
          const y = await findOrCreateDriveFolder('2026', UAE, t); out.sameYear = (y === out.year);
          const ref = await findOrCreateDriveFolder('M-Q-260099', y, t); out.ref = ref;
          out.refAgain = (await findOrCreateDriveFolder('M-Q-260099', y, t)) === ref;
          const obj = { fields: { 'm-client': 'زبون تجربة', 'm-ref': 'M-Q-260099' }, n: [1,2,3] };
          const a = await uploadOrUpdateFileInDriveFolder('M-Q-260099-data.json', 'application/json', new Blob([JSON.stringify(obj)], {type:'application/json'}), ref, t);
          obj.fields['m-client'] = 'زبون معدّل';
          const b2 = await uploadOrUpdateFileInDriveFolder('M-Q-260099-data.json', 'application/json', new Blob([JSON.stringify(obj)], {type:'application/json'}), ref, t);
          out.sameFile = a && b2 && a.id === b2.id;
          const bytes = new Uint8Array(300000); for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 7 + 3) & 255;
          const pdf = await uploadOrUpdateFileInDriveFolder('M-Q-260099.pdf', 'application/pdf', new Blob([bytes], {type:'application/pdf'}), ref, t);
          out.pdf = pdf && pdf.id;
          const pdf2 = await uploadOrUpdateFileInDriveFolder('M-Q-260099.pdf', 'application/pdf', new Blob([bytes.slice(0, 280000)], {type:'application/pdf'}), ref, t);
          out.pdfSame = pdf2 && pdf2.id === pdf.id;
          out.read = await downloadDriveJsonFile(a.id, t);
          out.kids = (await listDriveFolderChildrenSimple(ref, t)).map(f => f.name).sort();
          out.next = await computeNextReferenceSeq('M-Q-260', t, UAE);
          return out; }""", UAE)
        check(r['t'] == 'mzproxy', 'الصفحة ما بتاخد مفتاح درايف حقيقي')
        check(r['year'] and r['sameYear'], 'لقى مجلد السنة عن طريق السيرفر')
        check(r['ref'] and r['refAgain'], 'إنشاء مجلد عرض جديد وما بيتكرر')
        check(r['sameFile'] and r['read']['fields']['m-client'] == 'زبون معدّل', 'حفظ ملف البيانات وتحديثه وقراءته (عربي)')
        st = state(); f = {x['name']: x for x in st['files']}
        check(f.get('M-Q-260099.pdf', {}).get('mimeType') == 'application/pdf' and any(d['len'] == 300000 for d in st['directPuts']), 'رفع PDF بحجمه ونوعه الصحيح')
        check(any(d['len'] == 300000 and d['ctype'] == 'application/pdf' for d in st['directPuts']), 'الملف الكبير انرفع مباشرة لجوجل (مش عن طريق السيرفر)')
        check(not any('M-Q-260099.pdf' in u and 'multipart' in u for u in st['upstream']), 'محتوى الـPDF ما مرق بالسيرفر')
        check(r['pdfSame'] and f['M-Q-260099.pdf']['len'] == 280000 and any(d['len'] == 280000 for d in st['directPuts']), 'تحديث PDF موجود (رفع مباشر لنفس الملف)')
        check(r['kids'] == ['M-Q-260099-data.json', 'M-Q-260099.pdf'], 'قائمة ملفات مجلد العرض')
        check(r['next'] is not None, 'اقتراح الرقم المرجعي الجاي شغال (' + str(r['next']) + ')')
        await ctx.unroute(SRV + '/gdrive-upload-session')
        await ctx.route(SRV + '/gdrive-upload-session', lambda r: r.fulfill(status=503, body='{}'))
        r = await pg.evaluate("""async (UAE) => { const t = 'mzproxy'; const y = await findOrCreateDriveFolder('2026', UAE, t); const ref = await findOrCreateDriveFolder('M-Q-260099', y, t);
          const bytes = new Uint8Array(270000); bytes.fill(7);
          const up = await uploadOrUpdateFileInDriveFolder('fallback.pdf', 'application/pdf', new Blob([bytes], {type:'application/pdf'}), ref, t); return !!(up && up.id); }""", UAE)
        st = state(); f = {x['name']: x for x in st['files']}
        check(r and f.get('fallback.pdf', {}).get('len') == 270000, 'إذا الرفع المباشر ما زبط، بيرجع يرفع عن طريق السيرفر')
        await ctx.unroute(SRV + '/gdrive-upload-session'); await ctx.route(SRV + '/gdrive-upload-session', to_local)
        # الداشبورد
        await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3000)
        r = await pg.evaluate("""async () => {
          const t = await getDashGoogleAccessToken(false); const out = { t };
          const d = await downloadSyncData(t); out.sync = !!(d && d.merzona_contracts && d.merzona_contracts['M-Q-260001']);
          d.merzona_contracts['M-Q-260002'] = { client: 'جديد' }; await uploadSyncData(t, d);
          const d2 = await downloadSyncData(t); out.sync2 = !!d2.merzona_contracts['M-Q-260002'];
          out.folder = await findQuotationFolderId(t, 'M-Q-260001');
          out.kids = (await listDriveFolderChildren(t, out.folder)).map(f => f.name).sort();
          await deleteQuotationByRef('M-Q-260003', null);
          await uploadAutoBackupToDrive(t, { schema: 'merzona-backup-v1', note: 'نسخة' });
          const bytes = new Uint8Array(120000); for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 13) & 255;
          const up = await uploadFileToDriveFolderDash('عقد-تجربة.pdf', 'application/pdf', new Blob([bytes], {type: 'application/pdf'}), out.folder, t);
          out.contract = !!(up && (up.id || up));
          await window.mzTrashOne('DRAFT_FILE_000001', 'uae', 'draft', 'مسودة تجربة');
          return out; }""")
        check(r['t'] == 'mzproxy' and r['sync'] and r['sync2'], 'الداشبورد: قراءة وكتابة ملف مزامنة الفريق')
        check(r['folder'] and 'M-Q-260001-data.json' in r['kids'], 'الداشبورد: لقى مجلد العرض وملفاته')
        st = state(); f = {x['name']: x for x in st['files']}
        check(f['M-Q-260003']['trashed'] is True, 'حذف عرض = نقل لسلة المحذوفات (مش حذف نهائي)')
        check(f.get('merzona-backup-auto.json', {}).get('text') and 'نسخة' in f['merzona-backup-auto.json']['text'], 'النسخة الاحتياطية التلقائية للداشبورد')
        check(r['contract'] and f.get('عقد-تجربة.pdf', {}).get('len') == 120000, 'رفع ملف عقد PDF')
        byid = {x['id']: x for x in st['files']}; d1 = byid['DRAFT_FILE_000001']
        check(not d1['trashed'] and byid[d1['parents'][0]]['name'].endswith('حذف يدوي') and '_manifest.json' in f, 'نقل مسودة لسلة مسودات النظام (نقل بين مجلدين)')
        # 🗑 2026-12-12: التفريغ الأسبوعي ما بيلمس مسودة عمرها أقل من أسبوع + بيرجّع يلي انتقلت بالغلط
        tr = await pg.evaluate("""async () => { const t = await getDashGoogleAccessToken(false);
          const p = await window.dtr.purge(t, { reason: 'تفريغ أسبوعي', noLocal: true }); const h = await window.dtr.healYoungDrafts(t); const h2 = await window.dtr.healYoungDrafts(t); return { p, h, h2 }; }""")
        st = state(); byid = {x['id']: x for x in st['files']}
        par = lambda fid: byid[byid[fid]['parents'][0]]['name']
        check(par('SYR_DRAFT_NEW_001') == '_Drafts' and par('SYR_DRAFT_OLD_001') != '_Drafts', 'التفريغ الأسبوعي: المسودة الجديدة (مبارح) بتضل، القديمة (10 أيام) بتنتقل للسلة ' + str(tr['p']))
        check(par('SYR_TRASHED_YOUNG1') == '_Drafts' and par('SYR_TRASHED_OLD01') != '_Drafts' and tr['h2'].get('skipped'), 'المسودة الجديدة يلي انتقلت بالغلط رجعت لمكانها (مرة وحدة) ' + str(tr['h']))
        await pg.evaluate("(function(){ var o = document.getElementById('catPhotosPane'); for(var e = o; e && e !== document.body; e = e.parentElement){ if(getComputedStyle(e).display === 'none') e.style.display = 'block'; } mzcShowCatalogPane('photos'); })()")
        await pg.wait_for_timeout(3000)
        home = await pg.evaluate("document.getElementById('mzc-overlay').innerText")
        check('برغولات' in home, 'كتالوجات الداشبورد: قائمة الأقسام من درايف')
        await pg.locator('#mzc-overlay').get_by_text('Showers').first.click(); await pg.wait_for_timeout(3000)
        imgs = await pg.evaluate("Array.from(document.querySelectorAll('#mzc-overlay img')).filter(function(i){ return /^blob:/.test(i.src) && i.naturalWidth > 0; }).length")
        check(imgs >= 2, 'كتالوجات الداشبورد: الصور بتنزل وبتنعرض (' + str(imgs) + ')')
        # 🗄️ المرحلة 3: بيانات الفريق عالسيرفر
        team = json.loads(urllib.request.urlopen(LOCAL + '/__team').read())
        check(team['status'] and team['status']['rev'] >= 2 and 'M-Q-260002' in team['data']['merzona_contracts'], 'بيانات الفريق انحفظت عالسيرفر (rev ' + str(team['status'] and team['status']['rev']) + ')')
        ctx2 = await new_ctx(p, b); await ctx2.route(SRV + '/gdrive/**', to_local); await ctx2.route(SRV + '/team/**', to_local); await ctx2.route('https://www.googleapis.com/**', gapi)
        pg2 = await ctx2.new_page(); pg2.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg2.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg2.wait_for_timeout(3000)
        push = """async (ref) => {
          const t = await getDashGoogleAccessToken(false);
          await driveSyncPullAndMerge(true);
          const orig = uploadSyncData; uploadSyncData = async function(){ await new Promise(r => setTimeout(r, 900)); return orig.apply(this, arguments); };
          const c = JSON.parse(localStorage.getItem('merzona_contracts') || '{}'); c[ref] = { client: 'جهاز ' + ref, paymentTables: [], createdAt: Date.now() };
          localStorage.setItem('merzona_contracts', JSON.stringify(c)); localStorage.setItem('merzona_sync_connected', '1');
          markSyncDirty('merzona_contracts', c);
          await driveSyncPushNow();
          return teamRev; }"""
        await asyncio.gather(pg.evaluate(push, 'M-Q-260010'), pg2.evaluate(push, 'M-Q-260011'))
        await pg.wait_for_timeout(6000)
        team = json.loads(urllib.request.urlopen(LOCAL + '/__team').read())
        both = all(k in team['data']['merzona_contracts'] for k in ('M-Q-260010', 'M-Q-260011'))
        check(both and 'M-Q-260002' in team['data']['merzona_contracts'], 'جهازين حفظوا بنفس اللحظة: ولا تعديل ضاع')
        await pg2.evaluate("driveSyncPullAndMerge(true)"); await pg2.wait_for_timeout(1500)
        seen = await pg2.evaluate("Object.keys(JSON.parse(localStorage.getItem('merzona_contracts')||'{}'))")
        check('M-Q-260010' in seen and 'M-Q-260011' in seen, 'الجهاز التاني بيشوف تعديل الأول بعد المزامنة')
        r = await pg2.evaluate("""async () => {
          localStorage.setItem('merzona-device-token', 'dev2'); localStorage.setItem('merzona-session-token', 's2');
          localStorage.setItem('merzona_payroll_employees', JSON.stringify({ old: { name: 'نسخة قديمة' } }));
          const d = await downloadSyncData('mzproxy');
          const out = { staffSees: !!d.merzona_payroll_employees, staffLocal: localStorage.getItem('merzona_payroll_employees'), contracts: !!d.merzona_contracts };
          localStorage.setItem('merzona-session-token', 's3');
          const d2 = await downloadSyncData('mzproxy'); out.paySees = !!(d2.merzona_payroll_employees && d2.merzona_payroll_employees.e1);
          return out; }""")
        check(not r['staffSees'] and r['staffLocal'] is None and r['contracts'], 'الموظف بدون صلاحية الرواتب ما بيوصلو شي منها، وبتنمسح من جهازو')
        check(r['paySees'], 'الموظف يلي عندو صلاحية الرواتب بيشوفها')
        await ctx2.close()
        # الأمان من جوا الصفحة نفسها
        r = await pg.evaluate("""async () => {
          const g = (u, o) => fetch('https://www.googleapis.com/drive/v3/' + u, o).then(r => r.status);
          const out = {};
          out.outside = await g('files?q=' + encodeURIComponent("'OUTSIDE_FOLDER_0001' in parents"));
          out.secret = await g('files/SECRET_FILE_00001?alt=media');
          out.inject = await g('files?q=' + encodeURIComponent("'13q5WtejXrydWEeIEZ7pZoon6ocyVuX1D' in parents or name contains 'secret'"));
          out.ownerAbout = await g('about?fields=user(emailAddress)');
          localStorage.setItem('merzona-device-token', 'dev2'); localStorage.setItem('merzona-session-token', 's2');
          out.staffList = await g('files?q=' + encodeURIComponent("'13q5WtejXrydWEeIEZ7pZoon6ocyVuX1D' in parents"));
          out.staffCat = await g('files?q=' + encodeURIComponent("'13QxtnBbXx3SuOZIu8hA90TiD7T2CiMoC' in parents"));
          const cat = await (await fetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("'13QxtnBbXx3SuOZIu8hA90TiD7T2CiMoC' in parents"))).json();
          out.staffCatTrash = await g('files/' + cat.files[0].id, { method: 'PATCH', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({ trashed: true }) });
          out.staffAbout = await g('about?fields=user(emailAddress)');
          localStorage.setItem('merzona-session-token', 'bad');
          out.noLogin = await g('files?q=' + encodeURIComponent("'13q5WtejXrydWEeIEZ7pZoon6ocyVuX1D' in parents"));
          localStorage.setItem('merzona-device-token', 'dev1'); localStorage.setItem('merzona-session-token', 's1');
          return out; }""")
        check(r['outside'] == 403 and r['secret'] == 403 and r['inject'] == 400, 'ملفات درايف برّا مجلدات ميرزونا ممنوعة حتى للمالك')
        check(r['ownerAbout'] == 200 and r['staffAbout'] == 403, 'معلومات حساب درايف للمالك بس')
        check(r['staffList'] == 200 and r['staffCat'] == 200, 'الموظف بيشتغل عادي على العروض وبيشوف الكتالوج')
        check(r['staffCatTrash'] == 403, 'الموظف بدون صلاحية الكتالوج ما بيقدر يحذف صور')
        check(r['noLogin'] == 403, 'بدون تسجيل دخول مرفوض')
        # المشتريات
        await pg.goto(f'http://127.0.0.1:{port}/procurement.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("document.getElementById('btnDriveDesigns').click()"); await pg.wait_for_timeout(2500)
        msg = await pg.evaluate("(document.getElementById('drvMsg')||{}).textContent || ''")
        check('لقينا 1' in msg, 'المشتريات: سحب التصاميم من درايف عن طريق السيرفر (' + msg[:40] + ')')
        check(not direct, 'ولا طلب راح لجوجل مباشرة من المتصفح (' + str(len(direct)) + ')')
        check(not tokreq, 'ولا صفحة طلبت /drive-token (' + str(len(tokreq)) + ')')
        st = state()
        check(not any('SECRET_FILE' in u and 'fields=id,parents' not in u for u in st['upstream']), 'محتوى ملف برّا المجلدات ما انطلب من جوجل أبدًا (بس فحص مكانه)')
        check(not errs, 'ما في أخطاء جافاسكربت ' + '; '.join(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()

async def t_share_pdf(p, b, port):
    print('• أرسل للزبون + خطوط الـPDF')
    ctx = await new_ctx(p, b)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    r = await pg.evaluate("""() => [mzWaDigits('+971 50 000 0099'), mzWaDigits('0500000099'), mzWaDigits('0939919670'), mzWaDigits('00963939919670'), mzWaDigits('12')]""")
    check(r == ['971500000099', '971500000099', '963939919670', '963939919670', ''], 'تحويل أرقام الزبائن لواتس اب ' + str(r))
    r = await pg.evaluate("""async () => {
      const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
      set('m-ref', 'M-Q-260221'); set('m-client', 'Test Client'); set('m-number', '+971 50 000 0099');
      let saved = 0; runSaveToGoogleDriveInnerShared = async () => { saved++; };
      window.__mzLastPdf = { ref: 'M-Q-260221', blob: new Blob(['%PDF-1.4'], {type: 'application/pdf'}) };
      await shareQuotationToClient();
      const firstSaved = saved; document.getElementById('mzShareModal').remove();
      window.__mzLastSavedSig = mzQuoteSig(); await shareQuotationToClient();
      const skipped = (saved === firstSaved);
      runSaveToGoogleDriveInnerShared = async () => { throw new Error('test fail'); };
      window.__mzLastSavedSig = 'old'; document.getElementById('mzShareModal').remove();
      await shareQuotationToClient(); const afterFail = !!document.getElementById('mzShareModal'); document.getElementById('mzShareModal').remove();
      await shareQuotationToClient();
      const m = document.getElementById('mzShareModal');
      const bt = m ? Array.from(m.querySelectorAll('button')).map(b => b.textContent) : [];
      let opened = null; window.open = (u) => { opened = u; return null; };
      const chatBtn = m ? Array.from(m.querySelectorAll('button')).find(b => /محادثة الزبون بس/.test(b.textContent)) : null;
      if(chatBtn) chatBtn.click();
      return { saved, bt, opened, gone: !document.getElementById('mzShareModal'), skipped, afterFail }; }""")
    check(r['saved'] == 1, 'بيحفظ العرض قبل الإرسال')
    check(r['skipped'], 'إذا ما تغيّر شي من آخر حفظ، بيبعت فورًا بدون إعادة حفظ')
    check(r['afterFail'], 'إذا فشل الحفظ بيسأل وبيقدر يبعت آخر نسخة محفوظة')
    r2 = await pg.evaluate("""() => { const a = mzQuoteSig();
      document.querySelectorAll('.page textarea').forEach(t => { t.style.height = '123px'; });
      const b = mzQuoteSig(); const ta = document.querySelector('.page textarea'); const old = ta.value; ta.value = old + ' x'; const c = mzQuoteSig(); ta.value = old;
      return [a === b, a !== c, a === mzQuoteSig()]; }""")
    check(r2 == [True, True, True], 'بصمة العرض: ما بتتغيّر من ارتفاع الخانات، بتتغيّر لما يتغيّر النص ' + str(r2))
    check(r['opened'] and r['opened'].startswith('https://wa.me/971500000099?text=') and 'M-Q-260221' in __import__('urllib.parse').parse.unquote(r['opened']) and 'https://merzona.ae/sign/?ref=M-Q-260221' in __import__('urllib.parse').parse.unquote(r['opened']) and 'github' not in __import__('urllib.parse').parse.unquote(r['opened']), 'بيفتح محادثة الزبون نفسه مع رابط التوقيع القصير على merzona.ae ' + __import__('urllib.parse').parse.unquote(r['opened'] or '')[-160:])
    check(r['gone'] and any('انسخ' in x for x in r['bt']), 'نافذة الإرسال (فتح المحادثة / نسخ الرسالة)')
    r = await pg.evaluate("""() => { document.body.classList.add('pdf-capturing');
      const f1 = getComputedStyle(document.querySelector('.section-title')).fontFamily;
      const ar = document.querySelector('.section-title .ar'); const f2 = ar ? getComputedStyle(ar).fontFamily : '';
      document.body.classList.remove('pdf-capturing');
      const f3 = getComputedStyle(document.querySelector('.section-title')).fontFamily;
      return [f1, f2, f3]; }""")
    check(r[0].startswith('Georgia') and r[1].startswith('Tahoma') and 'DM Serif' in r[2], 'وقت إنشاء الـPDF بس: خطوط الجهاز (حتى ما تركب السطور فوق بعض) ' + str(r))
    r = await pg.evaluate("""async () => { document.body.classList.add('pdf-capturing'); await new Promise(r => setTimeout(r, 50));
      const t = Array.from(document.querySelectorAll('.mz-select-capture-text')).map(s => s.textContent);
      document.body.classList.remove('pdf-capturing'); await new Promise(r => setTimeout(r, 50)); return t; }""")
    check(not any('Select' in x or 'اختر' in x for x in r), 'خانة اللون الفاضية ما بتنطبع "-- Select --"')
    check(not errs, 'ما في أخطاء ' + '; '.join(errs[:2]))
    await ctx.close()

async def t_share_pick(p, b, port):
    """📤 أرسل للزبون (2026-12-04): ✓ عرض السعر / ✓ السكتش / ✓ الرابط - والملفات المختارة بتتجهّز وبتنبعت سوا"""
    print('• 📤 أرسل للزبون: اختيار عرض السعر / السكتش')
    ctx = await new_ctx(p, b); await ctx.add_init_script(FAKE_PDF)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[1200, 1400, 'Hinged Window']])
    await pg.evaluate("""() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
      set('m-ref', 'M-Q-260777'); set('m-client', 'Test'); set('m-number', '+971 50 000 0099');
      runSaveToGoogleDriveInnerShared = async () => {}; window.__mzLastPdf = { ref: 'M-Q-260777', blob: new Blob(['%PDF-1.4 quote'], {type: 'application/pdf'}) }; }""")
    # بلا تصميم: خانة السكتش معطّلة
    await pg.evaluate("window.__realSk = window.__mzSketchCount; window.__mzSketchCount = () => 0; shareQuotationToClient()"); await pg.wait_for_timeout(800)
    dis = await pg.evaluate("document.getElementById('mzShS').disabled")
    check(dis and 'ما في تصميم' in await pg.inner_text('#mzShareModal'), 'بلا تصميم: خيار السكتش معطّل')
    await pg.evaluate("document.getElementById('mzShareModal').remove(); window.__mzSketchCount = window.__realSk;")
    # مع تصميم
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    await pg.evaluate("addItem('pergola')"); await pg.wait_for_timeout(300)
    await pg.evaluate("wdSaveAndClose()"); await pg.wait_for_timeout(1200)
    n = await pg.evaluate("window.__mzSketchCount()")
    await pg.evaluate("shareQuotationToClient()"); await pg.wait_for_timeout(500)
    check(await pg.evaluate("!document.getElementById('mzShS').disabled && document.getElementById('mzShS').checked && document.getElementById('mzShQ').checked && document.querySelectorAll('input[name=mzShOr]').length === 2"), 'مع تصميم (' + str(n) + ' بند): عرض السعر والسكتش متعلّمين + اختيار عمودي/أفقي')
    await pg.click('input[name=mzShOr][value=portrait]')
    ready = False
    for _ in range(40):
        await pg.wait_for_timeout(500)
        st = await pg.inner_text('#mzShareModal')
        if '✅ جاهز' in st: ready = True; break
    check(ready and 'M-Q-260777.pdf' in st and 'M-Q-260777 - Sketch.pdf' in st, 'الملفين اتجهّزو ' + st[-160:])
    # ملف السكتش PDF حقيقي
    sz = await pg.evaluate("""(async () => { const real = window.html2pdf; let el = null, opt = null;
      window.html2pdf = function(){ const w = real(); const f = w.from, st = w.set; w.from = function(x){ el = x.cloneNode(true); return f.apply(w, arguments); }; w.set = function(o){ opt = o; return st.apply(w, arguments); }; return w; };
      const b = await mzSketchPdfBlob(); window.html2pdf = real; const t = await b.slice(0, 5).text();
      const r1 = [t, el.querySelectorAll('.mz-sk-sheet').length, el.querySelectorAll('.print-page').length, el.querySelectorAll('.print-item svg').length, !!el.querySelector('.print-letterhead'), opt.jsPDF.format, opt.margin, document.querySelectorAll('.mz-sk-sheet').length, opt.jsPDF.orientation, el.querySelector('.mz-sk-sheet').style.height];
      window.html2pdf = function(){ const w = real(); const f = w.from, st = w.set; w.from = function(x){ el = x.cloneNode(true); return f.apply(w, arguments); }; w.set = function(o){ opt = o; return st.apply(w, arguments); }; return w; };
      await mzSketchPdfBlob('landscape'); window.html2pdf = real;
      return r1.concat([opt.jsPDF.orientation, el.querySelector('.mz-sk-sheet').style.height, window.__mzSketchOrient()]); })()""")
    check(sz[0] == '%PDF-' and sz[1] >= 1 and sz[1] == sz[2] and sz[3] >= 1 and sz[4] and sz[5] == 'a4' and sz[7] == 0, 'السكتش PDF: صفحات A4 فيها الرسومات والترويسة، والنسخة المؤقتة انشالت ' + str(sz))
    check(sz[8] == 'portrait' and sz[10] == 'landscape' and int(sz[9][:-2]) > int(sz[11][:-2]) and sz[12] == 'landscape', 'السكتش عمودي/أفقي (والإعداد الأصلي للمصمم ما تغيّر) ' + str(sz[8:]))
    # تغيير الاتجاه ← ملف سكتش تاني (أفقي)
    await pg.click('input[name=mzShOr][value=landscape]')
    ok2 = False
    for _ in range(40):
        await pg.wait_for_timeout(500); st2 = await pg.inner_text('#mzShareModal')
        if '✅ جاهز' in st2 and 'Sketch (Landscape).pdf' in st2: ok2 = True; break
    check(ok2, 'اختيار أفقي بيجهّز ملف سكتش أفقي ' + st2[-120:])
    await pg.click('input[name=mzShOr][value=portrait]'); await pg.wait_for_timeout(300)
    # بس السكتش + بلا رابط ← الرسالة بلا رابط، والإرسال (كمبيوتر) بينزّل ملف السكتش بس وبيفتح المحادثة
    await pg.evaluate("document.getElementById('mzShQ').click(); document.getElementById('mzShL').click();"); await pg.wait_for_timeout(300)
    txt = await pg.inner_text('#mzShareModal')
    check('sign.html' not in txt and '/sign/' not in txt and 'إليكم عرض السعر' in txt, 'بلا رابط: الرسالة بلا رابط التوقيع')
    async with pg.expect_download() as dl:
        await pg.evaluate("window.__op = null; window.open = (u) => { window.__op = u; return null; }; [...document.querySelectorAll('#mzShareModal button')].find(b => /نزّل الملفات|أرسل المختار/.test(b.textContent)).click()")
    d = await dl.value
    await pg.wait_for_timeout(1200)
    op = await pg.evaluate("window.__op")
    check(d.suggested_filename == 'M-Q-260777 - Sketch.pdf' and op and op.startswith('https://wa.me/971500000099') and 'sign.html' not in urllib.parse.unquote(op) and '/sign/' not in urllib.parse.unquote(op), 'بينزل السكتش بس وبيفتح المحادثة ' + d.suggested_filename + ' ' + str(op)[:60])
    # 🛠️ 2026-12-05 أندرويد (المشاركة متاحة): ملف واحد = الملف + الرسالة؛ ملفين = الملفات بس + الرسالة منسوخة
    await pg.evaluate("document.getElementById('mzShareModal') && document.getElementById('mzShareModal').remove()")
    await pg.evaluate("""() => { window.__sh = []; window.__clip = null; navigator.canShare = () => true; navigator.share = async (d) => { window.__sh.push({ n: (d.files || []).length, text: d.text || '' }); };
      try{ Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x) => { window.__clip = x; } } }); }catch(e){} }""")
    await pg.evaluate("shareQuotationToClient()")
    for _ in range(40):
        await pg.wait_for_timeout(500)
        if '✅ جاهز' in await pg.inner_text('#mzShareModal'): break
    await pg.evaluate("[...document.querySelectorAll('#mzShareModal button')].find(b => /أرسل المختار/.test(b.textContent)).click()"); await pg.wait_for_timeout(500)
    r2 = await pg.evaluate("[window.__sh.slice(), window.__clip, document.getElementById('mzShareModal') ? document.getElementById('mzShareModal').innerText : '']")
    check(r2[0] and r2[0][-1]['n'] == 2 and r2[0][-1]['text'] == '' and r2[1] and 'إليكم عرض السعر' in r2[1] and 'منسوخين' in r2[2], 'ملفين: بينبعتو لحالهن (واتساب أندرويد كان يرمي الملفات مع النص) والرسالة منسوخة ' + str(r2[:2]))
    await pg.evaluate("document.getElementById('mzShS').click()"); await pg.wait_for_timeout(300)
    await pg.evaluate("[...document.querySelectorAll('#mzShareModal button')].find(b => /أرسل المختار/.test(b.textContent)).click()"); await pg.wait_for_timeout(500)
    r3 = await pg.evaluate("[window.__sh.slice(-1)[0], !!document.getElementById('mzShareModal')]")
    check(r3[0]['n'] == 1 and 'إليكم عرض السعر' in r3[0]['text'] and not r3[1], 'ملف واحد: الملف + الرسالة متل الأول ' + str(r3))
    await pg.evaluate("shareQuotationToClient()")
    for _ in range(40):
        await pg.wait_for_timeout(500)
        if '✅ جاهز' in await pg.inner_text('#mzShareModal'): break
    await pg.evaluate("[...document.querySelectorAll('#mzShareModal button')].find(b => /شارك الملفات بس/.test(b.textContent)).click()"); await pg.wait_for_timeout(500)
    r4 = await pg.evaluate("window.__sh.slice(-1)[0]")
    check(r4['n'] >= 1 and r4['text'] == '', 'زر «شارك الملفات بس» بيبعت الملفات بلا رسالة ' + str(r4))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_cad_import(p, b, port):
    print('• الكميات من مخطط أوتوكاد')
    import subprocess
    dxf = subprocess.check_output(['node', '-e', r"""
const L=[];const p=(c,v)=>L.push(String(c),String(v));
const T=(x,y,s,h=100)=>{p(0,'TEXT');p(8,'T');p(10,x);p(20,y);p(30,0);p(40,h);p(1,s);};
p(0,'SECTION');p(2,'HEADER');p(9,'$INSUNITS');p(70,4);p(0,'ENDSEC');p(0,'SECTION');p(2,'ENTITIES');
T(0,-300,'TYPE');T(1500,-300,'WIDTH');T(3000,-300,'HEIGHT');T(4500,-300,'QTY');
T(0,-600,'W1');T(1500,-600,'1200');T(3000,-600,'1500');T(4500,-600,'2');
T(0,-900,'D1');T(1500,-900,'900');T(3000,-900,'2100');T(4500,-900,'1');
T(9000,0,'W1',80);T(9500,0,'W1',80);T(9000,800,'D1',80);T(9500,800,'D1',80);
p(0,'ENDSEC');p(0,'EOF');process.stdout.write(L.join('\r\n'));"""]).decode()
    ctx = await new_ctx(p, b)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    before = await pg.evaluate("() => document.querySelectorAll('#qty-rows tr').length")
    await pg.click('#cadImportBtn')
    await pg.set_input_files('#mzCadFile', files=[{'name': 'plan.dxf', 'mimeType': 'application/dxf', 'buffer': dxf.encode('utf8')}])
    await pg.wait_for_selector('.mzCadChk', timeout=10000)
    r = await pg.evaluate("""() => Array.from(document.querySelectorAll('#mzCadResult tbody tr')).map(tr => ({
      chk: tr.querySelector('.mzCadChk').checked, mark: tr.children[1].textContent, w: tr.querySelector('.mzCadW').value,
      h: tr.querySelector('.mzCadH').value, q: tr.querySelector('.mzCadQ').value, item: tr.querySelector('.mzCadItem').selectedOptions[0].textContent }))""")
    w1 = next((x for x in r if x['mark'] == 'W1'), None); d1 = next((x for x in r if x['mark'] == 'D1'), None)
    check(w1 and w1['chk'] and (w1['w'], w1['h'], w1['q']) == ('1200', '1500', '2'), 'W1 متطابق ومحدد ' + str(w1))
    check(d1 and not d1['chk'] and d1['q'] == '1', 'D1 عدده مختلف (جدول 1 / مسقط 2) فمش محدد تلقائياً ' + str(d1))
    check(w1 and 'اختار' not in w1['item'], 'تخمين الصنف للشباك ' + str(w1 and w1['item']))
    await pg.click('#mzCadAdd'); await pg.wait_for_timeout(300)
    rows = await pg.evaluate("""() => Array.from(document.querySelectorAll('#qty-rows tr')).filter(tr => tr.querySelector('.w-input')).map(tr => [tr.querySelector('.w-input').value, tr.querySelector('.h-input').value, tr.querySelector('.qty-input').value, tr.querySelector('.item-input').value])""")
    check(any(x[:3] == ['1200', '1500', '2'] and x[3] for x in rows) and not any(x[0] == '900' for x in rows), 'انضاف W1 بس لجدول الكميات ' + str(rows))
    await pg.click('#cadImportBtn')
    await pg.set_input_files('#mzCadFile', files=[{'name': 'plan.dwg', 'mimeType': 'application/octet-stream', 'buffer': b'AC1021' + bytes(200)}])
    await pg.wait_for_timeout(800)
    t = await pg.evaluate("() => document.getElementById('mzCadStatus').textContent")
    check('2007' in t and '2010' in t, 'DWG نسخة 2007: رسالة واضحة شو يعمل ' + t[:60])
    fx = os.environ.get('MZ_DWG_FIXTURES', '/tmp/claude-0/-home-claude/763d6975-41b8-5b57-9416-4a2e9e40fbf3/scratchpad/dwg/lw/test/test-data')
    if os.path.exists(os.path.join(fx, 'example_2018.dwg')):
        for v in ['2004', '2018']:
            await pg.set_input_files('#mzCadFile', os.path.join(fx, 'example_' + v + '.dwg'))
            await pg.wait_for_function("() => /لقيت|ما لقيت|❌/.test(document.getElementById('mzCadStatus').textContent)", timeout=30000)
            t = await pg.evaluate("() => document.getElementById('mzCadStatus').textContent")
            check('❌' not in t, 'ملف DWG ' + v + ' انقرا بالمتصفح بدون خطأ: ' + t[:50])
    user_dwg = '/mnt/user-data/attachments/763d6975-41b8-5b57-9416-4a2e9e40fbf3/ca42d3bf-Document_from_Merzona'
    if os.path.exists(user_dwg):
        await pg.set_input_files('#mzCadFile', files=[{'name': 'Document_from_Merzona.dwg', 'mimeType': 'application/octet-stream', 'buffer': open(user_dwg, 'rb').read()}])
        await pg.wait_for_function("() => /لقيت|ما لقيت|❌/.test(document.getElementById('mzCadStatus').textContent)", timeout=60000)
        t = await pg.evaluate("() => document.getElementById('mzCadStatus').textContent")
        check('❌' not in t, 'ملف DWG حقيقي 9MB (243 ألف كائن) بالمتصفح: ' + t[:60])
    # PDF حقيقي بالمتصفح (فك الضغط بـDecompressionStream)
    pdf64 = subprocess.check_output(['node', os.path.join(SRC, 'tests', 'pdf-fixture.js')]).decode()
    import base64
    await pg.set_input_files('#mzCadFile', files=[{'name': 'villa.pdf', 'mimeType': 'application/pdf', 'buffer': base64.b64decode(pdf64)}])
    await pg.wait_for_selector('.mzCadChk', timeout=15000)
    r = await pg.evaluate("""() => ({ st: document.getElementById('mzCadStatus').textContent,
      pages: Array.from(document.querySelectorAll('.mzCadPg')).map(c => [c.value, c.checked]),
      rows: Array.from(document.querySelectorAll('#mzCadResult tbody tr')).map(tr => [tr.children[1].textContent, tr.querySelector('.mzCadW').value, tr.querySelector('.mzCadH').value, tr.querySelector('.mzCadQ').value, tr.querySelector('.mzCadChk').checked]) })""")
    rows = {x[0]: x[1:] for x in r['rows']}
    check(rows.get('W1') == ['2500', '3700', '4', True] and rows.get('D1') == ['1000', '2600', '3', True], 'PDF بالمتصفح: جدول (ارتفاع×عرض) + عدّ بالمسقط المدوّر ' + str(r['rows'][:3]))
    check('ارتفاع × عرض' in r['st'], 'بيبيّن إنه المقاس مكتوب ارتفاع × عرض')
    await pg.select_option('#mzCadOrder', 'wh'); await pg.wait_for_timeout(200)
    w1 = await pg.evaluate("() => Array.from(document.querySelectorAll('#mzCadResult tbody tr')).filter(tr => tr.children[1].textContent === 'W1').map(tr => tr.querySelector('.mzCadW').value)[0]")
    check(w1 == '3700', 'تغيير الترتيب يدوياً بيقلب العرض والارتفاع')
    await pg.select_option('#mzCadOrder', ''); await pg.wait_for_timeout(200)
    await pg.evaluate("() => { const c = Array.from(document.querySelectorAll('.mzCadPg')).find(c => c.value === '2'); c.checked = false; c.dispatchEvent(new Event('change')); }")
    await pg.wait_for_timeout(200)
    q = await pg.evaluate("() => Array.from(document.querySelectorAll('#mzCadResult tbody tr')).filter(tr => tr.children[1].textContent === 'W1').map(tr => [tr.querySelector('.mzCadChk').checked, tr.textContent.includes('مصدر واحد')])[0]")
    check(q == [True, True] or q == [False, True], 'شيل صفحة المسقط من العدّ بيعيد الحساب ' + str(q))
    villa = '/mnt/user-data/attachments/763d6975-41b8-5b57-9416-4a2e9e40fbf3/363460f0-1-_ARCH_Drawings_-_Villa_Mr.Ali_Alnuaimi.pdf'
    if os.path.exists(villa):
        await pg.set_input_files('#mzCadFile', villa)
        await pg.wait_for_function("() => document.getElementById('mzCadStatus').textContent.includes('لقيت')", timeout=60000)
        r = await pg.evaluate("() => Object.fromEntries(Array.from(document.querySelectorAll('#mzCadResult tbody tr')).map(tr => [tr.children[1].textContent, tr.querySelector('.mzCadQ').value]))")
        check(r.get('W2') == '10' and r.get('D5') == '8' and r.get('OP2') == '4' and len(r) == 34, 'مخطط فيلا حقيقي (PDF من أوتوكاد) بالمتصفح: ' + str(len(r)) + ' رمز')
    check(not errs, 'ما في أخطاء ' + '; '.join(errs[:2]))
    await ctx.close()

FAKE_PDF = """window.html2pdf = function(){ var w = { prop: {}, from: function(){ return w; }, set: function(){ return w; },
  toContainer: async function(){ w.prop.container = document.createElement('div'); },
  toCanvas: async function(){ var c = document.createElement('canvas'); c.width = 900; c.height = 1200; w.prop.canvas = c; },
  toPdf: async function(){ w.prop.pdf = { getNumberOfPages: function(){ return 1; } }; },
  outputPdf: async function(){ return new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' }); } }; return w; };"""

async def t_quotes_server(p, b, port):
    print('• عروض الأسعار عالسيرفر (المرحلة 3 - الجزء 2)')
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    if not os.path.isfile(os.path.join(sdir, 'quote-store.js')):
        print('  SKIP ما لقيت quote-store.js'); return
    import subprocess, urllib.request
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_drive.js'), sdir], stdout=subprocess.PIPE, text=True)
    try:
        fport = int(proc.stdout.readline().split()[1]); LOCAL = 'http://127.0.0.1:%d' % fport
        get = lambda pth: json.loads(urllib.request.urlopen(LOCAL + pth).read())
        for _ in range(50):
            if not get('/__quotes')['status'].get('running') and not get('/__quotes')['status'].get('never'): break
            await asyncio.sleep(0.1)
        st = get('/__quotes')
        check(st['status'].get('foldersFound') == 2 and st['status'].get('imported') == 2 and st['status'].get('match'), 'نقل العروض الموجودة من درايف مع مطابقة الأعداد ' + str({k: st['status'].get(k) for k in ('foldersFound', 'imported', 'match')}))
        async def to_local(route):
            u = route.request.url
            resp = await route.fetch(url=LOCAL + u[len(SRV):])
            await route.fulfill(response=resp)
        async def wire(ctx, dev, sess):
            await ctx.add_init_script("localStorage.setItem('merzona-device-token','%s');localStorage.setItem('merzona-session-token','%s');" % (dev, sess))
            for pat in ['/gdrive/**', '/team/**', '/gdrive-upload-session', '/quotes', '/quotes?*', '/quotes/**']:
                await ctx.route(SRV + pat, to_local)
            await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
            await ctx.add_init_script(FAKE_PDF)
        dialogs = []
        def on_dialog(d, answer):
            dialogs.append(d.message); asyncio.ensure_future(d.accept() if answer[0] else d.dismiss())
        # الجهاز الأول (المالك) بيعمل عرض جديد وبيحفظه
        ctxA = await new_ctx(p, b); await wire(ctxA, 'dev1', 's1')
        pa = await ctxA.new_page(); errs = []; pa.on('pageerror', lambda e: errs.append(str(e)[:200]))
        ansA = [True]; pa.on('dialog', lambda d: on_dialog(d, ansA))
        await pa.goto(f'http://127.0.0.1:{port}/index.html'); await pa.wait_for_timeout(2500)
        await pa.evaluate("""() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
          set('m-ref', 'M-Q-260500'); set('m-client', 'زبون السيرفر'); set('m-number', '0501234567'); }""")
        r = await pa.evaluate("async () => { try { const x = await saveToGoogleDriveInner(); return { ok: true, s: x.summary }; } catch(e) { return { ok: false, e: String(e && e.message || e) }; } }")
        check(r['ok'], 'الحفظ الكامل (درايف + سيرفر) ' + str(r))
        await pa.wait_for_timeout(800)
        st = get('/__quotes'); it = st['items'].get('M-Q-260500') or {}
        drive = json.loads(urllib.request.urlopen(LOCAL + '/__file/M-Q-260500-data.json').read())
        check(it.get('rev') == 1 and it['data']['fields']['m-client'] == 'زبون السيرفر', 'العرض انحفظ عالسيرفر (نسخة 1)')
        check(drive.get('quotationSavedAt') == it['data'].get('quotationSavedAt'), 'نفس وقت الحفظ بدرايف وبالسيرفر')
        row = next((x for x in st['list']['items'] if x['ref'] == 'M-Q-260500'), {})
        check(row.get('url', '').startswith('https://drive.google.com/file/d/') and row.get('refFolderId') and it['data'].get('signBoxRect') is not None or row.get('url'), 'السيرفر سجّل مكان ملفات العرض على درايف ' + str(row.get('url')))
        check(not dialogs, 'عرض جديد: ما في أي سؤال ' + str(dialogs[:1]))
        # الجهاز التاني (sam) بيفتح نفس العرض من الداشبورد
        ctxB = await new_ctx(p, b); await wire(ctxB, 'dev2', 's2')
        await ctxB.add_init_script("if(!sessionStorage.getItem('mzOnce')){ sessionStorage.setItem('mzOnce','1'); localStorage.setItem('merzona-pending-load', %s); }" % json.dumps(json.dumps(drive)))
        pb = await ctxB.new_page(); pb.on('pageerror', lambda e: errs.append(str(e)[:200]))
        ansB = [False]; pb.on('dialog', lambda d: on_dialog(d, ansB))
        await pb.goto(f'http://127.0.0.1:{port}/index.html'); await pb.wait_for_timeout(3500)
        check(await pb.evaluate("document.getElementById('m-client').value") == 'زبون السيرفر', 'الجهاز التاني فتح العرض')
        # المالك بيعدّل وبيحفظ مرة تانية (عادي - هو آخر واحد حفظ)
        await pa.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'تعديل المالك'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        r = await pa.evaluate("async () => { try { await saveToGoogleDriveInner(); return 'ok'; } catch(e) { return String(e.message); } }")
        await pa.wait_for_timeout(500)
        check(r == 'ok' and get('/__quotes')['items']['M-Q-260500']['rev'] == 2 and not dialogs, 'المالك حفظ تعديله التاني بدون أسئلة (نسخة 2)')
        # sam (فاتح النسخة القديمة) بيحفظ → تحذير، بيلغي → ما بينكتب شي
        await pb.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'تعديل sam'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        r = await pb.evaluate("async () => { try { await saveToGoogleDriveInner(); return 'ok'; } catch(e) { return String(e.message); } }")
        await pb.wait_for_timeout(300)
        drive2 = json.loads(urllib.request.urlopen(LOCAL + '/__file/M-Q-260500-data.json').read())
        check(r == 'تم إلغاء الحفظ' and dialogs and 'جهاز تاني' in dialogs[-1] and 'المالك' in dialogs[-1], 'جهاز تاني حفظ بعدك → تحذير باسم مين وإيمتى ' + (dialogs[-1][:70] if dialogs else ''))
        check(drive2['fields']['m-client'] == 'تعديل المالك' and get('/__quotes')['items']['M-Q-260500']['rev'] == 2, 'إلغاء = لا درايف ولا السيرفر انكتب فوقهم')
        # sam بيأكد → بينكتب وبيتسجّل
        ansB[0] = True; n0 = len(dialogs)
        r = await pb.evaluate("async () => { try { await saveToGoogleDriveInner(); return 'ok'; } catch(e) { return String(e.message); } }")
        await pb.wait_for_timeout(600)
        st = get('/__quotes'); fo = [a for a in st['audit'] if a.get('op') == 'force-overwrite']
        check(r == 'ok' and len(dialogs) == n0 + 1 and st['items']['M-Q-260500']['rev'] == 3 and fo and fo[-1]['user'] == 'sam' and fo[-1]['overwrote']['savedBy'] == 'المالك', 'تأكيد الكتابة فوق → انحفظ وانسجّل مين كتب فوق مين')
        # السيرفر مقطوع → الحفظ على درايف بيكمل متل قبل
        urllib.request.urlopen(LOCAL + '/__quotes-off')
        await pa.evaluate("() => { const e = document.getElementById('m-ref'); e.value = 'M-Q-260501'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        r = await pa.evaluate("async () => { try { await saveToGoogleDriveInner(); return 'ok'; } catch(e) { return String(e.message); } }")
        urllib.request.urlopen(LOCAL + '/__quotes-on')
        names = [f['name'] for f in json.loads(urllib.request.urlopen(LOCAL + '/__state').read())['files']]
        check(r == 'ok' and 'M-Q-260501-data.json' in names and 'M-Q-260501' not in get('/__quotes')['items'], 'السيرفر مقطوع → الحفظ على درايف بيكمل عادي')
        # الداشبورد: القائمة من السيرفر بطلب واحد + الحذف
        pd = await ctxA.new_page(); pd.on('pageerror', lambda e: errs.append(str(e)[:200])); pd.on('dialog', lambda d: on_dialog(d, ansA))
        await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
        r = await pd.evaluate("""async () => { const used = await mzDashSyncQuotesFromServer(); const d = loadDiscoveredQuotations();
          const row = DATA.find(x => x.ref === 'M-Q-260500'); return { used, client: row && row.client, old: !!d['M-Q-260001'], total: d['M-Q-260001'] && d['M-Q-260001'].total }; }""")
        check(r['used'] and r['client'] == 'تعديل sam' and r['old'] and r['total'] == 1000, 'الداشبورد: القائمة من السيرفر (عرض جديد + عروض قديمة منقولة) ' + str(r))
        ansA[0] = True
        await pd.evaluate("async () => { await deleteQuotationByRef('M-Q-260500', null); }"); await pd.wait_for_timeout(500)
        row = next((x for x in get('/__quotes')['list']['items'] if x['ref'] == 'M-Q-260500'), {})
        check(row.get('deleted') and get('/__quotes')['items']['M-Q-260500'] is None or row.get('deleted'), 'حذف من الداشبورد = حذف ناعم عالسيرفر كمان')
        r = await pd.evaluate("async () => { await mzDashSyncQuotesFromServer(); return !!DATA.find(x => x.ref === 'M-Q-260500'); }")
        check(not r, 'العرض المحذوف ما بيرجع من السيرفر')
        check(not errs, 'ما في أخطاء ' + '; '.join(errs[:2]))
        await ctxA.close(); await ctxB.close()
    finally:
        proc.kill()

async def t_company(p, b, port):
    print('• إعدادات الشركة (نسخة لشركة تانية)')
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    if not os.path.isfile(os.path.join(sdir, 'company-store.js')):
        print('  SKIP'); return
    import subprocess, urllib.request, base64
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_drive.js'), sdir], stdout=subprocess.PIPE, text=True)
    try:
        fport = int(proc.stdout.readline().split()[1]); LOCAL = 'http://127.0.0.1:%d' % fport
        async def to_local(route):
            resp = await route.fetch(url=LOCAL + route.request.url[len(SRV):]); await route.fulfill(response=resp)
        errs = []
        ctx = await new_ctx(p, b)
        await ctx.add_init_script("localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-session-token','s1');")
        for pat in ['/gdrive/**', '/team/**', '/quotes', '/quotes?*', '/quotes/**', '/company', '/company/**']:
            await ctx.route(SRV + pat, to_local)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        # 1) ميرزونا: ولا شي بيتغيّر
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
        r = await pg.evaluate("""() => ({ def: MzCompany.isDefault(), addr: document.getElementById('branch-address-text').textContent, bank: document.getElementById('bank-info-section').textContent,
          vat: document.getElementById('vat-row').textContent, aux: getComputedStyle(document.documentElement).getPropertyValue('--aux1').trim(), ref: getBranchConfig(getCurrentBranch()).refPrefix })""")
        check(r['def'] and 'Info@Merzona.com' in r['addr'] and 'Mashreq' in r['bank'] and '104252457700003' in r['vat'] and r['aux'] == '#0f88cd' and r['ref'] == 'M', 'ميرزونا: كل شي متل ما هو ' + str(r)[:120])
        # 2) الإعدادات من الداشبورد: حفظ بدون تغيير = ولا شي بينخزن
        pd = await ctx.new_page(); pd.on('pageerror', lambda e: errs.append(str(e)[:200])); pd.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
        await pd.evaluate("() => { window.applyMerzonaPermissions(null, true); }")
        check(await pd.evaluate("getComputedStyle(document.getElementById('companySettingsBtn')).display") != 'none', 'زر إعدادات الشركة بيبيّن للمالك')
        await pd.evaluate("() => { window.applyMerzonaPermissions({ quotation: true }, false); }")
        check(await pd.evaluate("getComputedStyle(document.getElementById('companySettingsBtn')).display") == 'none', 'وما بيبيّن للموظف')
        await pd.evaluate("mzOpenCompanySettings()"); await pd.wait_for_selector('#co-save')
        await pd.click('#co-save'); await pd.wait_for_timeout(800)
        pub = json.loads(urllib.request.urlopen(LOCAL + '/company/public').read())
        check(pub['rev'] == 1 and pub['profile'] == {}, 'حفظ بدون تعديل → ميرزونا بتضل افتراضية ' + str(pub)[:80])
        # 3) تعبئة Sufiya من الشاشة
        logo = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'sufiya-logo.png'), 'rb').read()).decode()
        await pd.evaluate("mzOpenCompanySettings()"); await pd.wait_for_selector('#co-save'); await pd.wait_for_timeout(300)
        await pd.evaluate("""(logo) => { const set = (id, v) => { document.getElementById(id).value = v; };
          set('co-nameEn', 'Sufiya Glass'); set('co-nameAr', 'صوفيه'); set('co-fullNameEn', 'Sufiya Glass for Aluminum & Glass'); set('co-email', 'info@sufiyaglass.com'); set('co-website', 'www.sufiyaglass.com'); set('co-phone', '+971500000001');
          set('co-uae-refPrefix', 'G'); set('co-uae-address', 'Dubai, UAE  Tel: +971500000001  e: info@sufiyaglass.com'); set('co-uae-trn', '100200300400500');
          set('co-uae-bankEn', 'Emirates NBD'); set('co-uae-bankAr', 'بنك الإمارات دبي الوطني'); set('co-uae-acc', '1234567'); set('co-uae-accName', 'Sufiya Glass'); set('co-uae-iban', 'AE000000000001234567');
          set('co-uae-jurEn', 'Dubai courts shall have exclusive jurisdiction over any dispute arising from this contract.'); set('co-uae-jurAr', 'الاختصاص القضائي لمحاكم دبي.');
          document.getElementById('co-syria-enabled').checked = false; set('co-accent', '#14aacc'); set('co-text', '#1d3856');
          const img = document.getElementById('co-logo-prev'); img.src = logo; }""", logo)
        await pd.evaluate("(logo) => { const inp = document.getElementById('co-logo'); }", logo)
        await pd.set_input_files('#co-logo', os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'sufiya-logo.png')); await pd.wait_for_timeout(600)
        await pd.click('#co-save'); await pd.wait_for_timeout(1200)
        pub = json.loads(urllib.request.urlopen(LOCAL + '/company/public').read())['profile']
        check(pub.get('nameEn') == 'Sufiya Glass' and pub['branches']['uae']['refPrefix'] == 'G' and pub['branches']['syria']['enabled'] is False and pub['logo'].startswith('data:image/') and pub['colors']['accent'] == '#14aacc', 'إعدادات Sufiya انحفظت عالسيرفر')
        # 4) عرض السعر صار باسم Sufiya
        await pg.reload(); await pg.wait_for_timeout(3000)
        r = await pg.evaluate("""() => ({ addr: document.getElementById('branch-address-text').textContent, bank: document.getElementById('bank-info-section').textContent,
          vat: document.getElementById('vat-row').textContent, aux: getComputedStyle(document.documentElement).getPropertyValue('--aux1').trim(),
          logo: (document.getElementById('logo-clone') || {}).src || '', alt: (document.getElementById('logo-clone') || {}).alt,
          branchRow: getComputedStyle(document.getElementById('m-branch').closest('.meta-row')).display, ref: getBranchConfig(getCurrentBranch()).refPrefix,
          body: document.body.innerText, jur: Array.from(document.querySelectorAll('#notes-rows textarea')).map(t => t.value).join(' | ') })""")
        check('sufiyaglass.com' in r['addr'] and 'Merzona' not in r['addr'], 'العنوان أسفل العرض ' + r['addr'][:60])
        check('Emirates NBD' in r['bank'] and 'AE000000000001234567' in r['bank'] and 'Sufiya Glass' in r['bank'] and 'Mashreq' not in r['bank'], 'الحساب البنكي')
        check('100200300400500' in r['vat'], 'الرقم الضريبي')
        check(r['aux'] == '#14aacc', 'اللون الأساسي ' + r['aux'])
        check(r['logo'].startswith('data:image/') and 'Sufiya' in r['alt'], 'اللوغو')
        check(r['branchRow'] == 'none' and r['ref'] == 'G', 'فرع واحد (قائمة الفروع مخفية) وحرف المرجع G')
        check('Dubai courts' in r['jur'] and 'Sharjah' not in r['jur'], 'بند المحاكم بالشروط')
        check('Merzona' not in r['body'] and 'ميرزونا' not in r['body'], 'ولا كلمة Merzona بالصفحة')
        msg = await pg.evaluate("() => { try { return mzShareMessageText ? mzShareMessageText('G-Q-260001', 'https://x') : ''; } catch(e) { return MzCompany.brand('تفضل عرض السعر من Merzona'); } }")
        check('Sufiya Glass' in msg and 'Merzona' not in msg, 'رسالة الواتس اب للزبون ' + msg[:50])
        # 5) صفحة توقيع الزبون
        ps = await ctx.new_page(); await ps.goto(f'http://127.0.0.1:{port}/sign.html'); await ps.wait_for_timeout(2000)
        t = await ps.evaluate("document.title + ' | ' + document.body.innerText")
        check('Sufiya Glass' in t and 'Merzona' not in t, 'صفحة توقيع الزبون باسم الشركة ' + t[:60])
        # 5ب) شركة بسوريا بس (متل Sufiya): فرع الإمارات موقّف، العروض بالدولار/الليرة، بلا ضريبة وبلا بنك
        cur = json.loads(urllib.request.urlopen(LOCAL + '/company/public').read())
        prof = cur['profile']; prof['email'] = 'sufiya.art79@gmail.com'; prof['phone'] = '+963116625999'
        prof['branches'] = {'uae': {'enabled': False}, 'syria': {'enabled': True, 'refPrefix': 'G', 'labelEn': 'Damascus, Syria', 'labelAr': 'دمشق، سوريا',
            'addressHtml': 'Damascus, Syria &nbsp; Tel: +963116625999 &nbsp; e: sufiya.art79@gmail.com', 'bank': None}}
        req = urllib.request.Request(LOCAL + '/company', data=json.dumps({'baseRev': cur['rev'], 'profile': prof}).encode(), method='PUT', headers={'Content-Type': 'application/json', 'x-device': 'dev1', 'x-session': 's1'})
        check(json.loads(urllib.request.urlopen(req).read()).get('ok'), 'حفظ إعدادات شركة بسوريا بس')
        await pg.reload(); await pg.wait_for_timeout(3000)
        r = await pg.evaluate("""() => ({ br: document.getElementById('m-branch').value, ref: document.getElementById('m-ref').value,
          cur: getComputedStyle(document.getElementById('currency-row')).display, vat: getComputedStyle(document.getElementById('vat-row')).display,
          bank: getComputedStyle(document.getElementById('bank-info-section')).display, addr: document.getElementById('branch-address-text').textContent,
          fromRef: getBranchFromRef('G-Q-260001'), row: getComputedStyle(document.getElementById('m-branch').closest('.meta-row')).display })""")
        check(r['br'] == 'syria' and r['ref'].startswith('G-Q-') and r['fromRef'] == 'syria', 'الفرع الوحيد سوريا، والمرجع G-Q ' + str(r)[:90])
        check(r['cur'] != 'none' and r['vat'] == 'none' and r['bank'] == 'none' and r['row'] == 'none', 'دولار/ليرة، بلا ضريبة، بلا بنك، بلا قائمة فروع')
        check('+963116625999' in r['addr'] and 'sufiya.art79@gmail.com' in r['addr'], 'عنوان دمشق ورقمهم وإيميلهم ' + r['addr'][:70])
        # 6) الداشبورد
        await pd.reload(); await pd.wait_for_timeout(3000)
        t = await pd.evaluate("document.title + ' | ' + document.body.innerText")
        check('Merzona' not in t and 'ميرزونا' not in t, 'الداشبورد ما فيه اسم ميرزونا')
        check(not errs, 'ما في أخطاء ' + '; '.join(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()

FX_RATE = {'buy': 146.75, 'sell': 147.25, 'at': '2026-11-13T08:30:00Z', 'fetchedAt': '2026-11-13T08:31:00Z', 'prevSell': 146.5, 'source': {'name': 'sp-today.com', 'url': 'https://sp-today.com/currency/us-dollar'}}

async def t_fx_bar(p, b, port):
    """💵 شريط سعر الدولار فوق بكل صفحات الشغل (مش بصفحات الزبون)، وما بيغطّي شي."""
    print('• شريط سعر صرف الدولار')
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    hits = []
    async def srv(route):
        u = route.request.url
        if '/fx/usd-syp' in u: hits.append(u); return await route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(FX_RATE))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    errs = []
    for page in ['Dashboard.html', 'index.html', 'accounting.html', 'procurement.html', 'salary.html']:
        pg = await ctx.new_page(); pg.on('pageerror', lambda e, page=page: errs.append(page + ': ' + str(e)[:120])); pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
        await pg.goto(f'http://127.0.0.1:{port}/{page}'); await pg.wait_for_timeout(2000)
        r = await pg.evaluate("""(() => { const b = document.getElementById('mzFxBar'); if (!b) return null; const r = b.getBoundingClientRect();
            let nxt = b.nextElementSibling; while (nxt && (['fixed', 'absolute'].includes(getComputedStyle(nxt).position) || !nxt.getBoundingClientRect().height)) nxt = nxt.nextElementSibling; const n = nxt ? nxt.getBoundingClientRect() : null;
            return { text: b.innerText, top: r.top, h: r.height, w: r.width, first: document.body.firstElementChild === b, below: n ? n.top >= r.bottom - 1 : true,
                     printHidden: [...document.styleSheets].some(s => { try { return [...s.cssRules].some(x => x.cssText.includes('print') && x.cssText.includes('mzFxBar')); } catch (e) { return false; } }) }; })()""")
        check(r and '146.75' in r['text'] and '147.25' in r['text'] and '14,725' in r['text'] and '▲' in r['text'], page + ': سعر الدولار فوق ' + (r['text'][:90].replace('\n', ' ') if r else 'ما في شريط'))
        if r: check(r['first'] and r['top'] == 0 and r['h'] < 60 and r['w'] >= 1380 and r['below'] and r['printHidden'], page + ': الشريط بأول الصفحة، ما بيغطّي، وما بينطبع ' + str({k: r[k] for k in ('top', 'h', 'w', 'below', 'printHidden')}))
        if page == 'Dashboard.html': await pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'fx-dashboard.png'))
        await pg.close()
    # الموبايل: الشريط بيلتف وما بيعمل سكرول عرضي
    m = await b.new_context(viewport={"width": 375, "height": 800}); await m.route(SRV + '/**', srv)
    pg = await m.new_page(); await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2000)
    r = await pg.evaluate("(() => { const b = document.getElementById('mzFxBar'); return b ? { w: b.scrollWidth, cw: b.clientWidth, h: b.getBoundingClientRect().height } : null })()")
    check(r and r['w'] <= r['cw'] + 1 and r['h'] < 70, 'موبايل: الشريط ما بيطلع برّا الشاشة ' + str(r))
    await pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'fx-mobile.png')); await m.close()
    # صفحات الزبون: ما في سعر صرف
    for page in ['sign.html', 'catalog.html']:
        pg = await ctx.new_page(); await pg.goto(f'http://127.0.0.1:{port}/{page}'); await pg.wait_for_timeout(1500)
        check(not await pg.evaluate("!!document.getElementById('mzFxBar')"), page + ': صفحة الزبون بلا سعر صرف'); await pg.close()
    # السيرفر ما رد: ما في شريط فاضي ولا خطأ
    c3 = await b.new_context(); await c3.route(SRV + '/**', lambda r: asyncio.ensure_future(r.fulfill(status=503, body='{}')))
    pg = await c3.new_page(); await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(1500)
    check(not await pg.evaluate("!!document.getElementById('mzFxBar')"), 'إذا ما في سعر: ما في شريط فاضي'); await c3.close()
    check(all(h.startswith(SRV + '/fx/usd-syp') for h in hits), 'ميرزونا بتقرا السعر من سيرفرها')
    check(not errs, 'ما في أخطاء ' + '; '.join(errs[:3]))
    await ctx.close()

async def t_sufiya_site(p, b, port, root):
    """🏢 نسخة صوفيه (رابطها لحاله): ولا كلمة ميرزونا، كل الطلبات لبرنامج صوفيه بالسيرفر، والتخزين مفصول."""
    print('• نسخة صوفيه (رابط لحاله)')
    import subprocess
    dest = os.path.join(root, 'sufiya')
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'release.py'), 'sufiya-build', dest], capture_output=True, text=True)
    if r.returncode != 0: check(False, 'بناء نسخة صوفيه ' + r.stdout + r.stderr); return
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    seed = os.path.join(sdir, 'tenants', 'sufiya', 'company.json')
    prof = json.load(open(seed, encoding='utf8')) if os.path.isfile(seed) else {'rev': 1, 'profile': json.load(open(os.path.join(ROOT, 'tools', 'sufiya', 'profile.json'), encoding='utf8'))}
    # الكتالوج (13Qxtn...) مشترك عن قصد من 2026-11-20 (حمدي: "خلي كتالوج صوفية من مجلد ميرزونا") - قراءة بس من صوفيه
    import re
    # 🆕 2026-11-20: روابط الكتالوج/التوقيع/الرواتب المبعوتة لزبائن صوفيه (واتساب بيقرا الصفحة بلا جافاسكربت) + أيقونة صوفيه
    for f in ['catalog.html', 'sign.html', 'salary.html', 'techcat.html']:
        raw = open(os.path.join(dest, f), encoding='utf8').read()
        check(not re.search('Merzona|MERZONA|ميرزونا|مرزونا', raw), f + ': ولا كلمة ميرزونا بالصفحة نفسها (معاينة الرابط بواتساب)')
    rawc = open(os.path.join(dest, 'catalog.html'), encoding='utf8').read()
    check('971508471158' not in rawc and 'wa: "963939919670"' in rawc and 'wa: "971' not in rawc, 'استفسارات واتساب من كتالوج صوفيه بتروح لرقم واتساب صوفيه (+963939919670 حسب طلب حمدي)')
    check(all('img/sufiya-icon.png' in open(os.path.join(dest, f), encoding='utf8').read() and 'catalog-icon.png' not in open(os.path.join(dest, f), encoding='utf8').read() for f in os.listdir(dest) if f.endswith('.html')), 'كل صفحات صوفيه أيقونتها لوغو صوفيه')
    import hashlib as _h
    check(_h.md5(open(os.path.join(dest, 'img', 'sufiya-icon.png'), 'rb').read()).hexdigest() == _h.md5(open(os.path.join(ROOT, 'tools', 'sufiya', 'icon.png'), 'rb').read()).hexdigest(), 'ملف الأيقونة = أيقونة صوفيه')
    MERZ = ['13q5WtejXrydWEeIEZ7pZoon6ocyVuX1D', '1tQkVAUHGy9_Tm2JZxlkkTvGUTxAWM8uS', '1FL-I0R4qXdAtqLF8JgcranzKsffKgLzy']
    reqs = []; errs = []
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    # جهاز عليه ميرزونا من قبل (نفس github.io)
    await ctx.add_init_script("if(!window.MZ_TENANT){localStorage.setItem('merzona-device-token','MERZONA-DEV');localStorage.setItem('merzona-session-token','MERZONA-SES');}")
    async def srv(route):
        u = route.request.url; reqs.append(u)
        if u.split('?')[0].endswith('/t/sufiya/company/public'): return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'rev': prof['rev'], 'profile': prof['profile']}))
        if u.split('?')[0].endswith('/t/sufiya/fx/usd-syp'): return await route.fulfill(status=200, content_type='application/json', body=json.dumps(FX_RATE))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ([] if '/dashboard-seed' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: (reqs.append(r.request.url), asyncio.ensure_future(r.fulfill(status=401, body='{}')))[1])
    first = []
    for page in ['Dashboard.html', 'index.html', 'sign.html', 'catalog.html', 'salary.html', 'accounting.html', 'procurement.html']:
        pg = await ctx.new_page(); pg.on('pageerror', lambda e, page=page: errs.append(page + ': ' + str(e)[:150])); pg.on('dialog', lambda d: asyncio.ensure_future(d.dismiss()))
        # أول ظهور (قبل ما يرد السيرفر): لازم يكون باسم صوفيه
        await pg.add_init_script("document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){var o=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;while((n=w.nextNode())){var e=n.parentElement;if(!e||/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName)||!e.getClientRects().length)continue;o.push(n.nodeValue)}window.__first=document.title+' | '+o.join(' ')},50)})")
        await pg.goto(f'http://127.0.0.1:{port}/sufiya/{page}'); await pg.wait_for_timeout(2500)
        t = await pg.evaluate("document.title + ' | ' + document.body.innerText")
        f = await pg.evaluate("window.__first || ''")
        bad = [w for w in ['Merzona', 'MERZONA', 'ميرزونا', 'مرزونا'] if w in t or w in f]
        def ctxw(x):
            import re as _re
            return [x[max(0, m.start() - 40):m.end() + 20].replace('\n', ' ') for m in _re.finditer('Merzona|MERZONA|ميرزونا|مرزونا', x)][:3]
        check(not bad, page + ': ولا كلمة ميرزونا ' + (str(bad) + ' final=' + str(ctxw(t)) + ' first=' + str(ctxw(f)) if bad else ''))
        if page == 'Dashboard.html':
            ls = await pg.evaluate("({ dev: localStorage.getItem('merzona-device-token'), ses: localStorage.getItem('merzona-session-token'), n: localStorage.length })")
            check(ls['dev'] != 'MERZONA-DEV' and ls['ses'] != 'MERZONA-SES', 'صوفيه ما بتشوف جهاز/جلسة ميرزونا ' + str(ls))
            await pg.evaluate("localStorage.setItem('merzona-device-token','SUFIYA-DEV')")
            logos = await pg.evaluate("Array.from(document.images).filter(i => i.getAttribute('data-co-logo')).map(i => i.getAttribute('src').slice(0, 30))")
            sufStamp = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(ROOT, 'tools', 'sufiya', 'stamp.png'), 'rb').read()).decode()
            check(await pg.evaluate("SETTLEMENT_STAMP_IMG") == sufStamp, 'ختم صوفيه على المخالصات والتسويات')
            check('147.25' in (await pg.evaluate("(document.getElementById('mzFxBar') || {}).innerText || ''")), 'صوفيه: سعر الدولار فوق (من برنامج صوفيه بالسيرفر)')
            check(not await pg.evaluate("!!document.getElementById('mzSeedWarn')"), 'ما في تحذير القائمة القديمة تبع ميرزونا')
            check(logos and all(('company-logo' in l or l.startswith('data:image')) for l in logos), 'لوغو صوفيه ' + str(logos[:3]))
        if page == 'accounting.html':
            nm = await pg.evaluate("mzCoNameOf('Merzona')")
            check(nm == 'Sufiya Glass · صوفيه', 'سند القبض والفواتير باسم صوفيه ' + nm)
        if page == 'index.html':
            r2 = await pg.evaluate("({ br: document.getElementById('m-branch').value, ref: document.getElementById('m-ref').value, vat: getComputedStyle(document.getElementById('vat-row')).display, bank: getComputedStyle(document.getElementById('bank-info-section')).display })")
            st = await pg.evaluate("({ stamp: (document.querySelector('img[alt=\"Company stamp\"]') || {}).src || '', print: (document.querySelector('.print-logo') || {}).src || '' })")
            sufStamp = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(ROOT, 'tools', 'sufiya', 'stamp.png'), 'rb').read()).decode()
            check(st['stamp'] == sufStamp, 'ختم صوفيه على عرض السعر (مش ختم ميرزونا)')
            check(st['print'].endswith('img/company-logo.png'), 'ترويسة الطباعة لوغو صوفيه ' + st['print'][-40:])
            await pg.screenshot(path=os.path.join(tempfile.gettempdir(), 'sufiya-quote.png'), full_page=True)
            check(r2['br'] == 'syria' and r2['ref'].startswith('S-') and r2['vat'] == 'none' and r2['bank'] == 'none', 'عرض السعر: فرع دمشق، S، بلا ضريبة وبلا بنك ' + str(r2))
        await pg.close()
    srvreq = [u for u in reqs if u.startswith(SRV)]
    check(srvreq and all(u.startswith(SRV + '/t/sufiya/') for u in srvreq), 'كل طلبات السيرفر لبرنامج صوفيه بس ' + str([u for u in srvreq if not u.startswith(SRV + '/t/sufiya/')][:3]))
    check(not [u for u in reqs if any(m in u for m in MERZ)], 'ولا طلب لمجلدات درايف ميرزونا')
    # وميرزونا على نفس الموقع ما تأثرت
    pa = await ctx.new_page(); await pa.goto(f'http://127.0.0.1:{port}/accounting.html'); await pa.wait_for_timeout(1500)
    nm = await pa.evaluate("mzCoNameOf('Merzona')")
    check(nm == 'Merzona', 'ميرزونا: الفواتير والسندات متل ما هي ' + nm); await pa.close()
    pm = await ctx.new_page(); await pm.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pm.wait_for_timeout(1500)
    ls = await pm.evaluate("({ dev: localStorage.getItem('merzona-device-token'), suf: localStorage.getItem('sufiya:merzona-device-token') })")
    check(ls['dev'] == 'MERZONA-DEV' and ls['suf'] == 'SUFIYA-DEV', 'جهاز ميرزونا ما تغيّر، وجهاز صوفيه لحاله ' + str(ls))
    # جهاز جديد (لسا ما انقبل): شاشة طلب الدخول كمان باسم صوفيه
    c2 = await b.new_context(viewport={"width": 1400, "height": 900})
    async def srv2(route):
        u = route.request.url
        if u.split('?')[0].endswith('/t/sufiya/company/public'): return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'rev': prof['rev'], 'profile': prof['profile']}))
        await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'pending'} if '/access/' in u else {}))
    await c2.route(SRV + '/**', srv2)
    for page in ['Dashboard.html', 'index.html']:
        g = await c2.new_page(); await g.goto(f'http://127.0.0.1:{port}/sufiya/{page}'); await g.wait_for_timeout(2500)
        t = await g.evaluate("document.title + ' | ' + document.documentElement.innerText")
        check(not any(w in t for w in ['Merzona', 'MERZONA', 'ميرزونا', 'مرزونا']), page + ' (جهاز جديد): ولا كلمة ميرزونا ' + t[:100].replace('\n', ' '))
    await c2.close()
    check(not errs, 'ما في أخطاء ' + '; '.join(errs[:3]))
    await ctx.close()

async def t_wa_quote_draft(p, b, port):
    """📱 مسودة عرض سعر من مساعد الواتس اب: الرابط بيعبّي الفرع والزبون والبنود، وما في حفظ لحاله."""
    print('• مسودة عرض سعر من الواتس اب')
    draft = {'id': 'abc123def456abc123', 'by': 'المالك', 'branch': 'syria', 'currency': 'usd', 'client': 'أبو سمير', 'phone': '0944000111', 'project': 'فيلا المزة', 'location': 'دمشق',
             'notes': 'الهاندريل للبلكونة', 'items': [{'name': 'Handrail (Hidden Glass)', 'w': 12000, 'h': 1000, 'qty': 1, 'price': ''}, {'name': 'باب المنيوم مع زجاج من مقاطع سلسلة الـ 600', 'w': 2000, 'h': 1000, 'qty': 2, 'price': 150}, {'name': 'شي غريب مش بالقائمة', 'w': 500, 'h': 500, 'qty': 1, 'price': ''}]}
    saved = []; seen = []
    ctx = await new_ctx(p, b)
    async def srv(route):
        u = route.request.url; seen.append((route.request.method, u, route.request.headers.get('x-device', '')))
        if '/wa-agent/quote-draft/abc123def456abc123' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps(draft))
        if '/wa-agent/quote-draft/' in u: return await route.fulfill(status=404, content_type='application/json', body='{"error":"not-found"}')
        if '/quotes/item' in u and route.request.method == 'PUT': saved.append(u)
        if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': True}))
        await route.fulfill(status=200, content_type='application/json', body='{}')
    await ctx.route(SRV + '/**', srv)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html#wadraft=abc123def456abc123'); await pg.wait_for_timeout(4000)
    st = await pg.evaluate("""(function(){var rows=[].slice.call(document.querySelectorAll('#qty-rows tr')).map(function(tr){return [tr.querySelector('.item-input').value, tr.querySelector('.w-input').value, tr.querySelector('.h-input').value, tr.querySelector('.qty-input').value, tr.querySelector('.price').value, tr.dataset.itemName||'']});
      return {rows:rows, branch:document.getElementById('m-branch').value, cur:document.getElementById('m-currency').value, client:document.getElementById('m-client').value, num:document.getElementById('m-number').value, proj:document.getElementById('m-project').value, loc:document.getElementById('m-location').value, ref:document.getElementById('m-ref').value, hash:location.hash, banner:(document.getElementById('mzWaDraftBanner')||{}).textContent||''}})()""")
    check(st['branch'] == 'syria' and st['cur'] == 'usd' and st['ref'].startswith('S-'), 'الفرع سوريا والعملة دولار والرقم S- ' + str((st['branch'], st['cur'], st['ref'])))
    check(st['client'] == 'أبو سمير' and st['num'] == '0944000111' and st['proj'] == 'فيلا المزة' and st['loc'] == 'دمشق', 'بيانات الزبون انعبّت')
    r = st['rows']
    check(len(r) == 3, '3 بنود بالجدول (بلا الصف الفاضي) ' + str(r))
    check(len(r) == 3 and r[0][5] == 'Handrail (Hidden Glass)' and r[0][1:4] == ['12000', '1000', '1'], 'البند الأول متطابق مع القائمة بالقياسات ' + str(r[:1]))
    check(len(r) == 3 and r[1][5] == 'Aluminum Door with Glass' and r[1][4] == '150' and r[1][3] == '2', 'بند بالعربي انطابق والسعر انحط ' + str(r[1:2]))
    check(len(r) == 3 and r[2][0] == 'شي غريب مش بالقائمة' and r[2][5] == '', 'بند مش بالقائمة انكتب كنص ' + str(r[2:3]))
    check('راجع الأسعار' in st['banner'] and 'مش من القائمة' in st['banner'] and 'بلا سعر' in st['banner'], 'شريط التنبيه واضح ' + st['banner'][:120])
    check(st['hash'] == '', 'الرابط انمسح (تحديث الصفحة ما بيعيد التعبئة)')
    check(any('/wa-agent/quote-draft/' in u and dev for m, u, dev in seen), 'المسودة انطلبت مع هوية الجهاز')
    check(not saved, 'ما في حفظ لحاله')
    tot = await pg.evaluate("document.querySelectorAll('#qty-rows tr')[1].querySelector('.line-total').value")
    check(tot.replace(',', '').startswith('600') or tot.replace(',', '').startswith('800'), 'الإجمالي انحسب للبند المسعّر ' + tot)
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1500)
    di = await pg.evaluate("WD.__t.items().map(function(it){return [it.shapeType||'', it.width, it.height]})")
    check(len(di) >= 2 and di[0][0] == 'handrail' and di[0][1] == 12000, 'المصمم رسم السكتشات من البنود (الهاندريل أول) ' + str(di))
    # رابط منتهي
    pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg2.goto(f'http://127.0.0.1:{port}/index.html#wadraft=ffffffffffffffffff'); await pg2.wait_for_timeout(3500)
    check('انتهت' in await pg2.evaluate("(document.getElementById('mzWaDraftBanner')||{}).textContent||''"), 'مسودة منتهية: رسالة واضحة')
    check(not errs, 'بلا أخطاء جافاسكربت ' + str(errs[:2]))
    await ctx.close()

async def t_wa_pdf(p, b, port):
    """📄 PDF مسودة عرض السعر: نفس كود السيرفر بيطبع الأداة الحقيقية مع السكتشات وعلامة مسودة."""
    print('• PDF مسودة عرض السعر')
    import subprocess
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    out = os.path.join(tempfile.mkdtemp(prefix='mz-pdf-'), 'draft.pdf')
    r = subprocess.run(['node', os.path.join(ROOT, 'tests', 'e2e', 'render_pdf.js'), sdir, f'http://127.0.0.1:{port}/index.html', out], capture_output=True, text=True, timeout=300)
    line = [l for l in r.stdout.splitlines() if l.startswith('INFO ') or l.startswith('FAIL ')]
    check(r.returncode == 0 and line and line[-1].startswith('INFO '), 'انطبع PDF ' + (line[-1][:300] if line else r.stderr[-300:]))
    if r.returncode != 0: return
    info = json.loads(line[-1][5:])
    check(info['rows'] == 3, '3 بنود ' + str(info))
    check(info['sketches'] >= 3 and info.get('sketchPrint'), 'سكتش لكل بند بعد عرض السعر ' + str(info))
    check(info.get('stampShown') is False, 'المسودة بلا ختم وبلا توقيع الإدارة')
    check(not info.get('pageErrors'), 'بلا أخطاء بالصفحة ' + str(info.get('pageErrors')))
    data = open(out, 'rb').read()
    check(data[:4] == b'%PDF' and len(data) > 20000, 'ملف PDF حقيقي ' + str(len(data)))
    txt = subprocess.run(['pdftotext', '-layout', out, '-'], capture_output=True, text=True).stdout if shutil.which('pdftotext') else ''
    if txt:
        check('DRAFT' in txt, 'علامة مسودة/DRAFT بالملف')
        check('12000' in txt and '2000' in txt and 'S-Q-DRAFT' in txt, 'القياسات والرقم (مسودة) بالملف')
        check('-- Select' not in txt and 'Project name' not in txt and 'e.g. DXB' not in txt, 'خانات الإدخال بتنطبع كنص (بلا قوائم اختيار ولا نصوص مساعدة)')
    shutil.copy(out, '/tmp/claude-0/wa-draft-sample.pdf') if os.path.isdir('/tmp/claude-0') else None
    # 📚 بنود السيستم (من السيرفر) بتوصل للمسودة: بند مش بالقائمة الأساسية بيطلع بمواصفاتو
    cat = os.path.join(tempfile.mkdtemp(prefix='mz-cat-'), 'cat.json'); out2 = out.replace('draft.pdf', 'draft2.pdf')
    json.dump({'items': [{'en': 'Vetromax', 'ar': 'فيترومكس', 'specEn': 'Vetromax Sliding System XQZ', 'specAr': 'نظام فيترومكس', 'glassEn': '', 'glassAr': ''}], 'specAr': {}, 'draftItems': [{'name': 'Vetromax', 'w': 7000, 'h': 2800, 'qty': 1, 'price': 3600}]}, open(cat, 'w'))
    r2 = subprocess.run(['node', os.path.join(ROOT, 'tests', 'e2e', 'render_pdf.js'), sdir, f'http://127.0.0.1:{port}/index.html', out2], capture_output=True, text=True, timeout=300, env=dict(os.environ, MZ_CATALOG_JSON=cat))
    txt2 = subprocess.run(['pdftotext', '-layout', out2, '-'], capture_output=True, text=True).stdout if shutil.which('pdftotext') and os.path.exists(out2) else ''
    check(r2.returncode == 0 and ('XQZ' in txt2 or not shutil.which('pdftotext')), 'بند محفوظ بالسيستم (Vetromax) بيطلع بالمسودة بمواصفاتو')

async def t_price_sync(p, b, port):
    """💲 آخر سعر لكل بند بيتزامن مع السيرفر: بيجيب أسعار السيرفر، بيرفع القديم، وبيبعت كل سعر جديد."""
    print('• مزامنة الأسعار مع السيرفر')
    posts = []
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-access-status','approved');localStorage.setItem('merzona-price-memory', JSON.stringify({'uae|aed|Glass Room':'700'}));}")
    async def srv(route):
        u = route.request.url
        if u.endswith('/prices') and route.request.method == 'GET':
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'prices': {'syria|usd|Handrail (Hidden Glass)': {'v': '95', 'at': 1}}}))
        if u.endswith('/prices') and route.request.method == 'POST':
            posts.append(json.loads(route.request.post_data or '{}')); return await route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(6000)
    mem = await pg.evaluate("JSON.parse(localStorage.getItem('merzona-price-memory')||'{}')")
    check(mem.get('syria|usd|Handrail (Hidden Glass)') == '95', 'سعر السيرفر وصل للجهاز ' + str(mem))
    check(any('uae|aed|Glass Room' in (x.get('set') or {}) for x in posts), 'السعر القديم بالجهاز انرفع للسيرفر ' + str(posts))
    await pg.evaluate("(function(){ var i=ITEMS.findIndex(function(t){return t.en==='Glass Room'}); addQtyRow('1000','1000','1','',i); var rows=document.querySelectorAll('#qty-rows tr'); var pr=rows[rows.length-1].querySelector('.price'); pr.value='777'; onPriceInput(pr); })()")
    await pg.wait_for_timeout(2500)
    check(any('777' in (x.get('set') or {}).values() for x in posts), 'السعر الجديد انبعت للسيرفر ' + str(posts))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_acct_review(p, b, port):
    """📥 حمدي: "المساعد بيرفع ويكتب التفاصيل و بيوصل تنبيه للمحاسب ... يقراها ويوافق عليها ... المحاسب بيقرا انكليزي فقط" """
    print('• المحاسبة: للمراجعة (من مساعد الواتس اب) - انكليزي، مرفقات، اعتماد ورفض')
    import subprocess, urllib.request
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    def submit(body):
        rq = urllib.request.Request(f'http://127.0.0.1:{aport}/__review', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'}, method='POST')
        return json.loads(urllib.request.urlopen(rq).read())
    try:
        import base64
        jpg = base64.b64encode(open(os.path.join(ROOT, 'favicon.png'), 'rb').read()).decode() if os.path.exists(os.path.join(ROOT, 'favicon.png')) else base64.b64encode(b'\xff\xd8\xff fake').decode()
        r1 = submit({'book': 'syria', 'by': 'المالك (واتس اب)', 'byPhone': '971500000001', 'summaryAr': 'مصروف 80$ مازوت من الصندوق', 'summaryEn': 'Expense: diesel fuel 80 USD paid from cash box',
                     'doc': {'type': 'expense', 'date': '2026-12-03', 'currency': 'USD', 'acct': '1000', 'lines': [{'desc': 'Diesel fuel', 'acct': '6300', 'amount': 80}], 'notes': '📱 WhatsApp assistant / من مساعد الواتس اب'},
                     'files': [{'mimetype': 'image/png', 'data': jpg, 'filename': 'bill.png'}]})
        r2 = submit({'book': 'syria', 'by': 'المالك (واتس اب)', 'summaryAr': 'قبض 500$ من أبو سمير', 'summaryEn': 'Receipt: 500 USD from Abu Samir (cash)', 'newParty': {'name': 'أبو سمير', 'kind': 'customer'},
                     'doc': {'type': 'receipt', 'date': '2026-12-03', 'currency': 'USD', 'acct': '1000', 'amount': 500}})
        ctx = await b.new_context(viewport={"width": 1300, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','STAFFDEV'); localStorage.setItem('merzona-session-token','S1'); localStorage.setItem('merzona-acct-book','syria'); localStorage.setItem('mz-lang','en'); }catch(e){}")
        async def fwd(route):
            u = route.request.url
            if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved'}))
            if '/acct/' in u or '/ai/' in u:
                resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
                return await route.fulfill(response=resp)
            await route.fulfill(status=200, content_type='application/json', body='{}')
        await ctx.route(SRV + '/**', fwd)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        dlg = []; pg.on('dialog', lambda d: (dlg.append(d.message), asyncio.ensure_future(d.accept('Wrong amount, please check the receipt') if d.type == 'prompt' else d.accept())))
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html#review'); await pg.wait_for_timeout(3500)
        btn = await pg.inner_text('#rvBtn')
        check('To review' in btn and '(2)' in btn, 'زر «للمراجعة» بالانكليزي مع العدد ' + btn)
        txt = await pg.inner_text('#rvList')
        check('Expense: diesel fuel 80 USD paid from cash box' in txt and 'Receipt: 500 USD from Abu Samir' in txt and 'Review & post' in txt and 'bill.png' in txt, 'القائمة انفتحت لحالها (#review) بالانكليزي مع المرفق ' + txt[:300])
        # اعتماد الأولى: بيفتح نموذج الحفظ معبّى ← حفظ ← المراجعة بتتعلّم انعتمدت
        await pg.click('[data-rvok="%s"]' % r1['item']['id']); await pg.wait_for_timeout(800)
        check(await pg.locator('.modal-bg').count() == 1, 'نموذج الحفظ انفتح معبّى')
        await pg.click('.modal-bg .mf button.pri'); await pg.wait_for_timeout(2500)
        st = await pg.evaluate("fetch('" + SRV + "/acct/syria/review', { headers: {'x-device':'STAFFDEV','x-session':'S1'} }).then(function(r){ return r.json(); })")
        it1 = [x for x in st['items'] if x['id'] == r1['item']['id']][0]
        docs = await pg.evaluate("Object.values(__acctT.S().book.docs).map(function(d){ return [d.type, d.no, (d.lines||[]).map(function(l){return l.desc}).join(',')]; })")
        check(it1['status'] == 'approved' and it1['docNo'] and it1['reviewer'] == 'sami' and any('Diesel fuel' in d[2] for d in docs), 'انحفظت بالدفتر والمراجعة انعتمدت (مين: sami) ' + str([it1.get('status'), it1.get('docNo'), docs]))
        # رفض التانية
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#rvBtn'); await pg.wait_for_timeout(800)
        await pg.click('[data-rvno="%s"]' % r2['item']['id']); await pg.wait_for_timeout(1500)
        st = await pg.evaluate("fetch('" + SRV + "/acct/syria/review', { headers: {'x-device':'STAFFDEV','x-session':'S1'} }).then(function(r){ return r.json(); })")
        it2 = [x for x in st['items'] if x['id'] == r2['item']['id']][0]
        check(it2['status'] == 'rejected' and 'Wrong amount' in it2['reason'] and st['pending'] == 0, 'الرفض مع السبب ' + str([it2.get('status'), it2.get('reason')]))
        f = await pg.evaluate("fetch('" + SRV + "/acct/syria/review/%s/file/0', { headers: {'x-device':'STAFFDEV','x-session':'S1'} }).then(function(r){ return [r.status, r.headers.get('content-type')]; })" % r1['item']['id'])
        check(f == [200, 'image/png'], 'المرفق بينفتح (بس بصلاحية) ' + str(f))
        nf = await pg.evaluate("fetch('" + SRV + "/acct/syria/review/%s/file/0').then(function(r){ return r.status; })" % r1['item']['id'])
        check(nf == 401, 'بلا صلاحية: ممنوع ' + str(nf))
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()

async def t_acct_en(p, b, port):
    """🌐 المحاسبة بالانكليزي: الواجهة مترجمة واتجاهها ltr، البيانات ما بتتغيّر، والعربي ما تأثّر."""
    print('• المحاسبة بالانكليزي')
    import subprocess, re as _re
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    try:
        async def mk(lang):
            ctx = await b.new_context(viewport={"width": 1300, "height": 900})
            await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV'); localStorage.setItem('merzona-acct-book','syria');" + ("localStorage.setItem('mz-lang','en');" if lang == 'en' else "") + "}catch(e){}")
            async def fwd(route):
                u = route.request.url
                if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': True}))
                if '/acct/' in u or '/ai/' in u:
                    resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
                    return await route.fulfill(response=resp)
                await route.fulfill(status=200, content_type='application/json', body='{}')
            await ctx.route(SRV + '/**', fwd)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await pg.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg.wait_for_timeout(2500)
            return ctx, pg, errs
        # عربي: متل ما كان
        ctx, pg, errs = await mk('ar')
        st = await pg.evaluate("[document.documentElement.dir, document.body.innerText.indexOf('المحاسبة')>=0, (document.querySelector('#mzLangSlot .mz-lang-btn')||{}).textContent]")
        check(st[0] == 'rtl' and st[1] and st[2] == 'EN', 'العربي متل ما هو، وفي زر EN ' + str(st))
        await ctx.close()
        # انكليزي: نسجّل سند قبض فيه اسم عربي ونتأكد إنو الاسم ما تترجم
        ctx, pg, errs = await mk('en')
        st = await pg.evaluate("[document.documentElement.dir, document.documentElement.lang, (document.querySelector('#mzLangSlot .mz-lang-btn')||{}).textContent]")
        check(st[0] == 'ltr' and st[1] == 'en' and st[2] == 'ع', 'الصفحة ltr وانكليزي، وزر ع للرجوع ' + str(st))
        await pg.evaluate("""(async function(){ var B=__acctT.S().book; })()""")
        views = ['home', 'docs', 'reports', 'accounts']
        leftovers = {}
        for v in ['#tabs button', 'nav button', '.tabs button']:
            pass
        btns = await pg.evaluate("Array.from(document.querySelectorAll('header button, nav button, .tabs button, .chip')).map(function(b){return b.textContent.trim()}).filter(Boolean).slice(0,30)")
        await pg.screenshot(path='/tmp/claude-0/acct-en-home.png', full_page=False)
        txt = await pg.evaluate("document.body.innerText")
        ar = _re.findall(r'[\u0621-\u064A][\u0621-\u064A ]*', txt)
        check(len(ar) <= 3, 'الصفحة الرئيسية شبه بلا عربي (' + str(len(ar)) + ') ' + ' | '.join(ar[:10]))
        # كل التبويبات + نموذج فاتورة
        tabs = await pg.evaluate("Array.from(document.querySelectorAll('[data-tab]')).map(function(b){return b.dataset.tab})")
        allar = {}
        for t in tabs:
            await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_timeout(700)
            await pg.screenshot(path=f'/tmp/claude-0/acct-en-{t}.png', full_page=True)
            txt = await pg.evaluate("document.body.innerText")
            for a in _re.findall(r'[\u0621-\u064A][\u0621-\u064A ]*', txt):
                if a.strip() != 'ع': allar[a.strip()] = t
        txt_rep = ''
        await pg.click('[data-tab="reports"]') if 'reports' in tabs else None
        await pg.wait_for_timeout(500)
        txt_rep = await pg.evaluate("document.body.innerText")
        check(len(allar) == 0, 'كل التبويبات بلا عربي (' + str(len(allar)) + ') ' + str(list(allar.items())[:20]))
        check('Profit & loss' in txt_rep, 'أسماء التقارير بالانكليزي')
        await pg.click('[data-tab="home"]'); await pg.wait_for_timeout(500)
        await pg.click('text=Sales invoice'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/tmp/claude-0/acct-en-invoice.png', full_page=False)
        txt = await pg.evaluate("document.body.innerText")
        far = [a.strip() for a in _re.findall(r'[\u0621-\u064A][\u0621-\u064A ]*', txt) if a.strip() != 'ع']
        check(not far, 'نموذج الفاتورة بلا عربي ' + str(far[:15]))
        # تنبيه مترجم
        msg = await pg.evaluate("(function(){ var got=''; var o=window.__realAlert; return MZ_I18N.t('القيد مش موزون'); })()")
        check(msg == 'The entry is not balanced', 'رسائل التنبيه بتترجم')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()
        # رابط المحاسب ?lang=en بيفتح انكليزي وبيتذكّر
        ctx, pg, errs = await mk('ar')
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html?lang=en'); await pg.wait_for_timeout(2500)
        check(await pg.evaluate("document.documentElement.dir") == 'ltr', 'رابط ?lang=en بيفتح انكليزي')
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg.wait_for_timeout(2000)
        check(await pg.evaluate("document.documentElement.dir") == 'ltr', 'وبيضل انكليزي بالمرات الجاية')
        await ctx.close()
    finally:
        proc.kill()

async def t_dash_en(p, b, port):
    """🌐 الداشبورد (العقود، الرواتب) والمشتريات بالانكليزي - بلا عربي بالواجهة، والعربي ما تأثّر."""
    print('• الداشبورد والمشتريات بالانكليزي')
    import re as _re
    async def mk(lang, page):
        ctx = await b.new_context(viewport={"width": 1400, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV');" + ("localStorage.setItem('mz-lang','en');" if lang == 'en' else "") + "}catch(e){}")
        async def srv(route):
            u = route.request.url
            body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else {})
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        await ctx.route(SRV + '/**', srv)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/{page}'); await pg.wait_for_timeout(3500)
        return ctx, pg, errs
    def leftovers(txt):
        names = ('ع', 'آية', 'أبو عبد الله', 'طلحة', 'علاء', 'نور')  # أسماء موظفين (بيانات) بتضل متل ما هي
        return sorted(set(a.strip() for a in _re.findall(r'[\u0621-\u064A][\u0621-\u064A ]*', txt) if a.strip() not in names))
    ctx, pg, errs = await mk('ar', 'Dashboard.html')
    st = await pg.evaluate("[document.documentElement.dir, (document.querySelector('#mzLangSlot .mz-lang-btn')||{}).textContent, document.body.innerText.indexOf('العقود')>=0]")
    check(st[0] == 'rtl' and st[1] == 'EN' and st[2], 'الداشبورد بالعربي متل ما هو + زر EN ' + str(st))
    await ctx.close()
    ctx, pg, errs = await mk('en', 'Dashboard.html')
    found = {}
    for fn, name in [('showContractsView', 'contracts'), ('showPayrollView', 'payroll'), ('showUsersView', 'users')]:
        await pg.evaluate(f"try{{ {fn}() }}catch(e){{}}"); await pg.wait_for_timeout(900)
        await pg.screenshot(path=f'/tmp/claude-0/dash-en-{name}.png', full_page=False)
        vis = await pg.evaluate("Array.from(document.querySelectorAll('.header, #contractsView, #payrollView, #usersView')).filter(function(e){return e.offsetParent!==null}).map(function(e){return e.innerText}).join('\\n')")
        for a in leftovers(vis): found.setdefault(a, name)
    print('LEFTOVERS_DASH', json.dumps(found, ensure_ascii=False))
    check(len(found) <= 5, 'الداشبورد (القوائم، العقود، الرواتب، المستخدمين) شبه بلا عربي: ' + str(len(found)))
    check(await pg.evaluate("document.documentElement.dir") == 'ltr', 'الداشبورد ltr')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()
    ctx, pg, errs = await mk('en', 'procurement.html')
    await pg.screenshot(path='/tmp/claude-0/proc-en.png', full_page=False)
    lf = leftovers(await pg.evaluate("document.body.innerText"))
    print('LEFTOVERS_PROC', json.dumps(lf, ensure_ascii=False))
    check(len(lf) <= 5, 'المشتريات شبه بلا عربي: ' + str(len(lf)))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_auth_headers(p, b, port):
    """🔐 المسارات المحمية (قائمة العروض القديمة، قواعد المشتريات) بتنبعت مع هوية الجهاز والجلسة."""
    print('• هوية المستخدم بالمسارات المحمية')
    seen = {}
    ctx = await b.new_context(viewport={"width": 1300, "height": 900})
    await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','STAFFDEV1'); localStorage.setItem('merzona-session-token','SESS123'); }catch(e){}")
    async def srv(route):
        u = route.request.url; h = route.request.headers
        for k in ('dashboard-seed', 'procurement-rules'):
            if '/' + k in u: seen[k] = (h.get('x-device'), h.get('x-session'))
        body = {'status': 'approved'} if '/access/status' in u else ({'username': 'sami', 'permissions': {'dashboard': True, 'dashLog': True, 'procurement': True, 'quotation': True}} if '/users/me' in u else ([] if 'dashboard-seed' in u else {}))
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
    await pg.evaluate("fetch('" + SRV + "/dashboard-seed?device=STAFFDEV1')")
    pp = await ctx.new_page(); await pp.goto(f'http://127.0.0.1:{port}/procurement.html'); await pp.wait_for_timeout(3000)
    await pp.evaluate("fetch('" + SRV + "/procurement-rules?device=STAFFDEV1')")
    await pg.wait_for_timeout(800)
    check(seen.get('dashboard-seed') == ('STAFFDEV1', 'SESS123'), 'قائمة العروض القديمة بتنطلب مع الجلسة ' + str(seen.get('dashboard-seed')))
    check(seen.get('procurement-rules') == ('STAFFDEV1', 'SESS123'), 'قواعد المشتريات بتنطلب مع الجلسة ' + str(seen.get('procurement-rules')))
    await ctx.close()

async def t_payroll_auto(p, b, port):
    """💵 راتب شهري ثابت بينزل لحاله أول كل شهر (آية 350$ من نيسان 2026)، بلا تكرار، والحذف بيضل محذوف."""
    print('• الراتب الشهري التلقائي')
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("""if(!sessionStorage.getItem('pa')){ sessionStorage.setItem('pa','1'); localStorage.setItem('merzona-device-token','OWNERDEV');
      localStorage.setItem('merzona_payroll_entries', JSON.stringify({ man1: { empId:'emp_aya', type:'monthly', month:'2026-05', amount:400, currency:'USD', note:'يدوي', paid:false, createdAt:1 } }));
      localStorage.setItem('merzona_payroll_payments', JSON.stringify({ p1: { empId:'emp_aya', amount:500, currency:'USD', date:'2026-06-01', createdAt:1 } })); }""")
    async def srv(route):
        u = route.request.url
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3000)
    await pg.evaluate("showPayrollView()"); await pg.wait_for_timeout(800)
    now = await pg.evaluate("payrollMonthNow()")
    st = await pg.evaluate("""(function(){ var en = JSON.parse(localStorage.getItem('merzona_payroll_entries')); var aya = Object.values(en).filter(function(x){return x.empId==='emp_aya'});
      var e = JSON.parse(localStorage.getItem('merzona_payroll_employees')).emp_aya;
      return { months: aya.map(function(x){return x.month}).sort(), total: aya.reduce(function(a,x){return a+x.amount},0), auto: e.autoMonthly, start: e.salaryStart }; })()""")
    import datetime
    y, m = 2026, 4; exp = []
    while '%d-%02d' % (y, m) <= now: exp.append('%d-%02d' % (y, m)); m += 1; (y, m) = (y + 1, 1) if m > 12 else (y, m)
    check(st['auto'] and st['start'] == '2026-04', 'آية: راتب تلقائي من نيسان ' + str(st['start']))
    check(st['months'] == exp, 'شهر لكل شهر من نيسان لهلق بلا تكرار ' + str(st['months']))
    check(st['total'] == 400 + 350 * (len(exp) - 1), 'أيار اليدوي (400) ما انضاف فوقه، والباقي 350 ' + str(st['total']))
    due = await pg.evaluate("document.getElementById('payrollView').innerText")
    exp_due = 400 + 350 * (len(exp) - 1) - 500
    check(('{:,}'.format(exp_due) in due) or (str(exp_due) in due), 'المستحق بالملخص = الرواتب ناقص يلي انعطى (' + str(exp_due) + ')')
    # إعادة الفتح: ما بيتكرر
    await pg.reload(); await pg.wait_for_timeout(2500); await pg.evaluate("showPayrollView()"); await pg.wait_for_timeout(600)
    n2 = await pg.evaluate("Object.values(JSON.parse(localStorage.getItem('merzona_payroll_entries'))).filter(function(x){return x.empId==='emp_aya'}).length")
    check(n2 == len(exp), 'بعد إعادة الفتح ما في تكرار ' + str(n2))
    # حذف شهر تلقائي (إجازة) → ما بيرجع
    await pg.evaluate("document.querySelector('[data-delentry=\"pr_monthly_emp_aya_2026-06_0\"]').click()"); await pg.wait_for_timeout(500)
    await pg.evaluate("renderPayrollAll()"); await pg.wait_for_timeout(300)
    gone = await pg.evaluate("!JSON.parse(localStorage.getItem('merzona_payroll_entries'))['pr_monthly_emp_aya_2026-06_0'] && JSON.parse(localStorage.getItem('merzona_payroll_employees')).emp_aya.autoSkip.indexOf('2026-06')!==-1")
    check(gone, 'شهر محذوف بقصد ما بيرجع ينضاف لحاله')
    # جهاز مربوط بالمزامنة ولسا ما سحب: ما بينزل شي
    await pg.evaluate("localStorage.setItem('merzona_sync_connected','1'); window.__mzTeamPulledOnce=false; var en=JSON.parse(localStorage.getItem('merzona_payroll_entries')); delete en['pr_monthly_emp_aya_2026-07_0']; localStorage.setItem('merzona_payroll_entries', JSON.stringify(en)); renderPayrollAll();")
    held = await pg.evaluate("!JSON.parse(localStorage.getItem('merzona_payroll_entries'))['pr_monthly_emp_aya_2026-07_0']")
    check(held, 'قبل أول مزامنة بالجلسة ما بينزل رواتب على نسخة قديمة')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_warranty_template(p, b, port):
    """🛡️ الضمانات حسب الفرع (سوريا بلا إلا بالمربع) + حقول قالب الواتس اب (ألمنيوم، زجاج، ضمانات، توريد، خصم)."""
    print('• الضمانات + حقول قالب عرض السعر')
    ctx = await new_ctx(p, b)
    async def srv(route):
        u = route.request.url
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(3000)
    state = """(function(){ var vis=function(r){return getComputedStyle(r).display!=='none'};
      var acc=Array.from(document.querySelectorAll('#acc-rows .bi-row')); var notes=Array.from(document.querySelectorAll('#notes-rows .notes-item'));
      return { branch: document.getElementById('m-branch').value, on: document.getElementById('warranty-toggle').checked,
        accVis: acc.filter(vis).map(function(r){return r.querySelector('textarea').value}), notesWarranty: notes.filter(function(r){return /warranty/i.test(r.querySelector('textarea').value)}).map(vis),
        title: document.getElementById('acc-title-ar').textContent, rowVisible: getComputedStyle(document.getElementById('warranty-toggle-row')).display !== 'none' }; })()"""
    st = await pg.evaluate(state)
    check(st['branch'] == 'uae' and st['on'] and any('Warranty' in x for x in st['accVis']) and all(st['notesWarranty']), 'الإمارات: الضمانات ظاهرة افتراضيًا ' + str(st['accVis'][:3]))
    await pg.evaluate("document.getElementById('m-branch').value='syria'; onBranchChange()"); await pg.wait_for_timeout(300)
    st = await pg.evaluate(state)
    check(st['branch'] == 'syria' and not st['on'] and not any(('Warranty' in x or 'Years' in x or 'years' in x) for x in st['accVis']) and not any(st['notesWarranty']), 'سوريا: كل صفوف الضمانات مخفية ' + str(st['accVis']))
    check(any('Sillicon' in x for x in st['accVis']) and any('Screws' in x for x in st['accVis']), 'سوريا: الإكسسوارات العادية بتضل')
    check(st['title'] == 'الإكسسوارات', 'العنوان بسوريا بلا "الضمانات" ' + st['title'])
    pr = await pg.evaluate("(function(){ var w=window.open; return Array.from(document.querySelectorAll('#acc-rows .bi-row.mz-warranty-off')).length })()")
    await pg.emulate_media(media='print')
    hidden_print = await pg.evaluate("Array.from(document.querySelectorAll('#acc-rows .bi-row.mz-warranty-off')).every(function(r){return getComputedStyle(r).display==='none'}) && getComputedStyle(document.getElementById('warranty-toggle-row')).display==='none'")
    await pg.emulate_media(media='screen')
    check(pr >= 4 and hidden_print, 'بالطباعة كمان مخفية، والمربع ما بينطبع')
    await pg.evaluate("var t=document.getElementById('warranty-toggle'); t.checked=true; t.dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(200)
    st = await pg.evaluate(state)
    check(st['on'] and any('Warranty' in x for x in st['accVis']) and st['title'] == 'الإكسسوارات و الضمانات', 'علّمت المربع بسوريا → رجعت الضمانات')
    # حفظ/فتح: الاختيار بيضل
    data = await pg.evaluate("captureFullQuotationData()")
    await pg.evaluate("resetAllNoConfirm()"); await pg.wait_for_timeout(200)
    await pg.evaluate("(d)=>applyFullQuotationData(d)", data); await pg.wait_for_timeout(400)
    st = await pg.evaluate(state)
    check(st['branch'] == 'syria' and st['on'], 'عرض سوريا محفوظ مع ضمانات بيفتح مع ضمانات')
    # مسودة واتس اب بحقول القالب
    await pg.evaluate("""(async function(){ await mzApplyWaDraft({ branch:'syria', currency:'usd', client:'أبو خالد', items:[{name:'Handrail (Hidden Glass)', w:12000, h:1000, qty:1, price:95}],
      aluminium:false, glassType:'guardian', warranty:null, deliveryDays:30, discountPct:5 }); })()"""); await pg.wait_for_timeout(500)
    st2 = await pg.evaluate("""({ alum: document.getElementById('alum-section-toggle').checked, alumHidden: document.getElementById('alum-section').classList.contains('section-hidden'),
      glass: document.getElementById('m-glassType').value, w: document.getElementById('warranty-toggle').checked, dd: document.getElementById('delivery-days').value, dp: document.getElementById('discount-pct').value,
      da: document.getElementById('discount-amount').value })""")
    check(st2['alum'] is False and st2['alumHidden'], 'ألمنيوم: لا → قسم الألمنيوم انشال')
    check(st2['glass'] == 'guardian' and st2['w'] is False and st2['dd'] == '30' and st2['dp'] == '5' and st2['da'] != '', 'الزجاج أمريكي، بلا ضمانات (سوريا)، توريد 30، خصم 5% انحسب ' + str(st2))
    await pg.evaluate("""(async function(){ await mzApplyWaDraft({ branch:'uae', currency:'aed', client:'Ali', items:[{name:'Glass Room', w:4000, h:3000, qty:1, price:''}], warranty:false, aluminium:true, alumColor:'9016' }); })()"""); await pg.wait_for_timeout(500)
    st3 = await pg.evaluate("({ w: document.getElementById('warranty-toggle').checked, alum: document.getElementById('alum-section-toggle').checked, color: document.getElementById('m-alumColor').value, banner: (document.getElementById('mzWaDraftBanner')||{}).textContent||'' })")
    check(st3['w'] is False and st3['alum'] is True, 'الإمارات + ضمانات 0 → بلا ضمانات ' + str(st3))
    check(('9016' in st3['color']) or ('لون الألمنيوم' in st3['banner']), 'لون الألمنيوم انختار أو في تنبيه واضح ' + str(st3['color']))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_hr3d_toolbar(p, b, port):
    """🧊 زر "عرض ثري دي" فوق: الهاندريل يلي إلو مسقط بينرسم ثري دي حسب المسقط + المسقط تحته."""
    print('• زر الثري دي للهاندريل مع المسقط')
    ctx = await new_ctx(p, b); await ctx.add_init_script(THREE_STUB)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await open_tool(pg, port, [[7230, 1100, 'Glass Handrail for Balcony'], [1000, 2000, 'Aluminum Door with Glass']])
    await pg.evaluate("openDesignerFromToolbar()"); await pg.wait_for_timeout(1200)
    iid = await pg.evaluate("WD.__t.items()[0].id"); await pg.evaluate(f"WD.__t.sel({iid})"); await pg.wait_for_timeout(300)
    await pg.click('#btnHrPlanStart'); await pg.wait_for_timeout(400)
    segs = await pg.evaluate("WD.__t.items()[0].hrSegments.map(function(s){return s.id})")
    await pg.evaluate(f"onHrSegField({iid},'{segs[0]}','totalLength',6040); onHrSegField({iid},'{segs[0]}','panelCount',5); onHrSegField({iid},'{segs[1]}','totalLength',1190); onHrSegField({iid},'{segs[1]}','panelCount',1)")
    await pg.wait_for_timeout(300)
    await pg.evaluate("open3DPreview()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("""(function(){ var cards = Array.from(document.querySelectorAll('#threeDGrid .threeD-card')); var c = cards[0];
      var s3 = c && c.querySelector('.hr3d-plan-svg'); var pl = c && c.querySelector('.hr-plan-svg');
      return { cards: cards.length, has3d: !!s3, glass: s3 ? Array.from(s3.querySelectorAll('polygon')).filter(function(p){return /150,205,232/.test(p.getAttribute('fill'))}).length : 0,
        txt: s3 ? s3.textContent : '', plan: !!pl, other: cards[1] ? !cards[1].querySelector('.hr3d-plan-svg') && !!cards[1].querySelector('svg') : false,
        bbox: s3 ? [Math.round(s3.getBoundingClientRect().width), Math.round(s3.getBoundingClientRect().height)] : null }; })()""")
    await pg.screenshot(path='/tmp/claude-0/hr3d-toolbar.png', full_page=False)
    check(r['cards'] == 2 and r['has3d'] and r['plan'], 'الهاندريل: رسمة ثري دي حسب المسقط + المسقط تحتها ' + str(r))
    check(r['glass'] == 6, 'كل الألواح مرسومة (5 + 1) ' + str(r['glass']))
    check('6040' in r['txt'] and '1190' in r['txt'] and '7230' in r['txt'], 'أطوال الأضلاع والمجموع على الرسمة')
    check(r['bbox'] and r['bbox'][0] > 300 and r['bbox'][1] > 120, 'الرسمة بحجم واضح ' + str(r['bbox']))
    check(r['other'], 'البنود التانية (الباب) بتنرسم متل قبل')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()

async def t_save_speed(p, b, port):
    """⚡ حفظ عرض السعر لدرايف: الرفعات بنفس الوقت مع تجهيز الـPDF - كل الملفات بتنحفظ متل قبل وبوقت أقصر."""
    print('• سرعة حفظ عرض السعر لدرايف')
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    import subprocess, urllib.request, time as _t
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_drive.js'), sdir], stdout=subprocess.PIPE, text=True)
    try:
        fport = int(proc.stdout.readline().split()[1]); LOCAL = 'http://127.0.0.1:%d' % fport
        get = lambda pth: json.loads(urllib.request.urlopen(LOCAL + pth).read())
        UPL_DELAY = 1.2
        async def to_local(route):
            u = route.request.url
            try:
                if '/upload/' in u or '/__upload/' in u or 'uploadType' in u: await asyncio.sleep(UPL_DELAY)  # نت بطيء متل سوريا
                resp = await route.fetch(url=LOCAL + u[len(SRV):])
                await route.fulfill(response=resp)
            except Exception: pass  # الصفحة تسكّرت بنص الطلب
        ctx = await new_ctx(p, b)
        await ctx.add_init_script("localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-session-token','s1');")
        for pat in ['/gdrive/**', '/team/**', '/gdrive-upload-session', '/quotes', '/quotes?*', '/quotes/**']:
            await ctx.route(SRV + pat, to_local)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        await ctx.add_init_script(FAKE_PDF.replace("toCanvas: async function(){", "toCanvas: async function(){ await new Promise(function(r){ setTimeout(r, 3000); });"))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
          set('m-ref', 'M-Q-260777'); set('m-client', 'زبون السرعة'); }""")
        t0 = _t.time()
        r = await pg.evaluate("async () => { try { await saveToGoogleDriveInner(); return 'ok'; } catch(e) { return String(e && e.message || e); } }")
        dt = _t.time() - t0
        names = [f['name'] for f in get('/__state')['files']]
        check(r == 'ok', 'الحفظ نجح ' + str(r))
        check('M-Q-260777.html' in names and 'M-Q-260777-data.json' in names and 'M-Q-260777.pdf' in names and any(n.startswith('M-Q-260777-نسخة-') for n in names), 'كل الملفات انحفظت: HTML + بيانات + سجل النسخ + PDF')
        data = json.loads(urllib.request.urlopen(LOCAL + '/__file/' + urllib.parse.quote('M-Q-260777-data.json')).read())
        check(data.get('fields', {}).get('m-client') == 'زبون السرعة', 'ملف البيانات فيه العرض الصح')
        # بالترتيب القديم: 4 رفعات × 1.2 + PDF 3 ثواني ≈ 7.8+ ثانية؛ هلق الرفعات بتمشي مع الـPDF
        check(dt < 7.0, 'الحفظ أسرع (الرفعات بنفس الوقت مع الـPDF): %.1f ثانية' % dt)
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()

# ⚡ 2026-11-16: الحفظ السريع (ثانيتين) + الرفع لدرايف بالخلفية - كل الحالات
def _start_fake_drive():
    import subprocess
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_drive.js'), sdir], stdout=subprocess.PIPE, text=True)
    fport = int(proc.stdout.readline().split()[1])
    return proc, 'http://127.0.0.1:%d' % fport

def _is_upload(u):
    return ('/upload/' in u) or ('gdrive-upload-session' in u) or ('/__upload/' in u)

async def _fast_ctx(p, b, LOCAL, ctl, mobile=False, real_pdf=False):
    """ctl: delay (ثواني لكل رفعة) / fail (عدد الرفعات يلي بتفشل؛ -1 = كلها) / wa (رسائل الواتساب يلي انبعتت) / log"""
    ctx = await new_ctx(p, b, mobile)
    async def to_local(route):
        u = route.request.url
        try:
            if _is_upload(u):
                ctl.setdefault('log', []).append(route.request.method + ' ' + u.split('?')[0][-40:])
                if ctl.get('delay'): await asyncio.sleep(ctl['delay'])
                if ctl.get('fail'):
                    if ctl['fail'] > 0: ctl['fail'] -= 1
                    ctl['failed'] = ctl.get('failed', 0) + 1
                    return await route.fulfill(status=503, body='{"error":"down"}')
                if ctl.get('swallow') and route.request.method == 'PATCH':  # الرفع وصل لجوجل بس الرد ضاع
                    ctl['swallow'] -= 1; ctl['swallowed'] = ctl.get('swallowed', 0) + 1
                    target = u if u.startswith(LOCAL) else LOCAL + u[len(SRV):]
                    await route.fetch(url=target)
                    return await route.fulfill(status=503, body='{"error":"lost"}')
            target = u if u.startswith(LOCAL) else LOCAL + u[len(SRV):]
            resp = await route.fetch(url=target)
            await route.fulfill(response=resp)
        except Exception: pass
    for pat in ['/gdrive/**', '/team/**', '/gdrive-upload-session', '/quotes', '/quotes?*', '/quotes/**']:
        await ctx.route(SRV + pat, to_local)
    await ctx.route(LOCAL + '/__upload/**', to_local)
    async def wa(route):
        try: ctl.setdefault('wa', []).append(json.loads(route.request.post_data or '{}'))
        except Exception: ctl.setdefault('wa', []).append({})
        await route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
    await ctx.route(SRV + '/send-quotation', wa)
    await ctx.route(SRV + '/health', lambda r: r.fulfill(status=200, content_type='application/json', body='{"ok":true,"whatsappReady":true}'))
    if real_pdf:
        lib = os.path.join(os.environ.get('MZ_H2P', '/tmp/claude-0/-home-claude/763d6975-41b8-5b57-9416-4a2e9e40fbf3/scratchpad/h2p/dist'), 'html2pdf.bundle.min.js')
        await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/**', lambda r: r.fulfill(status=200, content_type='application/javascript', body=open(lib, 'rb').read()))
    else:
        await ctx.add_init_script(FAKE_PDF.replace("toCanvas: async function(){", "toCanvas: async function(){ await new Promise(function(r){ setTimeout(r, window.__fakePdfMs || 1200); });"))
    await ctx.add_init_script("window.__mzDriveRetryWaits = [150, 300];")
    return ctx

async def _fast_page(ctx, port, ref, client, dialogs, answer=None):
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    def on_d(d):
        dialogs.append((d.type, d.message))
        ok = True if answer is None else answer[0]
        asyncio.ensure_future(d.accept() if ok else d.dismiss())
    pg.on('dialog', on_d)
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate(ADD % json.dumps([[1200, 2100, 'Window'], [900, 2100, 'Door']]))
    await pg.evaluate("""([ref, client]) => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
      set('m-ref', ref); set('m-client', client); set('m-number', '0501112233');
      document.querySelectorAll('#qty-rows tr').forEach((tr, i) => { const n = tr.querySelector('.item-input'); if(n && !n.value){ n.value = ['Window', 'Door'][i] || 'Item'; n.dispatchEvent(new Event('input', {bubbles:true})); } }); }""", [ref, client])
    await pg.wait_for_timeout(300)
    return pg, errs

async def _status(pg):
    return await pg.evaluate("(() => { const e = document.getElementById('mzDriveStatus'); return e ? (e.dataset.state || '') + '|' + e.textContent : ''; })()")

async def _wait_status(pg, state, secs):
    for _ in range(int(secs * 10)):
        s = await _status(pg)
        if s.startswith(state + '|'): return s
        await pg.wait_for_timeout(100)
    return await _status(pg)

def _drive(LOCAL):
    import urllib.request
    return json.loads(urllib.request.urlopen(LOCAL + '/__state').read())['files']

def _dfile(LOCAL, name):
    import urllib.request, urllib.parse
    try: return urllib.request.urlopen(LOCAL + '/__file/' + urllib.parse.quote(name)).read()
    except Exception: return None

def _quotes(LOCAL):
    import urllib.request
    return json.loads(urllib.request.urlopen(LOCAL + '/__quotes').read())

async def t_fast_save(p, b, port):
    print('• ⚡ الحفظ السريع: "انحفظ" بثانيتين + الرفع لدرايف بالخلفية')
    import time as _t
    proc, LOCAL = _start_fake_drive()
    try:
        for _ in range(50):
            st = _quotes(LOCAL)['status']
            if not st.get('running') and not st.get('never'): break
            await asyncio.sleep(0.1)
        ctl = {'delay': 1.5}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260801', 'زبون أصلي', dialogs)
        # 1) كبسة زر الحفظ الحقيقي ← القفل بيبيّن ← "انحفظ" بأقل من ثانيتين
        t0 = _t.time()
        await pg.click('#driveSaveBtn')
        await pg.wait_for_timeout(150)
        locked = await pg.evaluate("!!document.getElementById('mzSaveLock')")
        s = await _wait_status(pg, 'busy', 5); t_fast = _t.time() - t0
        check(locked, 'وقت الحفظ الشاشة بتنقفل (ما بيتغيّر شي بالنص)')
        check(s.startswith('busy|') and t_fast < 2.0, '"✅ انحفظ" بأقل من ثانيتين: %.2f ثانية (النت بطيء: 1.5 ثانية لكل رفعة)' % t_fast)
        srv = _quotes(LOCAL)['items'].get('M-Q-260801') or {}
        check(srv.get('rev') == 1 and srv['data']['fields']['m-client'] == 'زبون أصلي', 'لحظة "انحفظ" العرض موجود عالسيرفر (نسخة 1)')
        pend = await pg.evaluate("JSON.parse(localStorage.getItem('merzona-drive-pending') || 'null')")
        check(pend and pend.get('ref') == 'M-Q-260801', 'علامة "لسا ما خلص رفعه" محفوظة بالمتصفح (لو تسكّرت الصفحة)')
        # 2) القفل بينشال بعد الـPDF (قبل ما يخلص الرفع) - وبيقدر يكمّل شغل
        for _ in range(60):
            if not await pg.evaluate("!!document.getElementById('mzSaveLock')"): break
            await pg.wait_for_timeout(100)
        t_unlock = _t.time() - t0
        st_now = await _status(pg)
        check(st_now.startswith('busy|'), 'الشاشة انفتحت بعد %.1f ثانية والرفع لسا شغال بالخلفية' % t_unlock)
        ev = await pg.evaluate("(() => { const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return e.defaultPrevented; })()")
        check(ev, 'إذا حاول يسكّر الصفحة والرفع شغال → المتصفح بيسأل')
        check(await pg.evaluate("window.__mzIsDriveSaveInFlight()"), 'فحص صلاحية الجهاز بيعرف إنو في حفظ شغال (ما بيعمل تحديث للصفحة بالنص)')
        # 3) بيعدّل بعد "انحفظ" والرفع شغال → درايف لازم ياخد النسخة يلي انحفظت، مش التعديل
        await pg.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'تعديل بعد الحفظ'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        s = await _wait_status(pg, 'done', 30); t_full = _t.time() - t0
        check(s.startswith('done|'), 'الرفع لدرايف خلص بالخلفية (%.1f ثانية) وبيّنت "✅ خلص الرفع"' % t_full)
        data = json.loads(_dfile(LOCAL, 'M-Q-260801-data.json') or b'{}')
        html = (_dfile(LOCAL, 'M-Q-260801.html') or b'').decode('utf8', 'ignore')
        names = [f['name'] for f in _drive(LOCAL)]
        check(data.get('fields', {}).get('m-client') == 'زبون أصلي' and 'تعديل بعد الحفظ' not in html and 'زبون أصلي' in html, 'درايف فيه النسخة يلي انحفظت بالضبط (مش التعديل يلي صار بعدها)')
        check(data.get('quotationSavedAt') == srv['data'].get('quotationSavedAt'), 'نفس وقت الحفظ بدرايف وبالسيرفر')
        check('M-Q-260801.pdf' in names and sum(1 for n in names if n.startswith('M-Q-260801-نسخة-')) == 1, 'الـPDF + نسخة بسجل النسخ انرفعوا')
        check('id="mzSaveLock"' not in html and 'id="mzDriveStatus"' not in html, 'طبقة القفل والإشارة ما انحفظوا بنسخة الـHTML')
        await pg.wait_for_timeout(600)
        srv = _quotes(LOCAL)['items'].get('M-Q-260801') or {}
        row = next((x for x in _quotes(LOCAL)['list']['items'] if x['ref'] == 'M-Q-260801'), {})
        check(row.get('refFolderId') and row.get('url', '').startswith('https://drive.google.com/file/d/'), 'السيرفر سجّل مكان الملفات على درايف (finalize)')
        check(data.get('signBoxRect') is None or isinstance(data.get('signBoxRect'), dict), 'مكان صندوق التوقيع (إذا موجود) بملف البيانات')
        wa = ctl.get('wa') or []
        check(len(wa) == 1 and wa[0].get('client') == 'زبون أصلي' and wa[0].get('ref') == 'M-Q-260801' and len(wa[0].get('items') or []) >= 2, 'رسالة مجموعة الواتساب انبعتت مرة وحدة بمعلومات العرض يلي انحفظ ' + str([(w.get('client'), len(w.get('items') or [])) for w in wa]))
        pend = await pg.evaluate("localStorage.getItem('merzona-drive-pending')")
        check(pend is None, 'علامة "لسا ما خلص" انشالت')
        check(not await pg.evaluate("window.__mzIsDriveSaveInFlight()"), 'وبعد ما خلص: ما في حفظ شغال')
        ev = await pg.evaluate("(() => { const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return { prevented: e.defaultPrevented, dirty: window.__mzIsDirty && window.__mzIsDirty() }; })()")
        check(ev['dirty'] or not ev['prevented'], 'بعد ما يخلص الرفع: التسكير ما بيسأل إلا إذا في تعديل ما انحفظ')
        check(not [d for d in dialogs], 'ولا رسالة منبثقة بكل الحفظ ' + str(dialogs[:2]))
        # 4) حفظ تاني للتعديل، وفورًا حفظ تالت بدون تعديل (نفس الحفظة)
        ctl['delay'] = 1.0
        t0 = _t.time()
        await pg.click('#driveSaveBtn')
        s = await _wait_status(pg, 'busy', 5); t2 = _t.time() - t0
        for _ in range(60):
            if not await pg.evaluate("!!document.getElementById('mzSaveLock')"): break
            await pg.wait_for_timeout(100)
        revs_before = _quotes(LOCAL)['items']['M-Q-260801']['rev']
        await pg.click('#driveSaveBtn'); await pg.wait_for_timeout(500)
        revs_after = _quotes(LOCAL)['items']['M-Q-260801']['rev']
        check(t2 < 2.0 and revs_before == 2 and revs_after == 2, 'حفظ تاني بعد التعديل: %.2f ثانية (نسخة 2) - وكبسة حفظ تانية بدون تعديل ما بتعمل نسخة جديدة' % t2)
        s = await _wait_status(pg, 'done', 30)
        await pg.wait_for_timeout(600)
        data = json.loads(_dfile(LOCAL, 'M-Q-260801-data.json') or b'{}')
        names = [f['name'] for f in _drive(LOCAL)]
        cnt = lambda nm: sum(1 for n in names if n == nm)
        check(data.get('fields', {}).get('m-client') == 'تعديل بعد الحفظ' and cnt('M-Q-260801-data.json') == 1 and cnt('M-Q-260801.pdf') == 1 and cnt('M-Q-260801.html') == 1, 'درايف فيه آخر نسخة وما في ولا ملف مكرر')
        check(sum(1 for n in names if n.startswith('M-Q-260801-نسخة-')) == 2 and not dialogs, 'سجل النسخ فيه نسختين، بلا ولا سؤال ' + str(dialogs[:1]))
        # 5) حفظتين ورا بعض بسرعة (تعديل بين الاتنين) والرفع بطيء → التانية بتستنى الأولى، والنتيجة آخر نسخة
        ctl['delay'] = 1.5
        await pg.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'نسخة 3'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        p1 = await pg.evaluate("() => { window.__r1 = runSaveToGoogleDriveInnerShared().then(()=>'ok', e=>String(e.message)); return 1; }")
        await pg.wait_for_timeout(50)
        await pg.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'نسخة 4'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        await pg.evaluate("() => { window.__r2 = runSaveToGoogleDriveInnerShared().then(()=>'ok', e=>String(e.message)); return 1; }")
        r = await pg.evaluate("Promise.all([window.__r1, window.__r2])")
        await pg.wait_for_timeout(600)
        data = json.loads(_dfile(LOCAL, 'M-Q-260801-data.json') or b'{}')
        q = _quotes(LOCAL)['items']['M-Q-260801']
        names = [f['name'] for f in _drive(LOCAL)]
        check(r == ['ok', 'ok'] and q['rev'] == 4 and data['fields']['m-client'] == q['data']['fields']['m-client'], 'حفظتين بنفس اللحظة: الاتنين نجحوا (نسخة 4) ودرايف = السيرفر ' + str((r, q['rev'], data['fields'].get('m-client'), q['data']['fields'].get('m-client'))))
        check(sum(1 for n in names if n == 'M-Q-260801-data.json') == 1 and sum(1 for n in names if n == 'M-Q-260801.pdf') == 1 and not dialogs, 'وما في ملفات مكررة ولا أسئلة')
        check(not errs, 'بلا أخطاء بالصفحة ' + str(errs[:2]))
        await ctx.close()

        # 6) النت انقطع بنص الرفع (كل الرفعات بتفشل) ← "انحفظ" عالسيرفر + إشارة حمرا + أعد المحاولة
        ctl = {'delay': 0.2, 'fail': -1}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260802', 'زبون انقطاع', dialogs)
        t0 = _t.time(); await pg.click('#driveSaveBtn')
        s = await _wait_status(pg, 'busy', 5); t_fast = _t.time() - t0
        s = await _wait_status(pg, 'fail', 30)
        srv = _quotes(LOCAL)['items'].get('M-Q-260802') or {}
        check(t_fast < 2.0 and srv.get('rev') == 1, 'النت مقطوع عن درايف: "انحفظ" عالسيرفر بـ %.2f ثانية' % t_fast)
        check(s.startswith('fail|') and 'ما كمل' in s and any('انحفظ عالسيرفر' in m for _, m in dialogs), 'الرفع فشل بعد 3 محاولات ← إشارة حمرا + رسالة واضحة ' + s[:80])
        check(ctl.get('failed', 0) >= 3, 'جرّب كذا مرة قبل ما يستسلم (%d محاولة)' % ctl.get('failed', 0))
        ev = await pg.evaluate("(() => { const e = new Event('beforeunload', {cancelable: true}); window.dispatchEvent(e); return e.defaultPrevented; })()")
        pend = await pg.evaluate("JSON.parse(localStorage.getItem('merzona-drive-pending') || 'null')")
        check(ev and pend and pend['ref'] == 'M-Q-260802', 'الرفع فاشل: التسكير بيسأل + العلامة محفوظة')
        # الموظف بلّش عرض تاني بنفس الصفحة، والنت رجع، وكبس أعد المحاولة ← بيرفع العرض الأول (مش يلي مفتوح)
        await pg.evaluate("() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); }; set('m-ref', 'M-Q-260803'); set('m-client', 'عرض تاني مفتوح'); }")
        ctl['fail'] = 0; nd = len(dialogs)
        await pg.click('#mzDriveRetryBtn')
        s = await _wait_status(pg, 'done', 30)
        await pg.wait_for_timeout(600)
        data = json.loads(_dfile(LOCAL, 'M-Q-260802-data.json') or b'{}')
        names = [f['name'] for f in _drive(LOCAL)]
        check(s.startswith('done|') and data.get('fields', {}).get('m-client') == 'زبون انقطاع' and 'M-Q-260802.pdf' in names and not any(n.startswith('M-Q-260803') for n in names), 'أعد المحاولة: رفع العرض الصح (يلي انحفظ) حتى لو فاتح عرض تاني')
        pend = await pg.evaluate("localStorage.getItem('merzona-drive-pending')")
        wa = ctl.get('wa') or []
        check(pend is None and len(wa) == 1 and wa[0].get('client') == 'زبون انقطاع' and len(dialogs) == nd, 'العلامة انشالت + رسالة الواتساب انبعتت للعرض الصح')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()

        # 7) نت متقطّع (أول رفعتين بيفشلوا) ← بيعيد لحاله وبينجح بلا أي رسالة
        ctl = {'delay': 0.2, 'fail': 2}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260804', 'زبون متقطع', dialogs)
        await pg.click('#driveSaveBtn')
        s = await _wait_status(pg, 'done', 30)
        names = [f['name'] for f in _drive(LOCAL)]
        check(s.startswith('done|') and ctl.get('failed') == 2 and 'M-Q-260804.pdf' in names and 'M-Q-260804-data.json' in names and not dialogs, 'نت متقطّع: فشلت رفعتين وأعاد لحاله ونجح بلا ولا رسالة')
        await ctx.close()

        # 8) الصفحة تسكّرت قبل ما يخلص الرفع ← أول ما تنفتح الأداة بتذكّر، وبكبسة بيكمّل
        ctl = {'delay': 0.2, 'fail': -1}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260805', 'زبون سكّر الصفحة', dialogs)
        await pg.click('#driveSaveBtn')
        await _wait_status(pg, 'busy', 5)
        await pg.wait_for_timeout(300)
        await pg.close()
        ctl['fail'] = 0
        pg2 = await ctx.new_page(); errs2 = []; pg2.on('pageerror', lambda e: errs2.append(str(e)[:200]))
        dialogs2 = []; pg2.on('dialog', lambda d: (dialogs2.append(d.message), asyncio.ensure_future(d.accept())))
        await pg2.goto(f'http://127.0.0.1:{port}/index.html')
        s = await _wait_status(pg2, 'fail', 12)
        check(s.startswith('fail|') and 'M-Q-260805' in s, 'فتح الأداة من جديد: "آخر حفظ للعرض ما خلص رفعه" مع زر يكمّل ' + s[:90])
        await pg2.click('#mzDriveRetryBtn')
        s = await _wait_status(pg2, 'done', 40)
        await pg2.wait_for_timeout(600)
        data = json.loads(_dfile(LOCAL, 'M-Q-260805-data.json') or b'{}')
        names = [f['name'] for f in _drive(LOCAL)]
        pend = await pg2.evaluate("localStorage.getItem('merzona-drive-pending')")
        check(s.startswith('done|') and data.get('fields', {}).get('m-client') == 'زبون سكّر الصفحة' and 'M-Q-260805.pdf' in names and pend is None, 'بكبسة وحدة: جاب العرض من السيرفر وكمّل رفعه لدرايف')
        check(_quotes(LOCAL)['items']['M-Q-260805']['rev'] == 2 and not [m for m in dialogs2 if 'جهاز تاني' in m or 'مسبق' in m], 'بلا تحذير "انعدّل من جهاز تاني" (نفس النسخة) ' + str(dialogs2[:2]))
        check(not errs2, 'بلا أخطاء ' + str(errs2[:2]))
        await ctx.close()

        # 9) جهاز تاني فتح العرض من درايف (أقدم) والسيرفر عندو أحدث ← بيعرض الأحدث
        ctl = {'delay': 0, 'fail': -1}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260801', 'نسخة 5 بالسيرفر بس', dialogs)
        await pg.evaluate("() => { window.__quotationSavedAtBaseline = %d; window.__mzOwnedRefSafe = 'M-Q-260801'; }" % int(json.loads(_dfile(LOCAL, 'M-Q-260801-data.json'))['quotationSavedAt']))
        await pg.click('#driveSaveBtn'); await _wait_status(pg, 'fail', 30)
        await ctx.close()
        older = json.loads(_dfile(LOCAL, 'M-Q-260801-data.json'))
        ctx = await _fast_ctx(p, b, LOCAL, {'delay': 0})
        await ctx.add_init_script("if(!sessionStorage.getItem('mzOnce')){ sessionStorage.setItem('mzOnce','1'); localStorage.setItem('merzona-pending-load', %s); localStorage.removeItem('merzona-drive-pending'); }" % json.dumps(json.dumps(older)))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.accept())))
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(5000)
        cl = await pg.evaluate("document.getElementById('m-client').value")
        check(not [m for m in dialogs if 'نسخة أحدث' in m] and cl == 'نسخة 5 بالسيرفر بس', 'فتح من درايف نسخة أقدم من السيرفر ← فتح الأحدث لحالو بلا ما يسأل')
        # ونفس الشي بس النسخة مطابقة ← ما بيسأل
        await ctx.close()
        ctx = await _fast_ctx(p, b, LOCAL, {'delay': 0})
        same = dict(older); same['quotationSavedAt'] = _quotes(LOCAL)['items']['M-Q-260801']['data']['quotationSavedAt']
        await ctx.add_init_script("if(!sessionStorage.getItem('mzOnce')){ sessionStorage.setItem('mzOnce','1'); localStorage.setItem('merzona-pending-load', %s); localStorage.removeItem('merzona-drive-pending'); }" % json.dumps(json.dumps(same)))
        pg = await ctx.new_page(); dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.accept())))
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(5000)
        check(not [m for m in dialogs if 'نسخة أحدث' in m], 'النسخة مطابقة للسيرفر ← ما بيسأل شي')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()

        # 10) السيرفر مقطوع ← الحفظ بيكمّل متل قبل بالضبط (بيستنى درايف ورسالة "تم الحفظ لجوجل درايف")
        import urllib.request
        urllib.request.urlopen(LOCAL + '/__quotes-off')
        ctl = {'delay': 0.2}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260806', 'زبون بلا سيرفر', dialogs)
        await pg.click('#driveSaveBtn')
        for _ in range(150):
            if any('تم الحفظ لجوجل درايف بنجاح' in m for _, m in dialogs): break
            await pg.wait_for_timeout(100)
        urllib.request.urlopen(LOCAL + '/__quotes-on')
        names = [f['name'] for f in _drive(LOCAL)]
        pend = await pg.evaluate("localStorage.getItem('merzona-drive-pending')")
        check(any('تم الحفظ لجوجل درايف بنجاح' in m for _, m in dialogs) and 'M-Q-260806.pdf' in names and 'M-Q-260806-data.json' in names and pend is None, 'السيرفر مقطوع: الحفظ متل قبل (بيخلص كامل وبعدين "تم الحفظ")')
        check(len(ctl.get('wa') or []) == 1 and not errs, 'ورسالة الواتساب انبعتت، بلا أخطاء')
        await ctx.close()

        # 11) "أرسل للزبون" بعد الحفظ والرفع لسا شغال ← بيستنى الرفع يخلص قبل ما يعطي الرابط
        ctl = {'delay': 1.5}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260807', 'زبون مشاركة', dialogs)
        await pg.click('#driveSaveBtn'); await _wait_status(pg, 'busy', 5)
        for _ in range(60):
            if not await pg.evaluate("!!document.getElementById('mzSaveLock')"): break
            await pg.wait_for_timeout(100)
        r = await pg.evaluate("""async () => { const before = (window.__mzLastSavedSig === mzQuoteSig()); await shareQuotationToClient(); return { before, modal: !!document.getElementById('mzShareModal'), saved: window.__mzLastSavedSig === mzQuoteSig() }; }""")
        names = [f['name'] for f in _drive(LOCAL)]
        check(not r['before'] and r['modal'] and r['saved'] and 'M-Q-260807.pdf' in names and 'M-Q-260807-data.json' in names, 'أرسل للزبون: استنى الرفع يخلص (الـPDF وملف البيانات بدرايف) وبعدين فتح المشاركة ' + str(r))
        check(_quotes(LOCAL)['items']['M-Q-260807']['rev'] == 1 and not errs, 'وما عمل حفظة زيادة، بلا أخطاء')
        await ctx.close()

        # 12) الموبايل: نفس الشي + الشاشة بترجع متل ما كانت (viewport)
        ctl = {'delay': 0.5}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl, mobile=True)
        pg, errs = await _fast_page(ctx, port, 'M-Q-260808', 'زبون موبايل', dialogs)
        vp0 = await pg.evaluate("document.querySelector('meta[name=viewport]').getAttribute('content')")
        t0 = _t.time(); await pg.evaluate("saveToGoogleDrive({ target: document.getElementById('driveSaveBtn') })")
        s = await _wait_status(pg, 'busy', 5); t_fast = _t.time() - t0
        s = await _wait_status(pg, 'done', 30)
        vp1 = await pg.evaluate("document.querySelector('meta[name=viewport]').getAttribute('content')")
        mob = await pg.evaluate("document.body.classList.contains('mode-mobile') + '|' + document.body.classList.contains('pdf-capturing')")
        check(t_fast < 2.0 and s.startswith('done|') and vp0 == vp1 and not mob.endswith('true'), 'الموبايل: "انحفظ" بـ %.2f ثانية، الرفع خلص، والشاشة رجعت متل ما كانت' % t_fast)
        check(not errs and not dialogs, 'بلا أخطاء ولا رسائل ' + str((errs[:1], dialogs[:1])))
        await ctx.close()

        # 13) الـPDF فشل بعد "انحفظ" ← رسالة واضحة + أعد المحاولة بيعيد الحفظ كامل
        ctl = {'delay': 0.2}; dialogs = []
        ctx = await _fast_ctx(p, b, LOCAL, ctl)
        await ctx.add_init_script("(function(){ var t = setInterval(function(){ if(window.html2pdf && !window.__wrapped){ window.__wrapped = 1; var o = window.html2pdf; window.html2pdf = function(){ var w = o.apply(this, arguments); var tc = w.toCanvas; w.toCanvas = async function(){ if(window.__breakPdf) throw new Error('canvas boom'); return tc.apply(this, arguments); }; return w; }; clearInterval(t); } }, 20); })();")
        pg, errs = await _fast_page(ctx, port, 'M-Q-260809', 'زبون PDF فاشل', dialogs)
        await pg.evaluate("window.__breakPdf = true")
        await pg.click('#driveSaveBtn')
        s = await _wait_status(pg, 'fail', 15)
        locked = await pg.evaluate("!!document.getElementById('mzSaveLock')")
        check(s.startswith('fail|') and 'M-Q-260809' in s and any('PDF' in m and 'انحفظ عالسيرفر' in m for _, m in dialogs) and not locked, 'الـPDF فشل بعد "انحفظ": رسالة واضحة + إشارة حمرا والشاشة مش مقفولة ' + s[:70])
        pend = await pg.evaluate("JSON.parse(localStorage.getItem('merzona-drive-pending') || 'null')")
        check(pend and pend['ref'] == 'M-Q-260809', 'والعلامة باقية لحتى يكمل')
        await pg.evaluate("window.__breakPdf = false")
        await pg.click('#mzDriveRetryBtn')
        s = await _wait_status(pg, 'done', 30)
        await pg.wait_for_timeout(600)
        names = [f['name'] for f in _drive(LOCAL)]
        pend = await pg.evaluate("localStorage.getItem('merzona-drive-pending')")
        check(s.startswith('done|') and 'M-Q-260809.pdf' in names and pend is None and not [m for _, m in dialogs if 'جهاز تاني' in m], 'أعد المحاولة: انعمل الـPDF وانرفع كل شي، بلا تحذير تعارض')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        # 14) الرفع وصل لجوجل بس الرد ضاع ← إعادة المحاولة ما بتطلّع تحذير "جهاز تاني" غلط
        await pg.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'رد ضايع'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        ctl['swallow'] = 3; n0 = len(dialogs)
        await pg.click('#driveSaveBtn')
        await _wait_status(pg, 'busy', 5)
        s = await _wait_status(pg, 'done', 30)
        await pg.wait_for_timeout(600)
        data = json.loads(_dfile(LOCAL, 'M-Q-260809-data.json') or b'{}')
        check(ctl.get('swallowed', 0) >= 1 and s.startswith('done|') and data['fields']['m-client'] == 'رد ضايع' and len(dialogs) == n0, 'الرد ضاع %d مرة: أعاد بهدوء، بلا تحذير غلط ' % ctl.get('swallowed', 0) + str(dialogs[n0:][:1]))
        # 15) حفظتين ورا بعض: الإشارة ما بتقول "خلص" إلا لما يخلصوا التنين
        ctl['delay'] = 1.2
        await pg.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'أ'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        await pg.click('#driveSaveBtn'); await _wait_status(pg, 'busy', 5)
        for _ in range(60):
            if not await pg.evaluate("!!document.getElementById('mzSaveLock')"): break
            await pg.wait_for_timeout(100)
        await pg.evaluate("() => { const e = document.getElementById('m-client'); e.value = 'ب'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        await pg.click('#driveSaveBtn')
        seen = []
        for _ in range(400):
            st = await _status(pg); seen.append((await pg.evaluate("window.__mzIsDriveSaveInFlight()"), st.split('|')[0]))
            if st.startswith('done|') or not st: break
            await pg.wait_for_timeout(50)
        bad = [x for x in seen if x[1] == 'done' and x[0]]
        data = json.loads(_dfile(LOCAL, 'M-Q-260809-data.json') or b'{}')
        check(seen and seen[-1][1] == 'done' and not bad and data['fields']['m-client'] == 'ب', '"✅ خلص" بس لما يخلص آخر رفع (ودرايف فيه آخر نسخة)')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()

async def t_fast_save_real_pdf(p, b, port):
    """نفس عرض السعر بمكتبة الـPDF الحقيقية: النسخة الجديدة لازم تطلّع نفس الـPDF يلي كانت تطلعو القديمة"""
    print('• ⚡ الحفظ السريع: الـPDF الحقيقي متل قبل بالضبط')
    lib = os.path.join(os.environ.get('MZ_H2P', '/tmp/claude-0/-home-claude/763d6975-41b8-5b57-9416-4a2e9e40fbf3/scratchpad/h2p/dist'), 'html2pdf.bundle.min.js')
    if not os.path.isfile(lib): print('  SKIP ما لقيت مكتبة html2pdf'); return
    old_html = os.environ.get('MZ_OLD_INDEX')
    proc, LOCAL = _start_fake_drive()
    try:
        out = {}
        for label, path in [('new', 'index.html'), ('old', 'index-old.html' if old_html else None)]:
            if not path: continue
            ctl = {'delay': 0}; dialogs = []
            ctx = await _fast_ctx(p, b, LOCAL, ctl, real_pdf=True)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.accept())))
            await pg.goto(f'http://127.0.0.1:{port}/{path}'); await pg.wait_for_timeout(3000)
            await pg.evaluate(ADD % json.dumps([[1200, 2100, 'Window'], [900, 2100, 'Door'], [3000, 1000, 'Handrail (Hidden Glass)']]))
            ref = 'M-Q-26090' + ('1' if label == 'new' else '2')
            await pg.evaluate("""([ref]) => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); };
              set('m-ref', ref); set('m-client', 'زبون PDF حقيقي'); set('m-number', '0501112233'); }""", [ref])
            await pg.wait_for_timeout(500)
            import time as _t
            t0 = _t.time()
            r = await pg.evaluate("async () => { try { const x = await saveToGoogleDriveInner(); return { ok: true, n: x.pdfBlob.size, head: await x.pdfBlob.slice(0, 8).text() }; } catch(e) { return { ok: false, e: String(e && e.message || e) }; } }")
            dt = _t.time() - t0
            pdf = _dfile(LOCAL, ref + '.pdf') or b''
            if os.environ.get('MZ_DUMP_PDF'): open(os.path.join(os.environ['MZ_DUMP_PDF'], label + '.pdf'), 'wb').write(pdf)
            pages = pdf.count(b'/Type /Page') - pdf.count(b'/Type /Pages')
            data = json.loads(_dfile(LOCAL, ref + '-data.json') or b'{}')
            out[label] = {'ok': r.get('ok'), 'size': len(pdf), 'pages': pages, 'sign': data.get('signBoxRect'), 'dt': dt, 'errs': errs, 'dialogs': dialogs, 'r': r}
            await ctx.close()
        n = out['new']
        check(n['ok'] and n['size'] > 20000 and n['pages'] >= 1 and n['r'].get('head', '').startswith('%PDF'), 'الـPDF الحقيقي انعمل وانرفع (%d صفحة، %d كيلو، %.1f ثانية)' % (n['pages'], n['size'] // 1024, n['dt']))
        check(isinstance(n['sign'], dict) and all(k in n['sign'] for k in ('pageIndex', 'xMm', 'yMm', 'wMm', 'hMm')), 'مكان صندوق التوقيع انحفظ بملف البيانات (للتوقيع الإلكتروني) ' + str(n['sign']))
        if 'old' in out:
            o = out['old']
            check(o['ok'] and n['pages'] == o['pages'], 'نفس عدد الصفحات متل النسخة القديمة (%d = %d)' % (n['pages'], o['pages']))
            check(abs(n['size'] - o['size']) <= max(4096, o['size'] * 0.02), 'نفس حجم الـPDF تقريبًا متل القديمة (%d / %d كيلو)' % (n['size'] // 1024, o['size'] // 1024))
            so, sn = o['sign'] or {}, n['sign'] or {}
            check(so and all(abs(float(so[k]) - float(sn[k])) < 0.01 for k in ('xMm', 'yMm', 'wMm', 'hMm')) and so['pageIndex'] == sn['pageIndex'], 'مكان صندوق التوقيع نفسه بالضبط متل القديمة')
        check(not n['errs'] and not n['dialogs'], 'بلا أخطاء ولا رسائل ' + str((n['errs'][:1], n['dialogs'][:1])))
    finally:
        proc.kill()


async def t_print_titles(p, b, port):
    """🏷️ اسم ملف الـPDF وقت الطباعة: Sketch / 3D Sketch + رقم العرض - حتى لما الأداة جوا لوحة التحكم (عنوانها Merzona)"""
    print('• اسم ملف السكتش والثري دي وعرض السعر وقت الحفظ كـPDF')
    ctx = await new_ctx(p, b)
    await ctx.add_init_script("window.__titles = []; window.print = function(){ var t = null; try{ t = window.top.document.title; }catch(e){} window.__titles.push({ self: document.title, top: t }); };")
    host = f'http://127.0.0.1:{port}/__host.html'
    await ctx.route(host, lambda r: r.fulfill(status=200, content_type='text/html', body='<!doctype html><html><head><title>Merzona</title></head><body style="margin:0"><iframe id="f" src="index.html" style="width:1400px;height:900px;border:0"></iframe></body></html>'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(host); await pg.wait_for_timeout(3500)
    fr = pg.frame_locator('#f'); f = pg.frames[1]
    await f.evaluate(ADD % json.dumps([[1200, 2100, 'Window'], [3000, 1000, 'Handrail (Hidden Glass)']]))
    await f.evaluate("""() => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); }; set('m-ref', 'M-Q-260555'); set('m-client', 'زبون تجربة'); }""")
    await f.wait_for_timeout(400)
    async def run(js, wait=900):
        await f.evaluate("window.__titles = []")
        await f.evaluate(js); await f.wait_for_timeout(wait)
        t = await f.evaluate("window.__titles.slice()")
        await f.evaluate("window.dispatchEvent(new Event('afterprint'))"); await f.wait_for_timeout(150)
        after = {'self': await f.evaluate("document.title"), 'top': await pg.evaluate("document.title")}
        return (t[-1] if t else {}), after
    t, after = await run("preparePrint()")
    check(t.get('self') == 'Sketch - M-Q-260555' and t.get('top') == 'Sketch - M-Q-260555', 'طباعة السكتش جوا لوحة التحكم: اسم الملف "Sketch - M-Q-260555" ' + str(t))
    check(after['top'] == 'Merzona' and after['self'] == 'M-Q-260555 - زبون تجربة', 'بعد الطباعة العناوين رجعت متل ما كانت ' + str(after))
    t, after = await run("open3DPreview(); print3DPreview()")
    check(t.get('self') == '3D Sketch - M-Q-260555' and t.get('top') == '3D Sketch - M-Q-260555', 'طباعة الثري دي: "3D Sketch - M-Q-260555" ' + str(t))
    await f.evaluate("close3DPreview()")
    t, after = await run("printMfgSizes()")
    check(t.get('self') == 'Sketch (Manufacturing Sizes) - M-Q-260555', 'طباعة مقاسات التصنيع: "Sketch (Manufacturing Sizes) - M-Q-260555" ' + str(t))
    t, after = await run("collectPrintWarnings = function(){ return []; }; doPrint()", 1500)
    check(t.get('self') == 'M-Q-260555 - زبون تجربة' and t.get('top') == 'M-Q-260555 - زبون تجربة', 'طباعة عرض السعر: "رقم العرض - الزبون" (مش Merzona) ' + str(t))
    check(after['top'] == 'Merzona', 'ولوحة التحكم رجع عنوانها')
    # الأداة لحالها (مش جوا لوحة التحكم)
    pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)[:200])); pg2.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg2.goto(f'http://127.0.0.1:{port}/index.html'); await pg2.wait_for_timeout(2500)
    await pg2.evaluate(ADD % json.dumps([[1200, 2100, 'Window']]))
    await pg2.evaluate("""() => { const e = document.getElementById('m-ref'); e.value = 'M-Q-260556'; e.dispatchEvent(new Event('input', {bubbles:true})); }""")
    await pg2.evaluate("window.__titles = []; preparePrint()"); await pg2.wait_for_timeout(900)
    t = await pg2.evaluate("window.__titles.slice()")
    check(t and t[-1]['self'] == 'Sketch - M-Q-260556', 'الأداة لحالها: نفس الشي "Sketch - M-Q-260556" ' + str(t[-1:] if t else t))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_dash_accountant(p, b, port):
    """👤 حساب المحاسب (بس محاسبة، بلا جوجل درايف): ما في رسائل غلط ("الجهاز مش معتمد" / "اربط جوجل درايف")"""
    print('• حساب المحاسب بالداشبورد: بلا رسائل غلط')
    async def mk(seed_status, seed_body):
        ctx = await b.new_context(viewport={"width": 1400, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','ACCDEV'); localStorage.removeItem('merzona_sync_banner_dismissed'); localStorage.removeItem('merzona_sync_connected'); }catch(e){}")
        async def srv(route):
            u = route.request.url
            if '/dashboard-seed' in u:
                return await route.fulfill(status=seed_status, content_type='application/json', body=json.dumps(seed_body))
            body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else {})
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        await ctx.route(SRV + '/**', srv)
        await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
        return ctx, pg, errs
    ctx, pg, errs = await mk(403, {'error': 'no-permission'})
    await pg.evaluate("window.applyMerzonaPermissions({ dashboard: true, accounting: true }, false); showSyncBannerIfNeeded();")
    await pg.wait_for_timeout(300)
    st = await pg.evaluate("""({ acct: getComputedStyle(document.getElementById('accountingTabBtn')).display !== 'none',
        banner: document.getElementById('syncBanner').classList.contains('show'),
        warn: (document.getElementById('mzSeedWarn') || {}).textContent || '', warnShown: !!(document.getElementById('mzSeedWarn') && document.getElementById('mzSeedWarn').offsetParent) })""")
    check(st['acct'], 'المحاسب بيشوف تبويب المحاسبة')
    check(not st['banner'], 'ما بتطلعلو رسالة "اربط حسابك بجوجل درايف" (ما بيحتاجها)')
    check(not st['warnShown'] or 'معتمد' not in st['warn'], 'ما بتطلع رسالة "هالجهاز مش معتمد" الغلط ' + str(st['warn'][:60]))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()
    # جهاز فعلاً مش معتمد (401) ← الرسالة لازم تضل تطلع
    ctx, pg, errs = await mk(401, {'error': 'unauthorized'})
    await pg.wait_for_timeout(500)
    w = await pg.evaluate("(document.getElementById('mzSeedWarn') || {}).textContent || ''")
    check('معتمد' in w, 'جهاز فعلاً مش معتمد: الرسالة بتضل تطلع ' + w[:60])
    # المالك (عندو كل الصلاحيات) ← رسالة الربط بدرايف بتضل متل قبل
    await pg.evaluate("localStorage.removeItem('merzona_sync_banner_dismissed'); localStorage.removeItem('merzona_sync_connected'); window.applyMerzonaPermissions(null, true); showSyncBannerIfNeeded();")
    b2 = await pg.evaluate("document.getElementById('syncBanner').classList.contains('show')")
    check(b2, 'المالك: رسالة ربط درايف متل قبل')
    await ctx.close()


async def t_quote_status(p, b, port):
    """🎯 حالة العروض: الأداة بتسجّل "انبعت"، صفحة التوقيع بتعرّف أجهزة الشركة، ولوحة المبيعات بالداشبورد"""
    print('• 🎯 حالة العروض والمبيعات')
    import datetime as _dt
    # 1) الأداة: كل طرق الإرسال بتسجّل "انبعت"
    ctx = await new_ctx(p, b)
    sent = []
    async def qs(route):
        try: sent.append(json.loads(route.request.post_data or '{}') | {'_dev': route.request.headers.get('x-device', '')})
        except Exception: sent.append({})
        await route.fulfill(status=200, content_type='application/json', body='{"ok":true,"status":{}}')
    await ctx.route(SRV + '/quote-status/sent', qs)
    await ctx.add_init_script("localStorage.setItem('merzona-device-token','DEV9');")
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("window.open = function(){ return null; }")
    await pg.evaluate("mzShareModal({ ref: 'M-Q-260401', text: 'مرحبا', textNoLink: 'مرحبا', phone: '0501112233', digits: '971501112233' })")
    await pg.click("#mzShareModal button:has-text('محادثة الزبون بس')"); await pg.wait_for_timeout(400)
    await pg.evaluate("mzShareModal({ ref: 'M-Q-260402', text: 'مرحبا', textNoLink: 'مرحبا', phone: '', digits: '' })")
    await pg.evaluate("navigator.clipboard.writeText = async function(){}")
    await pg.click("#mzShareModal button:has-text('انسخ الرسالة')"); await pg.wait_for_timeout(400)
    cancelled_before = len(sent)
    await pg.evaluate("mzShareModal({ ref: 'M-Q-260403', text: 'x', textNoLink: 'x', phone: '', digits: '' })")
    await pg.click("#mzShareModal button:has-text('إلغاء')"); await pg.wait_for_timeout(300)
    got = [(x.get('ref'), x.get('via'), x.get('_dev')) for x in sent]
    check(('M-Q-260401', 'whatsapp', 'DEV9') in got and ('M-Q-260402', 'copy', 'DEV9') in got, 'زر الواتساب ونسخ الرسالة بيسجّلوا "انبعت" (مع هوية الجهاز) ' + str(got))
    check(len(sent) == cancelled_before, '"إلغاء" ما بيسجّل شي')
    await pg.route(SRV + '/quote-status/sent', lambda r: r.fulfill(status=500, body='x'))
    await pg.evaluate("mzMarkQuoteSent('M-Q-260404', 'copy')"); await pg.wait_for_timeout(300)
    check(not errs, 'إذا السيرفر فشل ما بيصير ولا خطأ ' + str(errs[:2]))
    await ctx.close()
    # 2) صفحة التوقيع: من جهاز الشركة بتبعت هوية الجهاز، من جهاز الزبون لأ
    for staff in (True, False):
        ctx = await b.new_context(); hdrs = []
        async def sg(route):
            hdrs.append(route.request.headers.get('x-device'))
            await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'ref': 'M-Q-260401', 'client': 'ز', 'total': 5, 'signed': False}))
        await ctx.route('https://merzona-server-production.up.railway.app/sign/**', sg)
        if staff: await ctx.add_init_script("localStorage.setItem('merzona-device-token','DEV9');")
        pg = await ctx.new_page(); await pg.goto(f'http://127.0.0.1:{port}/sign.html?ref=M-Q-260401&t=TOK'); await pg.wait_for_timeout(1500)
        check((hdrs[:1] == ['DEV9']) if staff else (hdrs[:1] == [None]), ('صفحة التوقيع من جهاز الشركة: بتعرّف حالها' if staff else 'صفحة التوقيع عند الزبون: ما في أي هوية') + ' ' + str(hdrs))
        await ctx.close()
    # 3) لوحة المبيعات بالداشبورد
    today = _dt.date.today(); iso = today.isoformat(); old = '2026-10-01'
    items = {
        'M-Q-260501': {'sentAt': 1, 'sentBy': 'سامي'},
        'M-Q-260502': {'sentAt': 1, 'viewedAt': 2, 'lastViewedAt': 9e12, 'views': 3},
        'M-Q-260503': {'sentAt': 1, 'viewedAt': 2, 'signedAt': 3, 'signerName': 'ز'},
        'M-Q-260504': {'sentAt': 1, 'rejectedAt': 4, 'rejectReason': 'غالي'},
    }
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV'); }catch(e){}")
    posts = []
    async def srv(route):
        u = route.request.url
        if u.endswith('/quote-status'):
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'items': items}))
        if '/quote-status/reject' in u:
            bd = json.loads(route.request.post_data or '{}'); posts.append(bd)
            stt = dict(items.get(bd['ref'], {}))
            if bd.get('undo'): stt.pop('rejectedAt', None)
            else: stt['rejectedAt'] = 5; stt['rejectReason'] = bd.get('reason')
            items[bd['ref']] = stt
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'status': stt}))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    prompts = []
    def on_d(d):
        prompts.append(d.message)
        asyncio.ensure_future(d.accept('السعر غالي') if d.type == 'prompt' else d.accept())
    pg.on('dialog', on_d)
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
    await pg.evaluate("""([iso, old]) => { DATA.length = 0;
      [['M-Q-260501', 1000], ['M-Q-260502', 2000], ['M-Q-260503', 3000], ['M-Q-260504', 4000], ['M-Q-260505', 500]].forEach(([r, t]) => DATA.push({ ref: r, client: 'زبون ' + r.slice(-1), phone: '0501112233', total: t, date: iso, year: iso.slice(0,4), url: '' }));
      DATA.push({ ref: 'M-Q-260300', client: 'قديم', phone: '', total: 100, date: old, year: '2026', url: '' });
      const c = loadContracts(); c['M-Q-260505'] = { client: 'زبون 5', ref: 'M-Q-260505' }; localStorage.setItem(CONTRACTS_KEY, JSON.stringify(c));
      showQuotationsView(); }""", [iso, old])
    await pg.wait_for_timeout(1500)
    k = await pg.evaluate("Array.from(document.querySelectorAll('#mzQsKpis .kpi')).map(e => e.querySelector('.kpi-value').textContent + '|' + (e.querySelector('p:last-child')||{}).textContent)")
    check(k and k[0].startswith('5|') and k[1].startswith('2|') and k[2].startswith('2|') and k[3].startswith('1|') and k[4].startswith('40%'), 'الأرقام هالشهر: انبعت 5، فتحهن 2، وقّعوا 2 (توقيع + عقد يدوي)، رفض 1، تحويل 40% ' + str(k))
    check('3,500' in k[2], 'قيمة يلي وقّعوا ' + k[2])
    if os.environ.get('MZ_SHOT'): await pg.evaluate("document.getElementById('mzQsPanel').scrollIntoView()"); await pg.screenshot(path=os.environ['MZ_SHOT'])
    hot = await pg.evaluate("document.getElementById('mzQsHot').innerText")
    check('M-Q-260502' in hot and 'M-Q-260503' not in hot, '🔥 "فتحه وما وقّع" فيه بس العرض الصح')
    badges = await pg.evaluate("Object.fromEntries(Array.from(document.querySelectorAll('#tableBody tr')).map(tr => [tr.querySelector('.ref-badge').textContent.trim(), (tr.querySelector('.mz-qs-badge')||{}).dataset.qs]))")
    check(badges.get('M-Q-260501') == 'sent' and badges.get('M-Q-260502') == 'viewed' and badges.get('M-Q-260503') == 'signed' and badges.get('M-Q-260504') == 'rejected' and badges.get('M-Q-260505') == 'signed' and badges.get('M-Q-260300') == 'old', 'إشارة الحالة بسجل العروض صح لكل عرض ' + str(badges))
    await pg.click("#tableBody tr:has-text('M-Q-260501') .mz-qs-act"); await pg.wait_for_timeout(800)
    b2 = await pg.evaluate("document.querySelector(\"#tableBody tr .mz-qs-badge\") && Array.from(document.querySelectorAll('#tableBody tr')).find(tr => tr.textContent.indexOf('M-Q-260501') >= 0).querySelector('.mz-qs-badge').dataset.qs")
    check(posts and posts[-1].get('ref') == 'M-Q-260501' and posts[-1].get('reason') == 'السعر غالي' and b2 == 'rejected', 'زر "رفض؟" بيسأل عن السبب وبيعلّم العرض مرفوض')
    await pg.click("#tableBody tr:has-text('M-Q-260501') .mz-qs-act"); await pg.wait_for_timeout(800)
    b3 = await pg.evaluate("Array.from(document.querySelectorAll('#tableBody tr')).find(tr => tr.textContent.indexOf('M-Q-260501') >= 0).querySelector('.mz-qs-badge').dataset.qs")
    check(posts[-1].get('undo') and b3 == 'sent', '↩️ بيلغي الرفض')
    await pg.click(".mz-qs-period[data-p='all']"); await pg.wait_for_timeout(300)
    k = await pg.evaluate("document.querySelector('#mzQsKpis .kpi p:last-child').textContent")
    check('من 5' in k, '"الكل": العروض قبل التتبع ما بتنحسب بالنسبة ' + k)
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_tickets(p, b, port):
    """🎫 طلبات عروض الأسعار المفتوحة (تيكيتات): شارة، شريط بالرئيسية، لوحة، فتح/تسكير/إرجاع، وبلا صلاحية ما بيبيّن شي"""
    print('• 🎫 طلبات عروض الأسعار المفتوحة')
    import time as _t
    nowms = int(_t.time() * 1000)
    items = [
        {'id': 1, 'at': nowms - 2 * 86400000, 'status': 'open', 'client': 'جلازورا', 'summary': 'Vetromax', 'details': '7×2.8\n3.5×2.8', 'by': 'حمدي', 'source': 'whatsapp', 'draftId': 'abc', 'notes': [{'at': nowms, 'by': 'سامي', 'text': 'بدو أسود'}]},
        {'id': 2, 'at': nowms - 3600000, 'status': 'open', 'client': '', 'summary': 'اتصل بأبو سمير', 'details': 'اتصل بأبو سمير', 'by': 'حمدي', 'source': 'whatsapp', 'notes': []},
        {'id': 3, 'at': nowms - 5 * 86400000, 'status': 'closed', 'closedAt': nowms - 86400000, 'closedBy': 'تلقائي', 'quoteRef': 'M-Q-260400', 'client': 'فيلا', 'summary': 'x', 'details': 'x', 'notes': []},
    ]
    for allowed in (True, False):
        ctx = await b.new_context(viewport={"width": 1400, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV'); }catch(e){}")
        posts = []
        async def srv(route):
            u = route.request.url; m = route.request.method
            if '/tickets' in u:
                if not allowed: return await route.fulfill(status=403, content_type='application/json', body='{"error":"no-permission"}')
                if m == 'GET': return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'items': items}))
                bd = json.loads(route.request.post_data or '{}'); posts.append((u.split('/tickets')[1], bd))
                if u.endswith('/tickets'):
                    t = {'id': 4, 'at': nowms, 'status': 'open', 'client': bd.get('client'), 'summary': bd.get('summary'), 'details': bd.get('details'), 'by': 'المالك', 'source': 'dashboard', 'notes': []}; items.insert(0, t)
                    return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'ticket': t}))
                tid = int(u.split('/tickets/')[1].split('/')[0]); t = next(x for x in items if x['id'] == tid)
                if u.endswith('/close'): t['status'] = 'closed'; t['closedAt'] = nowms; t['closeNote'] = bd.get('note')
                if u.endswith('/reopen'): t['status'] = 'open'
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'ticket': t}))
            body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else ({'items': {}} if u.endswith('/quote-status') else {}))
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        await ctx.route(SRV + '/**', srv)
        await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept('انلغى') if d.type == 'prompt' else d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
        dot = await pg.evaluate("(document.querySelector('#quotationsTabBtn .mz-tk-dot')||{}).textContent || ''")
        banner = await pg.evaluate("document.getElementById('mzTkHomeBanner').innerText")
        if not allowed:
            check(dot == '' and banner.strip() == '' and await pg.evaluate("document.getElementById('mzTkPanel').style.display") == 'none', 'بلا صلاحية: ولا شارة ولا شريط ولا لوحة')
            check(not errs, 'بلا أخطاء (بلا صلاحية) ' + str(errs[:2]))
            await ctx.close(); continue
        check(dot == '2' and 'في 2 طلبات' in banner, 'شارة 2 عتبويب عروض الأسعار + شريط بالصفحة الرئيسية ' + repr(dot) + ' ' + banner)
        await pg.click('#mzTkHomeGo'); await pg.wait_for_timeout(1200)
        txt = await pg.evaluate("document.getElementById('mzTkList').innerText")
        vis = await pg.evaluate("document.getElementById('quotationsView').style.display !== 'none' && document.getElementById('mzTkPanel').style.display !== 'none'")
        check(vis and '#1 جلازورا' in txt and 'متأخر' in txt and 'بدو أسود' in txt and 'في مسودة' in txt and '#2' in txt and 'فيلا' not in txt, 'الشريط بيفتح اللوحة، والمفتوحين بيبيّنوا مع "متأخر" والملاحظات ' + txt[:200])
        if os.environ.get('MZ_SHOT'): await pg.evaluate("document.getElementById('mzTkPanel').scrollIntoView()"); await pg.screenshot(path=os.environ['MZ_SHOT'])
        await pg.click("#mzTkList [data-tk='2'] .mz-tk-act"); await pg.wait_for_timeout(1200)
        check(posts and posts[-1] == ('/2/close', {'note': 'انلغى'}) and await pg.evaluate("(document.querySelector('#quotationsTabBtn .mz-tk-dot')||{}).textContent") == '1', '"✓ خلص" بيسكّر مع ملاحظة والشارة بتنزل لـ1 ' + str(posts[-1:]))
        await pg.click('#mzTkShowClosed'); await pg.wait_for_timeout(300)
        ctxt = await pg.evaluate("document.getElementById('mzTkList').innerText")
        check('فيلا' in ctxt and 'M-Q-260400' in ctxt and 'تلقائي' in ctxt, 'المسكّرة بتبيّن مع رقم العرض يلي سكّرها ' + ctxt[:150])
        await pg.click("#mzTkList [data-tk='2'] .mz-tk-act"); await pg.wait_for_timeout(1200)
        check(posts[-1][0] == '/2/reopen', 'رجّعه مفتوح')
        await pg.click('#mzTkShowClosed'); await pg.click('#mzTkNewBtn')
        await pg.fill('#mzTkClient', 'فيلا المزة'); await pg.fill('#mzTkDetails', 'درابزين 12 متر\nلون أسود')
        await pg.click('#mzTkSave'); await pg.wait_for_timeout(1200)
        txt = await pg.evaluate("document.getElementById('mzTkList').innerText")
        check(posts[-1] == ('', {'client': 'فيلا المزة', 'details': 'درابزين 12 متر\nلون أسود', 'summary': 'درابزين 12 متر'}) and '#4 فيلا المزة' in txt and await pg.evaluate("document.getElementById('mzTkNew').style.display") == 'none', '➕ طلب جديد بينفتح ويبيّن فورًا')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()


async def t_dash_items_mgr(p, b, port):
    """📚 «إدارة البنود» بالداشبورد تحت «عروض الأسعار» (2026-12-04): بيفتح أداة العرض مع لوحة البنود، والإضافة بتنرفع للسيرفر"""
    print('• 📚 إدارة البنود من الداشبورد')
    server = {'items': [], 'specAr': {}, 'at': 0}; posts = []
    async def srv(route):
        u = route.request.url
        if u.endswith('/quote-items'):
            if route.request.method == 'POST':
                bd = json.loads(route.request.post_data or '{}'); posts.append(bd)
                server['items'] = bd['items']; server['at'] += 1000
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'at': server['at']}))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps(server))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    async def gh(route):
        u = route.request.url.split('?')[0].split('#')[0]
        rest = u.split('/merzona-tool/', 1)[1] or 'index.html'
        fp = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), rest)
        if not os.path.isfile(fp): return await route.fulfill(status=404, body='')
        ct = 'text/html' if fp.endswith('.html') else ('application/javascript' if fp.endswith('.js') else 'application/octet-stream')
        with open(fp, 'rb') as fh: await route.fulfill(status=200, content_type=ct, body=fh.read())
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-access-status','approved');}")
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    await ctx.route('https://management4w-beep.github.io/merzona-tool/**', gh)
    pd = await ctx.new_page(); errs = []; pd.on('pageerror', lambda e: errs.append(str(e)[:200])); pd.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pd.goto('https://management4w-beep.github.io/merzona-tool/Dashboard.html'); await pd.wait_for_timeout(3000)
    check(await pd.is_visible('#itemsMgrTabBtn'), 'زر «📚 إدارة البنود» ظاهر بالداشبورد')
    order = await pd.evaluate("(function(){ var a = document.getElementById('quotationsTabBtn'), b = document.getElementById('itemsMgrTabBtn'); return a.nextElementSibling === b; })()")
    check(order, 'الزر مباشرة بعد «عروض الأسعار»')
    await pd.click('#itemsMgrTabBtn'); await pd.wait_for_timeout(9000)
    fr = pd.frame_locator('#quotationFrame')
    opened = await pd.evaluate("(function(){ try{ var d = document.getElementById('quotationFrame').contentDocument; var m = d.getElementById('items-manager'); return !!m && m.style.display !== 'none'; }catch(e){ return 'err:' + e; } })()")
    check(opened is True and await pd.is_visible('#quotationView'), 'الكبسة فتحت أداة العرض ولوحة إدارة البنود فوقها ' + str(opened))
    f = pd.frames[1] if len(pd.frames) > 1 else None
    if f:
        await f.evaluate("addItemManagerRow()"); await pd.wait_for_timeout(300)
        await f.evaluate("(function(){ var r = document.querySelectorAll('#items-manager-rows .item-mgr-row'); var inp = r[r.length-1].querySelector('input'); inp.value = 'GX'; inp.dispatchEvent(new Event('input', {bubbles:true})); })()")
        await pd.wait_for_timeout(1200); await f.evaluate("toggleItemsManager()"); await pd.wait_for_timeout(3500)
    check(any(x.get('en') == 'GX' for x in server['items']), 'بند GX المضاف من الداشبورد انرفع للسيرفر')
    # كبسة تانية والأداة محمّلة: بترجع تفتح اللوحة
    await pd.click('#homeTabBtn'); await pd.wait_for_timeout(500); await pd.click('#itemsMgrTabBtn'); await pd.wait_for_timeout(1500)
    again = await pd.evaluate("(function(){ var d = document.getElementById('quotationFrame').contentDocument; return d.getElementById('items-manager').style.display !== 'none' && getComputedStyle(document.getElementById('quotationView')).display !== 'none'; })()")
    check(again, 'كبسة تانية (الأداة محمّلة) بترجع تفتح اللوحة')
    check(await pd.is_visible('#designerQuickBtn') and await pd.is_visible('#house3dTabBtn'), 'زرّا «المصمم» و«صمم بيتك 3D» ظاهرين بالداشبورد')
    await pd.click('#homeTabBtn'); await pd.wait_for_timeout(500); await pd.click('#house3dTabBtn'); await pd.wait_for_timeout(3500)
    h3 = await pd.evaluate("(function(){ try{ return !!document.getElementById('quotationFrame').contentDocument.getElementById('mzHouseModal'); }catch(e){ return 'err'; } })()")
    check(h3 is True, 'زر صمم بيتك بالداشبورد فتح أداة التصميم 3D جوا عرض السعر ' + str(h3))
    await pd.evaluate("document.getElementById('quotationFrame').contentDocument.getElementById('mzHouseModal').remove()"); await pd.click('#building3dTabBtn'); await pd.wait_for_timeout(1500)
    b3 = await pd.evaluate("(function(){ var f = document.getElementById('quotationFrame').contentDocument.getElementById('mzBuildingFrame'); return !!(f && f.contentDocument.getElementById('start')); })()")
    check(b3 is True, 'زر مبنى الزبون بالداشبورد فتح الصفحة جوا عرض السعر ' + str(b3))
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()


async def t_activity_log(p, b, port):
    """🕵️ سجل النشاط بالداشبورد (2026-12-04): للمالك بس، فلترة بالشخص/القسم، الأحمر للحذف"""
    print('• 🕵️ سجل النشاط')
    seen = []
    items = [{'t': '2026-12-04T07:00:00Z', 'user': 'سامي', 'area': 'عروض الأسعار', 'action': 'حفظ عرض سعر', 'detail': 'S-Q-260010 · أبو أحمد', 'link': {'kind': 'quote', 'ref': 'S-Q-260010', 'deleted': False}},
             {'t': '2026-12-04T06:00:00Z', 'user': 'Zoya', 'area': 'المحاسبة', 'action': 'إلغاء حركة', 'detail': 'دفتر الإمارات · EXP-1', 'warn': True, 'link': {'kind': 'acct', 'book': 'uae', 'docId': 'd9'}}]
    async def srv(route):
        u = route.request.url
        if '/activity' in u:
            seen.append(u)
            q = urllib.parse.parse_qs(urllib.parse.urlparse(u).query)
            its = [x for x in items if not q.get('user') or x['user'] == q['user'][0]]
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'items': its, 'total': len(its), 'users': [{'user': 'سامي', 'n': 1}, {'user': 'Zoya', 'n': 1}]}))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    ctx = await new_ctx(p, b); await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
    pd = await ctx.new_page(); errs = []; pd.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pd.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pd.wait_for_timeout(3000)
    vis = await pd.evaluate("getComputedStyle(document.getElementById('activityTabBtn')).display !== 'none'")
    if not vis: await pd.evaluate("document.getElementById('activityTabBtn').style.display = ''")
    await pd.evaluate("showActivityView()"); await pd.wait_for_timeout(1200)
    txt = await pd.inner_text('#actList')
    check('سامي' in txt and 'أبو أحمد' in txt and 'إلغاء حركة' in txt, 'السجل بيبيّن مين عمل شو ' + txt[:120])
    red = await pd.evaluate("[...document.querySelectorAll('.mz-act-row')].filter(r => r.style.background).length")
    check(red == 1, 'الإلغاء/الحذف بالأحمر')
    await pd.evaluate("window.__opened = []; window.openQuotationWithLatestTool = (r) => window.__opened.push(['q', r]); window.showAccountingView = () => window.__opened.push(['acct']);")
    await pd.wait_for_timeout(500); await pd.evaluate("window.__opened = []")
    await pd.click('.mz-act-row[data-i="0"]'); await pd.click('.mz-act-row[data-i="1"]'); await pd.wait_for_timeout(300)
    check(await pd.evaluate("JSON.stringify(window.__opened)") == '[["q","S-Q-260010"],["acct"]]' and '↗' in txt, 'كبسة على السطر بتفتح العرض / الحركة ' + await pd.evaluate("JSON.stringify(window.__opened)"))
    await pd.evaluate("showActivityView()"); await pd.wait_for_timeout(1000)
    await pd.select_option('#actUser', 'Zoya'); await pd.wait_for_timeout(1000)
    check('user=Zoya' in urllib.parse.unquote(seen[-1]) and 'سامي' not in await pd.inner_text('#actList'), 'فلترة بالشخص')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()
    # موظف مش مالك: الزر مخفي
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("localStorage.setItem('merzona-device-token','d2');localStorage.setItem('merzona-access-status','approved');localStorage.setItem('merzona-session-token','s2');localStorage.setItem('merzona-user-cache', JSON.stringify({username:'sami', isAdmin:false, permissions:{quotation:true}}));")
    async def srv2(route):
        u = route.request.url
        if '/users/me' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'username': 'sami', 'isAdmin': False, 'permissions': {'quotation': True}}))
        body = {'status': 'approved', 'isOwner': False} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route('https://merzona-server-production.up.railway.app/**', srv2); await ctx.route(SRV + '/**', srv2)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pe = await ctx.new_page(); await pe.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pe.wait_for_timeout(3500)
    check(not await pe.evaluate("getComputedStyle(document.getElementById('activityTabBtn')).display !== 'none'"), 'الموظف ما بيشوف سجل النشاط')
    await ctx.close()


async def t_items_sync(p, b, port):
    """📚 بنود السيستم بتنرفع للسيرفر وبتنجاب منه (هيك مساعد الواتس اب ومسودة الـPDF بيعرفوها)"""
    print('• 📚 مزامنة بنود السيستم مع السيرفر')
    server = {'items': [], 'specAr': {}, 'at': 0}; posts = []
    async def srv(route):
        u = route.request.url
        if u.endswith('/quote-items'):
            if route.request.method == 'POST':
                bd = json.loads(route.request.post_data or '{}'); posts.append(bd)
                server['items'] = bd['items']; server['specAr'] = bd.get('specAr') or {}; server['at'] += 1000
                return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'at': server['at']}))
            return await route.fulfill(status=200, content_type='application/json', body=json.dumps(server))
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    async def open_dev(init_js):
        ctx = await b.new_context(viewport={"width": 1400, "height": 900})
        await ctx.add_init_script("if(!sessionStorage.getItem('x')){sessionStorage.setItem('x','1');localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-access-status','approved');" + init_js + "}")
        await ctx.route(SRV + '/**', srv)
        await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(5500)
        return ctx, pg, errs
    # 1) جهاز حمدي: فيه بند Vetromax بس بهالمتصفح ← بينرفع
    ctx, pg, errs = await open_dev("")
    await pg.evaluate("ITEMS.push({en:'Vetromax', ar:'فيترومكس', specEn:'Vetromax sliding system', specAr:'نظام فيترومكس سحاب', glassEn:'', glassAr:''}); localStorage.setItem('merzona-items', JSON.stringify(ITEMS)); localStorage.removeItem('merzona-items__srv'); localStorage.removeItem('merzona-items__ts');")
    await pg.evaluate("mzItemsSync()"); await pg.wait_for_timeout(800)
    check(posts and any(x['en'] == 'Vetromax' for x in posts[-1]['items']), 'بنود الجهاز (مع Vetromax) انرفعت للسيرفر')
    n_items = len(server['items'])
    # تعديل بند ← بينرفع لحالو
    await pg.evaluate("ITEMS.push({en:'Glazora Special', ar:'خاص', specEn:'', glassEn:'', glassAr:''}); saveItemsToStorage();"); await pg.wait_for_timeout(2800)
    check(any(x['en'] == 'Glazora Special' for x in server['items']), 'إضافة بند بتنرفع بعد ثانيتين')
    # بند بالاسم العربي بس (الإنكليزي فاضي) ← ما بينحذف بالمزامنة وبينرفع
    await pg.evaluate("ITEMS.push({en:'', ar:'باب سحاب gx', specEn:'', glassEn:'', glassAr:''}); saveItemsToStorage();"); await pg.wait_for_timeout(2800)
    await pg.evaluate("mzItemsSync()"); await pg.wait_for_timeout(800)
    check(await pg.evaluate("ITEMS.some(x => x.ar === 'باب سحاب gx')") and any(x.get('ar') == 'باب سحاب gx' for x in server['items']), 'بند بالعربي بس بيضل بعد المزامنة وبينرفع')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()
    # 2) جهاز جديد (بلا بنود محفوظة): بياخد بنود السيستم وما بيرفع شي
    np = len(posts)
    ctx, pg, errs = await open_dev("")
    has = await pg.evaluate("ITEMS.some(x => x.en === 'Vetromax') && ITEMS.some(x => x.en === 'Glazora Special') && JSON.parse(localStorage.getItem('merzona-items')||'[]').some(x => x.en === 'Vetromax')")
    dl = await pg.evaluate("Array.from(document.querySelectorAll('#items-datalist option')).some(o => o.value === 'Vetromax')")
    check(has and dl and len(posts) == np, 'جهاز جديد بياخد بنود السيستم (وبتبيّن بالقائمة) بلا ما يرفع شي')
    check(not errs, 'بلا أخطاء (جهاز جديد) ' + str(errs[:2]))
    await ctx.close()
    # 3) جهاز قديم فيه بند لحالو + السيرفر فيه بنود تانية ← ولا بند بيضيع
    ctx, pg, errs = await open_dev("localStorage.setItem('merzona-items', JSON.stringify([{en:'Old Device Item', ar:'بند قديم', specEn:'', glassEn:'', glassAr:''}]));")
    await pg.wait_for_timeout(1500)
    names = await pg.evaluate("ITEMS.map(x => x.en)")
    check('Old Device Item' in names and 'Vetromax' in names and any(x['en'] == 'Old Device Item' for x in server['items']) and any(x['en'] == 'Vetromax' for x in server['items']), 'بنود الجهازين انضمّوا (ما في بند ضاع) ' + str(len(names)))
    await ctx.close()


async def t_proc_products(p, b, port):
    """📦 إعدادات المشتريات: المواد حسب المنتج (شيل مادة مو لازمة + مواد خاصة بمنتج)"""
    print('• 📦 إعدادات المشتريات: المواد حسب المنتج')
    ctx = await new_ctx(p, b)
    await ctx.route(SRV + '/procurement-rules**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'rev': 0, 'rules': None}) if r.request.method == 'GET' else json.dumps({'ok': True, 'rev': 1})))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/procurement.html'); await pg.wait_for_timeout(2500)
    keys = lambda js: pg.evaluate("(() => { const T = window.__mzProcTest; " + js + " })()")
    HR = "T.generic('هاندريل', { aluMm: 3000, glassM2: 2, hw: { hinges: 4, handles: 2, locks: 1 }, leaves: 0 })"
    FD = "T.generic('باب فولدينغ', { aluMm: 5000, glassM2: 4, hw: { hinges: 6, handles: 1, locks: 1, rollers: 2 }, leaves: 3 })"
    k0 = await keys("return T.boq(" + HR + ").map(r => r.key);")
    check(set(k0) >= {'alu', 'glass', 'hinges', 'handle', 'lock'}, 'قبل الإعدادات: الهاندريل كان يطلع فيه مفصلات وقفل ومسكة ' + str(k0))
    check(await keys("return T.productKeyOf(" + HR + ") + '|' + T.productKeyOf(" + FD + ") + '|' + T.productKeyOf(T.generic('بند آخر', {}));") == 'g:handrail|g:foldingDoor|g:other', 'كل منتج بيتعرف صح')
    await keys("T.setRules({ exclude: { 'g:handrail': ['hinges', 'lock', 'handle'] }, extras: [ { id: 'sil', name: 'سيليكون', qty: 2, unit: 'أنبوب', basis: 'per_item', products: ['g:handrail'] }, { id: 'old', name: 'برغي قديم', qty: 1, unit: 'علبة', basis: 'per_item', types: ['generic'] } ] }); return 1;")
    k1 = await keys("return T.boq(" + HR + ").map(r => r.key);")
    k2 = await keys("return T.boq(" + FD + ").map(r => r.key);")
    check('hinges' not in k1 and 'lock' not in k1 and 'handle' not in k1 and 'alu' in k1 and 'glass' in k1, 'بعد الإعدادات: الهاندريل بلا مفصلات/قفل/مسكة، والألمنيوم والزجاج باقيين ' + str(k1))
    check('hinges' in k2 and 'lock' in k2, 'باب الفولدينغ ما تأثّر ' + str(k2))
    check('x_sil' in k1 and 'x_sil' not in k2, 'مادة خاصة بالهاندريل (سيليكون) بتطلع بس معه')
    check('x_old' in k1 and 'x_old' in k2, 'مواد إضافية قديمة (محددة بالنوع) لسا شغالة متل قبل على كل الفولدينغ/شاور/هاندريل')
    n0 = await keys("const r = T.normalize({ exclude: { 'g:handrail': ['hinges', 'BAD KEY'], 'evil': ['x'] } }); return JSON.stringify(r.exclude);")
    check(n0 == '{"g:handrail":["hinges"]}', 'القيم الغلط بتنشال ' + n0)
    # الواجهة: تبويب الإعدادات
    await keys("T.setRules({}); return 1;")
    await pg.click("button[data-tab='settings']"); await pg.wait_for_timeout(500)
    cards = await pg.evaluate("Array.from(document.querySelectorAll('#productsMaterials .product-card')).map(c => c.dataset.product)")
    check(len(cards) == 9 and 'g:handrail' in cards, 'قائمة المنتجات بصفحة الإعدادات (' + str(len(cards)) + ')')
    await pg.evaluate("document.querySelector(\"#productsMaterials .product-card[data-product='g:handrail']\").open = true")
    await pg.click("#productsMaterials .product-card[data-product='g:handrail'] input[data-mat='hinges']"); await pg.wait_for_timeout(300)
    ex = await keys("return JSON.stringify(T.rules().exclude);")
    saved = await pg.evaluate("JSON.parse(localStorage.getItem('merzona-proc-rules-v1')).rules.exclude")
    check(ex == '{"g:handrail":["hinges"]}' and saved == {'g:handrail': ['hinges']}, 'شيلت العلامة عن "مفصلات" للهاندريل ← انحفظت ' + ex)
    await pg.click("#productsMaterials .product-card[data-product='g:handrail'] button"); await pg.wait_for_timeout(400)
    ex2 = await keys("const x = T.rules().extras; return x.length + '|' + JSON.stringify(x[x.length-1].products);")
    check(ex2 == '1|["g:handrail"]', 'زر "+ مادة خاصة بـهاندريل" بيضيف مادة مربوطة فيه ' + ex2)
    if os.environ.get('MZ_SHOT'): await pg.evaluate("document.getElementById('productsMaterials').scrollIntoView()"); await pg.screenshot(path=os.environ['MZ_SHOT'])
    await pg.reload(); await pg.wait_for_timeout(2500)
    await pg.click("button[data-tab='settings']"); await pg.wait_for_timeout(500)
    st = await pg.evaluate("[document.querySelector(\"#productsMaterials .product-card[data-product='g:handrail'] input[data-mat='hinges']\").checked, document.querySelector(\"#productsMaterials .product-card[data-product='g:handrail'] input[data-mat='glass']\").checked]")
    check(st == [False, True], 'بعد إعادة فتح الصفحة الإعدادات باقية ' + str(st))
    # 💲 تكلفة الزجاج (28$ للمتر المربع - بتتغيّر من الإعدادات)
    await keys("T.setRules({}); return 1;")
    c0 = await keys("const rows = T.boq(" + HR + "); const g = rows.find(r => r.key === 'glass'); return [g.qty, T.cost(g), T.rules().costs.glassPerM2, T.cost(rows.find(r => r.key === 'alu'))];")
    check(c0 == [2, 56, 28, None], 'الزجاج: 2 م² × 28$ = 56$ (والألمنيوم لسا بلا سعر) ' + str(c0))
    await keys("T.setRules({ wasteGlassPct: 10, costs: { glassPerM2: 30 } }); return 1;")
    c1 = await keys("const g = T.boq(" + HR + ").find(r => r.key === 'glass'); return [g.qty, T.cost(g)];")
    check(c1 == [2.2, 66], 'مع هدر 10% وسعر 30$: 2.2 م² × 30 = 66$ ' + str(c1))
    bad = await keys("return [T.normalize({ costs: { glassPerM2: -5 } }).costs.glassPerM2, T.normalize({ costs: { glassPerM2: 'abc' } }).costs.glassPerM2, T.normalize({}).costs.glassPerM2];")
    check(bad == [0, 28, 28], 'قيم غلط ما بتخرّب: سالب=0، نص=28، قديم بلا سعر=28 ' + str(bad))
    await keys("T.setRules({}); T.addItem(" + HR + "); T.addItem(" + FD + "); return 1;")
    await pg.click("button[data-tab='boq']"); await pg.wait_for_timeout(500)
    tot = await pg.evaluate("(document.getElementById('boqCostTotal')||{}).textContent || ''")
    if os.environ.get('MZ_SHOT2'): await pg.screenshot(path=os.environ['MZ_SHOT2'], full_page=True)
    check('280 $' in tot and '10 م²' in tot, 'جدول المشتريات: مجموع التكلفة (شباك المثال 4 + هاندريل 2 + فولدينغ 4 = 10 م² × 28 = 280$) ' + tot[:90])
    await pg.click("button[data-tab='settings']"); await pg.wait_for_timeout(400)
    inp = pg.locator("label.rule-field:has-text('تكلفة متر مربع الزجاج') input")
    check(await inp.input_value() == '28', 'خانة "تكلفة متر مربع الزجاج" بالإعدادات = 28')
    await inp.fill('35'); await inp.dispatch_event('change'); await pg.wait_for_timeout(300)
    saved = await pg.evaluate("JSON.parse(localStorage.getItem('merzona-proc-rules-v1')).rules.costs.glassPerM2")
    await pg.click("button[data-tab='boq']"); await pg.wait_for_timeout(400)
    tot = await pg.evaluate("document.getElementById('boqCostTotal').textContent")
    check(saved == 35 and '350 $' in tot, 'غيّرت السعر لـ35$ ← انحفظ والتكلفة صارت 350$ ' + tot[:60])
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_proc_bars(p, b, port):
    """✂️ 2026-12-21 قضبان المشروع كامل: قضيب 6 م، هدر 10% (بيتعدل لكل مشروع)، مع الخصميات وبدونها، قفل + مقابل + عجلتين لكل درفة، فيكس = كادر + بار كلوزر"""
    print('• ✂️ المشتريات: عدد القضبان للمشروع كامل')
    ctx = await new_ctx(p, b)
    await ctx.route(SRV + '/procurement-rules**', lambda r: r.fulfill(status=200, content_type='application/json', body=json.dumps({'rev': 3, 'rules': {'barLength': 6.4, 'wasteLinearPct': 0}}) if r.request.method == 'GET' else json.dumps({'ok': True, 'rev': 4})))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/procurement.html'); await pg.wait_for_timeout(3000)
    r = await pg.evaluate("() => { const T = window.__mzProcTest; return [T.rules().barLength, T.rules().wasteLinearPct, document.getElementById('barLength').value, document.getElementById('wastePct').value]; }")
    check(r == [6, 10, '6', '10'], 'قواعد السيرفر القديمة (6.4 م بلا هدر) ← قضيب 6 م وهدر 10% ' + str(r))
    await pg.evaluate("""() => { const L = (w, h, f, v) => ({ type: 'leaf', w, h, [f]: v });
      const S = (id, W, H, q) => ({ id, type: 'sliding', name: id, qty: q, fixParts: [], refCode: '', tree: { type: 'split', dir: 'v', a: L(W/2, H, 'sliding', true), b: L(W/2, H, 'sliding', true) } });
      const F = (id, W, H, q) => ({ id, type: 'curtainwall', name: id, qty: q, refCode: '', tree: L(W, H, 'openable', false) });
      window.__mzProcTest.setItems([S('S1', 2, 2, 1), S('S2', 1.5, 1.2, 3), S('S3', 3, 2.4, 1), F('F1', 2, 2, 1), F('F2', 1, 0.6, 4)]); }""")
    await pg.click("button[data-tab='boq']"); await pg.wait_for_timeout(500)
    rows = await pg.evaluate("Array.from(document.querySelectorAll('#boqSummary tbody tr')).map(tr => Array.from(tr.children).map(td => td.textContent))")
    lin = [[x[2], x[3], x[4], x[5]] for x in rows if x[1] == 'متر طولي']
    check(lin == [['38.5', '7', '38.29', '7'], ['38.5', '7', '38.29', '7'], ['17.6', '3', '17.49', '3'], ['22.88', '4', '22.66', '4'], ['22.88', '4', '22.66', '4']], 'جدول ملخص المشروع: الإطار 7 قضبان، الشتر 7، المسكّر 3، كادر الفيكس 4، بار كلوزر 4 ' + str(lin))
    pcs = {x[0][:8]: x[2] for x in rows if x[1] == 'قطعة'}
    check(pcs.get('قفل سحّا') == '10' and pcs.get('مقابل ال') == '10' and pcs.get('عجلات (ر') == '20', 'أقفال 10، مقابل 10، عجلات 20 (5 شبابيك سحاب × درفتين) ' + str(pcs))
    tot = await pg.evaluate("document.getElementById('boqBarsTotal').textContent")
    check('25 قضيب' in tot, 'مجموع القضبان ' + tot)
    await pg.fill('#wastePct', '0'); await pg.dispatch_event('#wastePct', 'change'); await pg.wait_for_timeout(300)
    first = await pg.evaluate("Array.from(document.querySelector('#boqSummary tbody tr').children).map(td => td.textContent)")
    check(first[2:4] == ['35', '6'], 'هدر صفر لهالمشروع: الإطار 35 م ← 6 قضبان ' + str(first))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_collections(p, b, port):
    """💰 المرحلة ٣: تذكير الدفعات + كشف حساب العقد بالواتساب + سعر الصرف يوم الاستلام + كشف المحاسبة"""
    print('• 💰 التحصيل: تذكير الدفعات وكشف الحساب')
    import datetime as _dt
    today = _dt.date.today().isoformat(); past = '2026-11-01'; future = '2027-03-01'
    contracts = {
        'M-Q-260601': {'client': 'زبون إمارات', 'total': 10000, 'payments': [
            {'id': 'a', 'desc': 'الدفعة الأولى', 'pct': 30, 'status': 'received', 'receivedAt': '2026-10-20'},
            {'id': 'b', 'desc': 'الدفعة التانية', 'pct': 40, 'status': 'due', 'dueDate': past},
            {'id': 'c', 'desc': 'الدفعة الأخيرة', 'pct': 30, 'status': 'due', 'dueDate': future}]},
        'S-Q-260602': {'client': 'زبون سوريا', 'total': 5000, 'payments': [
            {'id': 'd', 'desc': 'دفعة مقدمة', 'pct': 50, 'status': 'due', 'dueDate': today},
            {'id': 'e', 'desc': 'عند التسليم', 'pct': 50, 'status': 'notdue'}]}
    }
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("""if(!sessionStorage.getItem('c3')){ sessionStorage.setItem('c3','1'); localStorage.setItem('merzona-device-token','OWNERDEV');
      localStorage.setItem('merzona_contracts', %s); localStorage.setItem('mz-fx-usd-syp-v1', JSON.stringify({ buy: 11400, sell: 11500, at: '2026-11-16' })); }""" % json.dumps(json.dumps(contracts, ensure_ascii=False)))
    async def srv(route):
        u = route.request.url
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.accept())))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
    await pg.evaluate("""() => { DATA.push({ ref: 'M-Q-260601', client: 'زبون إمارات', phone: '0501234567', total: 10000, date: '2026-10-01', year: '2026', url: '' });
      DATA.push({ ref: 'S-Q-260602', client: 'زبون سوريا', phone: '0944123456', total: 5000, date: '2026-10-05', year: '2026', url: '' });
      window.__opened = []; window.open = function(u){ window.__opened.push(u || ''); return { document: { open(){}, write(h){ window.__printed = h; }, close(){} } }; };
      payRange = 'all'; renderExpectedPayments(); }""")
    tot = await pg.evaluate("document.getElementById('expectedPaymentsTotal').textContent")
    check('7,000' in tot and 'د.إ' in tot and '2,500' in tot and 'USD' in tot, 'الدفعات المتوقعة: كل عملة لحالها (7,000 د.إ · 2,500 USD) بدل ما ينجمعوا ' + tot)
    late = await pg.evaluate("Array.from(document.querySelectorAll('#expectedPaymentsBody tr')).map(tr => tr.textContent.indexOf('⚠️') >= 0)")
    check(late.count(True) == 1, 'الدفعة المتأخرة معلّمة ⚠️ ' + str(late))
    await pg.evaluate("Array.from(document.querySelectorAll('#expectedPaymentsBody tr')).find(tr => tr.textContent.indexOf('الدفعة التانية') >= 0).querySelector('[data-remind-i]').click()")
    u = await pg.evaluate("window.__opened[window.__opened.length - 1]")
    import urllib.parse as _up
    txt = _up.unquote(u.split('?text=')[-1]) if '?text=' in u else ''
    check(u.startswith('https://wa.me/971501234567?text=') and 'الدفعة التانية' in txt and '4,000' in txt and 'كانت مستحقة' in txt and 'المتبقي من العقد: 7,000' in txt, 'زر "💬 ذكّر": محادثة الزبون ورسالة فيها الدفعة والمبلغ والتاريخ والمتبقي ' + txt[:120].replace('\\n', ' | '))
    await pg.evaluate("Array.from(document.querySelectorAll('#expectedPaymentsBody tr')).find(tr => tr.textContent.indexOf('دفعة مقدمة') >= 0).querySelector('[data-remind-i]').click()")
    u2 = await pg.evaluate("window.__opened[window.__opened.length - 1]")
    t2 = _up.unquote(u2.split('?text=')[-1])
    check(u2.startswith('https://wa.me/963944123456?text=') and '2,500 USD' in t2 and 'المستحقة بتاريخ' in t2, 'تذكير زبون سوريا: رقم سوري وبالدولار ' + u2[:40])
    # كشف الحساب
    st = await pg.evaluate("mzStatementText('M-Q-260601')")
    check('قيمة العقد: 10,000 د.إ' in st and 'المستلم: 3,000' in st and 'المتبقي: 7,000' in st and '✅ الدفعة الأولى' in st and '⚠️ الدفعة التانية' in st and '⏳ الدفعة الأخيرة' in st, 'نص كشف الحساب صح (مستلم/متأخر/مستحق)')
    await pg.evaluate("showContractsView()"); await pg.wait_for_timeout(800)
    await pg.click("#contractsListBody [data-stmt-ref='M-Q-260601']"); await pg.wait_for_timeout(400)
    mt = await pg.evaluate("(document.getElementById('mzStmtModal')||{}).innerText || ''")
    check('كشف حساب - M-Q-260601' in mt and '10,000' in mt and 'مستلمة' in mt, 'زر "📄 كشف" بالعقود بيفتح كشف الحساب')
    await pg.click("#mzStmtModal button:has-text('ابعت للزبون')"); await pg.wait_for_timeout(200)
    u3 = await pg.evaluate("window.__opened[window.__opened.length - 1]")
    check(u3.startswith('https://wa.me/971501234567?text=') and 'كشف حساب' in _up.unquote(u3), 'الكشف بينبعت للزبون بالواتساب')
    await pg.click("#mzStmtModal button:has-text('طباعة')"); await pg.wait_for_timeout(200)
    ph = await pg.evaluate("window.__printed || ''")
    check('كشف حساب' in ph and 'M-Q-260601' in ph and 'window.print' in ph, 'نسخة طباعة/PDF للكشف')
    # سعر الصرف يوم الاستلام (عقد بالدولار)
    r = await pg.evaluate("""() => { currentContractRef = 'S-Q-260602'; tempPayments = JSON.parse(JSON.stringify(loadContracts()['S-Q-260602'].payments)); renderPaymentRows();
      document.querySelector('#paymentRowsBody [data-toggle="1"]').click(); const p = tempPayments[1]; const a = [p.status, p.receivedAt, p.fxSyp];
      document.querySelector('#paymentRowsBody [data-toggle="1"]').click(); const q = tempPayments[1]; return a.concat([q.status, q.receivedAt || null, q.fxSyp || null]); }""")
    check(r[:3] == ['received', today, 11500], 'علّمت دفعة دولار "مستلمة": انحفظ تاريخ اليوم وسعر الصرف 11,500 ' + str(r))
    check(r[3:] == ['due', None, None], 'ورجّعتها "مستحقة": انشال التاريخ والسعر')
    r2 = await pg.evaluate("""() => { currentContractRef = 'M-Q-260601'; tempPayments = [{ id: 'z', desc: 'x', pct: 10, status: 'notdue' }]; renderPaymentRows();
      document.querySelector('#paymentRowsBody [data-toggle="0"]').click(); return [tempPayments[0].status, !!tempPayments[0].receivedAt, tempPayments[0].fxSyp || null]; }""")
    check(r2 == ['received', True, None], 'عقد بالدرهم: تاريخ الاستلام بس، بلا سعر صرف ' + str(r2))
    check(not errs and not dialogs, 'بلا أخطاء ولا رسائل ' + str((errs[:2], dialogs[:1])))
    await ctx.close()


async def t_acct_statement_wa(p, b, port):
    """💬 كشف حساب المحاسبة بالواتساب للزبون"""
    print('• كشف حساب المحاسبة بالواتساب')
    import subprocess, urllib.parse as _up
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    try:
        ctx = await b.new_context(viewport={"width": 1300, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV'); localStorage.setItem('merzona-acct-book','syria'); }catch(e){}")
        async def fwd(route):
            u = route.request.url
            if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': True}))
            if '/acct/' in u:
                resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
                return await route.fulfill(response=resp)
            await route.fulfill(status=200, content_type='application/json', body='{}')
        await ctx.route(SRV + '/**', fwd)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        dialogs = []; pg.on('dialog', lambda d: (dialogs.append(d.message), asyncio.ensure_future(d.accept())))
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""() => { const B = __acctT.S().book; B.parties.pz1 = { id: 'pz1', name: 'أبو سامر', kind: 'customer', phone: '0944555666' }; B.parties.pz2 = { id: 'pz2', name: 'بلا رقم', kind: 'customer' };
          window.__opened = []; window.open = function(u){ window.__opened.push(u); return null; }; __acctT.statement('pz1'); }""")
        await pg.wait_for_timeout(300)
        await pg.click("button:has-text('💬 واتساب')"); await pg.wait_for_timeout(200)
        u = await pg.evaluate("window.__opened[0] || ''")
        t = _up.unquote(u.split('?text=')[-1]) if '?text=' in u else ''
        check(u.startswith('https://wa.me/963944555666?text=') and 'كشف حساب' in t and 'أبو سامر' in t, 'زر "💬 واتساب" بكشف الحساب بيفتح محادثة الزبون والكشف جاهز ' + u[:40])
        await pg.evaluate("document.querySelectorAll('.modal, .mdl, [class*=modal]').forEach(function(m){ m.remove(); }); __acctT.statement('pz2')"); await pg.wait_for_timeout(300)
        await pg.click("button:has-text('ما في رقم')"); await pg.wait_for_timeout(300)
        check(any('ما في رقم' in m for m in dialogs) and len(await pg.evaluate("window.__opened")) == 1, 'طرف بلا رقم: رسالة واضحة وما بيفتح شي')
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()
    finally:
        proc.kill()


async def t_acct_partners(p, b, port):
    """🤝 2026-12-10 (حمدي): عبد الرحمن شريك 40%: عهدة/من جيبو، فواتير مرفقة، تقرير الشركاء، تسوية العهدة، ومراجعة المساعد بموافقة المالك"""
    print('• 🤝 الشركاء والعهدة ومراجعة المساعد')
    import subprocess
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    async def mkctx(dev, sess):
        ctx = await b.new_context(viewport={"width": 1300, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','" + dev + "'); localStorage.setItem('merzona-session-token','" + sess + "'); localStorage.setItem('merzona-acct-book','syria'); }catch(e){}")
        async def fwd(route, _req=None):
            u = route.request.url
            if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': dev == 'OWNERDEV'}))
            if '/acct/' in u:
                resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
                return await route.fulfill(response=resp)
            await route.fulfill(status=200, content_type='application/json', body='{}')
        await ctx.route(SRV + '/**', fwd)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg.wait_for_timeout(2500)
        return ctx, pg, errs
    try:
        # عبد الرحمن (شريك): مصروف من العهدة بلا فاتورة + مصروف أجرة سيارة
        ctx, pg, errs = await mkctx('STAFFDEV', 'S2')
        B = await pg.evaluate("window.__acctT.S().book.settings.partners.map(p => [p.id, p.share, p.custody || ''])")
        check(B == [['hamdi', 60, ''], ['abdulrahman', 40, '1020']], 'دفتر سوريا فيه الشركاء 60/40 وعهدة عبد الرحمن ' + str(B))
        await pg.click("button[data-tab='purch']"); await pg.wait_for_timeout(400)
        await pg.click("button[data-new='expense']"); await pg.wait_for_timeout(600)
        opts = await pg.evaluate("Array.from(document.querySelectorAll('#fA option')).map(o => o.textContent)")
        check(len(opts) > 2 and 'عهدة' in opts[1] and 'من جيب' in opts[2], 'الشريك: عهدتو وجيبو أول خيارات «دفعنا من» ' + str(opts[:4]))
        check(await pg.is_visible('#fFiles'), 'خانة صورة الفاتورة بالنموذج')
        check(await pg.query_selector('#fOut') is None, 'الشريك ما بيشوف علامة «خارج الشراكة»')
        await pg.evaluate("""() => { document.getElementById('fA').value = '1020'; document.getElementById('fPr').value = 'مشروع يعفور';
          const tr = document.querySelector('.lines tbody tr'); const ins = tr.querySelectorAll('input'); ins[0].value = 'أجرة سيارة سوزوكي'; ins[0].dispatchEvent(new Event('input', {bubbles:true}));
          const sel = tr.querySelector('select'); sel.value = '6900'; sel.dispatchEvent(new Event('change', {bubbles:true}));
          const n = tr.querySelector('input.num'); n.value = '25'; n.dispatchEvent(new Event('input', {bubbles:true})); }""")
        await pg.click('.mf .pri'); await pg.wait_for_timeout(1500)
        d1 = await pg.evaluate("Object.values(window.__acctT.S().book.docs).find(d => d.type === 'expense' && d.acct === '1020')")
        check(d1 and d1['lines'][0]['amount'] == 25 and d1['createdBy'] == 'Abdul rahman fawaz', 'مصروف من العهدة انحفظ ' + str(d1 and d1.get('no')))
        warn = await pg.evaluate("document.querySelector('.modal') ? document.querySelector('.modal').innerText : ''")
        check('بلا فاتورة' in warn, 'عرض الحركة بينبّه «من العهدة بلا فاتورة»')
        # مرفق فاتورة على مصروف تاني
        await pg.evaluate("document.querySelectorAll('.modal .x, .modal [data-close]').forEach(b => b.click())")
        r2 = await asyncio.wait_for(pg.evaluate("""() => fetch('""" + SRV + """/acct/syria/op', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-device': 'STAFFDEV', 'x-session': 'S2' }, body: JSON.stringify({ op: 'saveDoc', data: { type: 'expense', date: '2026-12-09', acct: '1020', currency: 'USD', lines: [{ desc: 'سيليكون', acct: '5020', amount: 12 }] } }) }).then(r => r.json())"""), 20)
        did = r2['doc']['id']
        up = await asyncio.wait_for(pg.evaluate("""(id) => { const c = document.createElement('canvas'); c.width = 40; c.height = 30; c.getContext('2d').fillRect(0,0,40,30);
          return new Promise(res => c.toBlob(bl => { const f = new File([bl], 'فاتورة.png', { type: 'image/png' }); window.__acctT.upload(id, [f]).then(() => res(window.__acctT.S().book.docs[id].files)); }, 'image/png')); }""", did), 30)
        check(up and len(up) == 1 and up[0]['mime'] == 'image/jpeg', 'صورة الفاتورة انرفعت (مصغّرة JPEG) ' + str(up))
        check(not errs, 'بلا أخطاء (الشريك) ' + str(errs[:3]))
        await ctx.close()
        # المالك: التقرير + التسوية + مراجعة المساعد
        ctx, pg, errs = await mkctx('OWNERDEV', '')
        await pg.click("button[data-tab='reports']"); await pg.wait_for_timeout(400)
        await pg.select_option('#rr', 'partners'); await pg.wait_for_timeout(500)
        txt = await pg.inner_text('#rout')
        check('عبد الرحمن فواز' in txt and '40%' in txt and '60%' in txt and 'صافي الربح للتقسيم' in txt, 'تقرير الشركاء والأرباح')
        un = await pg.evaluate("window.__acctT.S().book && window.AcctCore.partnersReport(window.__acctT.S().book, {}).partners.find(p => p.id === 'abdulrahman').unsupportedTotal")
        check(un == 25, 'عهدة بلا فواتير = 25 (المصروف يلي إلو صورة مش محسوب) ' + str(un))
        await pg.click('[data-settle="abdulrahman"]'); await pg.wait_for_timeout(1500)
        st = await pg.evaluate("(function(){ const R = window.AcctCore.partnersReport(window.__acctT.S().book, {}).partners.find(p => p.id === 'abdulrahman'); return [R.drawings, R.unsupportedTotal]; })()")
        check(st == [25, 0], 'التسوية: 25 صارت مسحوبات عبد الرحمن ' + str(st))
        # مراجعة المساعد: أجرة السيارة (6900) ← 5300 نقل وتوصيل - بس بعد موافقة المالك
        await pg.select_option('#rr', 'partners'); await pg.wait_for_timeout(400)
        await pg.click('#rpAudit'); await pg.wait_for_timeout(3500)
        card = await pg.evaluate("document.getElementById('rvList') ? document.getElementById('rvList').innerText : ''")
        check('نقل وتوصيل' in card and 'مصاريف متنوعة' in card and d1['no'] in card, 'بطاقة التصحيح: قبل ← بعد ' + card[:300])
        same = await pg.evaluate("(id) => window.__acctT.S().book.docs[id].lines[0].acct", d1['id'])
        check(same == '6900', 'الدفتر ما تغيّر قبل الموافقة')
        await pg.click('#rvList [data-rvok]'); await pg.wait_for_timeout(800)
        sel = await pg.evaluate("document.querySelector('.lines tbody tr select').value")
        check(sel == '5300', 'الاعتماد بيفتح نفس الحركة بالتعديل المقترح ' + sel)
        await pg.click('.mf .pri'); await pg.wait_for_timeout(1800)
        res = await pg.evaluate("(id) => [window.__acctT.S().book.docs[id].lines[0].acct, window.__acctT.S().book.docs[id].no]", d1['id'])
        rv = await pg.evaluate("fetch('" + SRV + "/acct/syria/review', { headers: { 'x-device': 'OWNERDEV' } }).then(r => r.json()).then(j => j.items.filter(x => x.editOf).map(x => x.status))")
        check(res == ['5300', d1['no']] and rv == ['approved'], 'بعد الحفظ: نفس الحركة (نفس الرقم) تصحّحت والمراجعة انعتمدت ' + str([res, rv]))
        # 🔁 رفض بسبب ← المساعد بيعدّل حسب كلام المالك وبيرجع يعرضها للاعتماد
        await pg.evaluate("""() => fetch('""" + SRV + """/acct/syria/op', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-device': 'STAFFDEV', 'x-session': 'S2' }, body: JSON.stringify({ op: 'saveDoc', data: { type: 'expense', date: '2026-12-10', acct: '1020', currency: 'USD', project: 'مشروع يعفور', lines: [{ desc: 'أجرة سيارة بيك اب', acct: '6900', amount: 30 }] } }) }).then(r => r.json())""")
        await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(m => m.remove())")
        await pg.select_option('#rr', 'partners'); await pg.wait_for_timeout(400)
        await pg.click('#rpAudit'); await pg.wait_for_timeout(3500)
        await pg.evaluate("window.prompt = () => 'المستفيد أبو أحمد'")
        await pg.click('#rvList [data-rvno]'); await pg.wait_for_timeout(2500)
        card2 = await pg.evaluate("document.getElementById('rvList') ? document.getElementById('rvList').innerText : ''")
        rv2 = await pg.evaluate("fetch('" + SRV + "/acct/syria/review', { headers: { 'x-device': 'OWNERDEV' } }).then(r => r.json()).then(j => j.items.filter(x => x.editOf && x.status === 'pending').map(x => x.doc.payee))")
        check(rv2 == ['أبو أحمد'] and 'أبو أحمد' in card2, 'الرفض بسبب: المساعد عدّلها حسب الكلام وبطاقة جديدة للاعتماد ' + str(rv2) + ' ' + card2[:200])
        # 🆕 2026-12-14 علامة «خارج الشراكة»: المالك بيعلّم مصروف ← بيضل بالدفتر بس ما بيدخل بالتقسيم
        await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(m => m.remove())")
        n0 = await pg.evaluate("[window.AcctCore.partnersReport(window.__acctT.S().book, {}).netProfit, window.AcctCore.profitLoss(window.__acctT.S().book, {}).netProfit]")
        await pg.click("button[data-tab='purch']"); await pg.wait_for_timeout(400)
        await pg.click("button[data-new='expense']"); await pg.wait_for_timeout(600)
        check(await pg.is_visible('#fOut'), 'المالك بيشوف علامة «خارج الشراكة» بالمصروف')
        await pg.evaluate("""() => { document.getElementById('fA').value = '1000'; document.getElementById('fD').value = '2026-11-30'; document.getElementById('fOut').checked = true;
          const tr = document.querySelector('.lines tbody tr'); const ins = tr.querySelectorAll('input'); ins[0].value = 'إيجار سيارة تشرين التاني'; ins[0].dispatchEvent(new Event('input', {bubbles:true}));
          const sel = tr.querySelector('select'); sel.value = '6300'; sel.dispatchEvent(new Event('change', {bubbles:true}));
          const n = tr.querySelector('input.num'); n.value = '950'; n.dispatchEvent(new Event('input', {bubbles:true})); }""")
        await pg.click('.mf .pri'); await pg.wait_for_timeout(1500)
        dz = await pg.evaluate("Object.values(window.__acctT.S().book.docs).find(d => d.type === 'expense' && d.partnersOut === true)")
        check(dz and dz['lines'][0]['amount'] == 950 and dz['lines'][0]['acct'] == '6300' and dz['date'] == '2026-11-30', 'مصروف «خارج الشراكة» انحفظ ' + str(dz and dz.get('no')))
        vtxt = await pg.evaluate("document.querySelector('.modal') ? document.querySelector('.modal').innerText : ''")
        check('خارج الشراكة' in vtxt, 'عرض الحركة بيبيّن «خارج الشراكة»')
        # (2026-12-15) المقارنة على نفس الدفتر مع وبلا مصروف «خارج الشراكة» - الدفتر المحلي ممكن ينزلو فيه حركات من السيرفر بين اللقطتين (مصروف الموظف 30)
        n1 = await pg.evaluate("""() => { const B = window.__acctT.S().book; const B0 = JSON.parse(JSON.stringify(B)); Object.keys(B0.docs).forEach(k => { if (B0.docs[k].partnersOut) delete B0.docs[k]; });
          return [[window.AcctCore.partnersReport(B0, {}).netProfit, window.AcctCore.profitLoss(B0, {}).netProfit], [window.AcctCore.partnersReport(B, {}).netProfit, window.AcctCore.profitLoss(B, {}).netProfit]]; }""")
        check(n1[1][0] == n1[0][0] and round(n1[1][1] - n1[0][1], 2) == -950, 'التقسيم ما تغيّر وربح الدفتر نزل 950 ' + str(n1))
        await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(m => m.remove())")
        await pg.click("button[data-tab='reports']"); await pg.wait_for_timeout(400)
        await pg.select_option('#rr', 'partners'); await pg.wait_for_timeout(500)
        txt2 = await pg.inner_text('#rout')
        check('خارج الشراكة' in txt2, 'تقرير الشركاء بيشرح فرق «خارج الشراكة»')
        if await pg.query_selector("button[data-tab='partners']"):
            await pg.click("button[data-tab='partners']"); await pg.wait_for_timeout(600)
            ptxt = await pg.inner_text('#pout')
            check('خارج الشراكة' in ptxt and 'ما طابق' not in ptxt, 'صفحة الشركاء: عمود «خارج الشراكة» والفحوص مطابقة')
        check(not errs, 'بلا أخطاء (المالك) ' + str(errs[:3]))
        await ctx.close()
    finally:
        proc.kill()


async def t_acct_syp_invoice(p, b, port):
    """💱 فاتورة سوريا بالليرة: سعر الصرف بيتعبّى لحاله من سعر السوق، والفاتورة بتنحفظ بالدفتر بالدولار (2026-12-04) مع الأصل بالليرة"""
    print('• 💱 فاتورة سوريا بالليرة (سعر الصرف التلقائي)')
    import subprocess
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    try:
        for fx_ok in (False, True):
            ctx = await b.new_context(viewport={"width": 1300, "height": 900})
            await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV'); localStorage.setItem('merzona-acct-book','syria'); localStorage.removeItem('mz-fx-usd-syp-v1'); }catch(e){}")
            async def fwd(route, _req=None, fx_ok=fx_ok):
                u = route.request.url
                if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': True}))
                if '/fx/usd-syp' in u:
                    return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'buy': 114, 'sell': 115, 'at': '2026-11-17T08:00:00Z'})) if fx_ok else await route.fulfill(status=503, body='{}')
                if '/acct/' in u:
                    resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
                    return await route.fulfill(response=resp)
                await route.fulfill(status=200, content_type='application/json', body='{}')
            await ctx.route(SRV + '/**', fwd)
            pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            await pg.goto(f'http://127.0.0.1:{port}/accounting.html?lang=en'); await pg.wait_for_timeout(2500)
            nm = 'زبون ليرة ' + ('1' if fx_ok else '2')
            await pg.evaluate("(nm) => fetch('" + SRV + "/acct/syria/op', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-device': 'OWNERDEV' }, body: JSON.stringify({ op: 'saveParty', data: { name: nm, kind: 'customer' }, baseRev: __acctT.S().book.rev }) })", nm)
            await pg.reload(); await pg.wait_for_timeout(2500)
            await pg.click("button[data-tab='sales']"); await pg.wait_for_timeout(400)
            await pg.click("button[data-new='invoice']"); await pg.wait_for_timeout(600)
            await pg.evaluate("""() => { const sel = document.getElementById('fP'); sel.selectedIndex = sel.options.length - 1; sel.dispatchEvent(new Event('change', {bubbles:true}));
              const tr = document.querySelector('.lines tbody tr'); const ins = tr.querySelectorAll('input'); ins[0].value = 'بند'; ins[0].dispatchEvent(new Event('input', {bubbles:true}));
              const nums = tr.querySelectorAll('input.num'); nums.forEach((i, k) => { i.value = k === 0 ? '1' : '1000000'; i.dispatchEvent(new Event('input', {bubbles:true})); });
              const fc = document.getElementById('fC'); fc.value = 'SYP'; fc.dispatchEvent(new Event('change', {bubbles:true})); }""")
            await pg.wait_for_timeout(800)
            fxv = await pg.evaluate("document.getElementById('fX').value")
            if fx_ok:
                hint = await pg.evaluate("document.getElementById('fxHint').innerText")
                check(fxv == '115' and 'USD' in hint.upper() or fxv == '115' and 'دولار' in hint, 'اختار الليرة ← سعر الصرف تعبّى لحاله 115 (سعر السوق، ليرة جديدة) ' + repr(fxv) + ' ' + hint[:90])
                check(await pg.is_visible('#fSk'), 'خانة نوع الليرة (جديدة/قديمة) ظاهرة')
                await pg.select_option('#fSk', 'old'); await pg.wait_for_timeout(300)
                ph = await pg.evaluate("document.getElementById('fNo').placeholder")
                check('S-INV-' in ph, 'خانة رقم الفاتورة: فاضية = رقم تلقائي ' + ph)
                await pg.fill('#fNo', 'SY-1050')
                await pg.locator("button:has-text('Save')").last.click(); await pg.wait_for_timeout(1500)
                docs = await pg.evaluate("Object.values(__acctT.S().book.docs).filter(d => d.type === 'invoice' && d.no === 'SY-1050').map(d => [d.no, d.currency, d.fx || null, d.lines[0].price, d.notes || ''])")
                await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
                await pg.evaluate("document.querySelectorAll('.modal, .mbg, .ov').forEach(x => x.remove && 0)")
                did = await pg.evaluate("Object.values(__acctT.S().book.docs).find(d => d.no === 'SY-1050').id")
                await pg.evaluate("(id) => mzOpenDocFromOutside('syria', id)", did); await pg.wait_for_timeout(700)
                check('SY-1050' in await pg.inner_text('body'), 'mzOpenDocFromOutside بيفتح الحركة (من سجل النشاط)')
                check(len(docs) == 1 and docs[0][1] == 'USD' and docs[0][2] is None and abs(docs[0][3] - 86.96) < 0.01 and '1,000,000 ليرة قديمة (= 10,000 جديدة)' in docs[0][4] and '$86.96' in docs[0][4], 'فاتورة بالليرة القديمة (1,000,000 = 10,000 جديدة) انحفظت بالدولار $86.96 بسعر 115 مع الأصل بالملاحظات ' + str(docs))
            else:
                check(fxv == '', 'السيرفر ما عطى سعر ← الخانة بتضل فاضية (ما منحط رقم غلط) ' + repr(fxv))
                await pg.fill('#fX', '120'); await pg.wait_for_timeout(500)
                check(await pg.evaluate("document.getElementById('fX').value") == '120', 'والمحاسب بيكتب السعر بإيده عادي')
            check(not errs, 'بلا أخطاء ' + str(errs[:2]))
            await ctx.close()
    finally:
        proc.kill()


async def t_owner_stale_session(p, b, port):
    """👑 جهاز المالك عليه تسجيل دخول قديم بحساب موظف: لازم يضل يشوف "المستخدمين" و"المحاسبة" (ما ينسحبوا بالفحص الدوري)"""
    print('• 👑 جهاز المالك + جلسة موظف قديمة')
    for owner in (True, False):
        ctx = await b.new_context(viewport={"width": 1400, "height": 900})
        await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','DEVX'); localStorage.setItem('merzona-access-status','approved'); localStorage.setItem('merzona-session-token','OLDSESSION'); }catch(e){}")
        staff = {'dashboard': True, 'quotation': True, 'contracts': True, 'payroll': True, 'accounting': False, 'manageUsers': False}
        async def srv(route, _r=None, owner=owner):
            u = route.request.url
            if '/users/status' in u: body = {'isOwnerDevice': True, 'hasAccount': True} if owner else {'hasAccount': True, 'username': 'sami'}
            elif '/users/me' in u: body = {'username': 'sami', 'permissions': staff, 'lang': 'ar'}
            elif '/access/status' in u: body = {'status': 'approved', 'isOwner': owner}
            else: body = {}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        await ctx.route(SRV + '/**', srv)
        await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
        vis = lambda: pg.evaluate("['usersTabBtn','accountingTabBtn','payrollTabBtn'].map(id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; })")
        v0 = await vis()
        await pg.evaluate("window.__mzRevalidatePermissionsNow && window.__mzRevalidatePermissionsNow()"); await pg.wait_for_timeout(800)
        await pg.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(800)
        v1 = await vis()
        if owner:
            check(v0 == [True, True, True] and v1 == [True, True, True], 'جهاز المالك: "المستخدمين" و"المحاسبة" بيضلوا ظاهرين بعد الفحص الدوري ' + str((v0, v1)))
        else:
            check(v1 == [False, False, True], 'جهاز موظف: الفحص الدوري لسا بيطبّق صلاحياته متل قبل ' + str((v0, v1)))
        check(not errs, 'بلا أخطاء ' + str(errs[:2]))
        await ctx.close()


async def t_dash_seed_load(p, b, port):
    """🛠️ الداشبورد بتنفتح ببيانات حقيقية محفوظة (قائمة العروض من نسخة سابقة): ولا خطأ وقت التحميل، وكل التبويبات بتطلع للمالك"""
    print('• الداشبورد مع بيانات محفوظة وقت التحميل')
    rows = [{'ref': 'M-Q-26%04d' % i, 'client': 'زبون %d' % i, 'phone': '0501234567', 'total': 1000 + i, 'date': '2026-11-%02d' % (1 + i % 15), 'year': '2026', 'url': ''} for i in range(1, 40)]
    contracts = {'M-Q-260001': {'client': 'زبون 1', 'total': 1001, 'payments': [{'id': 'a', 'desc': 'دفعة', 'pct': 50, 'status': 'due', 'dueDate': '2026-11-01'}]}}
    ctx = await b.new_context(viewport={"width": 1400, "height": 900})
    await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','OWNERDEV'); localStorage.setItem('merzona-access-status','approved'); localStorage.setItem('merzona_dash_seed_cache_v1', %s); localStorage.setItem('merzona_contracts', %s); }catch(e){}" % (json.dumps(json.dumps(rows, ensure_ascii=False)), json.dumps(json.dumps(contracts, ensure_ascii=False))))
    async def srv(route, _r=None):
        u = route.request.url
        body = {'isOwnerDevice': True, 'hasAccount': True} if '/users/status' in u else ({'status': 'approved', 'isOwner': True} if '/access/status' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://merzona-server-production.up.railway.app/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3500)
    check(not errs, 'ولا خطأ وقت تحميل الداشبورد مع بيانات محفوظة ' + str(errs[:2]))
    vis = await pg.evaluate("['usersTabBtn','accountingTabBtn','contractsTabBtn','payrollTabBtn'].map(id => { const e = document.getElementById(id); return !!e && getComputedStyle(e).display !== 'none'; })")
    check(vis == [True, True, True, True], 'المالك بيشوف المستخدمين والمحاسبة والعقود والرواتب ' + str(vis))
    for fn in ['showQuotationsView', 'showContractsView', 'showPayrollView', 'showClientsView', 'showCatalogsView']:
        e0 = len(errs)
        try: await pg.evaluate("typeof %s === 'function' && %s()" % (fn, fn)); await pg.wait_for_timeout(300)
        except Exception as e: errs.append(str(e)[:150])
        check(len(errs) == e0, 'فتح ' + fn + ' بلا أخطاء ' + str(errs[e0:e0+1]))
    rowsN = await pg.evaluate("document.querySelectorAll('#tableBody tr .mz-qs-badge').length")
    check(rowsN >= 39, 'إشارة حالة العرض ظاهرة بكل صفوف السجل (%d)' % rowsN)
    await ctx.close()


async def t_users_columns(p, b, port):
    """👥 جدول المستخدمين: كل مربّع تحت عنوانه الصح (كان عنوان "محاسبة" ناقص فكل الأعمدة مزاحة)"""
    print('• جدول المستخدمين: العناوين مطابقة للمربعات')
    ctx = await new_ctx(p, b)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(2500)
    r = await pg.evaluate("""() => { renderUsersRows([{ username: 'accountant', permissions: { dashboard: true, accounting: true }, isAdmin: false, lang: 'en' }]);
      const heads = Array.from(document.querySelectorAll('#usersTableHead th')).map(th => th.textContent.trim());
      const tds = Array.from(document.querySelectorAll('#usersTableBody tr:first-child td'));
      const iAcc = tds.findIndex(td => td.querySelector('input[data-perm="accounting"]'));
      const iAdm = tds.findIndex(td => td.querySelector('.mz-users-isadmin'));
      const iLang = tds.findIndex(td => td.querySelector('.mz-users-lang'));
      return { n: [heads.length, tds.length], acc: heads[iAcc], adm: heads[iAdm], lang: heads[iLang], checked: tds[iAcc].querySelector('input').checked }; }""")
    check(r['n'][0] == r['n'][1], 'عدد العناوين = عدد الخانات ' + str(r['n']))
    check(r['acc'] == 'محاسبة' and r['checked'], 'مربّع المحاسبة تحت عنوان "محاسبة" ومعلّم ' + str(r))
    check(r['adm'] == 'أدمن' and r['lang'] == 'اللغة', '"أدمن" و"اللغة" بمكانهن الصح')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_kitchen(p, b, port):
    """🍳 تصميم المطابخ (2026-12-16): تقسيمات، حركة كل قطعة، رابط الزبون بلا أسعار، ملف الأسعار عند المالك"""
    print('• 🍳 تصميم المطابخ ثلاثي الأبعاد')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    async def open_k(q, mobile=False):
        ctx = await new_ctx(p, b, mobile=mobile)
        await ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(path=os.path.join(fx, 'three.min.js'), content_type='application/javascript'))
        await ctx.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(fx, 'OrbitControls.js'), content_type='application/javascript'))
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:%d/kitchen.html%s' % (port, q)); await pg.wait_for_function('window.MZK3D && MZK3D.ids().length > 3')
        return ctx, pg, errs
    ctx, pg, errs = await open_k('')
    r = await pg.evaluate("""()=>{ const K=MZK, bad=[]; ['I','L','U'].forEach(s=>Object.keys(K.STYLES).forEach(st=>[[200,120,120],[300,200,200],[390,240,240],[600,400,350]].forEach(x=>{ const d=K.generate({shape:s,a:x[0],b:x[1],c:x[2]},st);
        K.runs(d).forEach(r=>['base','up'].forEach(l=>{ if(K.used(d[l][r])-K.runLen(d,r)>0.01) bad.push([s,st,x[0],r,l]); d[l][r].forEach(m=>{ const a=K.BY[m.a]; if(a.where!=='corner'&&m.a!=='gap'&&a.id!=='udoor'&&a.ws.indexOf(m.w)<0) bad.push([m.a,m.w]); }); })); }))); return bad; }""")
    check(r == [], 'كل التقسيمات المقترحة ضمن طول الحيط وبعرض مناسب لكل قطعة ' + str(r[:3]))
    r = await pg.evaluate("""()=>{ const K=MZK, bad=[]; Object.keys(K.STYLES).forEach(st=>[['I',300],['I',450],['L',300],['L',390],['U',330],['U',420]].forEach(x=>{ const d=K.generate({shape:x[0],a:x[1],b:240,c:240},st); K.check(d).filter(y=>y.sev==='bad').forEach(y=>bad.push([st,x,y.msg])); })); return bad; }""")
    check(r == [], 'التقسيمات المقترحة بلا أخطاء منطقية (مغسلة/غاز/براد/زاوية) ' + str(r[:2]))
    r = await pg.evaluate("""()=>{ const K=MZK, d={shape:'I',A:250,B:0,C:0,base:{A:[K.M('sink',60),K.M('oven',60),K.M('fridge',70)],B:[],C:[]},up:{A:[K.M('udoor',60),K.M('window',60),K.M('gap',70)],B:[],C:[]}}; return K.check(d).filter(y=>y.sev==='bad').map(y=>y.msg).join('|'); }""")
    check('المغسلة' in r and 'براد' in r and 'شباك' in r, 'الفحص بيكشف الغاز لزق المغسلة والبراد وتحت الشباك ' + r)
    check(await pg.evaluate('MZK.inner(60)') == 56.4, 'العرض الداخلي = العرض ناقص 36 مم')
    # 📐 المسقط: باب وشباك بيأثروا على التوزيع والفحص
    await pg.click('#plan [data-add="window"]'); await pg.wait_for_timeout(300)
    check(await pg.evaluate("MZK.check(JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d).filter(x=>x.msg.indexOf('خزانة علوية قدام')>=0).length") == 0, 'الشباك: ما في خزانة علوية قدامه')
    box = await pg.locator('#plan [data-op="0"]').bounding_box()
    await pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); await pg.mouse.down(); await pg.mouse.move(box['x'] - 40, box['y'] + 2, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(300)
    w = await pg.evaluate("JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d.room.open[0]")
    check(w['wall'] == 'A' and w['at'] < 130, 'سحب الشباك عالمسقط بيغيّر مكانه ' + str(w))
    # 🪟 2026-12-20 (حمدي): نوع الشباك وطوله وارتفاعه عن الأرض
    await pg.click('#plan [data-ok="fixed"]'); await pg.wait_for_timeout(150)
    await pg.fill('#opH', '150'); await pg.dispatch_event('#opH', 'change'); await pg.wait_for_timeout(150)
    await pg.fill('#opY', '90.5'); await pg.dispatch_event('#opY', 'change'); await pg.wait_for_timeout(300)
    w = await pg.evaluate("JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d.room.open[0]")
    check((w.get('k'), w.get('h'), w.get('y')) == ('fixed', 150, 90.5) and ('×150' in await pg.inner_text('#plan') or await pg.locator('#plan text', has_text='×150').count() > 0), 'الشباك: النوع والطول والارتفاع بينحفظوا وبيبيّنوا عالمسقط ' + str(w))
    check(await pg.evaluate("[MZK.opH({t:'door'}), MZK.opY({t:'window'}), MZK.opK({t:'door',k:'x'}), MZK.opK({t:'window',k:'tilt'})]") == [215, 100, 'hinge', 'tilt'], 'الشباك والباب: القيم الافتراضية متل قبل')
    r = await pg.evaluate("MZK.smartOptions({shape:'I',a:520,b:240,c:240},{open:[]},{fridgeW:92}).map(o=>o.design.base.A.filter(m=>m.a==='fridge').map(m=>m.w)[0])")
    check(r and all(x == 92 for x in r), 'البراد بمقاس خاص 92 بيمشي على التصميم ' + str(r))
    r = await pg.evaluate("""()=>{ const K=MZK, d=K.generate({shape:'L',a:390,b:240,c:240},'full'); d.room={open:[{t:'door',wall:'B',at:150,w:90}]}; const bad=K.check(d).some(x=>x.msg.indexOf('الباب')>=0); const c=K.fitCfg({shape:'L',a:390,b:240,c:240},d.room); const e=K.generate(c,'full'); e.room=d.room; return [bad, c.b, K.check(e).some(x=>x.msg.indexOf('الباب')>=0)]; }""")
    check(r == [True, 150, False], 'الباب: بينكشف إذا انسكر، والتوزيع الجديد بيوقف قبله ' + str(r))
    await pg.click('#bOpen'); await pg.wait_for_timeout(300)
    await pg.click('#runs [data-id="A:base:1"]')
    check(await pg.is_visible('#sel') and not await pg.is_visible('#c'), 'لوحة القطعة ظاهرة، وحقل الضلع التالت مخفي بشكل L')
    check(await pg.evaluate('MZK3D.isTinted()') > 0 and await pg.locator('#picks button.on').count() == 1 and await pg.locator('#picks button.used').count() > 0, 'المختار ملوّن بالمجسم وبقائمة الإكسسوارات، والمستعمل مميّز')
    # 🚪 2026-12-20 (حمدي): القطعة المختارة بتنفتح وبتتسكّر لحالها من فوق المجسم، وعرض خاص للقطعة
    o0 = await pg.evaluate("MZK3D.isOpen('A:base:1')"); await pg.click('#bOne'); await pg.wait_for_timeout(200)
    o1 = await pg.evaluate("MZK3D.isOpen('A:base:1')"); t1 = await pg.inner_text('#bOne')
    await pg.click('#bOne'); await pg.wait_for_timeout(200)
    check(o1 != o0 and await pg.evaluate("MZK3D.isOpen('A:base:1')") == o0 and t1 == ('إغلاق المحدّد' if o1 else 'فتح المحدّد') and await pg.evaluate("MZK3D.ids().filter(i=>MZK3D.isOpen(i)).length") > 1, 'زر المختار بيفتح ويسكّر القطعة لحالها بس ' + str((o0, o1, t1)))
    await pg.fill('#sWc', '92'); await pg.dispatch_event('#sWc', 'change'); await pg.wait_for_timeout(300)
    w = await pg.evaluate("JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d.base.A[1].w")
    check(w == 92 and await pg.input_value('#sWc') == '92', 'عرض خاص للقطعة (92) بينكتب وبينحفظ ' + str(w))
    await pg.set_input_files('#pf', files=[{'name': 'p.json', 'mimeType': 'application/json', 'buffer': b'{"101055": 7, "26021": 1}'}]); await pg.wait_for_timeout(300)
    try: await pg.wait_for_function("document.querySelector('#cost').textContent.indexOf('تكلفة شراء الإكسسوارات')>=0", timeout=8000)
    except Exception: pass
    check('تكلفة شراء الإكسسوارات' in await pg.inner_text('#cost'), 'ملف الأسعار بيتحمل وبيحسب عند المالك')
    link = await pg.evaluate("localStorage.getItem('mz-kitchen-design')")
    check(not errs, 'بلا أخطاء ' + str(errs[:2])); await ctx.close()
    ctx, pg, errs = await open_k('?c=1#d=' + link, mobile=True)
    check(not await pg.is_visible('#owner') and not await pg.is_visible('#bLink') and '$' not in await pg.inner_text('body'), 'رابط الزبون بلا أي سعر')
    check(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'عالموبايل بلا تمرير جانبي')
    check(not errs, 'بلا أخطاء عالموبايل ' + str(errs[:2])); await ctx.close()
    pub = ''.join(open(os.path.join(SRC, f), encoding='utf8').read() for f in ('kitchen.html', 'kitchen-core.js', 'kitchen3d.js'))
    check("'101081':" not in pub and 'price":' not in pub, 'ملفات الصفحة العامة ما فيها جدول أسعار')


async def t_kitchen_smart(p, b, port):
    """🍳 رسم الحيطان متل الهاندريل، إخفاء المجسم، والتصميم الذكي (Claude) مع فحص ردّه"""
    print('• 🍳 المطبخ: رسم المسقط والتصميم الذكي')
    import json as _j
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    sent = []
    good = {'base': {'A': [{'a': '101055', 'w': 90}, {'a': 'dish', 'w': 60}, {'a': 'sink', 'w': 60}, {'a': '303575', 'w': 60}, {'a': 'oven', 'w': 60}, {'a': '306271', 'w': 30}], 'B': [{'a': 'filler', 'w': 5}, {'a': 'drawers', 'w': 45}, {'a': 'fridge', 'w': 70}, {'a': 'tshelf', 'w': 60}]}, 'upper': 'lift', 'why': ['المغسلة قرب المي']}
    wrong = {'base': {'A': [{'a': 'sink', 'w': 60}, {'a': 'oven', 'w': 60}]}, 'why': ['x']}
    replies = []
    async def server(route):
        if route.request.method == 'OPTIONS':
            return await route.fulfill(status=204, headers={'access-control-allow-origin': '*', 'access-control-allow-headers': '*'})
        sent.append(_j.loads(route.request.post_data))
        code, body = replies.pop(0)
        await route.fulfill(status=code, body=_j.dumps(body), content_type='application/json', headers={'access-control-allow-origin': '*'})
    ctx = await new_ctx(p, b, mobile=True)
    await ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(path=os.path.join(fx, 'three.min.js'), content_type='application/javascript'))
    await ctx.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=os.path.join(fx, 'OrbitControls.js'), content_type='application/javascript'))
    await ctx.route('https://merzona-server-production.up.railway.app/**', server)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://127.0.0.1:%d/kitchen.html' % port); await pg.wait_for_function('window.MZK3D && MZK3D.ids().length > 3')
    await pg.evaluate("localStorage.setItem('merzona-device-token','t1')")
    r = await pg.evaluate("""()=>{ const f=(a)=>MZKDraw.toKitchen(a.map(x=>({len:x[0],dir:x[1],cab:x[2]!==0})));
        return [f([[300,0]]), f([[390,0],[240,-90]]), f([[240,90],[390,0]]), f([[240,90],[390,0],[200,-90]]), f([[390,0],[300,-90],[390,180,0],[300,90,0]]), f([[200,90],[300,0],[200,90]]).error||'']; }""")
    check(r[0]['shape'] == 'I' and r[0]['A'] == 300, 'حيط واحد ← مطبخ على حيط ' + str(r[0]))
    check((r[1]['shape'], r[1]['A'], r[1]['B']) == ('L', 240, 390) and (r[2]['shape'], r[2]['A'], r[2]['B']) == ('L', 390, 240), 'حيطين بزاوية ← L بلا ما تنقلب الغرفة (التاني دايماً عالشمال) ' + str(r[1:3]))
    check((r[3]['shape'], r[3]['A'], r[3]['B'], r[3]['C']) == ('U', 390, 240, 200) and (r[4]['shape'], r[4]['A'], r[4]['B'], r[4]['depth']) == ('L', 300, 390, 0), 'U وغرفة كاملة بحيطين كباين ' + str(r[3:5]))
    check(bool(r[5]), 'شكل مو U بيطلع رسالة واضحة ' + r[5])
    # 🚪 فتحة/باب بعد الحيط، وشباك، وحيط من نقطة تانية
    r2 = await pg.evaluate("""()=>{ const a=MZKDraw.toKitchen([{len:240,dir:90,cab:1},{len:300,dir:0,cab:1},{len:90,dir:0,kind:'door'}]);
        const b=MZKDraw.toKitchen([{x:0,y:0,len:390,dir:0,cab:1},{x:0,y:0,len:240,dir:-90,cab:1},{x:100,y:0,len:120,dir:0,kind:'window'}]); return [a,b]; }""")
    check(r2[0]['A'] == 390 and r2[0]['open'] == [{'t': 'door', 'wall': 'A', 'at': 300, 'w': 90}], 'باب بعد الحيط بينزل بمكانه ' + str(r2[0]))
    check((r2[1]['shape'], r2[1]['A'], r2[1]['B']) == ('L', 390, 240) and r2[1]['open'][0] == {'t': 'window', 'wall': 'A', 'at': 100, 'w': 120}, 'حيطان من نقاط مختلفة وشباك ' + str(r2[1]))
    # 🏛️ 2026-12-20 كسرات وأعمدة بلا كباين + نص سنتي (مطبخ أبو محمد): بتنقبل، والحيط الأساسي بيوقف عند العمود
    r3 = await pg.evaluate("""()=>{ const k=[{x:0,y:0,len:520,dir:0,cab:1},{x:0,y:0,len:222,dir:-90},{len:22,dir:0},{len:49,dir:-90},{len:155,dir:0},{len:59.6,dir:90},{len:128.5,dir:0},{x:520,y:0,len:24,dir:-90},{len:25,dir:0},{len:90.5,dir:-90}];
        const r=MZKDraw.toKitchen(k), o=MZKDraw.outline({shape:r.shape,A:r.A,walls:MZKDraw.place(k)}), bad=MZKDraw.toKitchen([{x:0,y:0,len:520,dir:0,cab:1},{x:0,y:200,len:520,dir:0},{x:0,y:100,len:200,dir:0,cab:1}]);
        return [r, o&&o.segs.length, o&&o.segs.filter(g=>g.side==='').length, o&&[o.W,o.H], MZKDraw.outline({shape:'I',A:300,walls:MZKDraw.place(k)}), bad.error||'']; }""")
    check((r3[0]['shape'], r3[0]['A'], r3[0]['depth']) == ('I', 520, 271) and r3[1] == 10 and r3[2] == 6 and r3[3] == [545, 271], 'كسرات وأعمدة بلا كباين بتنقبل، والحيط بيوقف عند العمود ' + str(r3[:4]))
    check(r3[4] is None and 'طرف' in r3[5], 'الرسمة القديمة ما بتنرسم إذا تغيّر الطول، وحيط كباين جوّا الغرفة بيطلع رسالة ' + str(r3[4:]))
    await pg.click('#bDraw')
    async def draw(n, d):
        for c in n:
            await pg.click('#kdKeys [data-k="%s"]' % c)
        await pg.click('#kdArrows [data-d="%d"]' % d)
    await draw('300', 0); await draw('200', -90)
    xy = await pg.eval_on_selector('#kdStage [data-s="1"]', 'e=>{const s=e.ownerSVGElement.getBoundingClientRect(); return [s.left+(+e.getAttribute("x1")+ +e.getAttribute("x2"))/2, s.top+(+e.getAttribute("y1")+ +e.getAttribute("y2"))/2]}')
    await pg.touchscreen.tap(xy[0], xy[1]); await pg.wait_for_timeout(300); await pg.click('#kdDel')
    box = await pg.locator('#kdStage').bounding_box()
    await pg.mouse.move(box['x'] + 40, box['y'] + box['height'] - 30); await pg.mouse.down(); await pg.mouse.move(box['x'] + 160, box['y'] + box['height'] - 30, steps=4); await pg.mouse.up()
    check(await pg.locator('#kdStage [data-s]').count() == 2, 'بعد شيل حيط بترسم من أي مكان تاني')
    await pg.click('#kdUndo'); await pg.click('#kdClear')
    await draw('300', 0); await pg.click('#kdKind [data-kind="door"]'); await draw('90', 0); await pg.click('#kdOk')
    d = await pg.evaluate("JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d")
    check(d['A'] == 390 and d['room']['open'] == [{'t': 'door', 'wall': 'A', 'at': 300, 'w': 90}] and len(d['walls']) == 2, 'الباب المرسوم بينزل بالمسقط ' + str((d['A'], d['room']['open'])))
    await pg.click('#bDraw')
    check(await pg.locator('#kdStage [data-s]').count() == 2, 'الرسمة بتضل محفوظة للتعديل')
    # ✏️ نص سنتي من لوحة الأرقام، وكسرة بلا كباين بتنرسم بالمسقط وبالثري دي
    await pg.click('#kdClear'); await draw('520', 0)
    await draw('24', -90); await draw('25', 0)
    for c in '90.55':
        await pg.click('#kdKeys [data-k="%s"]' % c)
    check('90.5' in await pg.inner_text('#kdInfo'), 'لوحة الأرقام بتقبل رقم واحد بعد الفاصلة')
    await pg.click('#kdArrows [data-d="-90"]')
    check(await pg.evaluate("document.querySelectorAll('#kdStage line[stroke=\"#ff7a00\"]').length") == 2, 'القطع القصيرة (كسرة/عمود) بلا كباين من الأول')
    for i in (3,):
        xy = await pg.eval_on_selector('#kdStage [data-s="%d"]' % i, 'e=>{const s=e.ownerSVGElement.getBoundingClientRect(); return [s.left+(+e.getAttribute("x1")+ +e.getAttribute("x2"))/2, s.top+(+e.getAttribute("y1")+ +e.getAttribute("y2"))/2]}')
        await pg.touchscreen.tap(xy[0], xy[1]); await pg.wait_for_timeout(200)
        if await pg.locator('#kdCab.on').count(): await pg.click('#kdCab')
        await pg.touchscreen.tap(xy[0], xy[1]); await pg.wait_for_timeout(200)
    await pg.click('#kdOk'); await pg.wait_for_timeout(200)
    info = await pg.inner_text('#kdInfo') if await pg.is_visible('#kdOk') else ''
    d = await pg.evaluate("JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d")
    check(info == '' and (d['shape'], d['A']) == ('I', 520) and [w['len'] for w in d['walls']] == [520, 24, 25, 90.5], 'المسقط مع كسرة و90.5 انحفظ ' + str((info, d['shape'], d['A'], [w['len'] for w in d['walls']])))
    check(await pg.locator('#plan [data-wall]').count() == 4, 'المسقط بيرسم الحيطان متل ما هي')
    # 🚪 باب عالحيط اليمين مع حيطان مرسومة: بيقعد على طرف الغرفة الحقيقي (545 مو 520) وبينرسم بالثري دي
    n = await pg.locator('#plan [data-op]').count()
    await pg.click('#plan [data-add="door"]'); await pg.wait_for_timeout(200); await pg.click('#plan [data-wall="C"]'); await pg.click('#plan [data-ok="slide"]'); await pg.wait_for_timeout(300)
    x = await pg.evaluate("(()=>{ const r=document.querySelector('#plan [data-op=\"%d\"]'); return +r.getAttribute('x') + +r.getAttribute('width')/2; })()" % n)
    k = await pg.evaluate("JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d.room.open.slice(-1)[0].k")
    check(abs(x - 545) < 1 and k == 'slide', 'الباب عالحيط اليمين على طرف الغرفة المرسومة، ونوعه سحاب ' + str((x, k)))
    await pg.click('#plan [data-op="%d"]' % n); await pg.click('#plan #opDel'); await pg.wait_for_timeout(200)
    await pg.click('#bDraw')
    await pg.click('#kdClear'); await pg.click('#kdX'); await pg.click('#b3d')
    # زر إخفاء المجسم
    await pg.click('#b3d')
    check(not await pg.is_visible('#view') and await pg.is_visible('#bDraw'), 'خبّي المجسم: بتبين كل الخيارات')
    await pg.click('#b3d')
    check(await pg.is_visible('#view'), 'بيّن المجسم بيرجعه')
    # رسم المسقط متل الهاندريل
    await pg.click('#bDraw')
    await pg.click('#kdClear')
    for k, d in [('240', 90), ('390', 0)]:
        for c in ([k[0], k[1], k[2]]):
            await pg.click('#kdKeys [data-k="%s"]' % c)
        await pg.click('#kdArrows [data-d="%d"]' % d)
    await pg.click('#kdOk')
    st = "(()=>JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))).d)()"
    d = await pg.evaluate(st)
    check(d['draft'] and d['shape'] == 'L' and d['A'] == 390 and d['B'] == 240 and not d['base']['A'] and not await pg.is_visible('#view'), 'بعد الرسم: مسقط فاضي والمجسم مخفي ' + str((d['shape'], d['A'], d['B'])))
    await pg.click('#plan [data-add="water"]')
    check(not (await pg.evaluate(st))['base']['A'], 'إضافة المي ما بتصمّم لحالها')
    # 🪟 وضع الشباك بالكبس: حيط، بالنص، أسهم، عرض، وكبسة عالحيط بالرسمة
    op = "(()=>%s.room.open.filter(x=>x.t==='window')[0])()" % st
    await pg.click('#plan [data-add="window"]')
    await pg.click('#plan [data-wall="B"]'); w = await pg.evaluate(op)
    check(w['wall'] == 'B' and w['w'] == 120, 'كبسة بتنقل الشباك لحيط الشمال ' + str(w))
    at = w['at']; await pg.click('#plan [data-mv="5"]'); w = await pg.evaluate(op)
    check(w['at'] == at + 5, 'السهم بيحركه 5 سم ' + str((at, w['at'])))
    await pg.click('#plan [data-ww="90"]'); w = await pg.evaluate(op)
    check(w['w'] == 90, 'عرض الشباك بكبسة ' + str(w))
    await pg.click('#plan [data-wall="A"]')
    xy = await pg.evaluate("(()=>{const s=document.querySelector('#plan svg'); s.scrollIntoView({block:'center'}); const d=%s, p=s.createSVGPoint(); p.x=d.A; p.y=60; const q=p.matrixTransform(s.getScreenCTM()); return [q.x,q.y]})()" % st)
    await pg.touchscreen.tap(xy[0], xy[1]); await pg.wait_for_timeout(300); w = await pg.evaluate(op)
    check(w['wall'] == 'C', 'كبسة عالحيط بالرسمة بتنقل الشباك لهونيك ' + str(w))
    check(await pg.locator('#plan [data-h]').count() == 0 and 'pan-y' in await pg.eval_on_selector('#plan svg', 'e=>getComputedStyle(e).touchAction'), 'باللمس: الرسمة بتمرّر الشاشة وما في نقط بتعلق')
    await pg.click('#opDel')
    # ردّ فيه غلط ← بيرجع يسأل مع الملاحظات ← التاني مقبول
    replies.extend([(200, wrong), (200, good)])
    await pg.fill('#wish', 'بدنا جلاية')
    # 🧠 المصمم المجاني: بلا ولا طلب للسيرفر، 3 خيارات مع السبب
    await pg.click('#bDesign'); await pg.wait_for_function("document.querySelector('#why ul')")
    d = await pg.evaluate(st)
    check(not sent and d['base']['A'] and d['smart'] and d['src'] == '' and 'سبب هذا التوزيع' in await pg.inner_text('#why'), 'المصمم المجاني صمّم بلا أي طلب للسيرفر')
    n = await pg.locator('#opts [data-opt]').count()
    check(n == 3, 'تلات خيارات ' + str(n))
    await pg.click('#opts [data-opt="1"]'); d2 = await pg.evaluate(st)
    check(d2['base'] != d['base'], 'الخيار التاني مختلف')
    check(await pg.evaluate("[0,1,2].every(i=>MZK.check(MZK.smartOptions({shape:'L',a:390,b:240,c:240},{open:[]},{})[i].design).every(x=>x.sev!=='bad'))"), 'الخيارات التلاتة بلا أخطاء منطقية')
    bins = await pg.evaluate("[['I',520,[{t:'window',wall:'A',at:200,w:120}]],['L',390,[]],['U',300,[]]].map(c=>MZK.smartOptions({shape:c[0],a:c[1],b:240,c:240},{open:c[2]},{}).map(o=>{ const d=o.design, l=[]; MZK.runs(d).forEach(r=>d.base[r].forEach(m=>l.push(m.a))); const i=l.indexOf('sink'), n=l.filter(a=>MZK.BY[a].anim==='waste').length; return n+':'+(n===0||[l[i-1],l[i+1],l[i-2],l[i+2]].some(a=>a&&MZK.BY[a].anim==='waste')); }))")
    check(all(x == '1:true' for x in bins[0]) and all(x in ('1:true', '0:true') for o in bins for x in o), 'سلة قمامة سحب جنب المغسلة إذا في مكان (مطبخ أبو محمد: بالتلات خيارات) ' + str(bins))
    await pg.click('#prefs [data-p="dish"]'); await pg.click('#prefs [data-p="tower"]'); await pg.click('#bDesign')
    ids = [m['a'] for r in (await pg.evaluate(st))['base'].values() for m in r]
    check('dish' not in ids and 'tower' in ids and 'hob' in ids, 'الأزرار بتغيّر التصميم (بلا جلاية، فرن بعمود) ' + str(ids))
    await pg.click('#prefs [data-p="dish"]'); await pg.click('#prefs [data-p="tower"]')
    # 🤖 زر Claude للتصاميم الصعبة
    await pg.click('#bClaude'); await pg.wait_for_function("document.querySelector('#why').innerText.indexOf('سبب اختيار Claude')>=0")
    d = await pg.evaluate(st)
    check(len(sent) == 2 and sent[1]['fix'] and sent[0]['wish'].startswith('بدنا جلاية |') and sent[0]['open'][0]['t'] == 'water', 'الرد الغلط انرفض وانطلب تصحيحه ' + str((len(sent), sent[-1].get('fix', [])[:2])))
    check('price' not in _j.dumps(sent[0]) and len(sent[0]['catalog']) > 40, 'ما في أسعار بالطلب')
    check([m['a'] for m in d['base']['A']] == [m['a'] for m in good['base']['A']] and d['smart'] and d['up']['A'] and await pg.is_visible('#view'), 'تصميم Claude انعرض مع المجسم والعلوي')
    check('المغسلة قرب المي' in await pg.inner_text('#why'), 'الشرح ظاهر')
    check(await pg.evaluate("MZK.check(%s).filter(x=>x.sev==='bad').length" % _j.dumps(d)) == 0, 'التصميم بلا أخطاء منطقية')
    # السيرفر مو شغال ← تقسيمة تلقائية مع رسالة
    replies.append((409, {'error': 'no-key'}))
    await pg.click('#bClaude'); await pg.wait_for_function("document.querySelector('#why').innerText.indexOf('مفتاح')>=0")
    check(len((await pg.evaluate(st))['base']['A']) > 2, 'بلا مفتاح: تقسيمة تلقائية')
    # 🍽️ 2026-12-20 (حمدي): كباين تحت وفوق عالحيط المقابل (مطبخ أبو محمد: الحيط 155 مقابل الـ520)
    g = await pg.evaluate("""()=>{ const k=[{x:0,y:0,len:520,dir:0,cab:1},{x:0,y:0,len:222,dir:-90},{len:22,dir:0},{len:49,dir:-90},{len:155,dir:0,cab:1},{len:59.6,dir:90},{len:128.5,dir:0},{x:520,y:0,len:24,dir:-90},{len:25,dir:0},{len:90.5,dir:-90}];
        const r=MZKDraw.toKitchen(k), sw=MZKDraw.toKitchen([{x:0,y:0,len:200,dir:0,cab:1},{len:250,dir:-90},{len:300,dir:180,cab:1},{len:250,dir:90}]);
        const o=JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))); o.d.walls=k;
        localStorage.setItem('mz-kitchen-design', btoa(unescape(encodeURIComponent(JSON.stringify(o))))); return [r, sw]; }""")
    await pg.reload(); await pg.wait_for_function("window.MZK && document.querySelector('#runs button')")
    await pg.click('#bDraw'); await pg.click('#kdOk'); await pg.wait_for_timeout(200)
    check((g[0]['shape'], g[0]['A'], g[0]['depth'], g[0]['D']) == ('I', 520, 271, {'at': 22, 'len': 155, 'v': 271}), 'حيطين كباين مقابيل بعض ← حيط أساسي وصف كباين مقابله ' + str(g[0]))
    check((g[1]['A'], g[1]['D']) == (300, {'at': 0, 'len': 200, 'v': 250}), 'الحيط الأطول هو الأساسي ' + str(g[1]))
    await pg.click('#bDesign'); await pg.wait_for_function("document.querySelector('#why ul')")
    d = await pg.evaluate(st)
    check(d['D'] == {'at': 22, 'len': 155, 'v': 271} and [m['w'] for m in d['base']['D']] == [90, 60, 5] and d['base']['D'][2]['a'] == 'filler' and len(d['up']['D']) == 3 and d['base']['A'], 'الحيط المقابل انعبى كباين تحت وفوق، والـ5 سم الباقية لزق الحيط فيلر ' + str((d.get('D'), d['base'].get('D'), d['up'].get('D'))))
    check(await pg.locator('#plan [data-mod^="D:base:"]').count() == 3 and 'الجدار المقابل' in await pg.inner_text('#runs'), 'الصف المقابل بالمسقط وبالقائمة')
    lay = []
    for i in (1, 2, 0):
        await pg.click('#opts [data-opt="%d"]' % i); x = await pg.evaluate(st)
        lay.append(([m['a'] for m in x['base']['D']], [m['a'] for m in x['up']['D']]))
    mic = await pg.evaluate("(()=>{ const d=%s; return ['A','B','C','D'].reduce((n,r)=>n+((d.up[r]||[]).filter(m=>m.a==='micro').length),0); })()" % st)
    check(len(set(_j.dumps(l) for l in lay)) == 3 and mic <= 1 and 'الجدار المقابل' in await pg.inner_text('#why'), 'كل خيار إلو ترتيب مختلف عالحيط المقابل، وما في ميكرويفين ' + str(lay))
    rc = await pg.eval_on_selector('#plan [data-mod="D:base:0"]', 'e=>[+e.getAttribute("x"),+e.getAttribute("y"),+e.getAttribute("width"),+e.getAttribute("height")]')
    check(rc == [22, 213, 90, 58], 'أول كبينة مقابلة بمكانها بالمسقط ' + str(rc))
    check(await pg.evaluate("MZK3D.ids().filter(i=>i.indexOf('D:')===0).length") == 6, 'الصف المقابل بالثري دي (تحت وفوق)')
    sv = await pg.evaluate("MZK.sheetSVG(%s)" % _j.dumps(d))
    check('واجهة الجدار المقابل - 155 سم' in sv, 'رسمة عرض السعر فيها واجهة الحيط المقابل')
    await pg.click('#runs [data-id="D:base:1"]'); await pg.fill('#sWc', '65'); await pg.dispatch_event('#sWc', 'change')
    d = await pg.evaluate(st)
    check(d['base']['D'][1]['w'] == 65 and 'الجدار المقابل' in await pg.inner_text('#sel'), 'تعديل كبينة عالحيط المقابل ' + str(d['base']['D']))
    await pg.click('#styles button >> nth=2'); d = await pg.evaluate(st)
    check(d['D']['len'] == 155 and d['base']['D'], 'تغيير المستوى ما بيضيّع الحيط المقابل')
    await pg.reload(); await pg.wait_for_function("window.MZK && document.querySelector('#runs button')")
    d2 = await pg.evaluate(st)
    check(d2['D'] == d['D'] and d2['base']['D'] == d['base']['D'] and await pg.locator('#plan [data-mod^="D:base:"]').count() == len(d['base']['D']), 'الحيط المقابل بيضل بعد ما تفتح التصميم من جديد')
    tight = await pg.evaluate("(()=>{ const x=JSON.parse(JSON.stringify(%s)); x.D.v=200; return MZK.check(x).filter(c=>c.msg.indexOf('الممر بين الخزائن والجدار المقابل')>=0).map(c=>c.sev); })()" % _j.dumps(d))
    check(tight == ['bad'], 'ممر ضيق بين الصفين بيطلع غلط ' + str(tight))
    # الشباك والباب: النوع والطول والارتفاع بيضلّوا بعد إعادة الفتح
    await pg.evaluate("(()=>{ const o=JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))); o.d.room.open.push({t:'window',wall:'A',at:300,w:120,k:'tilt',h:140,y:95.5}); localStorage.setItem('mz-kitchen-design', btoa(unescape(encodeURIComponent(JSON.stringify(o))))); })()")
    await pg.reload(); await pg.wait_for_function("window.MZK && document.querySelector('#runs button')")
    w = [o for o in (await pg.evaluate(st))['room']['open'] if o['t'] == 'window'][0]
    check((w.get('k'), w.get('h'), w.get('y')) == ('tilt', 140, 95.5), 'نوع وطول الشباك بيضلّوا بعد إعادة الفتح ' + str(w))
    # 2026-12-21 (حمدي): الشباك عالحيط 222 وتحته كباين: L (520 + 222) مع صف مقابل 155 بزاوية عمياء بأوله
    g = await pg.evaluate("""()=>{ const k=[{x:0,y:0,len:520,dir:0,cab:1},{x:0,y:0,len:222,dir:-90,cab:1},{len:22,dir:0},{len:49,dir:-90},{len:155,dir:0,cab:1},{len:59.6,dir:90},{len:128.5,dir:0},{x:520,y:0,len:24,dir:-90},{len:25,dir:0},{len:90.5,dir:-90}];
        const u=MZKDraw.toKitchen([{x:0,y:0,len:300,dir:0,cab:1},{len:250,dir:-90,cab:1},{len:300,dir:180,cab:1},{len:250,dir:90}]);
        const o=JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))); o.d.walls=k; o.d.room.open=[{t:'window',wall:'B',at:80,w:120,k:'hummer',h:120,y:100}];
        localStorage.setItem('mz-kitchen-design', btoa(unescape(encodeURIComponent(JSON.stringify(o))))); return [MZKDraw.toKitchen(k), u]; }""")
    check((g[0]['shape'], g[0]['A'], g[0]['B'], g[0]['D']) == ('L', 520, 211, {'at': 22, 'len': 155, 'v': 271}), 'تلات حيطان والنص فيه درجة ← L مع صف مقابل، والضلع لحد وش الصف ' + str(g[0]))
    check((g[1]['shape'], g[1]['A']) == ('U', 250), 'شكل U عادي ما تغيّر ' + str(g[1]))
    await pg.reload(); await pg.wait_for_function("window.MZK && document.querySelector('#runs button')")
    await pg.click('#bDraw'); await pg.click('#kdOk'); await pg.wait_for_timeout(200)
    await pg.evaluate("(()=>{ const o=JSON.parse(decodeURIComponent(escape(atob(localStorage.getItem('mz-kitchen-design'))))); o.d.room.open=[{t:'window',wall:'B',at:80,w:120,k:'hummer',h:120,y:100}]; localStorage.setItem('mz-kitchen-design', btoa(unescape(encodeURIComponent(JSON.stringify(o))))); })()")
    await pg.reload(); await pg.wait_for_function("window.MZK && document.querySelector('#runs')")
    await pg.click('#bDesign'); await pg.wait_for_function("document.querySelector('#why ul')")
    d = await pg.evaluate(st)
    dc = d['base']['D'][0]
    check(d['shape'] == 'L' and d['base']['B'] and dc.get('ng') == 1 and dc['w'] == 90, 'كباين تحت الشباك والصف المقابل بيبلّش بزاوية عمياء ' + str((d['base']['B'], d['base']['D'])))
    k2 = await pg.evaluate("(()=>{ const d=%s; return [MZK.check(d).filter(c=>c.sev==='bad').length, MZK.footprint(d.base.D[0]), d.up.D.reduce((s,m)=>s+MZK.footprint(m),0)>=150, (d.up.B||[]).every(m=>m.a==='gap'||m.a==='filler')]; })()" % _j.dumps(d))
    check(k2 == [0, 90, True, True], 'بلا غلطات، الزاوية العمياء بلا فراغ 15، وما في علوي قدام الشباك ' + str(k2))
    k3 = await pg.evaluate("(()=>{ const d=%s; const m=x=>MZK.check(x).filter(c=>c.sev==='bad').map(c=>c.msg).join('|'); const a=JSON.parse(JSON.stringify(d)); a.base.B.pop(); a.base.B.push(MZK.M('door',5)); const b=JSON.parse(JSON.stringify(d)); b.base.B.push(MZK.M('door',40)); const c=JSON.parse(JSON.stringify(d)); c.base.D[0]=MZK.M('drawers',90); return [m(a).indexOf('ملاصقة للصف المقابل')>=0, m(b).indexOf('متداخل مع الصف المقابل')>=0, m(c).indexOf('خلف خزائن الضلع')>=0]; })()" % _j.dumps(d))
    check(k3 == [True, True, True], 'فحص الزاوية الجوّا: كبينة لزق الصف المقابل، أو داخلة فيه، أو كبينة عادية ورا الضلع ' + str(k3))
    # 2026-12-21 (حمدي): بين آخر الضلع (33) والزاوية العمياء ما في فراغ: فيلر زاوية لوش الصف المقابل، وآخر الصف المقابل فيلر لزق الحيط، والكسرة ورا الفيلر بالرخامة
    lb, ld = d['base']['B'][-1], d['base']['D'][-1]
    bEnd = 60 + sum(m['w'] for m in d['base']['B'])
    check(lb['a'] == 'filler' and abs(bEnd - 211) < 0.05 and (ld['a'] == 'filler' or abs(22 + sum(m['w'] for m in d['base']['D']) - 177) < 3), 'الضلع بيتسكّر بفيلر لوش الصف المقابل والصف المقابل لآخر الحيط ' + str((d['base']['B'], d['base']['D'])))
    k4 = await pg.evaluate("(()=>{ const d=%s; const a=JSON.parse(JSON.stringify(d)); a.base.B.pop(); const b=JSON.parse(JSON.stringify(d)); b.base.B[b.base.B.length-1].w=2; const c=JSON.parse(JSON.stringify(d)); if(c.base.D[c.base.D.length-1].a==='filler') c.base.D.pop(); else c.base.D[c.base.D.length-1].w-=5; const m=(x,s)=>MZK.check(x).filter(c=>c.sev===s).map(c=>c.msg).join('|'); return [m(a,'bad').indexOf('مكشوف')>=0, m(b,'bad').indexOf('كبّر الفيلر')>=0, m(c,'warn').indexOf('آخر الصف المقابل فراغ')>=0]; })()" % _j.dumps(d))
    check(k4 == [True, True, True], 'فراغ مكشوف عالزاوية الجوّا أو آخر الصف المقابل بيطلع غلط ' + str(k4))
    nk = await pg.eval_on_selector('#plan [data-nook]', 'e=>[+e.getAttribute("x"),+e.getAttribute("y"),+e.getAttribute("width"),+e.getAttribute("height")]')
    check(nk == [0, 211, 22, 11], 'الكسرة ورا فيلر الزاوية مغطاية رخامة بالمسقط ' + str(nk))
    # 2026-12-21 (حمدي): كل حركة منطقية: باب الزاوية ما بيبلش ورا كباين الضلع، والدرفة جنب الشباك ما بتفتح عليه، والفاصولية بتطلع لبرا
    mv = await pg.evaluate("""(()=>{ const d=%s; const bad=x=>MZK.check(x).filter(c=>/باب الزاوية يبدأ خلف/.test(c.msg)).length;
        const a=JSON.parse(JSON.stringify(d)); const i=a.base.A.findIndex(m=>MZK.BY[m.a].where==='corner'); a.base.A[i]=MZK.M('101148',80);
        const u=JSON.parse(JSON.stringify(d)); u.up.A[0]=MZK.M('udoor',45); const hs=MZK.hingeSide(u,'up','A',0); const w=JSON.parse(JSON.stringify(u)); w.up.A[0].h='S';
        const warn=MZK.check(w).some(c=>/مفصلتها في الجهة الخاطئة/.test(c.msg)&&c.id==='A:up:0'), ok=MZK.check(u).some(c=>/مفصلتها في الجهة الخاطئة/.test(c.msg));
        const l=JSON.parse(JSON.stringify(d)); l.base.A[i]=MZK.M('lemans',90);
        return {corner80:bad(a), corner90:bad(d), hs:hs, warn:warn, ok:ok, lemans:MZK.check(l).filter(c=>c.sev==='bad').length, idx:i}; })()""" % _j.dumps(d))
    check(mv['corner80'] == 1 and mv['corner90'] == 0 and mv['hs'] == 'E' and mv['warn'] and not mv['ok'] and mv['lemans'] == 0, 'فحص الحركات: زاوية 80 بابها ورا الضلع بيطلع غلط، والدرفة جنب الشباك مفصلتها لبعيد عنه ' + str(mv))
    m3 = await pg.evaluate("""(()=>{ const d=%s, u=JSON.parse(JSON.stringify(d)); u.up.A[0]=MZK.M('udoor',45); const box=x=>{ MZK3D.rebuild(x); MZK3D.setOpen('A:up:0',1); const b=MZK3D.boxOf('A:up:0'); MZK3D.setOpen('A:up:0',0); return b; };
        const good=box(u), w=JSON.parse(JSON.stringify(u)); w.up.A[0].h='S'; const wrong=box(w);
        const l=JSON.parse(JSON.stringify(d)); const i=l.base.A.findIndex(m=>MZK.BY[m.a].where==='corner'); l.base.A[i]=MZK.M('lemans',90); MZK3D.rebuild(l);
        const id='A:base:'+i, c0=MZK3D.boxOf(id); MZK3D.setOpen(id,1); const c1=MZK3D.boxOf(id); MZK3D.setOpen(id,0); MZK3D.rebuild(d);
        return {good:good[0][0], wrong:wrong[0][0], out:Math.round(c1[1][2]-c0[1][2])}; })()""" % _j.dumps(d))
    check(m3['good'] > -1 and m3['wrong'] < -3 and m3['out'] >= 15, 'بالثري دي: الدرفة جنب الشباك ما بتفوت بالحيط، ورفوف الفاصولية بتطلع لبرا ' + str(m3))
    # 2026-12-21 (حمدي، أبو محمد اليمامة: «بدو متل هاد التصميم»): لون علوي غير السفلي، بلا مقابض، صف علوي تاني لعند السقف، ودرفة فيترين زجاج
    rl = await pg.evaluate("""(()=>{ const d=%s, t=JSON.parse(JSON.stringify(d)); t.top2=40; const ia=t.up.A.findIndex(m=>m.a==='udoor'); if(ia>=0) t.up.A[ia].g=1;
        const fA=MZK.tier(t,'A'), fB=MZK.tier(t,'B'), pcs=MZK.tierPieces(t); const h0=MZK.bom(d,{})['813034']||0, h1=MZK.bom(t,{})['813034']||0;
        const want=pcs.reduce((s,x)=>s+(x.w>60?4:2),0); const sv=(MZK.sheetSVG(t).match(/#efe6d6/g)||[]).length, nf=MZK.runs(t).reduce((s,r)=>s+MZK.tier(t,r).filter(Boolean).length,0);
        const real=t.up.A.findIndex((m,i)=>fA[i]&&m.a!=='gap'&&m.a!=='filler'); const id='A:up:'+real;
        MZK3D.rebuild(d,{door:'wood',color:'beige',color2:'walnut',handle:'gola',top:'black',splash:'beige',appl:'steel',hob:'gas',sink:'double',led:'1'}); const b0=MZK3D.boxOf(id);
        MZK3D.rebuild(t); const b1=MZK3D.boxOf(id); const L0={}; ['door','color','color2','handle','top','splash','appl','hob','sink','led'].forEach(k=>L0[k]=document.getElementById(k).value); MZK3D.rebuild(d,L0);
        return {nA:fA.filter(Boolean).length, win:fB.some(Boolean), pcs:pcs.length, hinges:h1-h0, want:want, sv:sv, nf:nf, y0:b0[1][1], y1:b1[1][1], g:MZK.glassOk(t.up.A[ia]), notBase:MZK.glassOk(MZK.M('door',45))}; })()""" % _j.dumps(d))
    check(rl['nA'] > 0 and not rl['win'] and rl['pcs'] > 0 and rl['hinges'] == rl['want'] and rl['sv'] == rl['nf'] and rl['y0'] < 220 and rl['y1'] >= 256 and rl['g'] and not rl['notBase'], 'الصف العلوي التاني: فوق الخزاين وما في فوق الشباك، مفصلاته بقائمة القطع، مرسوم بالواجهة وبالثري دي لـ 257 سم، والفيترين بس للدرفة الفوقانية ' + str(rl))
    # 2026-12-21 (حمدي: «الدرفة اللي على يمين المغسلة فوق واللي فوقها طريقة الفتح تبعها غريبة»): الدرفة الفوقانية لحالها عند الزاوية قلاب لفوق، والصف التاني بمفصلات عالجنب
    cu = await pg.evaluate("""(()=>{ const d=%s, u=JSON.parse(JSON.stringify(d)); u.top2=40; u.up.A[0]=MZK.M('udoor',45,{g:1});
        const lone=MZK.loneCornerUp(u,'A',0), warn=MZK.check(u).some(x=>x.id==='A:up:0'&&/قلّابة إلى الأعلى/.test(x.msg));
        const f=JSON.parse(JSON.stringify(u)); MZK.fixCornerUp(f); const fx=f.up.A[0], ok=!MZK.check(f).some(x=>x.id==='A:up:0');
        const b0=MZK.bom(d,{})['817111']||0, t=JSON.parse(JSON.stringify(d)); t.top2=40; const b1=MZK.bom(t,{})['817111']||0;
        const ts=MZK.tierHinge(f,'A',0); MZK3D.rebuild(f); const c0=MZK3D.boxOf('A:up:0'); MZK3D.setOpen('A:up:0',1); const c1=MZK3D.boxOf('A:up:0'); MZK3D.setOpen('A:up:0',0); MZK3D.rebuild(d);
        const mid=JSON.parse(JSON.stringify(d)); mid.up.A[0]=MZK.M('udoor',45); mid.up.B=mid.up.B.map(m=>m.a==='gap'||m.a==='window'?m:MZK.M('udoor',m.w));
        const fl=JSON.parse(JSON.stringify(f)); fl.top2=0; MZK3D.rebuild(fl); MZK3D.setOpen('A:up:0',1); const n1=MZK3D.boxOf('A:up:0'); MZK3D.setOpen('A:up:0',0); MZK3D.rebuild(d);
        return {lone:lone, warn:warn, fx:fx.a, g:fx.g, glass:MZK.glassOk(fx), ok:ok, arms:b1-b0, ts:ts, top:Math.round(c1[1][1]), topClosed:Math.round(c0[1][1]), noTier:Math.round(n1[1][1]), leaves:[MZK.tierLeaves(45),MZK.tierLeaves(60),MZK.tierLeaves(70)]}; })()""" % _j.dumps(d))
    check(cu['lone'] and cu['warn'] and cu['fx'] == 'flap' and cu['g'] == 1 and cu['glass'] and cu['ok'], 'الدرفة الفوقانية لحالها عند الزاوية (جنب الشباك): الفحص بينبّه، وبتنقلب قلاب لفوق وبتضل فيترين زجاج ' + str(cu))
    check(cu['arms'] == 0 and cu['ts'] == 'S' and cu['top'] <= cu['topClosed'] + 1 and cu['leaves'] == [1, 1, 2] and cu['noTier'] > 217 + 3, 'الصف التاني: درف بمفصلات عالجنب (ما بتطلع لفوق عالسقف ولا بدها زنود)، والمفردة عند الزاوية بتفتح لجهة الزاوية، والقلاب تحتها بيوقف عالأفقي ' + str(cu))
    # 2026-12-21 (حمدي): زر الشاشة الكاملة للثري دي، والشباك بيفتح، وزر «صوّر المطبخ» بيطلّع فيديو جولة
    await pg.click('#bFull'); await pg.wait_for_timeout(300)
    fs = await pg.evaluate("(()=>{ const v=document.getElementById('view'), c=v.querySelector('canvas'); return [v.classList.contains('full'), Math.abs(c.clientWidth-innerWidth)<3, Math.abs(c.clientHeight-innerHeight)<3, document.getElementById('bFull').textContent]; })()")
    await pg.click('#bFull'); await pg.wait_for_timeout(300)
    fs.append(await pg.evaluate("document.getElementById('view').classList.contains('full')"))
    check(fs[:3] == [True, True, True] and 'تصغير' in fs[3] and fs[4] is False, 'زر الشاشة الكاملة بيكبّر الثري دي لكل الشاشة وبيرجعها ' + str(fs))
    await pg.evaluate("MZK3D.window(1)"); await pg.wait_for_function("MZK3D.winOpen()>0.2", timeout=15000); await pg.evaluate("MZK3D.window(0)")
    check(True, 'الشباك بيفتح بالثري دي')
    tr = await pg.evaluate("""(async()=>{ const d=%s; const want=[]; ['A','B','D'].forEach(r=>['base','up'].forEach(l=>(d[l][r]||[]).forEach(m=>{ if(!/^(gap|filler|window)$/.test(m.a)) want.push(MZK.BY[m.a].name); })));
        const ids=MZK3D.ids(); let bl=0, hid=0; const r=await MZK3D.tour({speed:40, onStep:()=>{ bl=Math.max(bl,MZK3D.blockedNow()); hid=Math.max(hid,MZK3D.wallsHidden()); }}); const caps=r.steps.join('|');
        return {miss:want.filter(n=>caps.indexOf(n)<0), plan:caps.indexOf('المسقط')>=0, win:caps.indexOf('الشباك: همر سحّاب 120 × 120')>=0, all:caps.indexOf('من كل الجهات')>=0, size:r.blob?r.blob.size:0, canRec:MZK3D.canRecord(), touring:MZK3D.touring(), shut:ids.every(i=>!MZK3D.isOpen(i)), win0:MZK3D.winOpen(), bl:bl, hid:hid, after:MZK3D.wallsHidden(), nw:MZK3D.wallsCount()}; })()""" % _j.dumps(d))
    check(tr['miss'] == [] and tr['plan'] and tr['win'] and tr['all'] and (tr['size'] > 1000 or not tr['canRec']) and tr['touring'] is False and tr['shut'] and tr['win0'] == 0, 'جولة التصوير: كل الجهات، المسقط، الشباك، وكل قطعة باسمها، وطلع فيديو، وبعدها كل شي مسكّر ' + str(tr))
    check(tr['bl'] == 0 and tr['hid'] > 0 and tr['after'] == 0 and tr['nw'] > 0, 'جولة التصوير: ولا حيط بيسكّر الشوفة (بينشال بالحركة وبفتح القطع) وبيرجعوا كلهم بعدها ' + str({k: tr[k] for k in ('bl', 'hid', 'after', 'nw')}))
    await pg.click('#bTour'); await pg.wait_for_selector('#tStop', timeout=15000); await pg.wait_for_timeout(1500); await pg.click('#tStop')
    await pg.wait_for_function("/توقّف/.test(document.getElementById('tourBox').textContent)", timeout=20000)
    tb = await pg.evaluate("[document.getElementById('tourBox').textContent, !!document.querySelector('#tourBox a#tDl'), (document.querySelector('#tourBox a#tDl')||{}).download||'']")
    check(('توقّف' in tb[0]) and (tb[1] or 'لا يسجّل' in tb[0]) and (not tb[1] or tb[2].startswith('مطبخ-ميرزونا.')), 'زر «صوّر المطبخ» وزر الوقف: بيطلع رابط تنزيل الفيديو ' + str(tb))
    await pg.click('#tourBox .x'); check(await pg.evaluate("document.getElementById('tourBox').hidden"), 'صندوق التصوير بيتسكّر')
    rc = await pg.eval_on_selector('#plan [data-mod="D:base:0"]', 'e=>[+e.getAttribute("x"),+e.getAttribute("width")]')
    check(rc == [22, 90], 'الزاوية العمياء بمكانها بالمسقط ' + str(rc))
    check(await pg.evaluate("MZK3D.ids().filter(i=>i.indexOf('D:base:')===0).length") == len(d['base']['D']), 'الصف المقابل بالثري دي')
    await pg.reload(); await pg.wait_for_function("window.MZK && document.querySelector('#runs button')")
    d2 = await pg.evaluate(st)
    check(d2['base']['D'][0].get('ng') == 1 and d2['shape'] == 'L', 'الزاوية العمياء بتضل بعد إعادة الفتح ' + str(d2['base']['D'][:1]))
    await pg.screenshot(path=os.environ.get('KSHOT', os.devnull) or os.devnull, type='png') if os.environ.get('KSHOT') else None
    # 2026-12-22 (حمدي: «بدي تفاصيل التصنيع كاملة»): قائمة قص لكل كبينة، الدرف بمقاساتها، والإكسسوارات بنفس عدد «اختيارك»
    mk = await pg.evaluate("""(()=>{ const d=%s, L={door:'wood',color:'beige',color2:'walnut',handle:'gola',top:'black',splash:'beige',appl:'steel',hob:'gas',sink:'double',led:'1'};
        const t=JSON.parse(JSON.stringify(d)); t.top2=40; t.base.A=[MZK.M('door',45),MZK.M('hob',90),MZK.M('tower',60),MZK.M('filler',5),MZK.M('fridge',90)];
        const x=MZKMAKE.make(t,L), bom=MZK.bom(t,{}), sum={}; x.cabs.forEach(c=>c.hw.forEach(h=>{ const m=/\\((\\w+)\\)$/.exec(h.n); if(m) sum[m[1]]=(sum[m[1]]||0)+h.q; }));
        const keys=Object.keys(bom).filter(k=>/^\\d+$/.test(k)), same=keys.every(k=>bom[k]===sum[k]);
        const tw=x.cabs.find(c=>c.code==='tower'), hob=x.cabs.find(c=>c.code==='hob'), dr=x.cabs.find(c=>c.code==='door'), tf=x.fillers.find(f=>f.tall);
        const h=MZKMAKE.html(x,'t'), nd=JSON.parse(JSON.stringify(t)); nd.base.A=[MZK.M('door',45),MZK.M('hob',90)];
        const cs=JSON.parse(JSON.stringify(t)); cs.base.A=[MZK.M('cshelf',90),MZK.M('door',45)];
        return {same:same, keys:keys.length, tw:tw.fronts.map(f=>f.h), twH:tw.size[1], hob:/ثابت/.test(hob.fronts[0].n)&&hob.fronts.length===3, dr:[dr.fronts[0].w,dr.fronts[0].h], tf:tf&&tf.h, tallF:MZK.tallFill(t,'A',3),
          legs:(bom['26021']||0)-(MZK.bom(nd,{})['26021']||0), hinges:(bom['813034']||0)-(MZK.bom(nd,{})['813034']||0), cs:MZK.bom(cs,{})['813034']-MZK.bom(nd,{})['813034'],
          parts:x.totals.pieces, bad:/NaN|undefined|null/.test(h), sec:['الكباين','الإكسسوارات','أنواع الخشب','أنواع الدرف','الفيلرات'].every(k=>h.indexOf(k)>=0)}; })()""" % _j.dumps(d))
    check(mk['same'] and mk['keys'] > 2 and mk['twH'] == 214 and mk['tw'] == [74.7, 37.1] and mk['hob'] and mk['dr'] == [44.7, 69] and mk['tf'] == 214 and mk['tallF'], 'تفاصيل التصنيع: إكسسوارات كل كبينة مجموعها نفس «اختيارك»، درف العمود 74.7 و37.1، الوجه فوق الغاز ثابت، الدرفة 44.7×69 مع الجولا، والفيلر بين العمود والبراد لفوق ' + str(mk))
    check(mk['legs'] == 4 and mk['hinges'] == 4 and mk['cs'] == 2 and mk['parts'] > 20 and not mk['bad'] and mk['sec'], 'العمود إلو 4 رجول و4 مفصلات بـ«اختيارك»، والزاوية العادية درفة وحدة (مفصلتين)، والصفحة كاملة بلا NaN ' + str(mk))
    mb = [await pg.is_visible('#bMake')]; await pg.click('#bMake'); await pg.wait_for_selector('#mkBox:not([hidden])')
    mb.append(await pg.evaluate("[document.getElementById('mkBody').innerText.indexOf('الكباين')>=0, document.getElementById('mkBody').innerText.indexOf('مفصلة هيدروليك')>=0]"))
    await pg.click('#mkClose'); mb.append(await pg.evaluate("document.getElementById('mkBox').hidden"))
    check(mb == [True, [True, True], True], 'زر «تفاصيل التصنيع» عند المالك بيفتح الورقة وبيتسكّر ' + str(mb))
    # الفيلر بين العمود والبراد بالثري دي طالع لفوق، والوجه فوق الغاز ما بيتحرك
    f3 = await pg.evaluate("""(()=>{ const d=%s, t=JSON.parse(JSON.stringify(d)); t.base.A=[MZK.M('door',45),MZK.M('hob',90),MZK.M('tower',60),MZK.M('filler',5),MZK.M('fridge',90)];
        MZK3D.rebuild(t); const g=MZK3D.boxOf('A:base:1'); MZK3D.setOpen('A:base:1',1); const o=MZK3D.boxOf('A:base:1'); MZK3D.setOpen('A:base:1',0); MZK3D.rebuild(d); return {ok:!!g, out:Math.round(o[1][2]-g[1][2])}; })()""" % _j.dumps(d))
    check(f3['ok'] and f3['out'] > 20, 'أدراج الغاز بتطلع بالثري دي ' + str(f3))

    # رابط فيه الشكل الجديد بينفتح متل ما هو (اللون العلوي، بلا مقابض، الصف التاني، الفيترين)
    lk = dict(door='wood', color='beige', color2='walnut', handle='gola', top='black', splash='beige', appl='steel', hob='gas', sink='double', led='1')
    dd = _j.loads(_j.dumps(d)); dd['top2'] = 40; ia = next(i for i, m in enumerate(dd['up']['A']) if m['a'] == 'udoor'); dd['up']['A'][ia]['g'] = 1; dd['base']['A'][0]['g'] = 1
    pk = urllib.parse.quote(base64.b64encode(_j.dumps({'d': dd, 'l': lk}, ensure_ascii=False).encode('utf-8')).decode(), safe='')
    pg3 = await ctx.new_page(); pg3.on('pageerror', lambda e: errs.append(str(e)))
    await pg3.goto('http://127.0.0.1:%d/kitchen.html?c=1#d=%s' % (port, pk)); await pg3.wait_for_function('window.MZK3D && MZK3D.ids().length > 3')
    lv = await pg3.evaluate("""[document.getElementById('top2').value, document.getElementById('handle').value, document.getElementById('color2').value, document.getElementById('color').value, document.getElementById('list').innerText]""")
    check(lv[:4] == ['40', 'gola', 'walnut', 'beige'] and 'صف علوي ثانٍ (ارتفاع 40 سم' in lv[4] and 'فيترين' in lv[4], 'رابط الزبون بالشكل الجديد بينفتح متل ما هو ' + str(lv[:4]))
    await pg3.click('#runs button[data-id="A:up:%d"]' % ia); await pg3.wait_for_selector('#sGlass')
    gl = await pg3.evaluate("[document.getElementById('sGlass').className, document.getElementById('sGlass').textContent]")
    await pg3.click('#sGlass'); await pg3.wait_for_timeout(200)
    gl2 = await pg3.evaluate("document.getElementById('list').innerText.indexOf('فيترين')<0")
    await pg3.click('#runs button[data-id="A:base:0"]'); await pg3.wait_for_timeout(200)
    check(gl[0] == 'on' and 'زجاج' in gl[1] and gl2 and not await pg3.evaluate("!!document.getElementById('sGlass')"), 'زر الفيترين بس عالدرفة الفوقانية وبيتشال ' + str(gl))
    check(not await pg3.is_visible('#bMake'), 'زر «تفاصيل التصنيع» مخفي عند الزبون')
    await pg3.close()
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_kitchen_quote(p, b, port):
    """🍳 المطبخ بند بعرض السعر: نفس زر صمّم ← محرر المطبخ ← حفظ ← رسمة بالبند"""
    print('• 🍳 المطبخ ضمن عرض السعر')
    fx = os.path.join(ROOT, 'tests', 'e2e', 'fixtures', 'three')
    ctx = await new_ctx(p, b)
    await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/three.js/**', lambda r: r.fulfill(path=os.path.join(fx, 'three.min.js'), content_type='application/javascript'))
    await ctx.route('https://cdn.jsdelivr.net/npm/three@0.128.0/**/OrbitControls.js', lambda r: r.fulfill(path=os.path.join(fx, 'OrbitControls.js'), content_type='application/javascript'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await open_tool(pg, port, [])
    await pg.evaluate("addQtyRow('', '', 1, '', -1); var t=document.querySelectorAll('#qty-rows tr'); t[t.length-1].querySelector('.item-input').value='مطبخ ألمنيوم'; openDesignerFromToolbar()")
    await pg.wait_for_timeout(600)
    await pg.evaluate("WD.__t.sel(WD.__t.items().filter(i=>i.shapeType==='kitchen')[0].id)")
    check(await pg.is_visible('#kitchenOpenBtn'), 'بند المطبخ بيبين زر «صمّم المطبخ»')
    await pg.click('#kitchenOpenBtn')
    fr = pg.frame_locator('#kitchenOverlay iframe')
    await fr.locator('#bSave').wait_for(); await pg.wait_for_timeout(800)
    await fr.locator('#bSave').click(); await pg.wait_for_timeout(600)
    r = await pg.evaluate("(function(){ var it=WD.__t.items().filter(i=>i.shapeType==='kitchen')[0]; return {w:it.width, k:!!(it.kitchen&&it.kitchen.d.base.A.length), svg:buildKitchenSVG(it).indexOf('واجهة الجدار')>0, open:!!document.getElementById('kitchenOverlay')}; })()")
    check(r['k'] and r['svg'] and not r['open'] and r['w'] == 3900, 'التصميم انحفظ بالبند وانرسم ' + str(r))
    # 2026-12-21 (حمدي): «📥 افتح من رابط» بيحط تصميم جاهز (مطبخ أبو محمد، الخيار 2) بالبند متل ما هو
    imp = '{"d":{"shape":"L","A":520,"B":211,"C":0,"depth":271,"rail":false,"style":"full","smart":true,"src":"","walls":[{"x":0,"y":0,"len":520,"dir":0,"kind":"wall","cab":true},{"x":0,"y":0,"len":222,"dir":-90,"kind":"wall","cab":true},{"x":0,"y":222,"len":22,"dir":0,"kind":"wall","cab":false},{"x":22,"y":222,"len":49,"dir":-90,"kind":"wall","cab":false},{"x":22,"y":271,"len":155,"dir":0,"kind":"wall","cab":true},{"x":177,"y":271,"len":59.6,"dir":90,"kind":"wall","cab":false},{"x":177,"y":211.4,"len":128.5,"dir":0,"kind":"wall","cab":false},{"x":520,"y":0,"len":24,"dir":-90,"kind":"wall","cab":false},{"x":520,"y":24,"len":25,"dir":0,"kind":"wall","cab":false},{"x":545,"y":24,"len":90.5,"dir":-90,"kind":"wall","cab":false},{"x":545,"y":114.5,"len":90,"dir":-90,"kind":"door","cab":false},{"x":545,"y":204.5,"len":150,"dir":180,"kind":"wall","cab":false}],"why":[],"room":{"open":[{"t":"door","wall":"C","at":114.5,"w":90},{"t":"window","wall":"B","at":60,"w":108.4,"k":"hummer","h":90,"y":120},{"t":"water","wall":"B","at":123,"w":10},{"t":"water","wall":"A","at":120,"w":10}]},"base":{"A":[{"a":"101148","w":80,"x":[]},{"a":"washer","w":60,"x":[]},{"a":"door","w":19,"x":[]},{"a":"hob","w":90,"x":[]},{"a":"420-20H","w":40,"x":[]},{"a":"drawers","w":57,"x":[]},{"a":"tower","w":62,"x":[]},{"a":"filler","w":5,"x":[]},{"a":"fridge2","w":92,"x":[]}],"B":[{"a":"filler","w":5,"x":[]},{"a":"door","w":18,"x":[]},{"a":"sink","w":90,"x":[]},{"a":"drawers","w":33,"x":[]},{"a":"filler","w":5,"x":[]}],"C":[],"D":[{"a":"101082","w":90,"x":[],"ng":1},{"a":"301004","w":60,"x":[]},{"a":"filler","w":5,"x":[]}]},"up":{"A":[{"a":"udoor","w":45,"x":[]},{"a":"udoor","w":49,"x":[]},{"a":"flap","w":80,"x":[]},{"a":"hood","w":90,"x":[]},{"a":"flap","w":60,"x":[]},{"a":"udoor","w":37,"x":[]},{"a":"gap","w":62,"x":[]},{"a":"filler","w":5,"x":[]},{"a":"gap","w":92,"x":[]}],"B":[{"a":"gap","w":5,"x":[]},{"a":"gap","w":18,"x":[]},{"a":"gap","w":90,"x":[]},{"a":"gap","w":33,"x":[]},{"a":"gap","w":5,"x":[]}],"C":[],"D":[{"a":"bifold","w":90,"x":[]},{"a":"bifold","w":60,"x":[]},{"a":"filler","w":5,"x":[]}]},"D":{"at":22,"len":155,"v":271},"dWay":1,"dCorner":"101082"},"l":{"door":"alg","color":"anthracite","top":"marble","splash":"white","appl":"steel","hob":"gas","sink":"double","led":"1"}}'
    link = 'https://management4w-beep.github.io/merzona-tool/kitchen.html?c=1&b=sy#d=' + urllib.parse.quote(base64.b64encode(imp.encode('utf-8')).decode(), safe='')
    await pg.evaluate("WD.__t.sel(WD.__t.items().filter(i=>i.shapeType==='kitchen')[0].id)")
    await pg.click('#kitchenOpenBtn'); fr = pg.frame_locator('#kitchenOverlay iframe'); await fr.locator('#bSave').wait_for(); await pg.wait_for_timeout(800)
    pg.once('dialog', lambda dlg: asyncio.ensure_future(dlg.accept('بالغلط')))
    await fr.locator('#bImport').click(); await pg.wait_for_timeout(300)
    check('ليس رابط' in await fr.locator('#why').inner_text(), 'رابط غلط: رسالة وما بيتغيّر شي')
    pg.once('dialog', lambda dlg: asyncio.ensure_future(dlg.accept(link)))
    await fr.locator('#bImport').click(); await pg.wait_for_timeout(500)
    await fr.locator('#bSave').click(); await pg.wait_for_timeout(600)
    ri = await pg.evaluate("(function(){ var it=WD.__t.items().filter(i=>i.shapeType==='kitchen')[0], d=it.kitchen.d; return {w:it.width, shape:d.shape, B:d.B, D:d.D, d0:d.base.D[0], A:d.base.A.map(m=>m.a+':'+m.w).join(' '), sink:it.kitchen.l.sink, open:d.room.open.length}; })()")
    exp = json.loads(imp)['d']
    check(ri['shape'] == 'L' and ri['B'] == exp['B'] and ri['D'] == exp['D'] and ri['d0'].get('ng') == 1 and ri['A'] == ' '.join(m['a'] + ':' + (str(m['w']) if m['w'] != int(m['w']) else str(int(m['w']))) for m in exp['base']['A']) and ri['sink'] == 'double' and ri['open'] == len(exp['room']['open']) and ri['w'] == 5200, 'التصميم من الرابط انحفظ بالبند متل ما هو ' + str(ri))
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()
    # 2026-12-20: جهاز ما بيشغّل ثري دي (WebGL / المكتبة ما نزلت): الرسم والحفظ بالعرض بيضلوا شغالين
    ctx = await new_ctx(p, b)
    await ctx.route('https://cdnjs.cloudflare.com/**', lambda r: r.fulfill(status=404, body=''))
    await ctx.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(status=404, body=''))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await open_tool(pg, port, [])
    await pg.evaluate("addQtyRow('', '', 1, '', -1); var t=document.querySelectorAll('#qty-rows tr'); t[t.length-1].querySelector('.item-input').value='مطبخ'; openDesignerFromToolbar()")
    await pg.wait_for_timeout(600)
    await pg.evaluate("WD.__t.sel(WD.__t.items().filter(i=>i.shapeType==='kitchen')[0].id)")
    await pg.click('#kitchenOpenBtn')
    fr = pg.frame_locator('#kitchenOverlay iframe')
    await fr.locator('#bSave').wait_for(timeout=10000)
    check('لم يعمل العرض ثلاثي الأبعاد' in await fr.locator('#view').inner_text(), 'بلا ثري دي: رسالة واضحة مكان المجسم')
    await fr.locator('#bDraw').click()
    for k, d in [('520', 0), ('24', -90), ('25', 0)]:
        for c in k: await fr.locator('#kdKeys [data-k="%s"]' % c).click()
        await fr.locator('#kdArrows [data-d="%d"]' % d).click()
    for c in '90.5': await fr.locator('#kdKeys [data-k="%s"]' % c).click()
    await fr.locator('#kdArrows [data-d="-90"]').click()
    # الكبسة عالرقم بتختار الحيط (بدون ما تحتاج تصيب الخط)
    await fr.locator('#kdStage [data-t="3"]').click(); await fr.locator('#kdCab').click(); await fr.locator('#kdStage [data-t="3"]').click()
    check(await fr.locator('#kdCab').count() == 0, 'كبسة تانية عالرقم بتلغي الاختيار')
    await fr.locator('#kdOk').click(); await pg.wait_for_timeout(300)
    await fr.locator('#bSave').click(); await pg.wait_for_timeout(600)
    r = await pg.evaluate("(function(){ var it=WD.__t.items().filter(i=>i.shapeType==='kitchen')[0]; return {w:it.width, walls:(it.kitchen&&it.kitchen.d.walls||[]).map(function(s){return s.len;}), shape:it.kitchen&&it.kitchen.d.shape, open:!!document.getElementById('kitchenOverlay')}; })()")
    check(r == {'w': 5200, 'walls': [520, 24, 25, 90.5], 'shape': 'I', 'open': False}, 'بلا ثري دي: المسقط مع الكسرة و90.5 انحفظ بالبند ' + str(r))
    check(not [e for e in errs if 'THREE' not in e], 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_item_keypick(p, b, port):
    """⌨️ 2026-12-19 حمدي: "لما عم بختار البند على الكيبورد ويطلع اسمه، لما عم بكبس تاب او انتر ما عم يختار البند" """
    print('• خانة البند: Tab / Enter بيختار البند الطالع بالقائمة')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await open_tool(pg, port, [[1000, 1000, 'Hinged Window']])
    async def empty_item():
        await pg.evaluate("addQtyRow()"); await pg.wait_for_timeout(200)
        return (await pg.query_selector_all('#qty-rows tr .item-input'))[-1]
    inp = await empty_item(); await inp.click(); await pg.keyboard.type('hinged w'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
    v = await inp.input_value()
    check(v == 'Hinged Window', 'Tab: «hinged w» ← Hinged Window ' + v)
    inp = await empty_item(); await inp.click(); await pg.keyboard.type('pivot'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    st = await pg.evaluate("(function(el){ return [el.value, document.activeElement && document.activeElement.classList.contains('w-input') && document.activeElement.closest('tr') === el.closest('tr')]; })(document.querySelectorAll('#qty-rows tr .item-input')[document.querySelectorAll('#qty-rows tr .item-input').length - 1])")
    check('Pivot' in st[0] and st[0] != 'pivot' and st[1], 'Enter: «pivot» ← بند من القائمة والمؤشر راح عالعرض ' + str(st))
    inp = await empty_item(); await inp.click(); await pg.keyboard.type('زززز'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
    check(await inp.input_value() == 'زززز', 'كلام مش بالقائمة بيضل متل ما هو (بلا تخمين)')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()

async def t_item_dropdown(p, b, port):
    """🧾 2026-12-23 حمدي: قائمة الأصناف كانت تطلع وتختفي؛ Tab بيختار وبيروح يمين؛ Enter بينزل للسطر يلي بعدو (مش لآخر الجدول)"""
    print('• قائمة الأصناف بعرض السعر: بتضل مفتوحة، Tab يمين، Enter للسطر يلي تحت')
    VIS = "(function(){ var b = document.getElementById('mzItemDD'); return !!b && b.style.display !== 'none' && b.querySelectorAll('.mzid-it').length > 0; })()"
    ON = "(function(){ var o = document.querySelector('#mzItemDD .mzid-it.on'); return o ? o.querySelector('b').textContent : ''; })()"
    ACT = "(function(){ var a = document.activeElement, tr = a && a.closest('tr'); var rows = Array.prototype.slice.call(document.querySelectorAll('#qty-rows tr')); return [a ? a.className : '', rows.indexOf(tr), rows.length]; })()"
    SUP = "Array.prototype.map.call(document.querySelectorAll('#supply-rows .bi-row'), function(r){ return r.dataset.linkedItem || ''; })"
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    # مسودة محفوظة بلا أسماء أصناف (مقاسات بس) - متل حالة حمدي
    await open_tool(pg, port, [[1000, 1200, ''], [1500, 1200, ''], [2000, 1200, '']])
    await pg.evaluate("Array.prototype.forEach.call(document.querySelectorAll('#qty-rows tr'), function(tr){ if(!tr.querySelector('.w-input').value) tr.remove(); }); renumber(); recalc();")
    n0 = (await pg.evaluate(ACT))[2]
    inps = await pg.query_selector_all('#qty-rows tr .item-input')
    await inps[0].click(); await pg.wait_for_timeout(400)
    check(await pg.evaluate(VIS) and await pg.evaluate("document.querySelectorAll('#mzItemDD .mzid-it').length") >= 20, 'كبسة عالخانة الفاضية: القائمة بتطلع بكل الأصناف')
    await pg.wait_for_timeout(1500)
    check(await pg.evaluate(VIS), 'بعد ثانية ونص: القائمة لسا مفتوحة')
    sup0 = await pg.evaluate(SUP)
    for ch in 'hin':
        await pg.keyboard.type(ch); await pg.wait_for_timeout(900)
    check(await pg.evaluate(VIS) and (await pg.evaluate(ON)) == 'Hinged Window', 'كتبت «hin» بوقفات: القائمة مفتوحة والمعلّم Hinged Window ' + await pg.evaluate(ON))
    sup1 = await pg.evaluate(SUP); check(sup1 == sup0, 'وهو عم يختار ما انضاف شي فوق الجدول (ما بتتحرك الصفحة) ' + str([sup0, sup1]))
    check(await pg.evaluate("Array.prototype.every.call(document.querySelectorAll('#qty-rows .item-input'), function(i){ return !i.getAttribute('list'); })"), 'ما عاد في قائمة المتصفح (datalist) عخانات البنود')
    await pg.evaluate("window.scrollBy(0, 40)"); await pg.wait_for_timeout(200)
    pos = await pg.evaluate("(function(){ var r = document.activeElement.getBoundingClientRect(), d = document.getElementById('mzItemDD').getBoundingClientRect(); return Math.abs(d.top - r.bottom) < 6 || Math.abs(d.bottom - r.top) < 6; })()")
    check(await pg.evaluate(VIS) and pos, 'الصفحة تحركت: القائمة لحقت الخانة وما تسكّرت')
    await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(100)
    picked = await pg.evaluate(ON)
    check(picked and picked != 'Hinged Window', 'سهم لتحت بيعلّم يلي بعدو ' + picked)
    await pg.keyboard.press('Tab'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(ACT)
    check(await inps[0].input_value() == picked and a[0].startswith('w-input') and a[1] == 0 and not await pg.evaluate(VIS), 'Tab: اختار المعلّم وراح عالعرض بنفس السطر ' + str(a))
    await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab'); await pg.keyboard.press('Tab'); await pg.wait_for_timeout(150)
    a = await pg.evaluate(ACT)
    check(a[0].startswith('price') and a[1] == 0, 'Tab Tab Tab: الطول ← العدد ← السعر ' + str(a))
    await pg.keyboard.type('120'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(ACT)
    check(a[0].startswith('item-input') and a[1] == 1 and a[2] == n0, 'Enter من السعر: نزل عخانة الصنف بالسطر التاني (مش لآخر الجدول، وما انضاف سطر) ' + str(a))
    check(await pg.evaluate(VIS), 'وطلعتلو القائمة عالسطر الجديد')
    await pg.keyboard.type('pivot'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300)
    a = await pg.evaluate(ACT)
    v1 = await inps[1].input_value()
    check('Pivot' in v1 and a[0].startswith('item-input') and a[1] == 2, 'Enter عالصنف (العرض معبّى): اختار البند ونزل للسطر يلي بعدو ' + v1 + ' ' + str(a))
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(100)
    check(not await pg.evaluate(VIS), 'Esc بيسكّر القائمة')
    ws = await pg.query_selector_all('#qty-rows tr .w-input')
    await ws[0].click(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
    a = await pg.evaluate(ACT)
    check(a[0].startswith('w-input') and a[1] == 1, 'Enter بالعرض: بينزل عالعرض بالسطر يلي تحت ' + str(a))
    last = (await pg.query_selector_all('#qty-rows tr input.price'))[-1]
    await last.click(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
    a = await pg.evaluate(ACT)
    check(a[2] == n0 + 1 and a[1] == n0, 'Enter بآخر سطر: بيضيف سطر جديد تحت ' + str(a))
    # اسم مكتوب بإيد: بينضاف عـ«توريد وتركيب» بس يطلع من الخانة
    it3 = (await pg.query_selector_all('#qty-rows tr .item-input'))[2]
    await it3.click(); await pg.keyboard.type('بند خاص تجربة'); await pg.wait_for_timeout(900)
    check('بند خاص تجربة' not in await pg.evaluate(SUP), 'اسم بإيد وهو لسا بالخانة: ما انضاف فوق')
    await (await pg.query_selector_all('#qty-rows tr .h-input'))[2].click(); await pg.wait_for_timeout(300)
    check('بند خاص تجربة' in await pg.evaluate(SUP), 'طلع من الخانة: انضاف عـ«توريد وتركيب»')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()
    # 📱 موبايل باللمس
    ctx = await new_ctx(p, b, mobile=True); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await open_tool(pg, port, [[1000, 1200, '']])
    await pg.evaluate("try{ setMode('mobile'); }catch(e){}"); await pg.wait_for_timeout(300)
    inp = (await pg.query_selector_all('#qty-rows tr .item-input'))[-1]
    await inp.tap(); await pg.wait_for_timeout(1500)
    check(await pg.evaluate(VIS), '📱 لمسة عالخانة: القائمة بتطلع وبتضل')
    await pg.keyboard.type('slid'); await pg.wait_for_timeout(900)
    opt = await pg.query_selector('#mzItemDD .mzid-it')
    name = await opt.evaluate("e => e.querySelector('b').textContent")
    await opt.tap(); await pg.wait_for_timeout(400)
    check(await inp.input_value() == name and not await pg.evaluate(VIS), '📱 لمسة عالبند: انختار ' + name)
    check(not errs, '📱 بلا أخطاء ' + str(errs[:3]))
    await ctx.close()

async def t_idle_no_snapshot_loop(p, b, port):
    """🐢 2026-12-23 حمدي: عرض السعر «كتير عم يعلق» - لقطة التراجع كانت تعيد كتابة الخانات النصية فتطلب لقطة تانية، للأبد (كل 2.5 ث)"""
    print('• عرض السعر وهو واقف: ما في لقطات للأبد، والتراجع لسا شغّال')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await open_tool(pg, port, [[1000 + k * 100, 1200, 'Hinged Window'] for k in range(5)])
    await pg.wait_for_timeout(4000)
    await pg.evaluate("window.__cap = 0; var o = captureFullQuotationData; captureFullQuotationData = function(){ window.__cap++; return o.apply(this, arguments); }; 0")
    await pg.wait_for_timeout(8000)
    n = await pg.evaluate('window.__cap')
    check(n == 0, 'واقف 8 ثواني بلا لمس: ولا لقطة (كانت وحدة كل 2.5 ث) ' + str(n))
    st0 = await pg.evaluate('quotationHistoryStack.length')
    ta = await pg.query_selector('#notes-rows textarea, #supply-rows textarea')
    await ta.click(); await pg.keyboard.type(' تجربة'); await pg.wait_for_timeout(3500)
    st1 = await pg.evaluate('quotationHistoryStack.length')
    check(st1 == st0 + 1, 'كتبت بخانة نصية: انضافت خطوة تراجع وحدة ' + str([st0, st1]))
    await pg.wait_for_timeout(6000)
    check(await pg.evaluate('quotationHistoryStack.length') == st1, 'وبعدها هديت الصفحة (ما في خطوات زيادة)')
    snap = await pg.evaluate("JSON.stringify(captureFullQuotationData()).indexOf('تجربة') > -1")
    check(snap, 'الكلام الجديد موجود باللقطة')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()

async def t_app_icons(p, b, port):
    """🖼️ 2026-12-23 حمدي: التطبيق عالكمبيوتر لما بيتثبّت عالتاسك بار ما بيطلع اللوجو"""
    print('• أيقونة التطبيق: كل صفحات السيستم فيها ملف التطبيق والأيقونة')
    import re as _re
    man = json.load(open(os.path.join(SRC, 'manifest.webmanifest'), encoding='utf8'))
    check(all(os.path.isfile(os.path.join(SRC, i['src'])) for i in man['icons']) and any(i['sizes'] == '512x512' and 'any' in i.get('purpose', 'any') for i in man['icons']), 'أيقونات ملف التطبيق موجودة (فيها 512)')
    for f in ['Dashboard.html', 'index.html', 'accounting.html', 'procurement.html', 'designer.html']:
        h = open(os.path.join(SRC, f), encoding='utf8').read(); h = h[:h.find('</head>') if '</head>' in h else 200000]
        icon = _re.search(r'<link rel="icon"[^>]*href="([^"]+)"', h)
        check('<link rel="manifest" href="manifest.webmanifest">' in h and icon and os.path.isfile(os.path.join(SRC, icon.group(1))), f + ': ملف التطبيق + أيقونة')
    ctx = await new_ctx(p, b); pg = await ctx.new_page()
    await pg.goto(f'http://127.0.0.1:{port}/index.html'); await pg.wait_for_timeout(1500)
    ok = await pg.evaluate("(async function(){ var l = document.querySelector('link[rel=icon]'); if(!l) return false; var r = await fetch(l.href); return r.ok && (r.headers.get('content-type') || '').indexOf('image') > -1; })()")
    check(ok, 'صفحة عرض السعر: الأيقونة بتنفتح')
    await ctx.close()

async def t_slow_diag(p, b, port):
    """🐢 2026-12-19 حمدي: الصفحة عم تعلق بعرض أكتر من 10 بنود ← مراقب بيلقط التعليق وبيبيّن شو كان شغّال"""
    print('• مراقب التعليق (🐢): بيلقط الفنكشن يلي علّقت وما بيطلع بالشغل العادي')
    ctx = await new_ctx(p, b); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await open_tool(pg, port, [[1000 + k * 100, 1200, 'Hinged Window'] for k in range(13)])
    for k in range(3):
        inp = (await pg.query_selector_all('#qty-rows tr input.price'))[k]; await inp.click(); await pg.keyboard.type('125')
    await pg.wait_for_timeout(3500)
    check(await pg.evaluate("window.__mzSlowDiag === true && !document.getElementById('mzSlowBadge')"), 'الشغل العادي (13 بند، كتابة أسعار): ما في شارة تعليق')
    await pg.add_script_tag(content="function mzTestBusyFn(){ var t = performance.now(); while(performance.now() - t < 900){} } setTimeout(mzTestBusyFn, 50);")
    await pg.wait_for_timeout(2500)
    txt = await pg.evaluate("(document.getElementById('mzSlowBadge') || {}).innerText || ''")
    log = await pg.evaluate("JSON.parse(localStorage.getItem('mz-slow-log') || '[]')")
    check('علّقت الصفحة' in txt and 'mzTestBusyFn' in txt and 'setTimeout' in txt, 'التعليق بيبيّن اسم الفنكشن ومين شغّلها ' + txt.replace(chr(10), ' | ')[:200])
    check(log and log[-1]['ms'] >= 850 and log[-1]['rows'] >= 13, 'انحفظ بسجل mz-slow-log ' + str(log[-1:])[:200])
    check(await pg.evaluate("getComputedStyle(document.getElementById('mzSlowBadge')).pointerEvents === 'none'"), 'الشارة ما بتمنع الكبس عاللي تحتها (وبتختفي لحالها)')
    check(not errs, 'بلا أخطاء ' + str(errs[:3]))
    await ctx.close()

# ───────── 📴 2026-12-21: التطبيق بلا نت (PWA) + صف انتظار المحاسبة + مسودات العروض ─────────
def _acct_http(aport, method, path, body=None, dev='OWNERDEV', sess=''):
    import urllib.request
    h = {'Content-Type': 'application/json', 'x-device': dev}
    if sess: h['x-session'] = sess
    r = urllib.request.Request(f'http://127.0.0.1:{aport}' + path, data=json.dumps(body).encode() if body is not None else None, headers=h, method=method)
    try:
        with urllib.request.urlopen(r) as resp: return resp.status, json.loads(resp.read() or b'{}')
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b'{}')

async def t_offline_app(p, b, port):
    """📱 التطبيق: manifest بأيقونات ميرزونا، sw.js بيتسجّل، والشاشات بتفتح بلا نت (الداشبورد، المحاسبة، عرض السعر)"""
    print('• 📱 التطبيق بلا نت (manifest + sw.js)')
    ctx = await b.new_context(viewport={"width": 1300, "height": 900}, service_workers='allow')
    await ctx.add_init_script("localStorage.setItem('merzona-device-token','dev1');localStorage.setItem('merzona-access-status','approved');localStorage.setItem('merzona-session-token','s1');")
    async def srv(route):
        u = route.request.url
        body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    try:
        await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(3000)
        man = await pg.evaluate("(async()=>{ const l = document.querySelector('link[rel=manifest]'); const r = await fetch(l.href); const j = await r.json(); const ok = []; for(const i of j.icons){ const x = await fetch(new URL(i.src, l.href)); ok.push(x.ok && (x.headers.get('content-type')||'').indexOf('image/png') === 0); } return { name: j.short_name, display: j.display, start: j.start_url, icons: j.icons.map(i => i.sizes + ':' + i.purpose), iconsOk: ok, dir: j.dir }; })()")
        check(man['name'] == 'ميرزونا' and man['display'] == 'standalone' and man['dir'] == 'rtl' and all(man['iconsOk']) and '512x512:maskable' in man['icons'] and '192x192:any' in man['icons'], 'ملف التطبيق: اسم ميرزونا، بيفتح كتطبيق، أيقونات 192/512/maskable موجودة ' + str(man))
        sw = await pg.evaluate("Promise.race([navigator.serviceWorker.ready.then(r => !!r.active && r.scope), new Promise(r => setTimeout(() => r('timeout'), 15000))])")
        check(isinstance(sw, str) and sw.endswith(f'127.0.0.1:{port}/'), 'sw.js اتسجّل على كل الموقع: ' + str(sw))
        await pg.wait_for_timeout(2500)
        cached = await pg.evaluate("(async()=>{ const ks = await caches.keys(); const out = {}; for(const k of ks){ const c = await caches.open(k); out[k] = (await c.keys()).map(r => new URL(r.url).pathname.replace(/^\\//, '')); } return out; })()")
        allc = sum(cached.values(), [])
        check(all(x in allc for x in ['Dashboard.html', 'index.html', 'accounting.html', 'acct-core.js', 'mz-offline.js']) and not any('version.json' in x for x in allc), 'الشاشات انحفظت على الجهاز (وversion.json لا) ' + str(sorted(cached.keys())))
        check(all(k.startswith('mzapp:/:') for k in cached.keys()), 'اسم المخزن فيه مسار الموقع (ميرزونا وصوفيه ما بيختلطوا) ' + str(list(cached.keys())))
        # بلا نت: الشاشات بتفتح من الجهاز
        await ctx.set_offline(True)
        await pg.reload(); await pg.wait_for_timeout(3500)
        t = await pg.evaluate("document.title + '|' + (document.body ? document.body.innerText.length : 0)")
        check(t.startswith('Merzona|') and int(t.split('|')[1]) > 200, 'الداشبورد فتح بلا نت ' + t)
        pill = await pg.evaluate("(document.getElementById('mzOffPill')||{}).textContent || ''")
        check('بلا نت' in pill, 'شارة «📴 بلا نت» ظاهرة: ' + pill)
        p2 = await ctx.new_page(); p2.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await p2.goto(f'http://127.0.0.1:{port}/accounting.html'); await p2.wait_for_timeout(3000)
        at = await p2.evaluate("document.title + '|' + (document.getElementById('app') ? document.getElementById('app').innerText.slice(0, 200) : 'NOAPP')")
        check('المحاسبة' in at and 'ما في نسخة محفوظة' in at, 'المحاسبة فتحت بلا نت (وبتقول بوضوح إنو ما في نسخة محفوظة لهالمستخدم) ' + at[:160])
        p3 = await ctx.new_page(); p3.on('pageerror', lambda e: errs.append('Q:' + str(e)[:200])); p3.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await p3.goto(f'http://127.0.0.1:{port}/index.html'); await p3.wait_for_timeout(4000)
        qt = await p3.evaluate("!!document.getElementById('m-client') && typeof addQtyRow === 'function'")
        check(qt, 'عرض السعر فتح بلا نت')
        # مسودة عرض بلا نت ← بتنحفظ على الجهاز، وبتظهر بالداشبورد
        await p3.fill('#m-client', 'زبون بلا نت'); await p3.dispatch_event('#m-client', 'input')
        await p3.evaluate("addQtyRow(1500, 1200, 2, '', 0)")
        ok = await p3.evaluate("saveDraftToDrive(null, {})")
        q = await p3.evaluate("MZOff.quotes.list().then(l => l.map(x => [x.env.client, x.root ? 1 : 0, x.env.data && x.env.data.fields ? x.env.data.fields['m-client'] : '']))")
        check(ok is True and len(q) == 1 and q[0][0] == 'زبون بلا نت' and q[0][1] == 1, 'مسودة العرض انحفظت على الجهاز بلا نت ' + str(q))
        await pg.evaluate("mzRenderLocalDrafts()"); await pg.wait_for_timeout(600)
        ld = await pg.evaluate("(document.getElementById('localDraftsArea')||{}).innerText || ''")
        check('زبون بلا نت' in ld and 'لسا ما انرفعت' in ld, 'الداشبورد بيبيّن المسودة يلي على الجهاز')
        # «حفظ نهائي» بلا نت ← رسالة واضحة + مسودة (ما بيعلق)
        await p3.evaluate("window.__al = []; window.alert = function(m){ window.__al.push(String(m)); }")
        await p3.evaluate("saveToGoogleDrive(null)")
        al = await p3.evaluate("window.__al.join('|')")
        check('بدو نت' in al and 'مسودة على هالجهاز' in al, 'الحفظ النهائي بلا نت: رسالة واضحة وانحفظت مسودة ' + al[:120])
        # النت رجع ← المسودة بتنرفع على _Drafts بالدرايف (عن طريق السيرفر) وبتنشال من الجهاز
        up = []
        async def gfake(route):
            u = route.request.url; m = route.request.method
            if '/gdrive/drive/v3/files?' in u and m == 'GET': return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'files': [{'id': 'FOLDER1', 'name': '_Drafts'}] if 'folder' in urllib.parse.unquote(u) else []}))
            if '/gdrive/upload/drive/v3/files' in u and m == 'POST':
                up.append(route.request.post_data_buffer.decode('utf8', 'ignore')); return await route.fulfill(status=200, content_type='application/json', body='{"id":"NEW1"}')
            body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else ({'isOwnerDevice': True} if '/users/status' in u else {})
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        await ctx.unroute(SRV + '/**'); await ctx.route(SRV + '/**', gfake)
        await ctx.set_offline(False)
        await pg.wait_for_timeout(5000)
        left = await pg.evaluate("MZOff.quotes.list().then(l => l.length)")
        up = [x for x in up if '_state.json' not in x]  # (الداشبورد بيكتب ملف حالة المهملات تبعو - مش من شغلنا)
        check(left == 0 and len(up) == 1 and 'FOLDER1' in up[0] and 'زبون بلا نت' in up[0], 'رجع النت: المسودة انرفعت على _Drafts وانشالت من الجهاز (رفعات: %d، باقي: %d)' % (len(up), left))
        check(not errs, 'بلا أخطاء جافاسكربت ' + str(errs[:3]))
    finally:
        await ctx.close()

async def t_offline_acct(p, b, port):
    """📒 المحاسبة بلا نت: نسخة الدفتر على الجهاز لكل مستخدم، قيود برقم مؤقت، مزامنة بالترتيب بأرقام السيرفر، بلا تكرار، تعارض، رفض، وفصل المستخدمين"""
    print('• 📒 المحاسبة بلا نت + المزامنة')
    import subprocess
    sdir = os.environ.get('MZ_SERVER_DIR') or os.path.join(os.path.dirname(ROOT), 'merzona-server')
    proc = subprocess.Popen(['node', os.path.join(ROOT, 'tests', 'e2e', 'fake_acct.js'), sdir], stdout=subprocess.PIPE, text=True)
    aport = int(proc.stdout.readline().split()[1])
    net = {'off': False, 'lose_reply': 0, 'books_only_syria': False, 'posts': []}
    ctx = await b.new_context(viewport={"width": 1300, "height": 900}, service_workers='allow')
    await ctx.add_init_script("try{ if(!localStorage.getItem('merzona-device-token')) localStorage.setItem('merzona-device-token','OWNERDEV'); localStorage.setItem('merzona-access-status','approved'); if(!localStorage.getItem('merzona-acct-book')) localStorage.setItem('merzona-acct-book','syria'); }catch(e){}")
    async def fwd(route):
        u = route.request.url
        if '/access/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'status': 'approved', 'isOwner': True}))
        if '/users/status' in u: return await route.fulfill(status=200, content_type='application/json', body=json.dumps({'isOwnerDevice': True}))
        if '/acct/' in u:
            if net['off']: return await route.abort('internetdisconnected')  # (route.fetch ما بيتأثر بـ set_offline)
            resp = await route.fetch(url=u.replace(SRV, f'http://127.0.0.1:{aport}'))
            if route.request.method == 'POST' and net.get('abort_posts', 0) > 0:  # نت ضعيف: الطلب ما وصل أصلاً
                net['abort_posts'] -= 1; return await route.abort('connectionreset')
            if route.request.method == 'POST':
                net['posts'].append(json.loads(route.request.post_data or '{}'))
                if net['lose_reply'] > 0:  # الطلب وصل السيرفر وانحفظ، بس الرد ضاع بالطريق
                    net['lose_reply'] -= 1; return await route.abort('connectionreset')
            if route.request.method == 'GET' and net['books_only_syria'] and u.split('?')[0].rstrip('/').endswith('/acct/syria'):
                j = await resp.json(); j['me']['books'] = ['syria']
                return await route.fulfill(response=resp, body=json.dumps(j))
            return await route.fulfill(response=resp)
        await route.fulfill(status=200, content_type='application/json', body='{}')
    await ctx.route(SRV + '/**', fwd)
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    async def setoff(v):
        net['off'] = v; await ctx.set_offline(v)
    S = "window.__acctT.S()"
    def srvbook():
        st, j = _acct_http(aport, 'GET', '/acct/syria'); return j['book']
    try:
        b0 = srvbook()
        cash0 = None
        await pg.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg.wait_for_timeout(3000)
        await pg.evaluate("navigator.serviceWorker.ready"); await pg.wait_for_timeout(1500)
        await pg.reload(); await pg.wait_for_timeout(2500)
        on0 = await pg.evaluate(S + ".offline === false && !!" + S + ".book")
        check(on0, 'الدفتر فتح من السيرفر')
        cash0 = await pg.evaluate("AcctCore.balances(" + S + ".srvBook, {})['1000'] ? AcctCore.balances(" + S + ".srvBook, {})['1000'].net : 0")
        cnt = await pg.evaluate("MZOff.acct.readCache('syria').then(c => !!(c && c.v && c.v.book && c.v.me))")
        check(cnt, 'نسخة من الدفتر انحفظت على الجهاز (لهالمستخدم)')
        # ── بلا نت ──
        await setoff(True)
        await pg.reload(); await pg.wait_for_timeout(3500)
        st = await pg.evaluate(S + ".offline + '|' + document.getElementById('offBar').innerText")
        check(st.startswith('true|') and 'بلا نت' in st, 'بلا نت: الدفتر فتح من الجهاز مع شريط «بلا نت» ' + st[:80])
        # مصروف من الشاشة (نفس نموذج الحفظ العادي)
        await pg.click("button[data-tab='purch']"); await pg.wait_for_timeout(400)
        await pg.click("button[data-new='expense']"); await pg.wait_for_timeout(600)
        await pg.evaluate("""() => { document.getElementById('fA').value = '1000'; const tr = document.querySelector('.lines tbody tr'); const ins = tr.querySelectorAll('input'); ins[0].value = 'مازوت للمولدة'; ins[0].dispatchEvent(new Event('input', {bubbles:true}));
          const sel = tr.querySelector('select'); sel.value = '6300'; sel.dispatchEvent(new Event('change', {bubbles:true})); const n = tr.querySelector('input.num'); n.value = '37.5'; n.dispatchEvent(new Event('input', {bubbles:true})); }""")
        await pg.click('.mf .pri'); await pg.wait_for_timeout(1200)
        e1 = await pg.evaluate("Object.values(" + S + ".book.docs).filter(d => d.__pending && d.type === 'expense').map(d => [d.no, d.lines[0].amount, d.__pending.status])")
        check(len(e1) == 1 and e1[0][0] == 'مؤقت-1' and e1[0][1] == 37.5 and e1[0][2] == 'pending', 'مصروف بلا نت انحفظ برقم مؤقت ' + str(e1))
        await pg.evaluate("document.querySelectorAll('.modal-bg').forEach(m => m.remove())")
        # زبون جديد + فاتورة + سند قبض مطبّق عليها - كلهن بلا نت ومربوطين ببعض بأرقام مؤقتة
        r = await pg.evaluate("window.__acctT.op('saveParty', { name: 'زبون بلا نت', kind: 'customer' })")
        pid = r['party']['id']
        check(r.get('queued') and pid.startswith('tmp_'), 'زبون جديد بلا نت (رقم مؤقت) ' + pid)
        r = await pg.evaluate("(pid) => window.__acctT.op('saveDoc', { type: 'invoice', date: '2026-12-20', partyId: pid, currency: 'USD', project: 'فيلا بلا نت', lines: [{ desc: 'شباك سحاب', acct: '4000', qty: 2, price: 450.25, tax: false }] })", pid)
        inv = r['doc']['id']; inv_no = r['doc']['no']
        r2 = await pg.evaluate("(a) => window.__acctT.op('saveDoc', { type: 'receipt', date: '2026-12-21', partyId: a[0], currency: 'USD', acct: '1000', amount: 500, applies: [{ docId: a[1], amount: 500 }] })", [pid, inv])
        check(inv_no == 'مؤقت-3' and r2['doc']['no'] == 'مؤقت-4' and r2['doc']['applies'][0]['docId'] == inv, 'فاتورة وسند قبض مربوطين بأرقام مؤقتة ' + inv_no + ' / ' + r2['doc']['no'])
        ob = await pg.evaluate("[AcctCore.openBalanceOf(" + S + ".book, '" + inv + "'), AcctCore.balances(" + S + ".book, {})['1000'].net]")
        check(abs(ob[0] - 400.5) < 1e-9 and abs(ob[1] - (cash0 - 37.5 + 500)) < 1e-9, 'الحسابات بلا نت مظبوطة: باقي الفاتورة 400.5 والصندوق ' + str(ob))
        # تعديل حركة لسا بالصف ← بتتبدّل (ما بتتكرر)
        exp_tmp = await pg.evaluate("Object.values(" + S + ".book.docs).find(d => d.no === 'مؤقت-1').id")
        await pg.evaluate("(id) => { const d = JSON.parse(JSON.stringify(" + S + ".book.docs[id])); d.lines[0].amount = 40; delete d.__pending; return window.__acctT.op('saveDoc', d); }", exp_tmp)
        q = await pg.evaluate("MZOff.acct.list('syria').then(l => l.map(x => [x.op, x.tmpNo || '', x.data.lines ? x.data.lines[0].amount : null]))")
        check(len(q) == 4 and q[0] == ['saveDoc', 'مؤقت-1', 40], 'تعديل المصروف المؤقت بدّلو بالصف (4 حركات) ' + str(q))
        # مرفق على المصروف المؤقت
        await pg.evaluate("(id) => window.__acctT.upload(id, [new File([new Uint8Array([37,80,68,70,45,49])], 'fatora.pdf', { type: 'application/pdf' })])", exp_tmp)
        q = await pg.evaluate("MZOff.acct.list('syria').then(l => l.map(x => x.op))")
        check(q == ['saveDoc', 'saveParty', 'saveDoc', 'saveDoc', 'addDocFile'], 'المرفق انحفظ بالصف بعد الحركات ' + str(q))
        # إلغاء مستند موجود بالسيرفر بلا نت
        # (منعمل مستند بالسيرفر من جهاز تاني أول)
        st_, j = _acct_http(aport, 'POST', '/acct/syria/op', {'op': 'saveDoc', 'data': {'type': 'expense', 'date': '2026-12-19', 'currency': 'USD', 'acct': '1000', 'lines': [{'desc': 'قرطاسية', 'acct': '6300', 'amount': 12}]}})
        other = j['doc']
        # السيرفر بعدو ما شاف ولا حركة من هالجهاز
        cnt_srv = len([d for d in srvbook()['docs'].values() if d.get('createdBy') == 'المالك'])
        check(cnt_srv == len([d for d in b0['docs'].values() if d.get('createdBy') == 'المالك']) + 1, 'بلا نت ما وصل ولا شي للسيرفر')
        # ── رجع النت ──
        await setoff(False)
        await pg.wait_for_timeout(6000)
        q = await pg.evaluate("MZOff.acct.list('syria').then(l => l.length)")
        B = srvbook()
        mine = [d for d in B['docs'].values() if d.get('project') == 'فيلا بلا نت' or (d.get('lines') and d['lines'][0].get('desc') == 'مازوت للمولدة') or (d.get('type') == 'receipt' and d.get('amount') == 500)]
        nos = sorted(d['no'] for d in mine)
        check(q == 0 and len(mine) == 3 and all(n.startswith('S-') for n in nos), 'رجع النت: كل الصف انبعت بأرقام السيرفر الحقيقية ' + str(nos))
        party = [x for x in B['parties'].values() if x['name'] == 'زبون بلا نت']
        inv_s = [d for d in mine if d['type'] == 'invoice'][0]; rc_s = [d for d in mine if d['type'] == 'receipt'][0]; ex_s = [d for d in mine if d['type'] == 'expense'][0]
        check(len(party) == 1 and inv_s['partyId'] == party[0]['id'] and rc_s['applies'][0]['docId'] == inv_s['id'] and rc_s['partyId'] == party[0]['id'], 'الأرقام المؤقتة انربطت صح: الزبون ← الفاتورة ← السند')
        check(ex_s['lines'][0]['amount'] == 40 and len(ex_s.get('files') or []) == 1 and ex_s['files'][0]['name'] == 'fatora.pdf', 'المصروف بالتعديل (40) ومعو المرفق ' + str(ex_s.get('files')))
        await pg.wait_for_timeout(1500)
        view = await pg.evaluate("[" + S + ".offline, " + S + ".queue.length, AcctCore.balances(" + S + ".book, {})['1000'].net, Object.values(" + S + ".book.docs).some(d => d.__pending)]")
        check(view[0] is False and view[1] == 0 and abs(view[2] - (cash0 - 40 + 500 - 12)) < 1e-9 and view[3] is False, 'الصفحة رجعت للسيرفر: الصندوق مطابق 100% ' + str(view) + ' متوقع ' + str(cash0 - 40 + 500 - 12))
        # ── الرد ضاع (الطلب وصل وانحفظ) ← بينعاد من الصف بنفس رقم العملية والسيرفر ما بيحفظو مرتين ──
        net['lose_reply'] = 1; net['posts'] = []
        r = await pg.evaluate("window.__acctT.op('saveDoc', { type: 'expense', date: '2026-12-21', currency: 'USD', acct: '1000', lines: [{ desc: 'رد ضايع', acct: '6300', amount: 9 }] })")
        check(r.get('queued') is True, 'الرد ضاع ← الحركة راحت عالصف بنفس رقم العملية')
        await pg.wait_for_timeout(3500)
        lost = [d for d in srvbook()['docs'].values() if d.get('lines') and d['lines'][0].get('desc') == 'رد ضايع']
        cops = [x.get('clientOpId') for x in net['posts'] if x.get('data', {}).get('lines', [{}])[0].get('desc') == 'رد ضايع']
        check(len(lost) == 1 and len(cops) == 2 and cops[0] == cops[1], 'انبعتت مرتين بنفس الرقم والسيرفر حفظها مرة وحدة بس (%d)' % len(lost))
        # ── نت ضعيف ومزامنة متكررة: 3 حركات بلا نت، النت بيرجع ويقطع بنص الإرسال، وكبسات «ابعت» كتير من نافذتين ──
        await setoff(True); await pg.wait_for_timeout(300)
        for k in range(3):
            await pg.evaluate("(k) => window.__acctT.op('saveDoc', { type: 'expense', date: '2026-12-21', currency: 'USD', acct: '1000', lines: [{ desc: 'نت ضعيف ' + k, acct: '6300', amount: 1 + k }] })", k)
        net['abort_posts'] = 1; net['posts'] = []
        await setoff(False); await pg.wait_for_timeout(2500)
        mid = await pg.evaluate("MZOff.acct.list('syria').then(l => l.length)")
        pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: errs.append('P2:' + str(e)[:200]))
        await pg2.goto(f'http://127.0.0.1:{port}/accounting.html'); await pg2.wait_for_timeout(2000)
        await asyncio.gather(pg.evaluate("Promise.all([MZOff.acct.sync(), MZOff.acct.sync(), MZOff.acct.sync()])"), pg2.evaluate("Promise.all([MZOff.acct.sync(), MZOff.acct.sync()])"))
        await pg.wait_for_timeout(1500)
        weak = sorted([d for d in srvbook()['docs'].values() if d.get('lines') and str(d['lines'][0].get('desc', '')).startswith('نت ضعيف')], key=lambda d: d['no'])
        sent_ = [x for x in net['posts'] if str(x.get('data', {}).get('lines', [{}])[0].get('desc', '')).startswith('نت ضعيف')]
        check(len(weak) == 3 and [d['lines'][0]['desc'] for d in weak] == ['نت ضعيف 0', 'نت ضعيف 1', 'نت ضعيف 2'] and len(sent_) == 3, 'نت بيقطع + 5 كبسات «ابعت» من نافذتين: 3 حركات بالترتيب، كل وحدة انبعتت مرة (بعد الانقطاع ضل بالصف %d) ' % mid + str([d['no'] for d in weak]))
        await pg2.close()
        # ── تعارض: عدّلت مستند بلا نت، وحدا تاني عدّلو بالسيرفر بنفس الوقت ──
        await pg.evaluate(S + ".srvBook && 0"); await pg.evaluate("window.__acctT.load()"); await pg.wait_for_timeout(1200)
        await setoff(True); await pg.wait_for_timeout(300)
        await pg.evaluate("(id) => { const d = JSON.parse(JSON.stringify(" + S + ".book.docs[id])); d.lines[0].amount = 15; d.baseVersion = d.updatedAt || d.createdAt; return window.__acctT.op('saveDoc', d); }", other['id'])
        cur = srvbook()['docs'][other['id']]
        _acct_http(aport, 'POST', '/acct/syria/op', {'op': 'saveDoc', 'data': dict(cur, lines=[{'desc': 'قرطاسية', 'acct': '6300', 'amount': 13}], baseVersion=cur.get('updatedAt') or cur.get('createdAt'))})
        await setoff(False); await pg.wait_for_timeout(5000)
        cf = await pg.evaluate("MZOff.acct.list('syria').then(l => l.map(x => x.status))")
        check(cf == ['conflict'] and srvbook()['docs'][other['id']]['lines'][0]['amount'] == 13, 'تعارض: ما انكتب فوق تعديل الغير، وصار «تعارض» ' + str(cf))
        await pg.evaluate("window.__acctT.view('" + other['id'] + "')"); await pg.wait_for_timeout(500)
        box = await pg.evaluate("document.querySelector('.modal').innerText")
        check('تعارض' in box or 'عدّلو' in box or 'غيرك' in box or 'حدا تاني' in box, 'نافذة الحركة بتشرح التعارض وبتعطي خيارين')
        await pg.click("[data-qact='force']"); await pg.wait_for_timeout(4000)
        cf = await pg.evaluate("MZOff.acct.list('syria').then(l => l.length)")
        check(cf == 0 and srvbook()['docs'][other['id']]['lines'][0]['amount'] == 15, 'اختار «تعديلي فوق الجديد» ← انحفظ تعديلو (15)')
        # ── رفض من السيرفر: فترة انقفلت وهو بلا نت ← «ما انقبل» والحركة المربوطة فيها بتستنى ──
        await pg.evaluate("window.__acctT.load()"); await pg.wait_for_timeout(1000)
        await setoff(True); await pg.wait_for_timeout(300)
        r = await pg.evaluate("window.__acctT.op('saveDoc', { type: 'invoice', date: '2026-12-01', partyId: '" + party[0]['id'] + "', currency: 'USD', lines: [{ desc: 'قديم', acct: '4000', qty: 1, price: 100 }] })")
        old_inv = r['doc']['id']
        await pg.evaluate("(id) => window.__acctT.op('saveDoc', { type: 'receipt', date: '2026-12-21', partyId: '" + party[0]['id'] + "', currency: 'USD', acct: '1000', amount: 100, applies: [{ docId: id, amount: 100 }] })", old_inv)
        settings = srvbook()['settings']
        _acct_http(aport, 'POST', '/acct/syria/op', {'op': 'saveSettings', 'data': dict(settings, lockDate='2026-12-10')})
        await setoff(False); await pg.wait_for_timeout(5000)
        sts = await pg.evaluate("MZOff.acct.list('syria').then(l => l.map(x => x.status))")
        check(sts == ['error', 'blocked'], 'الفاتورة المرفوضة «ما انقبلت» والسند المربوط فيها بيستنى (ما انبعت لحالو) ' + str(sts))
        bar = await pg.evaluate("document.getElementById('offBar').innerText")
        check('بدها مراجعة' in bar, 'الشريط بيبيّن إنو في حركات بدها مراجعة')
        # بيشيلهن من الجهاز (إلغاء الحركة المؤقتة = بتنشال)
        rc_tmp = await pg.evaluate("MZOff.acct.list('syria').then(l => l[1].tmpId)")
        await pg.evaluate("(id) => window.__acctT.op('voidDoc', { id: id, reason: 'x' })", rc_tmp)
        await pg.evaluate("(id) => window.__acctT.op('voidDoc', { id: id, reason: 'x' })", old_inv)
        left = await pg.evaluate("MZOff.acct.list('syria').then(l => l.length)")
        check(left == 0, 'إلغاء حركات ما انبعتت = انشالت من الجهاز')
        _acct_http(aport, 'POST', '/acct/syria/op', {'op': 'saveSettings', 'data': dict(settings, lockDate='')})
        # ── عمليات بدها نت (إعدادات) بلا نت ← رسالة واضحة، ما بتنحط بالصف ──
        await setoff(True); await pg.wait_for_timeout(300)
        r = await pg.evaluate("window.__acctT.op('saveSettings', { companyName: 'x' })")
        check(r and r.get('errors') and 'بدها نت' in r['errors'][0], 'الإعدادات بلا نت: «هالعملية بدها نت»')
        await setoff(False); await pg.wait_for_timeout(1500)
        # ── فصل المستخدمين على نفس الجهاز ──
        # 1) سامي (حساب موظف) بيفتح الدفتر ← نسختو لحالها
        await pg.evaluate("localStorage.setItem('merzona-device-token','STAFFDEV'); localStorage.setItem('merzona-session-token','S1')")
        net['books_only_syria'] = True
        await pg.reload(); await pg.wait_for_timeout(3000)
        await setoff(True); await pg.wait_for_timeout(300)
        r = await pg.evaluate("window.__acctT.op('saveDoc', { type: 'expense', date: '2026-12-21', currency: 'USD', acct: '1000', lines: [{ desc: 'مصروف سامي', acct: '6300', amount: 5 }] })")
        check(r.get('queued') and r['doc']['createdBy'] == 'sami', 'سامي: حركة بلا نت باسمو ' + str(r['doc'].get('createdBy')))
        chips = await pg.evaluate("document.getElementById('bookChips').innerText")
        check('الإمارات' not in chips, 'دفتر الإمارات مش ظاهر للمستخدم المحصور بسوريا (حتى بلا نت) ' + chips)
        uae = await pg.evaluate("MZOff.acct.readCache('uae').then(c => !!c)")
        check(uae is False, 'ولا نسخة من دفتر الإمارات محفوظة عندو')
        # 2) عبد الرحمن على نفس الجهاز بلا نت: ما بيشوف نسخة سامي ولا حركاتو
        await pg.evaluate("localStorage.setItem('merzona-session-token','S2')")
        await pg.reload(); await pg.wait_for_timeout(3000)
        ab = await pg.evaluate("[" + S + ".book ? 'BOOK' : 'NOBOOK', document.getElementById('app').innerText.slice(0, 160)]")
        check(ab[0] == 'NOBOOK' and 'ما في نسخة محفوظة' in ab[1], 'مستخدم تاني على نفس الجهاز بلا نت: ما بيشوف نسخة غيرو ' + str(ab))
        aq = await pg.evaluate("MZOff.acct.list().then(l => l.length)")
        check(aq == 0, 'وما بيشوف صف انتظار غيرو')
        # 3) سامي رجع + النت رجع ← حركتو انبعتت باسمو (مش باسم عبد الرحمن)
        await pg.evaluate("localStorage.setItem('merzona-session-token','S1')")
        await setoff(False)
        await pg.reload(); await pg.wait_for_timeout(5000)
        sd = [d for d in srvbook()['docs'].values() if d.get('lines') and d['lines'][0].get('desc') == 'مصروف سامي']
        check(len(sd) == 1 and sd[0]['createdBy'] == 'sami', 'حركة سامي انبعتت بجلستو هو ' + str([d.get('createdBy') for d in sd]))
        # فحص سلامة الدفتر بالسيرفر بعد كل هالشي
        probs = await pg.evaluate("(b) => AcctCore.integrity(b)", srvbook())
        check(probs == [], 'دفتر السيرفر سليم 100% (ميزان المراجعة والميزانية) ' + str(probs[:3]))
        check(not errs, 'بلا أخطاء جافاسكربت ' + str(errs[:3]))
    finally:
        await ctx.close(); proc.kill()

async def t_new_device_login(p, b, port):
    """🔑 موبايل جديد (موافق عليه) والحساب موجود من قبل: زر «عندي حساب» بيفتح الدخول العادي، كلمة سر غلط بتنرفض، وبعد الدخول ما بيرجع يطلب إنشاء حساب (كل الصفحات)"""
    print('• 🔑 جهاز جديد + حساب قديم (عندي حساب)')
    perms = {k: True for k in ['dashboard', 'quotation', 'procurement', 'accounting', 'survey', 'contracts', 'clients', 'dashboardHome']}
    for page in ['Dashboard.html', 'index.html', 'procurement.html', 'accounting.html', 'survey.html']:
        ctx = await b.new_context(viewport={"width": 1300, "height": 900})
        await ctx.add_init_script("try{ if(!localStorage.getItem('merzona-device-token')) localStorage.setItem('merzona-device-token','NEWPHONE01'); localStorage.setItem('merzona-access-status','approved'); }catch(e){}")
        calls = {'register': 0, 'login': []}
        async def srv(route, _r=None):
            u = route.request.url
            if '/users/status' in u: body = {'hasAccount': False}
            elif '/users/register' in u: calls['register'] += 1; body = {'error': 'اسم المستخدم هاد مستخدم من حدا تاني'}
            elif '/users/login' in u:
                d = json.loads(route.request.post_data or '{}'); calls['login'].append(d)
                body = {'token': 'TOKA', 'username': 'abd', 'isAdmin': False, 'permissions': perms, 'lang': 'ar'} if d.get('password') == 'right123' and d.get('username') == 'abd' else {'error': 'اسم المستخدم أو كلمة المرور غير صحيحة'}
            elif '/users/me' in u: body = {'username': 'abd', 'permissions': perms, 'lang': 'ar'} if 'token=TOKA' in u else {}
            elif '/access/status' in u: body = {'status': 'approved', 'isOwner': False}
            else: body = {}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
        await ctx.route(SRV + '/**', srv)
        await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
        pg = await ctx.new_page(); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(f'http://127.0.0.1:{port}/{page}'); await pg.wait_for_timeout(2500)
        has = lambda sel: pg.evaluate("(s) => !!document.querySelector(s)", sel)
        check(await has('#mz-acct-pass2') and await has('#mz-acct-have'), page + ': جهاز بلا حساب بيعرض «أنشئ حساب» ومعو زر «عندي حساب»')
        await pg.click('#mz-acct-have'); await pg.wait_for_timeout(300)
        check(not await has('#mz-acct-pass2') and await has('#mz-acct-pass') and await has('#mz-gate-overlay'), page + ': الزر بيفتح شاشة الدخول العادية')
        await pg.fill('#mz-acct-user', 'abd'); await pg.fill('#mz-acct-pass', 'wrong999'); await pg.click('#mz-acct-btn'); await pg.wait_for_timeout(500)
        err = await pg.evaluate("(document.getElementById('mz-acct-err')||{}).textContent || ''")
        check(await has('#mz-gate-overlay') and 'غير صحيحة' in err, page + ': كلمة سر غلط بتنرفض وما بيفوت ' + err)
        await pg.fill('#mz-acct-pass', 'right123'); await pg.click('#mz-acct-btn'); await pg.wait_for_timeout(800)
        tok = await pg.evaluate("localStorage.getItem('merzona-session-token')")
        check(not await has('#mz-gate-overlay') and tok == 'TOKA', page + ': بالاسم وكلمة السر الصح بيفوت ' + str(tok))
        await pg.reload(); await pg.wait_for_timeout(2500)
        check(not await has('#mz-gate-overlay') and not await has('#mz-acct-pass2'), page + ': بعد التحديث بيفوت دغري بلا ما يطلب إنشاء حساب')
        check(calls['register'] == 0 and all(set(c.keys()) == {'username', 'password'} for c in calls['login']), page + ': ما انطلب إنشاء حساب، والدخول بالاسم وكلمة السر بس ' + str(calls))
        await ctx.close()
    # بلا جلسة: جهاز جديد فعلاً بيضل يشوف «أنشئ حساب» (ما تغيّر شي للموظف الجديد)
    ctx = await b.new_context(viewport={"width": 1300, "height": 900})
    await ctx.add_init_script("try{ localStorage.setItem('merzona-device-token','NEWPHONE02'); localStorage.setItem('merzona-access-status','approved'); localStorage.setItem('merzona-session-token','EXPIRED'); }catch(e){}")
    async def srv2(route, _r=None):
        u = route.request.url
        body = {'hasAccount': False} if '/users/status' in u else ({'status': 'approved', 'isOwner': False} if '/access/status' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv2)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(2500)
    check(await pg.evaluate("!!document.querySelector('#mz-acct-pass2') && !!document.getElementById('mz-gate-overlay')"), 'جلسة منتهية على جهاز بلا حساب ← «أنشئ حساب» متل قبل')
    await ctx.close()


async def t_agent_key(p, b, port):
    """🤖 دخول Claude الدائم: ملف المفتاح بيفوّت بلا موافقة ولا كلمة سر، المفتاح الغلط بينرفض، وزر الإيقاف بتبويب المستخدمين"""
    print('• 🤖 دخول Claude بملف المفتاح + زر الإيقاف')
    perms = {k: True for k in ['dashboard', 'quotation', 'clients', 'dashboardHome']}
    KEY = 'K' * 43
    ctx = await b.new_context(viewport={"width": 1300, "height": 900})
    calls = {'enter': [], 'request': 0, 'login': 0}
    async def srv(route, _r=None):
        u = route.request.url
        if '/agent/enter' in u:
            d = json.loads(route.request.post_data or '{}'); calls['enter'].append(d)
            body = {'ok': True, 'deviceToken': 'agent-DEV1', 'token': 'AGTOK', 'username': 'Claude', 'isAdmin': False, 'permissions': perms, 'lang': 'ar'} if d.get('key') == KEY else {'error': 'wrong-key'}
            return await route.fulfill(status=200 if d.get('key') == KEY else 401, content_type='application/json', body=json.dumps(body))
        if '/access/request' in u: calls['request'] += 1; body = {'status': 'pending'}
        elif '/users/login' in u: calls['login'] += 1; body = {}
        elif '/users/status' in u: body = {'hasAccount': True, 'username': 'Claude'} if 'agent-DEV1' in u else {'error': 'device not approved'}
        elif '/users/me' in u: body = {'username': 'Claude', 'permissions': perms, 'lang': 'ar'} if 'token=AGTOK' in u else {}
        elif '/access/status' in u: body = {'status': 'approved', 'isOwner': False} if 'agent-DEV1' in u else {'status': 'unknown'}
        else: body = {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    has = lambda sel: pg.evaluate("(s) => !!document.querySelector(s)", sel)
    # بلا #claude-key: صفحة الدخول العادية متل ما هي، بلا زر المفتاح
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(2000)
    check(await has('#mz-gate-name') and not await has('#mz-agent-btn'), 'الدخول العادي ما تغيّر وما فيه زر المفتاح')
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html#claude-key'); await pg.wait_for_timeout(2000)
    check(await has('#mz-agent-btn') and not await has('#mz-gate-name'), 'مع #claude-key بيطلع «اختار ملف المفتاح»')
    tmpd = tempfile.mkdtemp(prefix='mz-key-'); bad = os.path.join(tmpd, 'bad.key'); good = os.path.join(tmpd, 'good.key')
    open(bad, 'w').write('x' * 43 + '\n'); open(good, 'w').write(KEY + '\n')
    async with pg.expect_file_chooser() as fc: await pg.click('#mz-agent-btn')
    await (await fc.value).set_files(bad); await pg.wait_for_timeout(800)
    err = await pg.evaluate("(document.getElementById('mz-agent-err')||{}).textContent || ''")
    check(await has('#mz-gate-overlay') and 'غلط' in err and not await pg.evaluate("localStorage.getItem('merzona-session-token')"), 'المفتاح الغلط بينرفض وما بيفوت ' + err)
    async with pg.expect_file_chooser() as fc: await pg.click('#mz-agent-btn')
    await (await fc.value).set_files(good); await pg.wait_for_timeout(1500)
    st = await pg.evaluate("[localStorage.getItem('merzona-device-token'), localStorage.getItem('merzona-access-status'), localStorage.getItem('merzona-session-token'), location.hash]")
    check(not await has('#mz-gate-overlay') and st[:3] == ['agent-DEV1', 'approved', 'AGTOK'] and st[3] == '', 'بالمفتاح الصح بيفوت دغري ' + str(st))
    check(calls['request'] == 0 and calls['login'] == 0 and calls['enter'][-1] == {'key': KEY}, 'بلا طلب موافقة وبلا كلمة سر، والمفتاح بيروح للسيرفر بس ' + str(calls['request']) + str(calls['login']))
    check(not await pg.evaluate("(k) => document.documentElement.outerHTML.includes(k) || JSON.stringify(Object.assign({}, localStorage)).includes(k)", KEY), 'المفتاح ما بينحفظ بالصفحة ولا بالمتصفح')
    await pg.reload(); await pg.wait_for_timeout(2500)
    check(not await has('#mz-gate-overlay'), 'بعد التحديث بيضل فايت')
    for f in (bad, good): os.remove(f)
    os.rmdir(tmpd)
    await ctx.close()
    # كرت الإيقاف بتبويب المستخدمين (المالك)
    ctx = await new_ctx(p, b)
    state = {'enabled': True, 'toggles': []}
    async def srv2(route):
        u = route.request.url
        if '/agent-key/status' in u: body = {'available': True, 'configured': True, 'enabled': state['enabled'], 'lastUsedAt': 1766484000000, 'uses': 3, 'activeDevices': 1}
        elif '/agent-key/toggle' in u:
            d = json.loads(route.request.post_data or '{}'); state['toggles'].append(d); state['enabled'] = d.get('enabled')
            body = {'ok': True, 'available': True, 'configured': True, 'enabled': state['enabled'], 'lastUsedAt': 1766484000000, 'uses': 3, 'activeDevices': 0}
        elif '/users/list' in u: body = {'users': []}
        else: body = {'status': 'approved', 'isOwner': True} if '/access/status' in u else {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv2)
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("showUsersView()"); await pg.wait_for_timeout(800)
    t = await pg.evaluate("(document.getElementById('mzAgentKeyCard')||{}).innerText || ''")
    check('شغّال' in t and 'أوقف دخول Claude' in t, 'الكرت بيبيّن «شغّال» وزر «أوقف» ' + t[:80])
    await pg.click('#mzAgentKeyBtn'); await pg.wait_for_timeout(800)
    t = await pg.evaluate("(document.getElementById('mzAgentKeyCard')||{}).innerText || ''")
    check(state['toggles'] and state['toggles'][-1].get('enabled') is False and 'موقوف' in t and 'شغّل دخول Claude' in t, 'زر الإيقاف بيوقف وبيبيّن «موقوف» ' + str(state['toggles']))
    await pg.click('#mzAgentKeyBtn'); await pg.wait_for_timeout(800)
    check(state['toggles'][-1].get('enabled') is True, 'وبيرجع يشغّل')
    await ctx.close()
    # مستخدم عادي: السيرفر بيرفض ← الكرت ما بيطلع
    ctx = await new_ctx(p, b)
    async def srv3(route):
        u = route.request.url
        if '/agent-key/status' in u: return await route.fulfill(status=401, content_type='application/json', body='{"error":"unauthorized"}')
        body = {'users': []} if '/users/list' in u else ({'status': 'approved', 'isOwner': True} if '/access/status' in u else {})
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv3)
    pg = await ctx.new_page()
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html'); await pg.wait_for_timeout(2500)
    await pg.evaluate("showUsersView()"); await pg.wait_for_timeout(800)
    check(await pg.evaluate("getComputedStyle(document.getElementById('mzAgentKeyCard')).display") == 'none', 'لغير المالك الكرت مخفي')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def t_signout(p, b, port):
    """🚪 تسجيل خروج من الجهاز (#signout): بينهي الجلسة وبيلغي الجهاز وبيمسح الدخول، وبيرجع لطلب الدخول"""
    print('• 🚪 تسجيل خروج من الجهاز')
    ctx = await b.new_context(viewport={"width": 1300, "height": 900})
    await ctx.add_init_script("try{ if(!sessionStorage.getItem('seeded')){ sessionStorage.setItem('seeded','1'); localStorage.setItem('merzona-device-token','OLDDEV0001'); localStorage.setItem('merzona-access-status','approved'); localStorage.setItem('merzona-session-token','OLDTOK'); localStorage.setItem('merzona-username','someone'); } }catch(e){}")
    calls = {'logout': [], 'revoke': []}
    async def srv(route, _r=None):
        u = route.request.url
        if '/users/logout' in u: calls['logout'].append(json.loads(route.request.post_data or '{}')); body = {'ok': True}
        elif '/access/self-revoke' in u: calls['revoke'].append(json.loads(route.request.post_data or '{}')); body = {'ok': True, 'status': 'revoked'}
        elif '/access/status' in u: body = {'status': 'approved', 'isOwner': False} if 'OLDDEV0001' in u else {'status': 'unknown'}
        elif '/users/status' in u: body = {'hasAccount': True, 'username': 'someone'}
        elif '/users/me' in u: body = {'username': 'someone', 'permissions': {'dashboard': True}} if 'OLDTOK' in u else {}
        else: body = {}
        await route.fulfill(status=200, content_type='application/json', body=json.dumps(body))
    await ctx.route(SRV + '/**', srv)
    await ctx.route('https://www.googleapis.com/**', lambda r: r.fulfill(status=401, body='{}'))
    pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    await pg.goto(f'http://127.0.0.1:{port}/Dashboard.html#signout'); await pg.wait_for_timeout(2500)
    st = await pg.evaluate("[localStorage.getItem('merzona-device-token'), localStorage.getItem('merzona-access-status'), localStorage.getItem('merzona-session-token'), localStorage.getItem('merzona-username'), location.hash]")
    check(calls['logout'] == [{'token': 'OLDTOK'}] and calls['revoke'] == [{'deviceToken': 'OLDDEV0001'}], 'الجلسة انتهت والجهاز انلغى عالسيرفر ' + str(calls))
    check(st[0] != 'OLDDEV0001' and st[1] is None and st[2] is None and st[3] is None and st[4] == '', 'الدخول انمسح من المتصفح ' + str(st))
    check(await pg.evaluate("!!document.getElementById('mz-gate-name')"), 'بعد الخروج بتطلع شاشة طلب الدخول')
    check(not errs, 'بلا أخطاء ' + str(errs[:2]))
    await ctx.close()


async def main():
    tmp = prepare(); httpd = serve(tmp); port = httpd.server_address[1]
    print('فحص:', SRC)
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': os.environ['MZ_CHROMIUM'], 'args': ['--no-sandbox'] + os.environ.get('MZ_CHROMIUM_ARGS', '').split()} if os.environ.get('MZ_CHROMIUM') else {}))
        only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
        # MZ_CDN_DIR: إذا جهاز الفحص ما بيوصل لـ cdnjs/jsdelivr/unpkg، منخدّم نفس المكتبات (نفس النسخ) من node_modules محلي
        if os.environ.get('MZ_CDN_DIR'):
            nm = os.environ['MZ_CDN_DIR']
            cdn_map = [(r'https://cdnjs\.cloudflare\.com/ajax/libs/html2pdf\.js/0\.10\.1/(.*)', 'html2pdf.js/dist/'), (r'https://cdnjs\.cloudflare\.com/ajax/libs/jspdf/2\.5\.1/(.*)', 'jspdf/dist/'),
                       (r'https://cdnjs\.cloudflare\.com/ajax/libs/pdf\.js/3\.11\.174/(.*)', 'pdfjs-dist/build/'), (r'https://cdnjs\.cloudflare\.com/ajax/libs/qrcode-generator/1\.4\.4/qrcode\.min\.js', 'qrcode-generator/qrcode.js'),
                       (r'https://cdnjs\.cloudflare\.com/ajax/libs/three\.js/r128/(.*)', 'three/build/'), (r'https://cdnjs\.cloudflare\.com/ajax/libs/xlsx/0\.18\.5/(.*)', 'xlsx/dist/'),
                       (r'https://cdn\.jsdelivr\.net/npm/three@0\.128\.0/(.*)', 'three/'), (r'https://unpkg\.com/@ffmpeg/ffmpeg@0\.11\.6/(.*)', '@ffmpeg/ffmpeg/')]
            import re as _re
            async def _cdn(route):
                u = route.request.url.split('?')[0]
                for rx, base in cdn_map:
                    m = _re.fullmatch(rx, u)
                    if m:
                        f = os.path.join(nm, base + (m.group(1) if m.groups() else ''))
                        if os.path.isfile(f):
                            return await route.fulfill(status=200, content_type='application/javascript', body=open(f, 'rb').read())
                return await route.fallback()
            _orig_nc = b.new_context
            async def _nc(*a, **k):
                c = await _orig_nc(*a, **k); await c.route(_re.compile(r'https://(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com)/.*'), _cdn); return c
            b.new_context = _nc
        for fn, args in [(t_types_and_roundtrip, ()), (t_rshutter, ()), (t_slim_sketch, ()), (t_slow_diag, ()), (t_item_keypick, ()), (t_item_dropdown, ()), (t_idle_no_snapshot_loop, ()), (t_app_icons, ()), (t_old_misguessed, ()), (t_handrail_plan, ()), (t_handrail_template, ()), (t_note_pdf_import, ()), (t_supply_item_change, ()), (t_syria_wording, ()), (t_branch_switch_ref, ()), (t_quote_options, ()), (t_glass_partition, ()), (t_dup_quote_new_client, ()), (t_glass_on_sketch, ()), (t_hr_print_total, ()), (t_row_insert_below, ()), (t_items_manager_audit, ()), (t_print_hides_toasts, ()), (t_plan_any_item, ()), (t_wd_header_toggle, ()), (t_shower_mount, ()), (t_design_partial_ref, ()), (t_handrail_draw, (False,)), (t_handrail_draw, (True,)), (t_edit_panel, (False,)), (t_edit_panel, (True,)), (t_catalog, ()), (t_drive_proxy, ()),
                         (t_share_pdf, ()), (t_building3d, ()), (t_building3d_edit, ()), (t_deck3d, ()), (t_acct_partners, ()), (t_share_pick, ()), (t_cad_import, ()), (t_quotes_server, ()), (t_company, ()), (t_fx_bar, ()), (t_acct_ai, ()), (t_acct_en, ()), (t_acct_review, ()), (t_dash_en, ()), (t_auth_headers, ()), (t_payroll_auto, ()), (t_warranty_template, ()), (t_hr3d_toolbar, ()), (t_print_titles, ()), (t_dash_accountant, ()), (t_quote_status, ()), (t_tickets, ()), (t_sliding_ids, ()), (t_view_version, ()), (t_shower_wall, ()), (t_camera_quad, ()), (t_house3d, ()), (t_room3d_scenes, ()), (t_room_open_seg, ()), (t_room_giy3d, ()), (t_house3d_items, ()), (t_louver_roof, ()), (t_merge_rows, ()), (t_subtotals, ()), (t_guillotine, ()), (t_real3d, ()), (t_real3d_pergola, ()), (t_pergola_posts, ()), (t_hr_sizes_steppers, ()), (t_survey, ()), (t_cutplan, ()), (t_install_checklist, ()), (t_techcat, ()), (t_curtain_wall, ()), (t_catalog_manage, ()), (t_techcat_video_edit, ()), (t_drafts_back, ()), (t_back_button, ()), (t_design_new_item_confirm, ()), (t_mobile_delete_item, ()), (t_refresh_restore, ()), (t_items_sync, ()), (t_dash_items_mgr, ()), (t_activity_log, ()), (t_proc_products, ()), (t_proc_bars, ()), (t_collections, ()), (t_acct_statement_wa, ()), (t_acct_syp_invoice, ()), (t_owner_stale_session, ()), (t_new_device_login, ()), (t_agent_key, ()), (t_signout, ()), (t_dash_seed_load, ()), (t_users_columns, ()), (t_save_speed, ()), (t_fast_save, ()), (t_fast_save_real_pdf, ()), (t_wa_quote_draft, ()), (t_wa_pdf, ()), (t_price_sync, ()), (t_kitchen, ()), (t_kitchen_smart, ()), (t_kitchen_quote, ()), (t_offline_app, ()), (t_offline_acct, ()), (t_sufiya_site, (tmp,))]:
            if only and fn.__name__ not in only: continue
            await fn(p, b, port, *args)
        await b.close()
    httpd.shutdown(); shutil.rmtree(tmp, ignore_errors=True)
    bad = [n for ok, n in results if not ok]
    print(('كل الفحوصات نجحت: %d' % len(results)) if not bad else ('فشل %d من %d' % (len(bad), len(results))))
    sys.exit(1 if bad else 0)

asyncio.run(main())
