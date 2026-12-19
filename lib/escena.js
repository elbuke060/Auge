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
    scene.fog = new T.Fog(0xc9d6e2, 300, 1500);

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
    var hemi = new T.HemisphereLight(0xdfeeff, 0x4a5a3a, .9); scene.add(hemi);
    var sun = new T.DirectionalLight(0xffd7a0, 1.25);
    sun.position.set(-40, 30, -60); sun.castShadow = !isMobile;
    sun.shadow.mapSize.set(1024, 1024);
    var sc = sun.shadow.camera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 200;
    sun.target.position.set(0, 0, -2); scene.add(sun); scene.add(sun.target);

    /* ---------- cielo ---------- */
    var sky = new T.Mesh(new T.SphereGeometry(900, 32, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new T.Color(0x2c5f96) }, mid: { value: new T.Color(0x9cc0de) }, bot: { value: new T.Color(0xf6cf96) } },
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

    /* ---------- exterior: campiña verde, río, casas y ciudad ---------- */
    var outside = new T.Group(); scene.add(outside);
    function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }
    function riverZ(x) { return -82 + Math.sin(x * .018) * 14 + Math.sin(x * .05) * 4; }
    function H(x, z) {
      var d = -z, y;
      if (d < 9) y = -1.4;
      else if (d < 46) { var t = (d - 9) / 37; y = Math.round(lerp(-1.4, -14, t) / 1.8) * 1.8 + Math.sin(x * .2) * .15; }   /* andenes */
      else if (d < 150) y = -14 + Math.sin(x * .045) * .9 + Math.cos(d * .06 + x * .01) * .7;
      else y = -14 + (d - 150) * .075 + Math.sin(x * .03) * 2.5 + Math.cos(x * .011) * 3;
      var rz = Math.abs(z - riverZ(x)); if (rz < 6) y -= (6 - rz) * .32;
      return y;
    }
    (function () {
      var W = 900, D = 540, SX = 200, SZ = 120;
      var g = new T.PlaneGeometry(W, D, SX, SZ); g.rotateX(-Math.PI / 2); g.translate(0, 0, -6 - D / 2);
      var pp = g.attributes.position;
      for (var i = 0; i < pp.count; i++) pp.setY(i, H(pp.getX(i), pp.getZ(i)));
      g = g.toNonIndexed(); pp = g.attributes.position;
      var greens = [0x5fae3a, 0x78c14a, 0x4f9a34, 0x8cc95a, 0x6bb83f, 0x9bd162, 0x57a03a];
      var others = [0xc2b25e, 0x7a5a3c, 0xa9c45a];
      var cols = new Float32Array(pp.count * 3), c = new T.Color();
      for (var t = 0; t < pp.count; t += 3) {
        var cx = (pp.getX(t) + pp.getX(t + 1) + pp.getX(t + 2)) / 3, cz = (pp.getZ(t) + pp.getZ(t + 1) + pp.getZ(t + 2)) / 3, d = -cz;
        var r = hash(Math.floor(cx / 15), Math.floor((cz + Math.sin(cx * .02) * 4) / 10));
        if (Math.abs(cz - riverZ(cx)) < 3.2) c.setHex(0x5f9cc4);
        else if (d < 9) c.setHex(0x6fbf45);
        else if (d < 150) c.setHex(r < .86 ? greens[Math.floor(r / .86 * greens.length)] : others[Math.floor((r - .86) / .14 * others.length)]);
        else { var far = clamp((d - 150) / 120, 0, 1); c.setHex(r < .55 - far * .25 ? greens[Math.floor(r * 7) % greens.length] : 0xcdb88f); }
        var v = .94 + hash(cx * 3.1, cz * 1.7) * .1;
        for (var k = 0; k < 3; k++) { cols[(t + k) * 3] = c.r * v; cols[(t + k) * 3 + 1] = c.g * v; cols[(t + k) * 3 + 2] = c.b * v; }
      }
      g.setAttribute('color', new T.BufferAttribute(cols, 3)); g.computeVertexNormals();
      var ground = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
      ground.receiveShadow = true; outside.add(ground);

      var m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
      /* árboles: molles redondos y eucaliptos altos */
      var R2 = rnd(11), N = 1300;
      var copa = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat(0xffffff), N);
      var tronco = new T.InstancedMesh(new T.CylinderGeometry(.18, .26, 1, 5), mat(0x5a4030), N);
      var tg = [0x3f7a2c, 0x4f8f34, 0x2f6a2a, 0x5d9a3c, 0x6a9e48, 0x47803a];
      var n = 0;
      function tree(x, z, s, tall) {
        if (n >= N) return; var y = H(x, z); if (Math.abs(z - riverZ(x)) < 3.5) return;
        var hy = tall ? 1.75 : 1.05;
        m4.compose(new T.Vector3(x, y + s * (tall ? 1.6 : .9), z), q.setFromEuler(e.set(0, R2() * 3, 0)), new T.Vector3(s * (tall ? .95 : 1.25), s * hy, s * (tall ? .95 : 1.2)));
        if (-z < 40) { var sh = (40 + z) / 40; m4.scale(new T.Vector3(1 - sh * .35, 1 - sh * .35, 1 - sh * .35)); }
        copa.setMatrixAt(n, m4); copa.setColorAt(n, col.setHex(tg[Math.floor(R2() * tg.length)]));
        m4.compose(new T.Vector3(x, y + s * .5, z), q.identity(), new T.Vector3(s, s * (tall ? 1.4 : 1), s)); tronco.setMatrixAt(n, m4); n++;
      }
      /* hileras de árboles en los bordes de las chacras */
      for (var row = 0; row < 26; row++) {
        var zr = -24 - row * 6 - R2() * 3, x0 = -300 + R2() * 80;
        for (var x = x0; x < 300; x += 3 + R2() * 5) if (R2() < .45) tree(x, zr + (R2() - .5) * 2, 1.4 + R2() * 1.3, R2() < .3);
      }
      for (var col2 = 0; col2 < 22; col2++) {
        var xc = -280 + col2 * 26 + R2() * 8;
        for (var z2 = -26; z2 > -150; z2 -= 4 + R2() * 6) if (R2() < .35) tree(xc + (R2() - .5) * 2, z2, 1.3 + R2() * 1.2, R2() < .35);
      }
      /* árboles a lo largo del río */
      for (var xr = -320; xr < 320; xr += 3 + R2() * 4) { tree(xr, riverZ(xr) + 5 + R2() * 3, 1.5 + R2(), R2() < .5); tree(xr, riverZ(xr) - 5 - R2() * 3, 1.5 + R2(), R2() < .5); }
      /* bosquecillos lejanos */
      for (var b2 = 0; b2 < 260; b2++) tree((R2() - .5) * 520, -150 - R2() * 120, 1.6 + R2() * 1.4, R2() < .3);
      /* árboles grandes junto al mirador que enmarcan la vista */
      tree(48, -30, 3.4, false); tree(56, -36, 3.2, true); tree(-50, -32, 3.2, false); tree(-60, -38, 3.4, true);
      copa.count = tronco.count = n; copa.castShadow = true; outside.add(copa); outside.add(tronco);

      /* casas: algunas sueltas en la campiña y la ciudad al pie del Misti */
      var R3 = rnd(23), NH = 1250;
      var casas = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat(0xffffff), NH);
      var techos = new T.InstancedMesh(new T.ConeGeometry(.75, 1, 4), mat(0xffffff), 500);
      var muros = [0xf3eee4, 0xf2efe8, 0xe9dcc4, 0xf0c94e, 0xd97b4f, 0xf2b8a2, 0x9cc3d9, 0xe8e1d0, 0xcfd8c0];
      var tejas = [0xb5532e, 0x9e4426, 0xc26a3a];
      var nh = 0, nt = 0, wins = [];
      function casa(x, z, w, d, h, colr, roof) {
        if (nh >= NH || Math.abs(z - riverZ(x)) < 6) return; var y = H(x, z);
        m4.compose(new T.Vector3(x, y + h / 2, z), q.setFromEuler(e.set(0, (R3() - .5) * .5, 0)), new T.Vector3(w, h, d));
        casas.setMatrixAt(nh, m4); casas.setColorAt(nh, col.setHex(colr)); nh++;
        if (roof && nt < 500) { m4.compose(new T.Vector3(x, y + h + .55, z), q.setFromEuler(e.set(0, Math.PI / 4, 0)), new T.Vector3(w * .95, 1.3, d * .95)); techos.setMatrixAt(nt, m4); techos.setColorAt(nt, col.setHex(tejas[nt % 3])); nt++; }
        if (R3() < .6) wins.push([x, y + h * .6, z + d / 2 + .05]);
      }
      /* caseríos en la campiña (pequeños grupos) */
      for (var cl = 0; cl < 34; cl++) {
        var gx = (R3() - .5) * 460, gz = -25 - R3() * 120, k2 = 2 + Math.floor(R3() * 6);
        for (var j = 0; j < k2; j++) casa(gx + (R3() - .5) * 18, gz + (R3() - .5) * 12, 3 + R3() * 4, 3 + R3() * 4, 2.6 + R3() * 3, muros[Math.floor(R3() * muros.length)], R3() < .45);
      }
      /* la casa amarilla del mirador (como en la foto) */
      casa(14, -40, 9, 6, 6, 0xf0c94e, false); casa(22, -42, 6, 5, 5, 0xd97b4f, true);
      /* ciudad en la ladera, cada vez más densa hacia el volcán */
      for (var cb = 0; cb < 980; cb++) {
        var xb = (R3() - .5) * 520, zb = -150 - Math.pow(R3(), .7) * 150, hb = 3 + R3() * 6;
        casa(xb, zb, 3 + R3() * 6, 3 + R3() * 6, hb, R3() < .8 ? [0xf3eee4, 0xe9dcc4, 0xf2efe8, 0xe3d4b8][Math.floor(R3() * 4)] : muros[Math.floor(R3() * muros.length)], R3() < .15);
      }
      casas.count = nh; techos.count = nt; casas.castShadow = true; outside.add(casas); outside.add(techos);
      /* torre blanca (chimenea de la foto) */
      var torre = new T.Mesh(new T.CylinderGeometry(.9, 1.2, 16, 10), mat(0xf6f3ec)); torre.position.set(9, H(9, -44) + 8, -44); outside.add(torre);

      /* luces de casas al anochecer */
      var lights = new T.InstancedMesh(new T.SphereGeometry(.45, 6, 4), new T.MeshBasicMaterial({ color: 0xffc46b, fog: false, transparent: true, opacity: 0 }), wins.length);
      wins.forEach(function (w, i) { m4.makeTranslation(w[0], w[1], w[2]); lights.setMatrixAt(i, m4); });
      outside.add(lights); outside.userData.lights = lights;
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
      m.position.set(x, h / 2 - 2, z); outside.add(m); return m;
    }
    var MISTI = new T.Vector3(18, 0, -330);
    volcan(120, 118, MISTI.x, MISTI.z, 3, .72, true);              /* Misti */
    /* marca dorada sobre el cráter del Misti */
    var marca = new T.Group(); marca.position.set(MISTI.x, 116, MISTI.z);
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
      [1.00, [6.0, 16.0, -110], [MISTI.x, 100, MISTI.z]]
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
      sky.material.uniforms.mid.value.setHex(0x9cc0de).lerp(new T.Color(0xd9a184), dusk * .7);
      sky.material.uniforms.top.value.setHex(0x2c5f96).lerp(new T.Color(0x1c3558), dusk * .8);
      sun.intensity = lerp(1.25, .85, dusk); sun.color.setHex(0xffd7a0).lerp(new T.Color(0xffa860), dusk);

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
