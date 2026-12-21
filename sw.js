/* 📴 2026-12-21 (حمدي: السيستم ينزل كتطبيق ويشتغل بلا نت): شاشات السيستم محفوظة على الجهاز.
   - صفحات السيستم وملفاتها: من النت أول (دايمًا أحدث نسخة)، والمحفوظ بس إذا ما في نت أو النت ضعيف كتير.
   - الصور والخطوط: المحفوظ فورًا، وبيتحدّث بالخلفية.
   - مكتبات الـ CDN (jsPDF، three.js...): بتنحفظ أول مرة وبتنستعمل بلا نت.
   - طلبات السيرفر ودرايف (البيانات) ما منلمسها أبدًا هون - البيانات بتنحفظ بالصفحة نفسها لكل مستخدم لحالو (mz-offline.js).
   - version.json ما بينحفظ أبدًا، حتى فحص «في نسخة أحدث؟» ما يغلط بلا نت.
   - اسم المخزن فيه مسار الموقع (ميرزونا وصوفيه على نفس الدومين وما لازم يختلطوا). */
'use strict';
const SCOPE = self.registration.scope;
const TAG = 'mzapp:' + new URL(SCOPE).pathname;
const PAGES = TAG + ':pages-v1';
const LIBS = TAG + ':libs-v1';
const CORE = ['Dashboard.html', 'index.html', 'accounting.html', 'procurement.html', 'designer.html', 'acct-core.js', 'company.js', 'mz-i18n.js',
  'i18n-en-acct.js', 'i18n-en-dash.js', 'i18n-en-proc.js', 'mz-offline.js', 'manifest.webmanifest', 'img/app-icon-192.png', 'img/app-icon-512.png',
  'img/logo.png', 'img/logo-mark.png', 'img/logo-light.png', 'img/logo-light-word.png', 'img/logo-light-mark.png', 'img/company-logo.png'];
const LIB_HOSTS = /^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;
const NAV_WAIT_MS = 6000; // نت ضعيف: إذا الصفحة ما وصلت خلال 6 ثواني ومعنا نسخة محفوظة، منفتح المحفوظة (والجديدة بتنحفظ لما توصل)

const keyOf = (u) => u.origin + u.pathname;
self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(PAGES).then((c) => Promise.all(CORE.map((p) => {
    const u = new URL(p, SCOPE);
    return fetch(u.href, { cache: 'reload' }).then((r) => (r && r.ok ? c.put(keyOf(u), r) : null)).catch(() => null);
  }))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.indexOf(TAG + ':') === 0 && k !== PAGES && k !== LIBS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function putLater(cacheName, key, res) {
  if (!res || !(res.ok || res.type === 'opaque')) return;
  const c = res.clone();
  caches.open(cacheName).then((cache) => cache.put(key, c)).catch(() => {});
}
function fromCache(cacheName, key) { return caches.open(cacheName).then((c) => c.match(key)); }

// من النت أول، والمحفوظ إذا ما في نت (أو للصفحات: إذا النت بطيء كتير)
function networkFirst(req, key, waitMs) {
  const net = fetch(req).then((r) => { if (r && r.ok) putLater(PAGES, key, r); return r; });
  return fromCache(PAGES, key).then((hit) => {
    if (!hit) return net.catch(() => Response.error());
    let timer;
    const slow = waitMs ? new Promise((res) => { timer = setTimeout(() => res(hit), waitMs); }) : null;
    const safeNet = net.then((r) => (r && r.ok ? r : hit), () => hit);
    return (slow ? Promise.race([safeNet, slow]) : safeNet).then((r) => { clearTimeout(timer); return r; });
  });
}
// المحفوظ فورًا، وبالخلفية منجيب الأحدث
function staleWhileRevalidate(req, key, cacheName) {
  const net = fetch(req).then((r) => { if (r && (r.ok || r.type === 'opaque')) putLater(cacheName, key, r); return r; });
  return fromCache(cacheName, key).then((hit) => {
    if (hit) { net.catch(() => {}); return hit; }
    return net.catch(() => Response.error());
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let u; try { u = new URL(req.url); } catch (_) { return; }
  if (u.origin === self.location.origin) {
    if (u.href.indexOf(SCOPE) !== 0) return;              // برا موقعنا (مثلاً صوفيه/ميرزونا التاني)
    const rel = u.pathname.slice(new URL(SCOPE).pathname.length);
    if (rel === 'version.json' || /^survey/.test(rel)) return; // فحص النسخة دايمًا من النت؛ صفحة الكشف إلها مخزنها
    const key = keyOf(u);
    if (/^(img|fonts|catalog-images)\//.test(rel) || /\.(png|jpe?g|webp|svg|ttf|woff2?)$/i.test(rel)) { e.respondWith(staleWhileRevalidate(req, key, PAGES)); return; }
    const isPage = req.mode === 'navigate' || /\.html$/i.test(rel) || rel === '';
    e.respondWith(networkFirst(req, key, isPage ? NAV_WAIT_MS : 0));
    return;
  }
  if (LIB_HOSTS.test(u.hostname)) {
    e.respondWith(fromCache(LIBS, u.href).then((hit) => hit || fetch(req).then((r) => { putLater(LIBS, u.href, r); return r; })));
  }
  // أي شي تاني (السيرفر، درايف...) ← متل ما هو، بلا تخزين
});
