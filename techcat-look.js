/* 🔦 إضاءة وظل وزوايا لكل نماذج الثري دي بالكتالوج (three r128).
   السبب يلي كان مخلّي كل شي لون واحد وقت الزوم: المعدن بلا بيئة تنعكس عليه، ما في خرايط ظل، وخطوط الزوايا شفافة برفع بكسل واحد.
   الحل هون بمكان واحد، والمجسّم نفسه ما بيتغيّر فيه ولا قطعة:
     1) بيئة استوديو بتنعكس على الألمنيوم والزجاج.
     2) ظل حقيقي بيلحق الزوم: كل ما قرّبت، دقّة الظل كلها بتتركّز على المكان يلي عم تطلّع عليه.
     3) تظليل الزوايا والفجوات (AO) + خط فاتح عالحافة البارزة وغامق عالزاوية الداخلة، بسماكة ثابتة عالشاشة مهما كان الزوم.
   الاستعمال: const look = MZLook.attach({ THREE, renderer, scene, camera, controls }); وبعدها renderer.render(scene, camera) متل ما هو. */
(function(){
  'use strict';
  const LAYER = 9;                      // طبقة القطع يلي بتدخل بحساب الزوايا (المصمتة بس)
  let envCache = new WeakMap();

  // استوديو بسيط: غرفة رمادية وألواح ضو — بلا أي صورة من برّا
  function studio(T){
    const s = new T.Scene(), g = new T.BoxGeometry(1, 1, 1);
    const wall = (c, side) => new T.MeshBasicMaterial({ color: new T.Color(c, c, c), side: side || T.FrontSide });
    const grad = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 d; void main(){ float y = normalize(d).y; vec3 lo = vec3(.16,.17,.18), mid = vec3(.46,.49,.52), hi = vec3(.86,.9,.95); vec3 c = y < 0. ? mix(mid, lo, smoothstep(0., .55, -y)) : mix(mid, hi, smoothstep(0., .8, y)); gl_FragColor = vec4(c, 1.);\n#include <encodings_fragment>\n}' });
    const room = new T.Mesh(new T.SphereGeometry(40, 32, 16), grad); s.add(room);
    const panel = (x, y, z, w, h, d, v) => { const m = new T.Mesh(g, wall(v)); m.position.set(x, y, z); m.scale.set(w, h, d); m.lookAt(0, 0, 0); s.add(m); };
    panel(-16, 12, 14, 11, 15, 0.4, 3.4);   // الضو الأساسي
    panel(20, 7, 5, 3, 20, 0.4, 2.6);       // شريط جانبي: بيعمل اللمعة الطويلة على البروفايل
    panel(2, 24, -3, 18, 9, 0.4, 2.2);      // سقف
    panel(-14, 3, -18, 4, 18, 0.4, 2.0);    // خلفي
    panel(15, 5, -19, 7, 9, 0.4, 1.3);
    panel(6, -3, 21, 4, 14, 0.4, 0.05);     // حواجز سودا: بتعطي تباين بين الوجوه
    panel(-22, -2, -2, 4, 12, 0.4, 0.05);
    panel(23, -5, -8, 5, 9, 0.4, 0.05);
    return s;
  }
  function envOf(T, renderer, make){
    if(!make && envCache.has(renderer)) return envCache.get(renderer);
    const tm = renderer.toneMapping, enc = renderer.outputEncoding; renderer.toneMapping = T.NoToneMapping;
    const p = new T.PMREMGenerator(renderer), t = p.fromScene((make || studio)(T), 0.018, 0.1, 100); p.dispose();
    renderer.toneMapping = tm; renderer.outputEncoding = enc;
    if(!make) envCache.set(renderer, t); return t;
  }

  const VS = `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    #include <clipping_planes_pars_vertex>
    varying vec3 vN; varying float vZ;
    attribute vec3 aDir, iLen;
    void main(){
      vec3 transformed = (position + aDir * vec3(iLen.xy, 0.0) * 0.5) * (1.0 - iLen.z); vec3 objectNormal = normal;
      vec4 mvPosition = vec4(transformed, 1.0); vec3 n = objectNormal;
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition; n = mat3(instanceMatrix) * n;
      #endif
      vN = normalMatrix * n; mvPosition = modelViewMatrix * mvPosition; vZ = -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
      #include <clipping_planes_vertex>
    }`;
  // العمق مقسوم على رقمين (خشن + ناعم) حتى يضل دقيق على كل الأجهزة بنص دقّة
  const FS = `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    #include <clipping_planes_pars_fragment>
    uniform float zMax; varying vec3 vN; varying float vZ;
    void main(){
      #include <clipping_planes_fragment>
      #include <logdepthbuf_fragment>
      vec3 n = normalize(vN); if(n.z < 0.0) n = -n;
      float z = clamp(vZ / zMax, 0.0, 1.0) * 1024.0, hi = floor(z);
      gl_FragColor = vec4(n.xy, hi + 1.0, z - hi);
    }`;
  const COMMON = `
    precision highp float;
    uniform sampler2D tG; uniform vec2 texel, tanF; uniform float zMax;
    varying vec2 vUv;
    float zAt(vec2 uv){ vec4 g = texture2D(tG, uv); return g.z < 0.5 ? zMax * 4.0 : (g.z - 1.0 + g.w) / 1024.0 * zMax; }
    vec3 pAt(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0) * tanF * z, -z); }
    vec3 nOf(vec4 g){ return vec3(g.xy, sqrt(max(0.0, 1.0 - dot(g.xy, g.xy)))); }
  `;
  const QVS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  // تظليل الفجوات: نصف القطر ثابت بالبكسل، يعني الزاوية الصغيرة بتبيّن لما تقرّب متل ما الكبيرة بتبيّن من بعيد
  const AOFS = COMMON + `
    uniform float rPx, rMax, frame;
    float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main(){
      vec4 g = texture2D(tG, vUv); if(g.z < 0.5){ gl_FragColor = vec4(1.0, 1.0, 0.0, 1.0); return; }
      float z = zAt(vUv); if(z > zMax * 0.998){ gl_FragColor = vec4(1.0); return; } vec3 P = pAt(vUv, z), N = nOf(g);
      float wpp = 2.0 * tanF.y * z * texel.y;              // ملم لكل بكسل
      float R = min(rPx * wpp, rMax), Rp = R / wpp; if(Rp < 1.5){ gl_FragColor = vec4(1.0); return; }
      float a0 = hash(gl_FragCoord.xy) * 6.2831853, sum = 0.0, R2 = R * R;
      for(int i = 0; i < NS; i++){
        float f = (float(i) + 0.5) / float(NS), r = f * Rp, a = a0 + f * 6.2831853 * 5.0;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * texel; if(uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue;
        vec3 v = pAt(uv, zAt(uv)) - P; float vv = dot(v, v), vn = dot(v, N) - 0.02 * R - 0.4 * wpp;
        float w = max(0.0, 1.0 - vv / R2); sum += w * w * max(0.0, vn / sqrt(vv + 1e-4));
      }
      float ao = clamp(1.0 - 2.1 * sum / float(NS), 0.0, 1.0);
      gl_FragColor = vec4(ao, 0.0, 0.0, 1.0);
    }`;
  const BLURFS = COMMON + `
    uniform sampler2D tA; uniform vec2 dir;
    void main(){
      float z = zAt(vUv), wpp = 2.0 * tanF.y * z * texel.y, s = 0.0, k = 0.0;
      vec4 g = texture2D(tG, vUv); vec3 N = nOf(g), P = pAt(vUv, z);
      for(int i = -3; i <= 3; i++){
        vec2 uv = vUv + dir * float(i); float zz = zAt(uv);
        float d = abs(dot(pAt(uv, zz) - P, N)); float w = exp(-float(i * i) / 6.0) * step(d, wpp * 2.5);
        s += texture2D(tA, uv).r * w; k += w;
      }
      gl_FragColor = vec4(k > 0.0 ? s / k : texture2D(tA, vUv).r, 0.0, 0.0, 1.0);
    }`;
  // الطبقة الأخيرة بتنضرب فوق الصورة (0.5 = بلا تغيير، فوقها بيفتّح، تحتها بيغمّق)
  const TOPFS = COMMON + `
    uniform sampler2D tA; uniform float px, kAO, kEdge, kRidge; uniform vec3 bgLo, bgHi;
    float curv(vec4 gc, float zc, vec3 P, vec3 N, float wpp, vec2 o, out float jump){
      vec2 a = vUv + o, b = vUv - o; vec4 ga = texture2D(tG, a), gb = texture2D(tG, b);
      float za = zAt(a), zb = zAt(b); vec3 A = pAt(a, za) - P, B = pAt(b, zb) - P;
      float da = dot(A, N), db = dot(B, N), lim = wpp * px * 1.6 + zc * 2e-5;
      float slope = 1.0 / max(0.18, N.z);                    // الوجه المايل كتير بيفرق عمقه طبيعي
      jump = max(smoothstep(lim, lim * 2.2, -da / 1.0 / slope * 0.9), smoothstep(lim, lim * 2.2, -db / slope * 0.9));
      if(ga.z < 0.5 || gb.z < 0.5){ jump = 1.0; return 0.0; }
      float flat_ = step(max(abs(da), abs(db)), lim * 3.0);
      vec2 u = normalize(o); return (dot(nOf(ga).xy - nOf(gb).xy, u)) * flat_;
    }
    void main(){
      vec4 g = texture2D(tG, vUv);
      if(g.z < 0.5){ gl_FragColor = vec4(mix(bgLo, bgHi, smoothstep(0.0, 1.0, vUv.y)) * 0.5 + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0, 1.0); return; }
      float z = zAt(vUv); if(z > zMax * 0.998){ gl_FragColor = vec4(vec3(0.5), 1.0); return; } vec3 P = pAt(vUv, z), N = nOf(g); float wpp = 2.0 * tanF.y * z * texel.y;
      vec2 e = texel * px; float j1, j2, j3, j4;
      float c = curv(g, z, P, N, wpp, vec2(e.x, 0.0), j1) + curv(g, z, P, N, wpp, vec2(0.0, e.y), j2);
      float c2 = curv(g, z, P, N, wpp, e * 0.7, j3) + curv(g, z, P, N, wpp, vec2(e.x, -e.y) * 0.7, j4);
      c = (c + c2) * 0.5; float out_ = max(max(j1, j2), max(j3, j4) );
      float ridge = clamp(c, 0.0, 1.0), valley = clamp(-c, 0.0, 1.0);
      float ao = mix(1.0, texture2D(tA, vUv).r, kAO);
      float m = ao * (1.0 + kRidge * ridge) * (1.0 - kEdge * valley) * (1.0 - kEdge * 0.72 * out_);
      gl_FragColor = vec4(vec3(clamp(m, 0.0, 2.0) * 0.5), 1.0);
    }`;

  function attach(o){
    const T = o.THREE, r = o.renderer, scene = o.scene, cam = o.camera, ctl = o.controls;
    const opt = Object.assign({ ground: true, keyFollow: true, env: 1, ao: 0.9, edge: 0.62, ridge: 0.42, shadow: 0.55, tune: true, sun: null }, o.options || {});
    const raw = r.render.bind(r), gl = r.getContext(), v2 = r.capabilities.isWebGL2;
    const phone = Math.min(screen.width, screen.height) < 700;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const env = envOf(T, r, opt.envScene); scene.environment = env.texture;

    // أضواء العارض القديمة كانت بتفتّح كل الوجوه نفس الشي: منخفّفها لأن البيئة صارت عم تضوّي
    const key = new T.DirectionalLight(0xfff6ea, opt.sun ? opt.sun.power : 1.0); key.castShadow = true;
    key.shadow.mapSize.set(phone ? 2048 : 4096, phone ? 2048 : 4096); key.shadow.bias = -0.0004; key.shadow.radius = 2;
    if(opt.tune){ scene.traverse(l => { if(l.isHemisphereLight) l.intensity *= 0.18; else if(l.isDirectionalLight) l.intensity *= 0.16; }); }
    scene.add(key); scene.add(key.target);

    const seen = new WeakSet(), box = new T.Box3(), sph = new T.Sphere(), tb = new T.Box3(); let ground = null;
    // تجهيز القطع: ظل، طبقة الزوايا، وتمييز وجه القصّ عن وجه السحب
    function prep(m){
      if(seen.has(m)) return; seen.add(m);
      const mat = Array.isArray(m.material) ? m.material[0] : m.material; if(!mat || m === ground) return;
      const see = mat.transparent && mat.opacity < 0.95;
      if(see){ m.castShadow = false; m.receiveShadow = false; if(opt.tune) glass(m); }
      else { m.castShadow = m.userData.noShadow ? false : true; m.receiveShadow = true; m.layers.enable(LAYER); if(opt.tune) solid(m, mat); }
    }
    function solid(m, mat){
      if(!mat.isMeshStandardMaterial) return;
      const metal = mat.metalness > 0.2; mat.envMapIntensity = (metal ? 1.0 : 0.42) * opt.env;
      if(metal){ mat.metalness = Math.max(mat.metalness, 0.62); mat.roughness = Math.min(0.46, Math.max(0.3, mat.roughness)); mat.color.offsetHSL(0, 0, 0.09); }
      const g = m.geometry; // وجه القصّ (المقطع) أفتح من وجه السحب، متل القطعة المنشورة بالورشة
      if(g.type === 'ExtrudeGeometry' && g.groups.length >= 2 && !g.attributes.color){
        const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(metal ? 0.84 : 0.92);
        g.groups.forEach(q => { if(q.materialIndex === 0) for(let i = q.start; i < q.start + q.count && i < n; i++) c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = metal ? 0.96 : 1.12; });
        g.setAttribute('color', new T.BufferAttribute(c, 3)); mat.vertexColors = true; mat.needsUpdate = true;
      }
    }
    function glass(m){
      const mat = m.material; if(!mat.isMeshStandardMaterial || mat.userData.mzGlass) return; mat.userData.mzGlass = true;
      const g = m.geometry; if(!g.boundingBox) g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3());
      const ax = s.x <= s.y && s.x <= s.z ? 0 : s.y <= s.z ? 1 : 2; const nA = g.attributes.normal, n = nA.count, c = new Float32Array(n * 3);
      for(let i = 0; i < n; i++){ const face = Math.abs([nA.getX(i), nA.getY(i), nA.getZ(i)][ax]) > 0.7; c[i * 3] = face ? 1 : 0.36; c[i * 3 + 1] = face ? 1 : 0.62; c[i * 3 + 2] = face ? 1 : 0.5; }
      if(!g.attributes.color) g.setAttribute('color', new T.BufferAttribute(c, 3));
      mat.vertexColors = true; mat.color.setHex(0xa9cfd2).convertSRGBToLinear(); mat.metalness = 0; mat.roughness = 0.03; mat.envMapIntensity = 1.25 * opt.env; mat.opacity = 0.12;   // نفس زجاج الكرتن وول «شفاف» بالضبط
      glassShader(mat);
    }
    /* 2026-12-25 (حمدي: "بدي زجاج كل السيستم متل زجاج الكرتن وول"): نفس معادلة زجاج curtain-wall.html — صافي، لمعته قوية، وحافته خضرا.
       صفحة الكرتن وول بترسم بألوان ACES وهون العارض بلاها، فمنطبّقها عالزجاج لحاله حتى يطلع نفس اللون واللمعة بلا ما يتغيّر شي بالألمنيوم. */
    function glassShader(mat){
      mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `
        vec3 mzS = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * 2.6; float mzR = clamp(max(mzS.r, max(mzS.g, mzS.b)), 0.0, 0.9), mzE = 0.0;
        #ifdef USE_COLOR
          mzE = vColor.r < 0.6 ? 0.5 : 0.0;
        #endif
        mzE += 0.6 * max(emissive.r, max(emissive.g, emissive.b));   // القطعة المختارة بتضل مبيّنة
        float mzA = clamp(max(diffuseColor.a + mzE, mzR), 0.02, 1.0); vec3 mzD = max(outgoingLight - mzS / 2.6, vec3(0.0));
        gl_FragColor = vec4(mzD * min(1.0, (diffuseColor.a + mzE) / mzA) + mzS / mzA, mzA);
        #ifndef TONE_MAPPING
          vec3 mzC = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * (gl_FragColor.rgb / 0.6);
          mzC = (mzC * (mzC + 0.0245786) - 0.000090537) / (mzC * (0.983729 * mzC + 0.4329510) + 0.238081);
          gl_FragColor.rgb = clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * mzC, 0.0, 1.0);
        #endif`)
        // تنعيم التدرّج: بلا هالسطر بتطلع بقع زهرية خفيفة لما تتراكب كذا لوح (تقريب الألوان لـ 8 بت)
        .replace('#include <dithering_fragment>', 'gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)) + gl_FragCoord.z * 97.0)) - 0.5) / (255.0 * max(gl_FragColor.a, 0.1));'); };
      mat.needsUpdate = true;
    }
    function refresh(){
      box.makeEmpty();
      scene.traverse(m => { if(!m.isMesh || m === ground) return; prep(m); if(!m.visible || m.userData.noBounds) return; if(m.isInstancedMesh) return;
        if(!m.geometry.boundingBox) m.geometry.computeBoundingBox(); tb.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); if(isFinite(tb.min.x)) box.union(tb); });
      if(opt.bounds) box.copy(opt.bounds);
      if(!box.isEmpty()) box.getBoundingSphere(sph);
      if(ground && !box.isEmpty()){ ground.position.set(sph.center.x, box.min.y - sph.radius * 0.012, sph.center.z); ground.scale.setScalar(sph.radius * 9); }
    }
    if(opt.ground){
      const gm = new T.ShadowMaterial({ opacity: 0.2, transparent: true, depthWrite: false });
      ground = new T.Mesh(new T.PlaneGeometry(1, 1), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.renderOrder = -5; ground.raycast = () => {}; scene.add(ground);
    }

    // ---- طبقة الزوايا ----
    const okRT = v2 && (r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'));
    let on = okRT && opt.overlay !== false, tG, tA, tB, qs, qc, quad, mG, mAO, mBl, mTop, sw = 0, sh = 0, level = 0;
    const size = new T.Vector2();
    if(on){
      const rt = (w, h, t) => new T.WebGLRenderTarget(w, h, { minFilter: t ? T.NearestFilter : T.LinearFilter, magFilter: t ? T.NearestFilter : T.LinearFilter, format: T.RGBAFormat, type: t || T.UnsignedByteType, depthBuffer: !!t, stencilBuffer: !!t /* مع stencil بيصير العمق 24 بت بدل 16، وإلا بتطلع نقط على الوجوه الرفيعة */, generateMipmaps: false });
      tG = rt(4, 4, T.HalfFloatType); tA = rt(4, 4); tB = rt(4, 4);
      const U = () => ({ tG: { value: tG.texture }, tA: { value: null }, texel: { value: new T.Vector2() }, tanF: { value: new T.Vector2() }, zMax: { value: 1 } });
      const q = (fs, u, extra) => new T.ShaderMaterial(Object.assign({ vertexShader: QVS, fragmentShader: fs, uniforms: Object.assign(U(), u), depthTest: false, depthWrite: false, toneMapped: false }, extra));
      mG = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { zMax: { value: 1 } }, side: T.DoubleSide, clipping: true, toneMapped: false, blending: T.NoBlending });
      mAO = q(AOFS, { rPx: { value: 30 }, rMax: { value: 1e6 }, frame: { value: 0 } }, { defines: { NS: phone ? 12 : 18 } });
      mBl = q(BLURFS, { dir: { value: new T.Vector2() } });
      mTop = q(TOPFS, { px: { value: 1 }, kAO: { value: opt.ao }, kEdge: { value: opt.edge }, kRidge: { value: opt.ridge }, bgLo: { value: new T.Vector3(...(opt.bgLo || [0.86, 0.88, 0.9])) }, bgHi: { value: new T.Vector3(...(opt.bgHi || [1, 1, 1])) } },
        { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.DstColorFactor, blendDst: T.SrcColorFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
      quad = new T.Mesh(new T.PlaneGeometry(2, 2), mAO); quad.frustumCulled = false; qs = new T.Scene(); qs.add(quad); qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    const pass = (mat, target) => { quad.material = mat; r.setRenderTarget(target); raw(qs, qc); };

    // ---- الظل بيلحق الزوم ----
    const ld = new T.Vector3(), up = new T.Vector3(0, 1, 0), tgt = new T.Vector3(), az = new T.Vector3();
    function light(camera){
      const t = ctl ? ctl.target : sph.center, dist = camera.position.distanceTo(t), vis = dist * Math.tan((camera.fov || 35) * Math.PI / 360) * Math.max(1, camera.aspect || 1);
      const R = Math.max(1e-3, Math.min(sph.radius * 1.02 || 1, vis * 1.7)); tgt.copy(R >= sph.radius ? sph.center : t);
      if(opt.sun) ld.set(...opt.sun.dir).normalize();
      else { az.copy(camera.position).sub(t); const a = Math.atan2(az.x, az.z) - 0.78; ld.set(Math.sin(a) * 0.78, 0.82, Math.cos(a) * 0.78).normalize(); }
      const far = sph.radius * 2 + tgt.distanceTo(sph.center) + 1;
      key.position.copy(tgt).addScaledVector(ld, far); key.target.position.copy(tgt); key.target.updateMatrixWorld();
      const c = key.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = Math.max(0.01, far - sph.radius * 2.2 - tgt.distanceTo(sph.center)); c.far = far * 2 + sph.radius; c.updateProjectionMatrix();
      key.shadow.normalBias = 2 * R / key.shadow.mapSize.x * 1.3;
    }

    const shadowSize = (v) => { const sm = key.shadow; if(sm.mapSize.x <= v) return; sm.mapSize.set(v, v); if(sm.map){ sm.map.dispose(); sm.map = null; } };
    let n = 0, tAvg = 0, last = 0, ctx = { active: true };
    function frame(s, camera){
      if(s !== scene || r.getRenderTarget() || !ctx.active) return raw(s, camera);
      if(n++ % 20 === 0 && !opt.manual) refresh(); light(camera);
      if(ground) ground.visible = camera.position.y > ground.position.y;
      raw(scene, camera);
      const now = performance.now(), dt = now - last; last = now; if(dt < 1500){ tAvg = tAvg ? tAvg * 0.94 + dt * 0.06 : dt; }
      // جهاز ضعيف: منخفّف دقّة طبقة الزوايا بدل ما تقطّع الحركة
      if(n > 5 && n % 5 === 0 && tAvg > 170 && !opt.fixed && opt.canOff !== false && level < 4){ if(level < 3){ level = 3; on = false; shadowSize(1024); } else { level = 4; key.castShadow = false; } tAvg = 0; }   // بلا كرت شاشة: منرجع فوراً للرسم الخفيف
      if(n > 40 && n % 30 === 0 && !opt.fixed){ if(tAvg > 55 && level < 2){ level++; tAvg = 0; sw = 0; if(level === 1) shadowSize(2048); } else if(tAvg > 90 && level === 2 && on && opt.canOff !== false){ level = 3; on = false; shadowSize(1024); } }
      if(on) overlay(camera);
    }
    function overlay(camera){
      r.getDrawingBufferSize(size); const pr = r.getPixelRatio(), k = Math.min(1, (level === 0 ? 2 : level === 1 ? 1.25 : 0.9) / pr), w = Math.max(2, Math.round(size.x * k)), h = Math.max(2, Math.round(size.y * k));
      if(w !== sw || h !== sh){ sw = w; sh = h; tG.setSize(w, h); const hw = Math.ceil(w / (level ? 2 : 1.5)), hh = Math.ceil(h / (level ? 2 : 1.5)); tA.setSize(hw, hh); tB.setSize(hw, hh); }
      const tn = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1), zMax = camera.position.distanceTo(sph.center) + sph.radius * (opt.reach || 1.4) + 1, css = pr * k;
      [mAO, mBl, mTop].forEach(m => { m.uniforms.texel.value.set(1 / w, 1 / h); m.uniforms.tanF.value.set(tn * camera.aspect, tn); m.uniforms.zMax.value = zMax; }); mG.uniforms.zMax.value = zMax;
      mAO.uniforms.rPx.value = 34 * css; mAO.uniforms.rMax.value = opt.aoMax || sph.radius * 0.5; mTop.uniforms.px.value = Math.max(1, 0.75 * css);
      const au = r.shadowMap.autoUpdate, ac = r.autoClear, bg = scene.background, ov = scene.overrideMaterial, mask = camera.layers.mask, cc = r.getClearColor(new T.Color()), ca = r.getClearAlpha(), en = scene.environment;
      r.shadowMap.autoUpdate = false; r.autoClear = true; scene.background = null; scene.overrideMaterial = mG; camera.layers.set(LAYER); r.setClearColor(0x000000, 0);
      const gv = ground && ground.visible; if(ground) ground.visible = false;
      try{
        r.setRenderTarget(tG); raw(scene, camera);
        scene.overrideMaterial = ov; const cp = r.clippingPlanes; r.clippingPlanes = [];
        pass(mAO, tA); mBl.uniforms.tA.value = tA.texture; mBl.uniforms.dir.value.set(1.5 / w, 0); pass(mBl, tB); mBl.uniforms.tA.value = tB.texture; mBl.uniforms.dir.value.set(0, 1.5 / h); pass(mBl, tA);
        r.autoClear = false; mTop.uniforms.tA.value = tA.texture; pass(mTop, null); r.clippingPlanes = cp;
      } catch(e){ on = false; console.warn('[look]', e); }
      r.setRenderTarget(null); scene.overrideMaterial = ov; scene.background = bg; scene.environment = en; camera.layers.mask = mask; r.setClearColor(cc, ca); r.shadowMap.autoUpdate = au; r.autoClear = ac; if(ground) ground.visible = gv;
    }
    r.render = frame; refresh();
    const api = { key, env, refresh, glassShader, state: () => ({ overlay: on, level, ms: Math.round(tAvg), shadowR: key.shadow.camera.right, radius: sph.radius }), set: (k, v) => { opt[k] = v; if(mTop){ mTop.uniforms.kAO.value = opt.ao; mTop.uniforms.kEdge.value = opt.edge; mTop.uniforms.kRidge.value = opt.ridge; if(opt.bgLo) mTop.uniforms.bgLo.value.set(...opt.bgLo); if(opt.bgHi) mTop.uniforms.bgHi.value.set(...opt.bgHi); } }, opt, makeEnv: (f) => envOf(T, r, f), active: (v) => { ctx.active = v; },
      dispose(){ r.render = raw; if(on) [tG, tA, tB].forEach(x => x.dispose()); } };
    scene.userData.look = api; return api;
  }
  window.MZLook = { attach, VERSION: 1 };
})();
