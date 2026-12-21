/* 📴 2026-12-21 (حمدي: "كيف بقدر خلي السيستم تبعي ينزل كأنه تطبيق اوف لاين وبمجرد ما يصير في نت بيعمل مزامنة")
   طبقة «بلا نت» المشتركة لصفحات الموظفين (الداشبورد، عرض السعر، المحاسبة، المشتريات):
   1) التطبيق: بتسجّل sw.js (بيحفظ شاشات السيستم على الجهاز) وبتربط ملف التطبيق (manifest) - هيك بينزل على الموبايل كتطبيق.
   2) نسخة محفوظة من البيانات على الجهاز (IndexedDB) - كل نسخة مربوطة بالجهاز + جلسة المستخدم (بصمة SHA-256)،
      فمستخدم تاني على نفس الجهاز ما بيقدر يقرا نسخة غيرو، ويلي ممنوع عنو (متل دفتر الإمارات) ما بينحفظ عندو أصلاً
      لأنو السيرفر ما بيبعتلو ياه.
   3) صف الانتظار: كل قيد بينعمل بلا نت بياخد رقم مؤقت (مؤقت-1...) ورقم عملية ثابت (clientOpId). أول ما يرجع النت
      بينبعتو بالترتيب؛ السيرفر بيحفظ رقم العملية مع الدفتر، فإذا انبعتت مرتين ما بتنحفظ مرتين.
   4) مسودات عروض الأسعار يلي انحفظت بلا نت بتنرفع على درايف لحالها أول ما يرجع النت.
   ما في هون أي إرسال لأي جهة غير سيرفر ميرزونا ودرايف (عن طريق السيرفر). */
(function(){
'use strict';
if(window.MZOff || window.__mzViewMode) return; // 👁️ نسخة «للعرض بس» من سجل التغييرات: ولا كتابة ولا مزامنة
var SERVER = 'https://merzona-server-production.up.railway.app';
var DBN = 'mz-offline';
var TMP_RE = /tmp_[0-9a-f]{16}/g;
var OFF_OPS = { saveDoc: 1, voidDoc: 1, addDocFile: 1, saveParty: 1 };
var CACHE_MAX_AGE = 30 * 24 * 3600 * 1000; // نفس عمر الجلسة بالسيرفر
var M = window.MZOff = { SERVER: SERVER, OFF_OPS: OFF_OPS, ok: false, top: (function(){ try{ return window.top === window; }catch(e){ return false; } })() };

function ls(k){ try{ return localStorage.getItem(k) || ''; }catch(e){ return ''; } }
function now(){ return Date.now(); }
function rnd(n){ var a = new Uint8Array(n); try{ crypto.getRandomValues(a); }catch(e){ for(var i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); } return Array.prototype.map.call(a, function(x){ return ('0' + x.toString(16)).slice(-2); }).join(''); }
M.newOpId = function(){ return 'op_' + now().toString(36) + '_' + rnd(8); };
M.newTmpId = function(){ return 'tmp_' + rnd(8); };
M.isTmp = function(id){ return typeof id === 'string' && /^tmp_[0-9a-f]{16}$/.test(id); };
M.online = function(){ return navigator.onLine !== false; };
M.headers = function(){ var h = { 'Content-Type': 'application/json', 'x-device': ls('merzona-device-token') }; var s = ls('merzona-session-token'); if(s) h['x-session'] = s; return h; };

/* ---------- 🗄 IndexedDB ---------- */
var dbP = null;
function db(){
  if(dbP) return dbP;
  dbP = new Promise(function(res){
    try{
      var r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = function(){ var d = r.result; if(!d.objectStoreNames.contains('kv')) d.createObjectStore('kv'); if(!d.objectStoreNames.contains('outbox')) d.createObjectStore('outbox', { keyPath: 'id' }); };
      r.onsuccess = function(){ var d = r.result; d.onversionchange = function(){ try{ d.close(); }catch(e){} dbP = null; }; res(d); };
      r.onerror = function(){ res(null); }; r.onblocked = function(){ res(null); };
    }catch(e){ res(null); }
  });
  return dbP;
}
function req2p(r){ return new Promise(function(res, rej){ r.onsuccess = function(){ res(r.result); }; r.onerror = function(){ rej(r.error); }; }); }
function store(name, mode){ return db().then(function(d){ if(!d) throw new Error('no-idb'); return d.transaction(name, mode).objectStore(name); }); }
function kvGetRaw(k){ return store('kv', 'readonly').then(function(s){ return req2p(s.get(k)); }).catch(function(){ return null; }); }
function kvPutRaw(k, v){ return store('kv', 'readwrite').then(function(s){ return req2p(s.put(v, k)); }).then(function(){ return true; }).catch(function(){ return false; }); }
function kvDelRaw(k){ return store('kv', 'readwrite').then(function(s){ return req2p(s.delete(k)); }).catch(function(){}); }
function kvKeys(){ return store('kv', 'readonly').then(function(s){ return req2p(s.getAllKeys()); }).catch(function(){ return []; }); }
function obAll(){ return store('outbox', 'readonly').then(function(s){ return req2p(s.getAll()); }).catch(function(){ return []; }); }
function obPut(it){ return store('outbox', 'readwrite').then(function(s){ return req2p(s.put(it)); }).then(function(){ return it; }); }
function obDel(id){ return store('outbox', 'readwrite').then(function(s){ return req2p(s.delete(id)); }).catch(function(){}); }

/* ---------- 🔑 مين المستخدم (بصمة الجهاز + الجلسة) ---------- */
var ukMemo = { raw: null, p: null };
M.userKey = function(){
  var dev = ls('merzona-device-token'); if(!dev) return Promise.resolve(null);
  var raw = dev + '|' + ls('merzona-session-token');
  if(ukMemo.raw === raw && ukMemo.p) return ukMemo.p;
  ukMemo.raw = raw;
  ukMemo.p = (function(){
    try{
      if(crypto && crypto.subtle) return crypto.subtle.digest('SHA-256', new TextEncoder().encode('mz-off|' + raw)).then(function(b){ return 'u' + Array.prototype.map.call(new Uint8Array(b), function(x){ return ('0' + x.toString(16)).slice(-2); }).join('').slice(0, 32); });
    }catch(e){}
    var h = 2166136261; for(var i = 0; i < raw.length; i++){ h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return Promise.resolve('f' + h.toString(16));
  })().catch(function(){ return null; });
  return ukMemo.p;
};
/* نسخة بيانات محفوظة لهالمستخدم بس */
M.cacheGet = function(name){ return M.userKey().then(function(u){ if(!u) return null; return kvGetRaw(u + '|' + name).then(function(x){ if(!x || !x.at || now() - x.at > CACHE_MAX_AGE) return null; return x; }); }); };
M.cachePut = function(name, v){ return M.userKey().then(function(u){ if(!u) return false; return kvPutRaw(u + '|' + name, { at: now(), v: v }); }); };
M.cacheDel = function(name){ return M.userKey().then(function(u){ if(u) return kvDelRaw(u + '|' + name); }); };
/* السيرفر قال الجلسة/الجهاز مش مسموح ← منمسح النسخة المحفوظة لهالمستخدم (صف الانتظار بيضل، ما منضيّع شغل) */
M.dropUserCache = function(){ return M.userKey().then(function(u){ if(!u) return; return kvKeys().then(function(ks){ return Promise.all(ks.filter(function(k){ return String(k).indexOf(u + '|') === 0 && !/\|(acct-idmap|tmp-seq)$/.test(k); }).map(kvDelRaw)); }); }); };
/* بعد دخول ناجح منمسح نسخ البيانات تبع أي مستخدم تاني كان على هالجهاز (مش صفوف انتظارهم) */
M.purgeOtherUsers = function(){ return M.userKey().then(function(u){ if(!u) return; return kvKeys().then(function(ks){ return Promise.all(ks.filter(function(k){ k = String(k); return k.indexOf(u + '|') !== 0 && !/\|(acct-idmap|tmp-seq)$/.test(k); }).map(kvDelRaw)); }); }); };

/* ---------- 📣 تنبيه الصفحات (نفس الجهاز، كل النوافذ) ---------- */
var bc = null; try{ bc = new BroadcastChannel('mz-offline'); }catch(e){}
var subs = [];
M.on = function(fn){ subs.push(fn); };
function emit(ev, local){ subs.forEach(function(f){ try{ f(ev); }catch(e){} }); if(!local && bc) try{ bc.postMessage(ev); }catch(e){} }
if(bc) bc.onmessage = function(e){ emit(e.data || {}, true); };
window.addEventListener('online', function(){ emit({ type: 'net', online: true }, true); M.syncAll(); });
window.addEventListener('offline', function(){ emit({ type: 'net', online: false }, true); });

/* ---------- 📒 صف انتظار المحاسبة ---------- */
function sortSeq(a, b){ return a.seq - b.seq; }
M.outbox = function(kind, book){ return M.userKey().then(function(u){ if(!u) return []; return obAll().then(function(all){ return all.filter(function(it){ return it.user === u && it.kind === kind && (!book || it.book === book); }).sort(sortSeq); }); }); };
var seqN = 0;
function nextTmpNo(){ return M.cacheGetRaw('tmp-seq').then(function(n){ n = (Number(n) || 0) + 1; return M.cachePutRaw('tmp-seq', n).then(function(){ return n; }); }); }
M.cacheGetRaw = function(name){ return M.userKey().then(function(u){ return u ? kvGetRaw(u + '|' + name) : null; }); };
M.cachePutRaw = function(name, v){ return M.userKey().then(function(u){ return u ? kvPutRaw(u + '|' + name, v) : false; }); };

var A = M.acct = {};
/* حركة جديدة بصف الانتظار. meta: { tmpId (لمستند/طرف جديد), label } */
A.queue = function(book, op, data, meta){
  meta = meta || {};
  return M.userKey().then(function(u){
    if(!u) throw new Error('ما في جلسة مستخدم على هالجهاز');
    var it = { id: meta.opId || M.newOpId(), user: u, kind: 'acct', book: book, op: op, data: JSON.parse(JSON.stringify(data || {})), seq: now() * 1000 + (seqN++ % 1000), at: new Date().toISOString(), status: 'pending', tmpId: meta.tmpId || '', label: meta.label || '', by: meta.by || '' };
    var p = (it.tmpId && (op === 'saveDoc' || op === 'saveParty')) ? nextTmpNo().then(function(n){ it.tmpNo = 'مؤقت-' + n; }) : Promise.resolve();
    return p.then(function(){ return obPut(it); }).then(function(){ emit({ type: 'acct-queue', book: book }); return it; });
  });
};
A.list = function(book){ return M.outbox('acct', book); };
A.update = function(it){ return obPut(it).then(function(){ emit({ type: 'acct-queue', book: it.book }); return it; }); };
A.remove = function(id, book){ return obDel(id).then(function(){ emit({ type: 'acct-queue', book: book }); }); };
A.idMap = function(){ return M.cacheGetRaw('acct-idmap').then(function(m){ return m || {}; }); };
A.saveCache = function(book, data){ return M.cachePut('acct:' + book, data); };
A.readCache = function(book){ return M.cacheGet('acct:' + book); };
/* بعد ما حركة انبعتت: منحط نسختها الحقيقية بالنسخة المحفوظة (حتى لو النت راح بعدها، بتضل ظاهرة) */
function patchCache(book, r){
  return A.readCache(book).then(function(c){
    if(!c || !c.v || !c.v.book) return;
    var B = c.v.book;
    if(r.doc && r.doc.id){ B.docs = B.docs || {}; B.docs[r.doc.id] = r.doc; }
    if(r.party && r.party.id){ B.parties = B.parties || {}; B.parties[r.party.id] = r.party; }
    return M.cachePutRaw('acct:' + book, { at: c.at, v: c.v });
  });
}
function subst(data, map){ return JSON.parse(JSON.stringify(data).replace(TMP_RE, function(t){ return map[t] || t; })); }
function tmpRefs(data){ return (JSON.stringify(data).match(TMP_RE) || []); }
function post(book, body){
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var tm = ctl ? setTimeout(function(){ ctl.abort(); }, 45000) : null;
  return fetch(SERVER + '/acct/' + book + '/op', { method: 'POST', headers: M.headers(), body: JSON.stringify(body), cache: 'no-store', signal: ctl ? ctl.signal : undefined })
    .then(function(r){ clearTimeout(tm); return r.json().catch(function(){ return {}; }).then(function(j){ j.__status = r.status; return j; }); }, function(e){ clearTimeout(tm); return { __status: 0, error: e && e.name === 'AbortError' ? 'timeout' : 'network' }; });
}
var syncing = null;
/* بيبعت الصف بالترتيب. حركة غلط (السيرفر رفضها) بتوقف بس الحركات المربوطة فيها؛ انقطاع النت بيوقف الكل لبعدين. */
A.sync = function(){
  if(syncing) return syncing;
  if(!M.online()) return Promise.resolve({ sent: 0, left: -1, offline: true });
  var run = function(){
    var sent = 0, synced = [];
    return Promise.all([A.list(), A.idMap()]).then(function(x){
      var items = x[0], map = x[1], dead = {}, has = {};
      items.forEach(function(it){ if(it.tmpId) has[it.tmpId] = 1; if(it.status !== 'pending' && it.tmpId) dead[it.tmpId] = 1; });
      var i = 0, stop = false;
      function step(){
        if(stop || i >= items.length) return Promise.resolve();
        var it = items[i++];
        if(it.status !== 'pending'){ return step(); }
        var refs = tmpRefs(it.data).filter(function(t){ return t !== it.tmpId && !map[t]; });
        var waitOn = refs.filter(function(t){ return dead[t]; });
        if(waitOn.length){ it.status = 'blocked'; it.error = 'مربوطة بحركة تانية ما انبعتت (صحّح يلي فوقها أول)'; if(it.tmpId) dead[it.tmpId] = 1; return A.update(it).then(step); }
        var gone = refs.filter(function(t){ return !has[t]; });
        if(gone.length){ it.status = 'blocked'; it.error = 'مربوطة بحركة انشالت من الجهاز - عدّلها أو شيلها'; if(it.tmpId) dead[it.tmpId] = 1; return A.update(it).then(step); }
        if(refs.length){ return step(); } // مربوطة بحركة لسا بالصف ورا - منستنى للمرة الجاية
        var data = subst(it.data, map);
        if(it.op === 'saveDoc' && !data.id){ delete data.baseVersion; }
        return post(it.book, { op: it.op, data: data, clientOpId: it.id }).then(function(r){
          var st = r.__status;
          if(st === 200 && r.ok !== false){
            var realId = (r.doc && r.doc.id) || (r.party && r.party.id) || '';
            if(it.tmpId && realId) map[it.tmpId] = realId;
            sent++; synced.push({ tmpNo: it.tmpNo || '', no: (r.doc && r.doc.no) || (r.party && r.party.name) || '', op: it.op, book: it.book, id: realId });
            return M.cachePutRaw('acct-idmap', map).then(function(){ return patchCache(it.book, r); }).then(function(){ return obDel(it.id); }).then(step);
          }
          if(st === 0 || st >= 500 || st === 429 || (st === 409 && r.error === 'rev-mismatch')){ stop = true; return; }
          if(st === 401 || (st === 403 && (r.error === 'login-required' || r.error === 'unauthorized'))){ it.status = 'auth'; it.error = 'لازم تسجّل دخول بحسابك حتى تنبعت'; stop = true; return A.update(it); }
          it.status = st === 409 ? 'conflict' : 'error';
          it.error = (r.errors || r.problems || [r.error || ('خطأ ' + st)]).slice(0, 5).join(' | ');
          if(st === 409) it.error = 'حدا تاني عدّل هالمستند وانت بلا نت - اختار: تعديلك فوقو، أو تشيل تعديلك';
          if(it.tmpId) dead[it.tmpId] = 1;
          return A.update(it).then(step);
        });
      }
      return step();
    }).then(function(){
      return A.list().then(function(left){
        var ev = { type: 'acct-synced', sent: sent, left: left.length, items: synced };
        if(sent || left.length) emit(ev);
        return ev;
      });
    });
  };
  var go = function(){ syncing = run().catch(function(e){ return { sent: 0, error: String(e && e.message || e) }; }).then(function(r){ syncing = null; return r; }); return syncing; };
  // نافذة وحدة بس بتبعت بنفس الوقت (الداشبورد وصفحة المحاسبة جواتو) - السيرفر كمان بيرفض التكرار
  if(navigator.locks && navigator.locks.request) return navigator.locks.request('mz-acct-sync', function(){ return go(); });
  return go();
};
/* نسخة الدفتر للعرض = دفتر السيرفر (أو المحفوظ) + الحركات يلي بالصف، مأشّرة بـ __pending */
A.overlay = function(book, items){
  var B = JSON.parse(JSON.stringify(book));
  B.docs = B.docs || {}; B.parties = B.parties || {};
  (items || []).forEach(function(it){
    var d = it.data || {}, st = it.status;
    if(it.op === 'saveDoc'){
      var id = d.id || it.tmpId; if(!id) return;
      var prev = B.docs[id] || null;
      var nd = JSON.parse(JSON.stringify(d)); delete nd.baseVersion; delete nd.manualNo; delete nd.noTax;
      nd.id = id;
      if(prev){ nd.no = prev.no; nd.createdAt = prev.createdAt; nd.createdBy = prev.createdBy; nd.updatedAt = prev.updatedAt; if(prev.files) nd.files = prev.files; if(prev.custodySettled) nd.custodySettled = prev.custodySettled; if(prev.__pending && !it.tmpId) nd.__pending = prev.__pending; }
      else { nd.no = d.manualNo || it.tmpNo || 'مؤقت'; nd.createdAt = it.at; nd.createdBy = it.by || ''; }
      nd.__pending = { opId: it.id, status: st, error: it.error || '', tmpNo: it.tmpNo || '', isNew: !!it.tmpId };
      B.docs[id] = nd;
    } else if(it.op === 'voidDoc'){
      var t = B.docs[d.id]; if(!t) return;
      t.void = true; t.voidReason = d.reason || ''; t.__pending = { opId: it.id, status: st, error: it.error || '', void: true };
    } else if(it.op === 'addDocFile'){
      var t2 = B.docs[d.id]; if(!t2) return;
      t2.files = (t2.files || []).concat([{ n: -1, name: d.name || 'مرفق', mime: d.mimetype || '', pendingLocal: it.id }]);
    } else if(it.op === 'saveParty'){
      var pid = d.id || it.tmpId; if(!pid) return;
      B.parties[pid] = Object.assign({}, B.parties[pid] || {}, { id: pid, kind: d.kind, name: d.name, phone: d.phone || '', email: d.email || '', trn: d.trn || '', address: d.address || '', notes: d.notes || '', refs: [], inactive: !!d.inactive, __pending: { opId: it.id, status: st, error: it.error || '' } });
    }
  });
  return B;
};

/* ---------- 🧾 مسودات عروض الأسعار يلي انحفظت بلا نت ---------- */
var Q = M.quotes = {};
/* بنحفظ آخر نسخة لكل مسودة (نفس draftId = نفس الملف عالدرايف) */
Q.save = function(env, rootFolderId){
  return M.userKey().then(function(u){
    if(!u) throw new Error('ما في جلسة مستخدم على هالجهاز');
    var id = 'qd_' + String(env.draftId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
    if(id === 'qd_') throw new Error('مسودة بلا رقم');
    return obAll().then(function(all){
      var prev = all.find(function(x){ return x.id === id && x.user === u; });
      var it = { id: id, user: u, kind: 'quote', seq: prev ? prev.seq : now() * 1000 + (seqN++ % 1000), at: new Date().toISOString(), firstAt: prev ? prev.firstAt : new Date().toISOString(), status: 'pending', env: env, root: rootFolderId, label: env.label || '', error: '' };
      return obPut(it).then(function(){ emit({ type: 'quote-queue' }); return it; });
    });
  });
};
Q.list = function(){ return M.outbox('quote'); };
Q.remove = function(id){ return obDel(id).then(function(){ emit({ type: 'quote-queue' }); }); };
Q.helpers = null; // الصفحة بتعطينا { token() } - طلبات درايف بتمرق من السيرفر (drive proxy) بنفس الصفحة
function gfetch(url, o, token){ o = o || {}; o.headers = Object.assign({}, o.headers || {}, token ? { Authorization: 'Bearer ' + token } : {}); return fetch(url, o); }
function gq(s){ return String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }
function gFind(q, token){ return gfetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&fields=files(id,name,modifiedTime)', {}, token).then(function(r){ if(!r.ok) throw new Error('drive-' + r.status); return r.json(); }).then(function(j){ return (j.files || [])[0] || null; }); }
function gFolder(name, parent, token){
  return gFind("name = '" + gq(name) + "' and '" + gq(parent) + "' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false", token).then(function(f){
    if(f) return f.id;
    return gfetch('https://www.googleapis.com/drive/v3/files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name, mimeType: 'application/vnd.google-apps.folder', parents: [parent] }) }, token)
      .then(function(r){ if(!r.ok) throw new Error('drive-' + r.status); return r.json(); }).then(function(j){ return j.id; });
  });
}
function gWrite(name, obj, parent, existingId, token){
  var body = JSON.stringify(obj);
  if(existingId) return gfetch('https://www.googleapis.com/upload/drive/v3/files/' + existingId + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: body }, token).then(function(r){ if(!r.ok) throw new Error('drive-' + r.status); return existingId; });
  var f = new FormData();
  f.append('metadata', new Blob([JSON.stringify({ name: name, parents: [parent], mimeType: 'application/json' })], { type: 'application/json' }));
  f.append('file', new Blob([body], { type: 'application/json' }));
  return gfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', body: f }, token).then(function(r){ if(!r.ok) throw new Error('drive-' + r.status); return r.json(); }).then(function(j){ return j.id; });
}
var qSyncing = null;
Q.sync = function(){
  if(qSyncing) return qSyncing;
  if(!M.online() || !Q.helpers) return Promise.resolve({ sent: 0 });
  var run = function(){
    var sent = 0;
    return Q.list().then(function(items){
      var i = 0;
      function step(){
        if(i >= items.length) return Promise.resolve();
        var it = items[i++];
        if(!it.root || !it.env) return step();
        var token;
        return Promise.resolve(Q.helpers.token()).then(function(t){ token = t; return gFolder('_Drafts', it.root, token); }).then(function(folder){
          var name = it.env.draftId + '.json';
          return gFind("name = '" + gq(name) + "' and '" + gq(folder) + "' in parents and trashed = false", token).then(function(ex){
            var env = JSON.parse(JSON.stringify(it.env));
            // انعدّلت بجهاز تاني بعد ما انحفظت هون؟ ← ما منمحي شغلهم: منرفع نسختنا كمسودة جديدة جنبها
            if(ex && ex.modifiedTime && Date.parse(ex.modifiedTime) > Date.parse(it.firstAt || it.at)){
              env.draftId = env.draftId + '-' + now().toString(36); if(env.data) env.data.draftId = env.draftId;
              env.label = (env.label || '') + ' (نسخة من جهاز كان بلا نت)';
              return gWrite(env.draftId + '.json', env, folder, null, token);
            }
            return gWrite(name, env, folder, ex && ex.id, token);
          });
        }).then(function(){ sent++; return obDel(it.id); }, function(e){ it.error = String(e && e.message || e); return obPut(it); }).then(step);
      }
      return step();
    }).then(function(){ if(sent) emit({ type: 'quote-synced', sent: sent }); return { sent: sent }; });
  };
  var go = function(){ qSyncing = run().catch(function(){ return { sent: 0 }; }).then(function(r){ qSyncing = null; return r; }); return qSyncing; };
  if(navigator.locks && navigator.locks.request) return navigator.locks.request('mz-quote-sync', function(){ return go(); });
  return go();
};

M.syncAll = function(){ if(!M.online()) return Promise.resolve(); return Promise.all([A.sync(), Q.sync()]).catch(function(){}); };

/* ---------- 📱 التطبيق (sw.js + manifest) ---------- */
M.registerApp = function(){
  try{
    if(!M.top) return;
    var secure = location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    if(!secure || !('serviceWorker' in navigator)) return;
    if(!ls('merzona-device-token')) return; // أجهزة الموظفين بس (روابط الزبائن ما بتنزّل تطبيق)
    if(!document.querySelector('link[rel="manifest"]')){ var l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l); }
    navigator.serviceWorker.register('sw.js').catch(function(e){ console.warn('[بلا نت] تسجيل sw.js فشل:', e && e.message); });
  }catch(e){}
};

/* ---------- 🏷 شارة صغيرة: بلا نت / في حركات ناطرة ---------- */
var pillEl = null;
M.pill = function(){
  if(!M.top || !document.body) return;
  Promise.all([A.list(), Q.list()]).then(function(x){
    var n = x[0].length, q = x[1].length, bad = x[0].filter(function(it){ return it.status !== 'pending'; }).length, off = !M.online();
    if(!off && !n && !q){ if(pillEl){ pillEl.remove(); pillEl = null; } return; }
    if(!pillEl){ pillEl = document.createElement('div'); pillEl.id = 'mzOffPill'; pillEl.style.cssText = 'position:fixed;right:10px;bottom:10px;z-index:2147482000;font:700 12px/1.3 Tahoma,Arial,sans-serif;padding:7px 12px;border-radius:14px;box-shadow:0 4px 14px rgba(0,0,0,.25);direction:rtl;cursor:pointer;max-width:80vw'; pillEl.onclick = function(){ M.syncAll().then(M.pill); }; document.body.appendChild(pillEl); }
    var parts = [];
    if(off) parts.push('📴 بلا نت');
    if(n) parts.push('⏳ ' + n + ' حركة محاسبة لسا ما انبعتت' + (bad ? ' (' + bad + ' بدها مراجعة)' : ''));
    if(q) parts.push('🧾 ' + q + ' مسودة عرض على الجهاز');
    pillEl.textContent = parts.join(' · ');
    pillEl.title = off ? 'عم تشتغل من النسخة المحفوظة على الجهاز. كل شي بتعملو بينحفظ هون وبينبعت لحالو أول ما يرجع النت.' : 'اضغط لتبعت هلق';
    pillEl.style.background = bad ? '#c62828' : (off ? '#37474f' : '#b45309'); pillEl.style.color = '#fff';
  }).catch(function(){});
};
M.on(function(){ setTimeout(M.pill, 30); });

function boot(){
  db().then(function(d){ M.ok = !!d; });
  M.registerApp(); setTimeout(M.registerApp, 6000);
  if(M.top){ M.pill(); setTimeout(M.syncAll, 1500); setInterval(function(){ if(M.online()) M.syncAll(); }, 60000); }
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
