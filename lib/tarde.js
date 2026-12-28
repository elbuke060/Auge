(function () { /* AUGE — "Una tarde en Auge": relato con fotos y video reales guiado por el scroll (IIFE) */
  'use strict';
  var sec = document.getElementById('tarde');
  if (!sec || !('IntersectionObserver' in window) || !window.requestAnimationFrame) return;

  var stage = sec.querySelector('.tarde-stage');
  var bar = sec.querySelector('.tarde-bar i');
  var scenes = Array.prototype.slice.call(sec.querySelectorAll('.esc')).map(function (el) {
    return {
      el: el, a: parseFloat(el.getAttribute('data-a')), b: parseFloat(el.getAttribute('data-b')),
      kb: el.getAttribute('data-kb'), full: el.classList.contains('esc-full'), card: el.classList.contains('esc-card'),
      hacia: el.classList.contains('esc-hacia'), misti: el.classList.contains('esc-misti'),
      frame: el.querySelector('.esc-frame'), img: el.querySelector('.esc-frame img'),
      cardM: el.querySelector('.esc-card-m'), bg: el.querySelector('.esc-bg'),
      video: el.querySelector('video'), ventana: el.querySelector('.ventana'), marca: el.querySelector('.marca'),
      peakD: (el.getAttribute('data-peak-d') || '').split(',').map(parseFloat),
      peakM: (el.getAttribute('data-peak-m') || '').split(',').map(parseFloat)
    };
  });

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  var isMobile = function () { return window.matchMedia('(max-width: 767px)').matches; };

  sec.classList.add('is-film');
  var W = 0, H = 0;

  /* el marco de cada toma completa toma el tamaño exacto de la foto (modo "cover"),
     así la marca del Misti queda clavada en el cráter */
  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    scenes.forEach(function (s) {
      if (!s.full || !s.img) return;
      var nw = s.img.naturalWidth, nh = s.img.naturalHeight;
      if (!nw || !nh) { s.box = null; s.frame.style.cssText = ''; return; }
      var k = Math.max(W / nw, H / nh), w = nw * k, h = nh * k;
      s.box = { x: (W - w) / 2, y: (H - h) / 2, w: w, h: h };
      s.frame.style.left = s.box.x + 'px'; s.frame.style.top = s.box.y + 'px';
      s.frame.style.width = w + 'px'; s.frame.style.height = h + 'px';
      s.frame.style.right = 'auto'; s.frame.style.bottom = 'auto';
      if (s.marca) {
        var pk = isMobile() ? s.peakM : s.peakD;
        s.peak = pk; s.marca.style.left = pk[0] + '%'; s.marca.style.top = pk[1] + '%';
      }
    });
  }
  scenes.forEach(function (s) {
    if (s.img) {
      if (s.img.complete && s.img.naturalWidth) layout();
      s.img.addEventListener('load', function () { layout(); req(); });
    }
  });
  /* Carga las imágenes y pósters de la película solo cuando la sección se acerca */
  function warm() {
    scenes.forEach(function (s) { if (s.img) s.img.loading = 'eager'; });
    Array.prototype.forEach.call(sec.querySelectorAll('video[data-poster]'), function (v) {
      v.poster = (isMobile() && v.getAttribute('data-poster-m')) || v.getAttribute('data-poster');
      v.removeAttribute('data-poster');
    });
    Array.prototype.forEach.call(sec.querySelectorAll('[data-bg]'), function (d) { d.style.backgroundImage = 'url(' + d.getAttribute('data-bg') + ')'; d.removeAttribute('data-bg'); });
  }
  if ('IntersectionObserver' in window) {
    var wio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { warm(); wio.disconnect(); } }, { rootMargin: '150% 0px' });
    wio.observe(sec);
  } else warm();
  setTimeout(warm, 12000);
  window.addEventListener('resize', function () { layout(); req(); });

  var target = 0, cur = 0, raf = null, visible = false, near = false;
  function readProgress() {
    var r = sec.getBoundingClientRect(), vh = window.innerHeight;
    target = clamp(-r.top / Math.max(1, r.height - vh), 0, 1);
  }
  function req() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  function render(p) {
    var F = .035;
    scenes.forEach(function (s, i) {
      var fin = s.a <= 0 ? 1 : smooth(seg(p, s.a, s.a + F));
      var fout = s.b > 1 ? 1 : 1 - smooth(seg(p, s.b - F, s.b));
      var op = Math.min(fin, fout);
      s.el.style.opacity = op.toFixed(3);
      s.el.classList.toggle('vis', op > 0.001);
      s.el.style.zIndex = i + 1;
      var lp = seg(p, s.a, s.b);
      s.el.classList.toggle('cap-on', p >= s.a + F * .6 && (s.b > 1 || p < s.b - F * .6) && (!s.misti || lp > .45));

      /* video: se reproduce solo cuando su toma está en pantalla */
      if (s.video) {
        if (op > .05 && near) {
          if (!s.video.getAttribute('src')) { s.video.src = (isMobile() && s.video.getAttribute('data-src-m')) || s.video.getAttribute('data-src'); }
          if (s.video.paused) { var pr = s.video.play(); if (pr && pr.catch) pr.catch(function () {}); }
        } else if (!s.video.paused) s.video.pause();
      }
      if (op <= 0.001) return;

      if (s.full && !s.misti) {
        var t = lp;
        if (s.kb === 'pan') s.frame.style.transform = 'translate(' + ((.5 - t) * 4).toFixed(2) + '%,0) scale(' + (1.08 + t * .02).toFixed(4) + ')';
        else s.frame.style.transform = 'translate(0,' + (-t * 1.2).toFixed(2) + '%) scale(' + (1.01 + t * .09).toFixed(4) + ')';
      }
      if (s.card) {
        var mob = isMobile();
        var drift = (.5 - lp) * 5, zoom = 1;
        if (s.hacia) zoom = 1 + Math.pow(seg(lp, .55, 1), 2) * .28;   /* se acerca hacia el ventanal */
        if (mob) s.cardM.style.transform = 'scale(' + ((1.01 + lp * .05) * zoom).toFixed(4) + ')';
        else s.cardM.style.transform = 'translateY(calc(-50% + ' + drift.toFixed(2) + 'vh)) scale(' + ((.98 + lp * .03) * zoom).toFixed(4) + ')';
        if (s.bg) s.bg.style.transform = 'scale(' + (1.15 + lp * .05).toFixed(3) + ')';
      }
      if (s.misti) {
        /* atravesar el ventanal y acercarse al cráter */
        var w = ease(seg(lp, .02, .5));
        if (s.ventana) {
          s.ventana.style.transform = 'scale(' + (1 + w * 4.5).toFixed(3) + ')';
          s.ventana.style.opacity = (1 - seg(lp, .3, .5)).toFixed(3);
        }
        if (s.box && s.peak) {
          var z = ease(seg(lp, .1, 1));
          var sc = 1.02 + z * (isMobile() ? .14 : .2);
          var px = s.box.x + s.box.w * s.peak[0] / 100, py = s.box.y + s.box.h * s.peak[1] / 100;
          var tx = (W * .5 - px) * z * .35, ty = (H * .36 - py) * z * .35;
          s.frame.style.transformOrigin = s.peak[0] + '% ' + s.peak[1] + '%';
          s.frame.style.transform = 'translate(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px) scale(' + sc.toFixed(4) + ')';
          s.marca.style.transform = 'scale(' + (1 / sc).toFixed(4) + ')';
        }
        s.el.classList.toggle('marca-on', lp > .5);
      }
    });
    if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  }

  function frame() {
    raf = null;
    if (!visible) return;
    readProgress();
    cur += (target - cur) * .14;
    if (Math.abs(target - cur) < .0004) cur = target;
    render(cur);
    if (cur !== target) raf = requestAnimationFrame(frame);
  }

  new IntersectionObserver(function (en) {
    visible = en[0].isIntersecting;
    if (visible) { layout(); readProgress(); req(); }
    else scenes.forEach(function (s) { if (s.video && !s.video.paused) s.video.pause(); });
  }, { threshold: 0 }).observe(sec);
  new IntersectionObserver(function (en) { near = en[0].isIntersecting; req(); }, { rootMargin: '600px 0px' }).observe(sec);
  window.addEventListener('scroll', function () { req(); }, { passive: true });

  readProgress(); cur = target; layout(); render(cur);
})();
