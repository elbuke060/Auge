/* Portal de entrada: el salón se ve a través del logo y, al deslizar, la cámara entra por la "A". */
(function () {
  'use strict';
  var hero = document.querySelector('.hero.portal');
  var svg = document.getElementById('portalMask');
  var g = document.getElementById('portalLogo');
  if (!hero || !svg || !g || !window.requestAnimationFrame) return;
  try {
    var LOGO = { x: 18, y: 62, w: 1371, h: 736 };
    var P = { x: 349, y: 414, r: 58 };           /* punto más grueso de la "A" */
    var W = 0, H = 0, s0 = 1, sEnd = 1, base = { x: 0, y: 0 }, cx = 0, cy = 0;
    var cur = 0, target = 0, raf = null, intro = 0, t0 = performance.now(), entered = false;

    hero.classList.add('is-portal');
    document.body.classList.add('portal-on');

    function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    function layout() {
      var st = hero.querySelector('.portal-stage');
      W = st.clientWidth; H = st.clientHeight;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      var mobile = W < 768;
      var lw = mobile ? W * .86 : Math.min(W * .62, 1000);
      s0 = lw / LOGO.w;
      var ox = (W - lw) / 2 - LOGO.x * s0, oy = H * (mobile ? .42 : .47) - (LOGO.h * s0) / 2 - LOGO.y * s0;
      base.x = ox + P.x * s0; base.y = oy + P.y * s0;   /* posición en pantalla del punto de la A */
      cx = W / 2; cy = H / 2;
      sEnd = (Math.sqrt(W * W + H * H) / P.r) * 1.25;
    }

    function progress() {
      var r = hero.getBoundingClientRect(), span = hero.offsetHeight - H;
      return span > 0 ? clamp(-r.top / span) : 1;
    }

    function draw() {
      raf = null;
      var now = performance.now();
      intro = clamp((now - t0) / 1400);
      cur += (target - cur) * .16;
      if (Math.abs(target - cur) < .0005) cur = target;

      var z = ease(clamp(cur / .78));                         /* zoom en el primer 78% */
      var introS = .9 + .1 * (1 - Math.pow(1 - intro, 3));
      var s = s0 * introS * Math.exp(Math.log(sEnd / s0) * z);
      var px = base.x + (cx - base.x) * z, py = base.y + (cy - base.y) * z;
      g.setAttribute('transform', 'translate(' + (px - P.x * s).toFixed(2) + ' ' + (py - P.y * s).toFixed(2) + ') scale(' + s.toFixed(5) + ')');
      svg.classList.toggle('is-done', z >= .999);

      hero.style.setProperty('--bg-s', (1.18 - .18 * z).toFixed(4));
      hero.style.setProperty('--bg-b', (.92 + .08 * z).toFixed(3));
      hero.style.setProperty('--io', clamp(1 - cur / .14).toFixed(3));
      var hi = clamp((cur - .7) / .22);
      hero.style.setProperty('--hi', hi.toFixed(3));
      if (hi > .2 && !entered) { entered = true; hero.classList.add('is-in', 'is-entered'); }
      document.body.classList.toggle('portal-on', z < .9);

      if (cur !== target || intro < 1) raf = requestAnimationFrame(draw);
    }
    function req() { target = progress(); if (!raf) raf = requestAnimationFrame(draw); }

    layout(); target = progress(); cur = target; draw();
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', function () { layout(); req(); });
    /* Tocar o hacer clic abre la entrada: la página avanza sola hasta dentro del salón */
    var stage = hero.querySelector('.portal-stage'), auto = null;
    function enter() {
      if (entered || auto) return;
      var from = window.scrollY, to = hero.offsetTop + hero.offsetHeight - H, t1 = performance.now(), dur = 2200;
      if (to <= from) return;
      document.documentElement.style.scrollBehavior = 'auto';
      (function step(now) {
        var k = Math.min(1, (now - t1) / dur);
        window.scrollTo(0, from + (to - from) * ease(k));
        if (k < 1) auto = requestAnimationFrame(step); else { auto = null; document.documentElement.style.scrollBehavior = ''; }
      })(t1);
    }
    function stop() { if (auto) { cancelAnimationFrame(auto); auto = null; document.documentElement.style.scrollBehavior = ''; } }
    stage.addEventListener('click', function (e) { if (!entered && !e.target.closest('a,button')) enter(); });
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchstart', function (e) { if (entered) stop(); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (!entered && (e.key === 'Enter' || e.key === ' ') && window.scrollY < 10) { e.preventDefault(); enter(); } });

    /* Si alguien llega con un enlace a otra sección, la portada ya está "entrada" */
    if (location.hash && location.hash !== '#inicio') { hero.classList.add('is-in', 'is-entered'); }
  } catch (e) {
    hero.classList.remove('is-portal'); document.body.classList.remove('portal-on'); hero.classList.add('is-in');
    if (window.console) console.warn('[auge] portal', e);
  }
})();
