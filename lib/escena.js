(function () { /* AUGE — "Una tarde en Auge": escena 3D guiada por el scroll (IIFE, sin módulos) */
  'use strict';

  var sec = document.getElementById('tarde');
  if (!sec) return;
  var holder = sec.querySelector('.tarde-canvas');
  var caps = Array.prototype.slice.call(sec.querySelectorAll('.tarde-cap'));
  var bar = sec.querySelector('.tarde-bar i');
  var started = false;

  function hasWebGL() {
    try { var c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }
    catch (e) { return false; }
  }
  if (!holder || !hasWebGL()) return; /* sin WebGL: queda la versión estática en HTML */

  /* Carga Three.js solo cuando la sección se acerca */
  function loadThree(cb) {
    if (window.THREE) return cb();
    var s = document.createElement('script');
    s.src = 'lib/three.min.js?v=20261219'; s.async = true;
    s.onload = cb; s.onerror = function () {};
    document.head.appendChild(s);
  }
  var io = new IntersectionObserver(function (en) {
    if (en[0].isIntersecting && !started) { started = true; io.disconnect(); loadThree(function () { try { build(); } catch (e) { if (window.console) console.warn('[auge] escena', e); sec.classList.remove('is-3d'); } }); }
  }, { rootMargin: '900px 0px' });
  io.observe(sec);

  /* ---------- utilidades ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function build() {
    var T = window.THREE;
    var isMobile = window.matchMedia('(max-width: 767px)').matches;

    var renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75));
    renderer.shadowMap.enabled = !isMobile;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    holder.appendChild(renderer.domElement);

    var scene = new T.Scene();
    var HORIZON = 0xe9a66a;
    scene.background = new T.Color(0x0e2f4b);
    scene.fog = new T.Fog(0xc7907a, 260, 1400);

    var camera = new T.PerspectiveCamera(45, 1, 0.05, 1500);

    /* ---------- materiales ---------- */
    function mat(c, o) { o = o || {}; o.color = c; if (o.flatShading === undefined) o.flatShading = true; return new T.MeshStandardMaterial(o); }
    var M = {
      floor: mat(0x8a5a3b, { roughness: .8 }), wall: mat(0x1b3550, { roughness: 1 }),
      wood: mat(0x6b3f24, { roughness: .7 }), woodL: mat(0x9a6a42, { roughness: .7 }),
      frame: mat(0x1a1a1a, { roughness: .5 }), fabric: mat(0xf2c14e, { roughness: 1, side: T.DoubleSide, emissive: 0x3a2a00 }),
      leaf: mat(0x7fbf3f, { emissive: 0x1d3a08 }), ring: mat(0xffd98a, { emissive: 0xffb84a, emissiveIntensity: .9 }),
      skin: mat(0xc98d64), skin2: mat(0xb37752), hair: mat(0x1e140f), hair2: mat(0x3a2418),
      shirt: mat(0xf4efe3), dress: mat(0xb5473a), jeans: mat(0x243b5c), pants: mat(0x2c2c2c), shoe: mat(0x221812),
      eye: new T.MeshBasicMaterial({ color: 0x1a1010 }), mouth: new T.MeshBasicMaterial({ color: 0x6a2222 }),
      plate: mat(0xf7f3ea, { flatShading: false, roughness: .4 }), meat: mat(0x5a2814), bone: mat(0xe8dcc0),
      potato: mat(0xe0a24a), green: mat(0x5fa83a), sour: mat(0xf3e1b0, { emissive: 0x3a2e10 }),
      glass: new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .35, roughness: .1, metalness: .1 }),
      pane: new T.MeshStandardMaterial({ color: 0xbfd8ff, transparent: true, opacity: .14, roughness: .05, metalness: .2, side: T.DoubleSide }),
      pot: mat(0x2b2b2b), spike: mat(0x5c8c3a), sofa: mat(0xd9c3a0)
    };

    /* ---------- luces ---------- */
    var hemi = new T.HemisphereLight(0xffd7b0, 0x1b2a3a, .75); scene.add(hemi);
    var sun = new T.DirectionalLight(0xffb36b, 1.15);
    sun.position.set(-40, 30, -60); sun.castShadow = !isMobile;
    sun.shadow.mapSize.set(1024, 1024);
    var sc = sun.shadow.camera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 200;
    sun.target.position.set(0, 0, -2); scene.add(sun); scene.add(sun.target);

    /* ---------- cielo ---------- */
    var sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(0x0b2438) }, mid: { value: new T.Color(0x6a5a7a) }, bot: { value: new T.Color(HORIZON) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h>0.12 ? mix(mid, top, smoothstep(0.12,0.6,h)) : mix(bot, mid, smoothstep(-0.02,0.12,h)); gl_FragColor = vec4(c,1.0); }'
    }));
    scene.add(sky);
    var sunDisk = new T.Mesh(new T.CircleGeometry(16, 32), new T.MeshBasicMaterial({ color: 0xffd28a, fog: false }));
    sunDisk.position.set(-160, 26, -520); sunDisk.lookAt(0, 0, 0); scene.add(sunDisk);

    /* ---------- el salón ---------- */
    var room = new T.Group(); scene.add(room);
    var floor = new T.Mesh(new T.BoxGeometry(16, .2, 13), M.floor); floor.position.set(1, -.1, -.5); floor.receiveShadow = true; room.add(floor);
    for (var i = 0; i < 16; i++) { var line = new T.Mesh(new T.BoxGeometry(16, .005, .02), M.wood); line.position.set(1, .002, -6.8 + i * .8); room.add(line); }
    var wallR = new T.Mesh(new T.BoxGeometry(.2, 3.8, 13), M.wall); wallR.position.set(9, 1.9, -.5); room.add(wallR);
    var wallL = new T.Mesh(new T.BoxGeometry(.2, 3.8, 13), M.wall); wallL.position.set(-7, 1.9, -.5); room.add(wallL);
    /* puerta con luz cálida */
    var door = new T.Mesh(new T.PlaneGeometry(1.8, 2.6), new T.MeshBasicMaterial({ color: 0xffd9a0 }));
    door.position.set(8.89, 1.3, 2.2); door.rotation.y = -Math.PI / 2; room.add(door);
    var dl = new T.PointLight(0xffc27a, 1.2, 7, 2); dl.position.set(8, 1.8, 2.2); room.add(dl);

    /* techo de tela amarilla ondulada (como el salón real) */
    for (var f = 0; f < 6; f++) {
      var g = new T.PlaneGeometry(16, 1.4, 48, 4), pa = g.attributes.position;
      for (var v = 0; v < pa.count; v++) { var x = pa.getX(v), y = pa.getY(v); pa.setZ(v, Math.sin(x * 1.3 + f) * .12 + (y < 0 ? -.25 : 0)); }
      g.computeVertexNormals();
      var cloth = new T.Mesh(g, M.fabric); cloth.rotation.x = Math.PI / 2 + .25; cloth.position.set(1, 3.6, -6 + f * 2.1); room.add(cloth);
    }

    /* ventanal: marcos y vidrios; los dos del centro se abren */
    var win = new T.Group(); win.position.z = -6; room.add(win);
    var paneL, paneR;
    for (var k = -4; k <= 5; k++) {
      var post = new T.Mesh(new T.BoxGeometry(.07, 3.6, .1), M.frame); post.position.set(k * 1.6, 1.8, 0); win.add(post);
    }
    [0.05, 1.1, 3.55].forEach(function (yy) { var b = new T.Mesh(new T.BoxGeometry(16, .07, .1), M.frame); b.position.set(.8, yy, 0); win.add(b); });
    for (var q = -4; q < 5; q++) {
      var pn = new T.Mesh(new T.PlaneGeometry(1.56, 3.45), M.pane); pn.position.set(q * 1.6 + .8, 1.8, .02); win.add(pn);
      if (q === -1) paneL = pn; if (q === 0) paneR = pn;
    }
    /* baranda exterior */
    var rail = new T.Mesh(new T.BoxGeometry(16, .05, .05), M.frame); rail.position.set(.8, 1.05, -6.6); room.add(rail);

    /* aros colgantes con plantas */
    var leafGeo = new T.IcosahedronGeometry(.11, 0);
    function aro(x, z, r) {
      var gr = new T.Group(); gr.position.set(x, 2.75, z);
      var ring = new T.Mesh(new T.TorusGeometry(r, .03, 6, 40), M.ring); ring.rotation.x = Math.PI / 2; gr.add(ring);
      var R = rnd(Math.round(x * 100 + z * 10 + 500));
      for (var n = 0; n < 46; n++) {
        var a = n / 46 * Math.PI * 2, l = new T.Mesh(leafGeo, M.leaf);
        l.position.set(Math.cos(a) * r, -.05 - R() * .35, Math.sin(a) * r); l.scale.set(1, 1 + R() * 1.6, 1); l.rotation.set(R(), R(), R()); gr.add(l);
      }
      [-1, 1].forEach(function (s) { var c = new T.Mesh(new T.CylinderGeometry(.004, .004, 1.2), M.frame); c.position.set(s * r * .7, .6, 0); gr.add(c); });
      var pl = new T.PointLight(0xffc070, .9, 5, 2); pl.position.y = -.25; gr.add(pl);
      room.add(gr); return gr;
    }
    aro(0, -3.3, .75); aro(-3.4, -2.6, .6); aro(3.6, -2.4, .65); aro(5.5, 1, .55);

    /* lámparas tipo flor */
    function flor(x, y, z) {
      var c = new T.Mesh(new T.ConeGeometry(.28, .14, 8, 1, true), mat(0xf0b45a, { side: T.DoubleSide, emissive: 0xc77a20, emissiveIntensity: .7 }));
      c.position.set(x, y, z); room.add(c);
      var w = new T.Mesh(new T.CylinderGeometry(.004, .004, 3.6 - y), M.frame); w.position.set(x, (3.6 + y) / 2, z); room.add(w);
    }
    flor(-1.8, 2.1, -4.8); flor(2.2, 2.25, -4.6); flor(4.6, 2.0, -3.8); flor(-4.6, 2.2, -4.2);

    /* plantas en macetas junto al vidrio */
    function maceta(x, z, s) {
      var gr = new T.Group(); gr.position.set(x, 0, z); gr.scale.setScalar(s);
      var p = new T.Mesh(new T.CylinderGeometry(.28, .22, .5, 8), M.pot); p.position.y = .25; gr.add(p);
      var R = rnd(Math.round(x * 31 + z * 17 + 99));
      for (var n = 0; n < 9; n++) { var sp = new T.Mesh(new T.ConeGeometry(.06, 1.1 + R() * .6, 4), M.spike); sp.position.set((R() - .5) * .3, 1, (R() - .5) * .3); sp.rotation.set((R() - .5) * .7, 0, (R() - .5) * .7); gr.add(sp); }
      room.add(gr);
    }
    maceta(-2.6, -5.5, 1); maceta(2.7, -5.4, .9); maceta(6.2, -5.3, 1.1); maceta(-5.8, -5.4, 1);

    /* otras mesas con sillones (ambiente) */
    function mesa(x, z, r, chairs) {
      var gr = new T.Group(); gr.position.set(x, 0, z);
      var top = new T.Mesh(new T.CylinderGeometry(r, r, .05, 28), M.woodL); top.position.y = .76; top.castShadow = top.receiveShadow = true; gr.add(top);
      var leg = new T.Mesh(new T.CylinderGeometry(.05, .05, .74, 8), M.frame); leg.position.y = .37; gr.add(leg);
      var base = new T.Mesh(new T.CylinderGeometry(.28, .3, .03, 16), M.frame); base.position.y = .015; gr.add(base);
      (chairs || []).forEach(function (cx) {
        var ch = new T.Group(); ch.position.set(cx, 0, 0);
        var seat = new T.Mesh(new T.BoxGeometry(.48, .06, .46), M.wood); seat.position.y = .46; seat.castShadow = true; ch.add(seat);
        var back = new T.Mesh(new T.BoxGeometry(.06, .5, .46), M.wood); back.position.set(cx > 0 ? .24 : -.24, .74, 0); ch.add(back);
        [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].forEach(function (l) { var lg = new T.Mesh(new T.BoxGeometry(.04, .46, .04), M.wood); lg.position.set(l[0], .23, l[1]); ch.add(lg); });
        gr.add(ch);
      });
      room.add(gr); return gr;
    }
    var TABLE = { x: 0, z: -3.4 };
    mesa(TABLE.x, TABLE.z, .55, [-.88, .88]);
    mesa(-3.4, -2.6, .5, [-.8, .8]); mesa(3.6, -2.4, .5, [-.8, .8]); mesa(-4.2, 1.2, .5, [-.8, .8]);
    var sofa = new T.Mesh(new T.BoxGeometry(3.2, .45, .7), M.sofa); sofa.position.set(-6.4, .22, 0); sofa.rotation.y = Math.PI / 2; room.add(sofa);

    /* ---------- personajes ---------- */
    function capsule(r, l, m) { var c = new T.Mesh(new T.CapsuleGeometry(r, l, 4, 10), m); c.castShadow = true; return c; }
    function person(o) {
      var P = { root: new T.Group() };
      P.root.scale.setScalar(o.scale || 1);
      P.hips = new T.Group(); P.hips.position.y = .9; P.root.add(P.hips);
      function leg(side) {
        var th = new T.Group(); th.position.x = side * .11; P.hips.add(th);
        var a = capsule(.075, .32, o.legs); a.position.y = -.22; th.add(a);
        var kn = new T.Group(); kn.position.y = -.44; th.add(kn);
        var b = capsule(.065, .3, o.legs); b.position.y = -.2; kn.add(b);
        var s = new T.Mesh(new T.BoxGeometry(.11, .07, .22), M.shoe); s.position.set(0, -.42, .05); s.castShadow = true; kn.add(s);
        return { th: th, kn: kn };
      }
      P.lL = leg(-1); P.lR = leg(1);
      P.torso = new T.Group(); P.hips.add(P.torso);
      var body = o.dress ? new T.Mesh(new T.CylinderGeometry(.17, .27, .72, 12), o.top) : capsule(.19, .36, o.top);
      body.position.y = o.dress ? .22 : .32; body.castShadow = true; P.torso.add(body);
      if (o.dress) { var bust = capsule(.17, .22, o.top); bust.position.y = .46; P.torso.add(bust); }
      function arm(side) {
        var sh = new T.Group(); sh.position.set(side * .25, .6, 0); P.torso.add(sh);
        var u = capsule(.058, .2, o.sleeve || o.top); u.position.y = -.15; sh.add(u);
        var el = new T.Group(); el.position.y = -.3; sh.add(el);
        var fo = capsule(.05, .2, o.skin); fo.position.y = -.14; el.add(fo);
        var h = new T.Group(); h.position.y = -.3; el.add(h);
        var hm = new T.Mesh(new T.SphereGeometry(.055, 10, 8), o.skin); h.add(hm);
        return { sh: sh, el: el, hand: h };
      }
      P.aL = arm(-1); P.aR = arm(1);
      P.neck = new T.Group(); P.neck.position.y = .72; P.torso.add(P.neck);
      var nk = capsule(.06, .06, o.skin); nk.position.y = .04; P.neck.add(nk);
      P.head = new T.Group(); P.head.position.y = .24; P.neck.add(P.head);
      var hd = new T.Mesh(new T.SphereGeometry(.17, 20, 16), o.skin); hd.scale.set(1, 1.08, 1); hd.castShadow = true; P.head.add(hd);
      var hairTop = new T.Mesh(new T.SphereGeometry(.18, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), o.hairM); hairTop.position.set(0, .015, -.03); hairTop.rotation.x = .45; P.head.add(hairTop);
      if (o.long) { var lh = capsule(.15, .3, o.hairM); lh.position.set(0, -.16, -.09); lh.scale.set(1.05, 1, .6); P.head.add(lh); }
      [-1, 1].forEach(function (s) { var e = new T.Mesh(new T.SphereGeometry(.02, 8, 6), M.eye); e.position.set(s * .065, .02, .155); P.head.add(e); });
      P.mouth = new T.Mesh(new T.CircleGeometry(.042, 14, Math.PI, Math.PI), M.mouth); P.mouth.position.set(0, -.06, .163); P.mouth.rotation.x = -.35; P.head.add(P.mouth);
      scene.add(P.root);
      return P;
    }
    var ella = person({ top: M.dress, dress: true, legs: M.skin, sleeve: M.dress, skin: M.skin, hairM: M.hair, long: true, scale: .95 });
    var el = person({ top: M.shirt, legs: M.jeans, skin: M.skin2, hairM: M.hair2, scale: 1 });

    /* copas de pisco sour en las manos */
    function copa() {
      var gr = new T.Group();
      var pts = [new T.Vector2(.0, 0), new T.Vector2(.045, 0), new T.Vector2(.008, .01), new T.Vector2(.008, .1), new T.Vector2(.07, .16), new T.Vector2(.075, .17)];
      var cg = new T.Mesh(new T.LatheGeometry(pts, 16), M.glass); gr.add(cg);
      var liq = new T.Mesh(new T.CylinderGeometry(.068, .01, .055, 16), M.sour); liq.position.y = .135; gr.add(liq);
      gr.scale.setScalar(0); return gr;
    }
    var copaA = copa(), copaB = copa();
    ella.aR.hand.add(copaA); el.aL.hand.add(copaB);
    copaA.position.set(0, -.02, .04); copaB.position.set(0, -.02, .04);

    /* platos: costillar con papas */
    function plato(x) {
      var gr = new T.Group(); gr.position.set(TABLE.x + x, .79, TABLE.z);
      var p = new T.Mesh(new T.CylinderGeometry(.19, .15, .025, 24), M.plate); p.receiveShadow = true; gr.add(p);
      var m = capsule(.05, .14, M.meat); m.rotation.z = Math.PI / 2; m.rotation.y = .5; m.position.set(0, .045, .01); m.scale.set(1, 1, .8); gr.add(m);
      for (var b = 0; b < 3; b++) { var bo = new T.Mesh(new T.CylinderGeometry(.009, .009, .12, 6), M.bone); bo.rotation.z = Math.PI / 2 - .3; bo.position.set(.1, .06, -.03 + b * .03); gr.add(bo); }
      for (var t = 0; t < 4; t++) { var po = new T.Mesh(new T.SphereGeometry(.032, 8, 6), M.potato); po.position.set(-.09 + (t % 2) * .05, .035, .07 - Math.floor(t / 2) * .05); gr.add(po); }
      var sa = new T.Mesh(new T.IcosahedronGeometry(.04, 0), M.green); sa.position.set(-.04, .04, -.09); gr.add(sa);
      gr.scale.setScalar(0); room.add(gr); return gr;
    }
    var platoA = plato(-.3), platoB = plato(.3);

    /* chispas del brindis */
    var sparks = new T.Group(); scene.add(sparks);
    var sparkM = new T.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0 });
    var sparkDirs = [];
    for (var s = 0; s < 14; s++) {
      var sp = new T.Mesh(new T.OctahedronGeometry(.018, 0), sparkM); sparks.add(sp);
      var a1 = s / 14 * Math.PI * 2; sparkDirs.push(new T.Vector3(Math.cos(a1), .6 + Math.sin(s * 3.1) * .5, Math.sin(a1)).normalize());
    }

    /* ---------- exterior: valle, ciudad y volcanes ---------- */
    var outside = new T.Group(); scene.add(outside);
    (function () {
      var cv = document.createElement('canvas'); cv.width = cv.height = 512; var cx = cv.getContext('2d'); var R = rnd(7);
      var tones = ['#6f9a3c', '#86ad49', '#5a8434', '#a39a5c', '#94b25a', '#7c7146'];
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) { cx.fillStyle = tones[Math.floor(R() * tones.length)]; cx.fillRect(x * 32, y * 32 + (R() - .5) * 6, 33, 33); }
      var tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(10, 10);
      var gg = new T.PlaneGeometry(1400, 1400, 70, 70), gp = gg.attributes.position;
      for (var i2 = 0; i2 < gp.count; i2++) { var X = gp.getX(i2), Y = gp.getY(i2); gp.setZ(i2, Math.sin(X * .02) * 1.5 + Math.cos(Y * .025) * 1.5 + (Y > 30 ? (Y - 30) * .05 : 0)); }
      gg.computeVertexNormals();
      var ground = new T.Mesh(gg, new T.MeshStandardMaterial({ map: tex, roughness: 1, flatShading: true }));
      ground.rotation.x = -Math.PI / 2; ground.position.set(0, -14, -300); outside.add(ground);
      /* ladera del mirador */
      var cliff = new T.Mesh(new T.BoxGeometry(60, 14, 8), mat(0x7a6a52)); cliff.position.set(0, -7, -9); outside.add(cliff);
      /* árboles */
      var R2 = rnd(11), treeG = new T.ConeGeometry(1.4, 4, 6), trees = new T.InstancedMesh(treeG, mat(0x3f6e2a), 260), m4 = new T.Matrix4();
      for (var t = 0; t < 260; t++) { m4.makeTranslation((R2() - .5) * 260, -12, -20 - R2() * 120); trees.setMatrixAt(t, m4); }
      outside.add(trees);
      /* ciudad */
      var R3 = rnd(23), bG = new T.BoxGeometry(1, 1, 1), city = new T.InstancedMesh(bG, mat(0xe8dccb), 700), col = new T.Color();
      var hues = [0xefe6d6, 0xe3c9a8, 0xd9b48a, 0xf2efe8, 0xc9a27e];
      for (var b = 0; b < 700; b++) {
        var w = 2 + R3() * 4, h = 2 + R3() * 6, d = 2 + R3() * 4;
        m4.compose(new T.Vector3((R3() - .5) * 420, -13 + h / 2, -120 - R3() * 170), new T.Quaternion(), new T.Vector3(w, h, d));
        city.setMatrixAt(b, m4); city.setColorAt(b, col.setHex(hues[b % hues.length]));
      }
      outside.add(city);
      /* luces de la ciudad al anochecer */
      var R4 = rnd(5), lights = new T.InstancedMesh(new T.SphereGeometry(.35, 6, 4), new T.MeshBasicMaterial({ color: 0xffc46b, fog: false }), 420);
      for (var l = 0; l < 420; l++) { m4.makeTranslation((R4() - .5) * 420, -9 + R4() * 3, -110 - R4() * 180); lights.setMatrixAt(l, m4); }
      lights.material.transparent = true; lights.material.opacity = 0; outside.add(lights);
      outside.userData.lights = lights;
    })();

    function volcan(r, h, x, z, seed, snow, crater) {
      var g = new T.ConeGeometry(r, h, 28, 10, true), p = g.attributes.position, R = rnd(seed), cols = [];
      for (var i3 = 0; i3 < p.count; i3++) {
        var y = p.getY(i3) + h / 2, k = y / h;
        if (k < .97) { p.setX(i3, p.getX(i3) * (1 + (R() - .5) * .08)); p.setZ(i3, p.getZ(i3) * (1 + (R() - .5) * .08)); p.setY(i3, p.getY(i3) + (R() - .5) * h * .015); }
        if (crater && k > .9) p.setY(i3, h * .9 - h / 2 + (R() - .5) * .5);
        var isSnow = k > snow + (R() - .5) * .06, c = new T.Color(isSnow ? 0xffffff : (k > .5 ? 0x8a7563 : 0x6d5a4a));
        var gain = isSnow ? 1.6 : 1; cols.push(c.r * gain, c.g * gain, c.b * gain);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.computeVertexNormals();
      var m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
      m.position.set(x, h / 2 - 14, z); outside.add(m); return m;
    }
    var MISTI = new T.Vector3(18, 0, -330);
    volcan(120, 118, MISTI.x, MISTI.z, 3, .72, true);              /* Misti */
    /* marca dorada sobre el cráter del Misti */
    var marca = new T.Group(); marca.position.set(MISTI.x, 104, MISTI.z);
    var mm = new T.MeshBasicMaterial({ color: 0xffcf7a, transparent: true, opacity: 0, fog: false, side: T.DoubleSide });
    var anillo = new T.Mesh(new T.TorusGeometry(9, .5, 8, 64), mm); anillo.rotation.x = Math.PI / 2; marca.add(anillo);
    var anillo2 = new T.Mesh(new T.TorusGeometry(14, .25, 8, 64), mm); anillo2.rotation.x = Math.PI / 2; marca.add(anillo2);
    var haz = new T.Mesh(new T.CylinderGeometry(.35, .35, 40, 8), mm); haz.position.y = 12; marca.add(haz);
    var punta = new T.Mesh(new T.ConeGeometry(2.2, 5, 4), mm); punta.position.y = 34; punta.rotation.x = Math.PI; marca.add(punta);
    scene.add(marca);
    volcan(150, 88, -230, -380, 9, .8, false);                   /* Chachani */
    volcan(110, 70, -150, -420, 4, .9, false);
    volcan(120, 52, 230, -360, 13, 2, false);                     /* Pichu Pichu */
    volcan(90, 44, 320, -330, 17, 2, false);

    /* ---------- cámara guiada por scroll ---------- */
    var KEYS = [
      /* p,    posición,            mira a */
      [0.00, [2.0, 2.1, 7.6], [7.0, 1.2, 1.8]],
      [0.14, [1.2, 2.1, 5.6], [4.2, 1.0, 0.2]],
      [0.28, [0.0, 2.0, 1.9], [0.0, 1.05, -3.4]],
      [0.42, [0.25, 1.55, -1.45], [0.0, 1.3, -3.4]],
      [0.58, [-0.7, 1.5, -1.7], [0.05, 1.2, -3.4]],
      [0.70, [1.7, 1.6, -1.3], [-0.9, 2.0, -9]],
      [0.80, [0.0, 1.9, -5.0], [4.0, 10, -120]],
      [0.90, [2.0, 4.0, -40], [12, 40, -300]],
      [1.00, [6.0, 12.0, -110], [MISTI.x, 92, MISTI.z]]
    ];
    var posCurve = new T.CatmullRomCurve3(KEYS.map(function (k) { return new T.Vector3().fromArray(k[1]); }), false, 'centripetal');
    var tgtCurve = new T.CatmullRomCurve3(KEYS.map(function (k) { return new T.Vector3().fromArray(k[2]); }), false, 'centripetal');
    function camAt(p) {
      var i4 = 0; while (i4 < KEYS.length - 2 && p > KEYS[i4 + 1][0]) i4++;
      var t = ease(seg(p, KEYS[i4][0], KEYS[i4 + 1][0])), u = (i4 + t) / (KEYS.length - 1);
      var pos = posCurve.getPoint(u), tgt = tgtCurve.getPoint(u);
      /* en celular (vertical) la cámara se aleja un poco para que entren los dos */
      if (camera.aspect < .8) { var k = 1 + .45 * (1 - ease(seg(p, .66, .78))); pos.sub(tgt).multiplyScalar(k).add(tgt); }
      return { pos: pos, tgt: tgt };
    }

    /* recorridos de entrada (de la puerta a cada silla) */
    var pathElla = new T.CatmullRomCurve3([new T.Vector3(8.6, 0, 2.0), new T.Vector3(4.5, 0, .9), new T.Vector3(1.4, 0, -.9), new T.Vector3(-.4, 0, -2.2), new T.Vector3(-.88, 0, -3.4)]);
    var pathEl = new T.CatmullRomCurve3([new T.Vector3(8.6, 0, 2.6), new T.Vector3(5, 0, 1.6), new T.Vector3(2.6, 0, -.6), new T.Vector3(1.3, 0, -2.2), new T.Vector3(.88, 0, -3.4)]);
    var lenElla = pathElla.getLength(), lenEl = pathEl.getLength();

    function pose(P, o) {
      P.root.position.copy(o.pos); P.root.rotation.y = o.rot;
      P.hips.position.y = o.hipY;
      P.lL.th.rotation.x = o.thL; P.lR.th.rotation.x = o.thR; P.lL.kn.rotation.x = o.knL; P.lR.kn.rotation.x = o.knR;
      P.torso.rotation.set(o.lean || 0, o.twist || 0, 0);
      P.aL.sh.rotation.set(o.shL, 0, o.shLz || .08); P.aR.sh.rotation.set(o.shR, 0, -(o.shRz || .08));
      P.aL.el.rotation.x = o.elL || 0; P.aR.el.rotation.x = o.elR || 0;
      P.head.rotation.set(o.headX || 0, o.headY || 0, o.headZ || 0);
      P.mouth.scale.set(1, (o.mouth || 1) * .45, 1);
      P.root.position.y = o.bob || 0;
    }

    var tmp = new T.Vector3(), clock = new T.Clock();
    function animate(p, time) {
      /* --- entrada y caminata --- */
      var walk = [
        { P: ella, path: pathElla, len: lenElla, a: .03, b: .22, seat: -.88, face: Math.PI / 2, side: -1 },
        { P: el, path: pathEl, len: lenEl, a: .05, b: .23, seat: .88, face: -Math.PI / 2, side: 1 }
      ];
      var sit = ease(seg(p, .22, .29));
      walk.forEach(function (w) {
        var t = seg(p, w.a, w.b), et = ease(t);
        var pos = w.path.getPointAt(et);
        var tan = w.path.getTangentAt(Math.min(.999, et));
        var rotWalk = Math.atan2(tan.x, tan.z);
        var rot = lerp(rotWalk, w.face, ease(seg(p, w.b - .02, w.b + .03)));
        var dist = et * w.len, moving = t > 0 && t < 1 ? 1 : 0;
        var sw = Math.sin(dist * 4.2) * .5 * moving;
        var o = {
          pos: pos, rot: rot, hipY: lerp(.9, .5, sit),
          thL: lerp(sw, -1.5, sit), thR: lerp(-sw, -1.5, sit),
          knL: lerp(Math.max(0, -sw) * 1.1, 1.55, sit), knR: lerp(Math.max(0, sw) * 1.1, 1.55, sit),
          shL: -sw * .7 * (1 - sit), shR: sw * .7 * (1 - sit),
          elL: -.15, elR: -.15, bob: Math.abs(Math.cos(dist * 4.2)) * .03 * moving,
          lean: lerp(0, .08, sit), mouth: 1
        };
        if (p < w.a) { o.pos = w.path.getPointAt(0); }
        /* --- brindis --- */
        var toast = ease(seg(p, .33, .42)) * (1 - ease(seg(p, .47, .5)));
        var hand = w.side < 0 ? 'R' : 'L';
        if (toast > 0) {
          o['sh' + hand] = lerp(o['sh' + hand], -1.35, toast);
          o['el' + hand] = lerp(-.15, -.55, toast);
          o['sh' + hand + 'z'] = lerp(.08, .35, toast);
          o.lean = lerp(o.lean, .22, toast);
          o.headX = -.08 * toast;
        }
        /* --- comer --- */
        var eat = seg(p, .48, .6), eatOn = eat > 0 && eat < 1 ? Math.sin(eat * Math.PI) : 0;
        if (eatOn > 0) {
          var bite = (Math.sin(time * 3.2 + w.side) * .5 + .5) * eatOn;
          var other = w.side < 0 ? 'L' : 'R';
          o['sh' + other] = lerp(-.55, -.95, bite); o['el' + other] = lerp(-.9, -1.9, bite);
          o['sh' + hand] = -.55; o['el' + hand] = -.9;
          o.lean = .25 - bite * .05; o.headX = .15 * (1 - bite);
        }
        /* --- risas --- */
        var laugh = seg(p, .58, .7), lOn = laugh > 0 && laugh < 1 ? Math.sin(laugh * Math.PI) : 0;
        if (lOn > 0) {
          o.headX = -.35 * lOn + Math.sin(time * 14 + w.side) * .06 * lOn;
          o.lean = .1 - .15 * lOn + Math.sin(time * 14) * .03 * lOn;
          o.mouth = 1 + 2.6 * lOn;
          o.shL = lerp(o.shL, -.3, lOn); o.shR = lerp(o.shR, -.3, lOn);
          o.elL = -1.2 * lOn; o.elR = -1.2 * lOn;
        } else if (p > .3) { o.mouth = 1.2; }
        /* --- ella señala el Misti --- */
        if (w.side < 0) {
          var pt = ease(seg(p, .66, .73));
          if (pt > 0) {
            o.twist = lerp(o.twist || 0, .85, pt); o.headY = lerp(0, .5, pt); o.headX = lerp(o.headX || 0, -.15, pt);
            o.shL = lerp(o.shL, -2.35, pt); o.elL = lerp(o.elL, -.1, pt); o.shLz = lerp(.08, .25, pt);
          }
        } else {
          var lk = ease(seg(p, .67, .74));
          if (lk > 0) { o.headY = lerp(o.headY || 0, -.9, lk); o.twist = lerp(o.twist || 0, -.4, lk); }
        }
        pose(w.P, o);
      });

      /* copas */
      var cs = ease(seg(p, .31, .35)) * (1 - ease(seg(p, .5, .53)));
      copaA.scale.setScalar(cs); copaB.scale.setScalar(cs);
      /* chispas al chocar las copas */
      var spk = seg(p, .4, .46);
      if (spk > 0 && spk < 1) {
        copaA.getWorldPosition(tmp); var mid = tmp.clone(); copaB.getWorldPosition(tmp); mid.add(tmp).multiplyScalar(.5); mid.y += .16;
        sparks.position.copy(mid);
        sparkM.opacity = Math.sin(spk * Math.PI);
        sparks.children.forEach(function (c, i5) { c.position.copy(sparkDirs[i5]).multiplyScalar(spk * .22); c.rotation.y = time * 4; });
      } else sparkM.opacity = 0;
      /* platos */
      var ps = ease(seg(p, .46, .5));
      platoA.scale.setScalar(ps); platoB.scale.setScalar(ps);

      /* ventanales que se abren */
      var op = ease(seg(p, .72, .8));
      paneL.position.x = -1 * 1.6 + .8 - op * 1.5; paneR.position.x = .8 + op * 1.5;

      /* luces de la ciudad y cielo al anochecer */
      var dusk = ease(seg(p, .78, 1));
      outside.userData.lights.material.opacity = dusk;
      sky.material.uniforms.mid.value.setHex(0x6a5a7a).lerp(new T.Color(0x3a3a63), dusk * .6);
      sun.intensity = lerp(1.15, .8, dusk);

      /* marca sobre el Misti */
      var mk = ease(seg(p, .86, .96));
      mm.opacity = mk * .9; marca.rotation.y = time * .5;
      anillo2.scale.setScalar(1 + Math.sin(time * 2) * .08);
      punta.position.y = 34 + Math.sin(time * 2.4) * 1.5;
      /* cámara */
      var c = camAt(p);
      camera.position.copy(c.pos);
      /* leve respiración de cámara */
      camera.position.y += Math.sin(time * .6) * .015;
      camera.lookAt(c.tgt);
    }

    /* ---------- tamaño y bucle ---------- */
    function resize() {
      var w = holder.clientWidth, h = holder.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
      camera.aspect = w / h;
      camera.fov = camera.aspect < .8 ? 64 : 45;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();

    var progress = 0, visible = false, raf = null, smooth = 0;
    function readProgress() {
      var r = sec.getBoundingClientRect(), vh = window.innerHeight;
      progress = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
    }
    function frame() {
      raf = null;
      if (!visible) return;
      if (renderer.domElement.clientWidth !== holder.clientWidth || renderer.domElement.clientHeight !== holder.clientHeight || renderer.domElement.width < 10) resize();
      readProgress();
      smooth += (progress - smooth) * .12;
      if (Math.abs(progress - smooth) < .0005) smooth = progress;
      var time = clock.getElapsedTime();
      animate(smooth, time);
      renderer.render(scene, camera);
      /* subtítulos y barra */
      if (bar) bar.style.transform = 'scaleX(' + smooth.toFixed(4) + ')';
      caps.forEach(function (c) {
        var a = parseFloat(c.getAttribute('data-a')), b = parseFloat(c.getAttribute('data-b'));
        c.classList.toggle('on', smooth >= a && smooth < b);
      });
      raf = requestAnimationFrame(frame);
    }
    var vio = new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      if (visible && !raf) { resize(); raf = requestAnimationFrame(frame); }
    }, { threshold: 0 });
    vio.observe(sec);

    readProgress(); smooth = progress; animate(smooth, 0); renderer.render(scene, camera);
    sec.classList.add('is-3d');
    window.__AUGE_ESCENA__ = { set: function (p) { progress = smooth = p; animate(p, 1); renderer.render(scene, camera); } };
  }
})();
