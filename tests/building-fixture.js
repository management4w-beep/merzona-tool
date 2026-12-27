/* مبنى مصطنع للفحوصات (مو مبنى زبون): 12×8 م، ثلاث طوابق كل واحد 3.2 م، حيطان فيها شبابيك فوق بعض وباب، وشجرة وقطعة مرمية بعيد.
   نفس المبنى منعملو: ملف FBX ثنائي (نسخة 32 و64 بت، محور Z أو Y لفوق)، وموديل جاهز للنواة. */
'use strict';
(function(root){
  const FH = 3200, X = 6000, Z = 4000, T = 200, WIN = [-3500, 3000], WW = 2000, SILL = 900, WHT = 1500;
  // edit: نفس المبنى مع شباك عالحيط اليمين قرب الزاوية، وبرندة مفتوحة تحت شباك، وجدار واقف قدام شباك
  function boxes(edit){
    const L = [], b = (name, mat, x0, y0, z0, x1, y1, z1) => L.push({ name, mat, a: [x0, y0, z0, x1, y1, z1] });
    b('Floor site', 'Concrete', -9000, -400, -8000, 9000, -200, 8000);
    for(let f = 0; f <= 3; f++) b('Floor slab ' + f, 'Concrete', -X + T, f * FH - 200, -Z + T, X - T, f * FH, Z - T);
    for(let f = 0; f < 3; f++){
      const y = f * FH, Y = y + FH;
      // الواجهة: حيط حوالين شباكين
      let x = -X; WIN.forEach((c, i) => {
        const a = c - WW / 2, e = c + WW / 2; b('Basic Wall F' + f + i, 'Paint', x, y, Z - T, a, Y, Z); b('Basic Wall sill' + f + i, 'Paint', a, y, Z - T, e, y + SILL, Z); b('Basic Wall head' + f + i, 'Paint', a, y + SILL + WHT, Z - T, e, Y, Z); x = e;
        const s = y + SILL, t = s + WHT, m = Z - 100; b('System Panel Glazed ' + f + i, 'Glass', a + 50, s + 50, m - 5, e - 50, t - 50, m + 5);
        b('Rectangular Mullion l' + f + i, 'Metal', a, s, m - 30, a + 50, t, m + 30); b('Rectangular Mullion r' + f + i, 'Metal', e - 50, s, m - 30, e, t, m + 30); b('Rectangular Mullion b' + f + i, 'Metal', a, s, m - 30, e, s + 50, m + 30); b('Rectangular Mullion t' + f + i, 'Metal', a, t - 50, m - 30, e, t, m + 30);
      }); b('Basic Wall Fe' + f, 'Paint', x, y, Z - T, X, Y, Z);
      b('Basic Wall B' + f, 'Paint', -X, y, -Z, X, Y, -Z + T); b('Basic Wall L' + f, 'Paint', -X, y, -Z + T, -X + T, Y, Z - T);
      if(f){ b('Basic Wall R' + f, 'Paint', X - T, y, -Z + T, X, Y, Z - T); } else { b('Basic Wall R0a', 'Paint', X - T, y, -Z + T, X, Y, -500); b('Basic Wall R0b', 'Paint', X - T, y, 500, X, Y, Z - T); b('Basic Wall R0h', 'Paint', X - T, 2200, -500, X, Y, 500); b('M_Single-Flush Door', 'Wood', X - 130, 0, -500, X - 80, 2200, 500); }
    }
    b('Tree Oak 7', 'Leaf', 7000, -200, 5000, 8500, 5000, 6500); b('Sample board', 'Paint', 90000, 0, 90000, 91000, 1000, 91000);
    if(!edit) return L;
    const out = L.filter((q) => !/(sill|head|Glazed |Mullion .)\s?01$/.test(q.name) && q.name !== 'Basic Wall R1'); L.length = 0; L.push(...out); const m = X - 100, a = 1400, e = 3400, s = FH + SILL, t = s + WHT;
    b('Basic Wall R1a', 'Paint', X - T, FH, -Z + T, X, 2 * FH, a); b('Basic Wall R1b', 'Paint', X - T, FH, e, X, 2 * FH, Z - T); b('Basic Wall R1s', 'Paint', X - T, FH, a, X, s, e); b('Basic Wall R1h', 'Paint', X - T, t, a, X, 2 * FH, e);
    b('System Panel Glazed R', 'Glass', m - 5, s + 50, a + 50, m + 5, t - 50, e - 50); b('Rectangular Mullion Rl', 'Metal', m - 30, s, a, m + 30, t, a + 50); b('Rectangular Mullion Rr', 'Metal', m - 30, s, e - 50, m + 30, t, e); b('Rectangular Mullion Rb', 'Metal', m - 30, s, a, m + 30, s + 50, e); b('Rectangular Mullion Rt', 'Metal', m - 30, t - 50, a, m + 30, t, e);
    b('Basic Wall guard', 'Paint', -5000, 0, Z + 500, -2000, 1700, Z + 600); return L;
  }
  const MATS = { Concrete: [[0.55, 0.55, 0.55], 0], Paint: [[0.8, 0.78, 0.75], 0], Glass: [[0.6, 0.75, 0.8], 0.7], Metal: [[0.3, 0.3, 0.3], 0], Wood: [[0.45, 0.3, 0.2], 0], Leaf: [[0.2, 0.5, 0.2], 0] };
  const QUADS = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]], V = (a) => { const o = []; for(let i = 0; i < 8; i++) o.push(i & 1 ? a[3] : a[0], i & 2 ? a[4] : a[1], i & 4 ? a[5] : a[2]); return o; };
  function model(C, edit){ const N = Object.keys(MATS), idx = []; QUADS.forEach((q) => idx.push(q[0], q[1], q[2], q[0], q[2], q[3])); return { objs: boxes(edit).filter((b) => !/Tree/.test(b.name)).map((b) => C.compact({ name: b.name, chain: '', m: N.indexOf(b.mat) }, V(b.a), idx)), mats: N.map((n) => ({ name: n, rgb: MATS[n][0], a: 1 - MATS[n][1] })), unit: 1, stat: { meshes: 1 } }; }
  // ملف FBX ثنائي حقيقي (بلا مكتبات): ver 7400 = ترويسة 32 بت، 7500 = 64 بت
  function fbx(o, zlib){
    o = Object.assign({ ver: 7400, up: 2, unit: 1 }, o); const big = o.ver >= 7500, te = (s) => Buffer.from(s, 'utf8'), P = {
      L: (v) => { const b = Buffer.alloc(9); b.write('L'); b.writeBigInt64LE(BigInt(v), 1); return b; }, I: (v) => { const b = Buffer.alloc(5); b.write('I'); b.writeInt32LE(v, 1); return b; }, D: (v) => { const b = Buffer.alloc(9); b.write('D'); b.writeDoubleLE(v, 1); return b; },
      S: (v) => { const t = te(v), b = Buffer.alloc(5); b.write('S'); b.writeUInt32LE(t.length, 1); return Buffer.concat([b, t]); },
      A: (t, arr) => { const raw = Buffer.from(arr.buffer), z = arr.length > 30 ? zlib.deflateSync(raw) : raw, b = Buffer.alloc(13); b.write(t); b.writeUInt32LE(arr.length, 1); b.writeUInt32LE(z === raw ? 0 : 1, 5); b.writeUInt32LE(z.length, 9); return Buffer.concat([b, z]); } };
    const n = (name, props, kids) => ({ name, props: props || [], kids: kids || [] });
    const size = (x) => (big ? 25 : 13) + x.name.length + x.props.reduce((a, p) => a + p.length, 0) + (x.kids.length ? x.kids.reduce((a, k) => a + size(k), 0) + (big ? 25 : 13) : 0);
    const write = (x, at) => { const H = big ? 25 : 13, h = Buffer.alloc(H), pl = x.props.reduce((a, p) => a + p.length, 0), end = at + size(x); if(big){ h.writeBigUInt64LE(BigInt(end), 0); h.writeBigUInt64LE(BigInt(x.props.length), 8); h.writeBigUInt64LE(BigInt(pl), 16); h[24] = x.name.length; } else { h.writeUInt32LE(end, 0); h.writeUInt32LE(x.props.length, 4); h.writeUInt32LE(pl, 8); h[12] = x.name.length; } const out = [h, te(x.name), ...x.props]; let q = at + H + x.name.length + pl; x.kids.forEach((k) => { const b = write(k, q); out.push(b); q += b.length; }); if(x.kids.length) out.push(Buffer.alloc(H)); return Buffer.concat(out); };
    const pr = (name, type, ...v) => n('P', [P.S(name), P.S(type), P.S(''), P.S('A'), ...v]), objs = [], con = [], K = (a, b) => con.push(n('C', [P.S('OO'), P.L(a), P.L(b)]));
    Object.keys(MATS).forEach((m, i) => objs.push(n('Material', [P.L(1000 + i), P.S(m + '\0\x01Material'), P.S('')], [n('Properties70', [], [pr('DiffuseColor', 'Color', ...MATS[m][0].map(P.D)), pr('TransparencyFactor', 'Number', P.D(MATS[m][1]))])])));
    objs.push(n('Model', [P.L(50), P.S('Building\0\x01Model'), P.S('Null')], [n('Properties70', [], [pr('Lcl Translation', 'Lcl Translation', P.D(1500), P.D(o.up === 2 ? -700 : 40), P.D(o.up === 2 ? 40 : 700))])])); K(50, 0);
    boxes(o.edit).forEach((b, i) => {
      const k = 0.1 / o.unit, c = [0, 1, 2].map((j) => (b.a[j] + b.a[j + 3]) / 2), v = V(b.a), D = new Float64Array(24), turn = /Wall B1/.test(b.name); // حيط واحد مدوّر 90 درجة: لازم يرجع لمكانو
      for(let j = 0; j < 8; j++){ let x = v[j * 3] - c[0], y = v[j * 3 + 1] - c[1], z = v[j * 3 + 2] - c[2]; if(turn) [x, z] = [-z, x]; const q = o.up === 2 ? [x, -z, y] : [x, y, z]; q.forEach((w, t) => { D[j * 3 + t] = w * k; }); }
      const I = new Int32Array(24); QUADS.forEach((q, j) => q.forEach((w, t) => { I[j * 4 + t] = t === 3 ? -w - 1 : w; })); const g = 2000 + i, m = 5000 + i, tr = o.up === 2 ? [c[0], -c[2], c[1]] : c;
      objs.push(n('Geometry', [P.L(g), P.S(b.name + '\0\x01Geometry'), P.S('Mesh')], [n('Vertices', [P.A('d', D)]), n('PolygonVertexIndex', [P.A('i', I)])]));
      objs.push(n('Model', [P.L(m), P.S(b.name + '\0\x01Model'), P.S('Mesh')], [n('Properties70', [], [pr('Lcl Translation', 'Lcl Translation', ...tr.map((w) => P.D(w * k)))].concat(turn ? [pr('Lcl Rotation', 'Lcl Rotation', P.D(0), P.D(o.up === 2 ? 0 : 90), P.D(o.up === 2 ? 90 : 0))] : []))]));
      K(m, 50); K(g, m); K(1000 + Object.keys(MATS).indexOf(b.mat), m);
    });
    const top = [n('GlobalSettings', [], [n('Properties70', [], [pr('UpAxis', 'int', P.I(o.up)), pr('UnitScaleFactor', 'double', P.D(o.unit))])]), n('Objects', [], objs), n('Connections', [], con)], head = Buffer.alloc(27); head.write('Kaydara FBX Binary  \0', 'latin1'); head[21] = 0x1a; head.writeUInt32LE(o.ver, 23);
    const out = [head]; let at = 27; top.forEach((t) => { const b = write(t, at); out.push(b); at += b.length; }); out.push(Buffer.alloc(big ? 25 : 13), Buffer.alloc(160)); return Buffer.concat(out);
  }
  const api = { boxes, model, fbx, FH, X, Z, T, WIN, WW, SILL, WHT }; if(typeof module === 'object' && module.exports) module.exports = api; else root.MzBuildFixture = api;
})(typeof self !== 'undefined' ? self : this);
