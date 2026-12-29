(function () { /* AUGE — interacciones (IIFE, sin módulos) */
  'use strict';
  var B = window.__BRAND__ || { whatsapp: '51967313717', tz: -5, hours: {} };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var isMobile = function () { return window.matchMedia('(max-width: 767px)').matches; };
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function safe(fn, name) { try { fn(); } catch (e) { if (window.console) console.warn('[auge] ' + name, e); } }

  /* ---------- Splash: se oculta al cargar (y a los 4 s como máximo) ---------- */
  function initSplash() {
    var s = $('#splash');
    if (!s) { var hh = $('.hero'); if (hh && !hh.classList.contains('is-portal')) hh.classList.add('is-in'); return; }
    var done = false;
    function hide() {
      if (done) return; done = true;
      s.classList.add('is-out');
      var h = $('.hero'); if (h) h.classList.add('is-in');
      setTimeout(function () { s.style.display = 'none'; }, 1200);
    }
    window.addEventListener('load', function () { setTimeout(hide, 500); });
    setTimeout(hide, 4000);
  }

  /* ---------- Título en palabras ---------- */
  function initSplit() {
    $$('[data-split]').forEach(function (el) {
      if (el.querySelector('.split-word')) return;
      var words = el.textContent.trim().split(/\s+/);
      el.setAttribute('aria-label', el.textContent.trim());
      el.innerHTML = words.map(function (w, i) {
        return '<span class="split-word" aria-hidden="true" style="--i:' + i + '">' + w + '</span>';
      }).join(' ');
    });
  }

  /* ---------- Barra que se esconde al bajar ---------- */
  function initNav() {
    var nav = $('#nav'); if (!nav) return;
    var last = 0, ticking = false;
    function update() {
      var y = window.scrollY;
      nav.classList.toggle('is-scrolled', y > 40);
      nav.classList.toggle('is-hidden', y > 300 && y > last && !document.body.classList.contains('carta-open'));
      last = y; ticking = false;
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- Video de portada solo en celular ---------- */
  function initHeroVideo() {
    var v = $('#heroVideo'); if (!v) return;
    function poster() { if (isMobile() && !v.getAttribute('poster')) v.poster = v.getAttribute('data-poster'); }
    poster(); window.addEventListener('resize', poster);
    if (reduce) return;
    function load() {
      if (!isMobile() || v.getAttribute('src')) return;
      v.src = v.getAttribute('data-src');
      v.playbackRate = 0.6;
      v.addEventListener('loadeddata', function () { v.playbackRate = 0.6; }, { once: true });
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    }
    load();
    window.addEventListener('resize', load);
  }

  /* ---------- Estado abierto / cerrado (hora de Perú) ---------- */
  function peruNow() {
    var d = new Date();
    return new Date(d.getTime() + d.getTimezoneOffset() * 60000 + (B.tz || -5) * 3600000);
  }
  function initStatus() {
    var el = $('#status'); if (!el) return;
    var now = peruNow(), day = now.getDay(), h = now.getHours() + now.getMinutes() / 60;
    var r = B.hours[day], txt = $('.txt', el);
    if (r && h >= r[0] && h < r[1]) {
      el.classList.add('is-open');
      txt.textContent = 'Abierto ahora · hasta las ' + r[1] + ':00';
    } else {
      var names = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      for (var i = 0; i < 7; i++) {
        var dd = (day + i) % 7, rr = B.hours[dd];
        if (rr && (i > 0 || h < rr[0])) {
          txt.textContent = 'Cerrado · abrimos ' + (i === 0 ? 'hoy' : i === 1 ? 'mañana' : 'el ' + names[dd]) + ' a las ' + rr[0] + ':00';
          break;
        }
      }
    }
    /* resalta el día de hoy en el horario */
    var key = day === 1 ? 1 : 2;
    var li = $('#horario li[data-d="' + key + '"]'); if (li) li.classList.add('is-today');
  }

  /* ---------- Revelado al entrar en pantalla ---------- */
  function initReveal() {
    var els = $$('.reveal');
    if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('is-revealed'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-revealed'); io.unobserve(en.target); }
      });
    }, { threshold: 0.05, rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (e) { io.observe(e); });
    /* red de seguridad: nada se queda oculto */
    setTimeout(function () { els.forEach(function (e) { e.classList.add('is-revealed'); }); }, 6000);

    var logo = $('#footerLogo');
    if (logo) {
      var io2 = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { logo.classList.add('is-revealed'); io2.disconnect(); }
      }, { threshold: 0.05 });
      io2.observe(logo.parentElement);
    }
  }

  /* ---------- Manifiesto: las palabras se encienden al bajar ---------- */
  function initManifesto() {
    var el = $('#manifesto'); if (!el || el.querySelector('.w')) return;
    el.innerHTML = el.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w + '</span>'; }).join(' ');
    var words = $$('.w', el);
    var update = function () {
      var r = el.getBoundingClientRect(), vh = window.innerHeight;
      var p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      var n = Math.round(p * words.length);
      for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
    };
    loop.add(update);
    setTimeout(function () { words.forEach(function (w) { if (!w.classList.contains('on') && el.getBoundingClientRect().bottom < 0) w.classList.add('on'); }); }, 6000);
  }

  /* ---------- Parallax suave en imágenes ---------- */
  function initParallax() {
    var imgs = $$('[data-parallax]'); if (!imgs.length) return;
    loop.add(function () {
      var vh = window.innerHeight;
      imgs.forEach(function (img) {
        var box = img.parentElement.getBoundingClientRect();
        if (box.bottom < -100 || box.top > vh + 100) return;
        var c = (box.top + box.height / 2 - vh / 2) / vh;
        var k = parseFloat(img.getAttribute('data-parallax')) || 0.1;
        img.style.transform = 'translate3d(0,' + (-c * k * 100).toFixed(2) + 'px,0)';
      });
    });
  }

  /* Un solo bucle de animación, activo solo mientras hay scroll */
  var loop = (function () {
    var fns = [], raf = null;
    function run() { raf = null; fns.forEach(function (f) { safe(f, 'loop'); }); }
    function req() { if (!raf) raf = requestAnimationFrame(run); }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    return { add: function (f) { fns.push(f); req(); } };
  })();

  /* ---------- Tarjetas: inclinación 7° + halo (solo con mouse) ---------- */
  function initTilt() {
    if (!canHover) return;
    $$('.dish').forEach(function (card) {
      card.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', (x * 100) + '%');
        card.style.setProperty('--my', (y * 100) + '%');
        card.style.transform = 'rotateY(' + ((x - .5) * 7).toFixed(2) + 'deg) rotateX(' + ((.5 - y) * 7).toFixed(2) + 'deg)';
      });
      card.addEventListener('mouseout', function (e) {
        if (e.relatedTarget && card.contains(e.relatedTarget)) return;
        card.style.transform = '';
      });
    });
  }

  /* ---------- Carta (ventana a pantalla completa) ---------- */
  function initCarta() {
    var dlg = $('#carta'); if (!dlg) return;
    function open(e) {
      if (e) e.preventDefault();
      if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
      document.body.classList.add('carta-open');
      document.body.style.overflow = 'hidden';
      dlg.scrollTop = 0;
    }
    function close() {
      if (dlg.open && typeof dlg.close === 'function') dlg.close(); else dlg.removeAttribute('open');
    }
    dlg.addEventListener('close', function () {
      document.body.classList.remove('carta-open');
      document.body.style.overflow = '';
    });
    $$('[data-carta], a[href="#carta"]').forEach(function (a) { a.addEventListener('click', function (e) { open(e); var t = a.getAttribute('data-tab'); if (t) { var b = $('.tab[data-t="' + t + '"]', dlg); if (b) b.click(); } }); });
    $('#cartaClose').addEventListener('click', close);
    if (location.hash === '#carta') open();

    var tabs = $$('.tab', dlg);
    tabs.forEach(function (t) {
      t.setAttribute('role', 'tab');
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.toggle('on', x === t); x.setAttribute('aria-selected', x === t); });
        $$('.platos', dlg).forEach(function (p) { p.hidden = p.id !== t.getAttribute('data-t'); });
      });
    });
  }

  /* ---------- Reserva: envío con check animado → WhatsApp ---------- */
  function initForm() {
    var f = $('#form'); if (!f) return;
    var fecha = $('#f-fecha');
    var hoy = peruNow();
    var iso = hoy.getFullYear() + '-' + ('0' + (hoy.getMonth() + 1)).slice(-2) + '-' + ('0' + hoy.getDate()).slice(-2);
    fecha.min = iso;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('#form-msg');
      var nombre = f.nombre.value.trim();
      if (!nombre || !f.fecha.value || !f.hora.value) {
        msg.textContent = 'Completa nombre, fecha y hora, por favor.';
        (!nombre ? f.nombre : !f.fecha.value ? f.fecha : f.hora).focus();
        return;
      }
      var d = new Date(f.fecha.value + 'T12:00:00');
      if (d.getDay() === 1) { msg.textContent = 'Los lunes descansamos. Elige otro día, por favor.'; f.fecha.focus(); return; }
      if (f.hora.value < '11:00' || f.hora.value > '17:00') { msg.textContent = 'Atendemos de 11:00 a 17:00. Elige una hora dentro de ese horario, por favor.'; f.hora.focus(); return; }
      var dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
      var fechaTxt = dias[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1);
      var texto = 'Hola Auge, quisiera reservar una mesa.\n' +
        '• Nombre: ' + nombre + '\n' +
        '• Personas: ' + f.personas.value + '\n' +
        '• Fecha: ' + fechaTxt + '\n' +
        '• Hora: ' + f.hora.value +
        (f.nota.value.trim() ? '\n• Nota: ' + f.nota.value.trim() : '');
      var url = 'https://wa.me/' + B.whatsapp + '?text=' + encodeURIComponent(texto);
      f.classList.add('is-sent');
      msg.textContent = 'Listo. Abriendo WhatsApp…';
      var w = window.open(url, '_blank');
      if (!w) setTimeout(function () { location.href = url; }, 700);
      setTimeout(function () { f.classList.remove('is-sent'); msg.textContent = ''; }, 5000);
    });
  }

  /* ---------- Menú celular ---------- */
  function initMenu() {
    var b = $('#burger'), m = $('#menu'); if (!b || !m) return;
    function set(on) {
      document.body.classList.toggle('menu-open', on);
      b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', on ? 'Cerrar menú' : 'Abrir menú');
      if (on) { m.hidden = false; } else { setTimeout(function () { if (!document.body.classList.contains('menu-open')) m.hidden = true; }, 700); }
    }
    b.addEventListener('click', function () { set(!document.body.classList.contains('menu-open')); });
    $$('a', m).forEach(function (a) { a.addEventListener('click', function () { set(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
    window.addEventListener('resize', function () { if (window.innerWidth > 1023) set(false); });
  }

  /* ---------- Mapa: se carga al pedirlo o al acercarse ---------- */
  function initMapa() {
    var box = $('#mapa'); if (!box) return;
    function load() {
      if (box.querySelector('iframe')) return;
      var f = document.createElement('iframe');
      f.src = box.getAttribute('data-src'); f.title = 'Mapa: Auge en el Mirador de Carmen Alto';
      f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
      box.innerHTML = ''; box.appendChild(f);
    }
    box.querySelector('.mapa-load').addEventListener('click', load);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '300px', threshold: 0 });
      io.observe(box);
    }
  }

  /* ---------- Galería con visor ---------- */
  function initGaleria() {
    var lb = $('#lb'), items = $$('.gal-item'); if (!lb || !items.length) return;
    var img = $('img', lb), cap = $('figcaption', lb), i = 0;
    function show(n) {
      i = (n + items.length) % items.length;
      var src = $('img', items[i]);
      img.src = src.currentSrc || src.src; img.alt = src.alt; cap.textContent = $('figcaption', items[i]).textContent;
      img.style.animation = 'none'; void img.offsetWidth; img.style.animation = '';
    }
    function open(n) { show(n); if (typeof lb.showModal === 'function') lb.showModal(); else lb.setAttribute('open', ''); document.body.style.overflow = 'hidden'; }
    function close() { if (lb.open && lb.close) lb.close(); else lb.removeAttribute('open'); }
    lb.addEventListener('close', function () { document.body.style.overflow = ''; });
    items.forEach(function (it, n) { $('.gal-btn', it).addEventListener('click', function () { open(n); }); });
    $('.lb-x', lb).addEventListener('click', close);
    $('.lb-prev', lb).addEventListener('click', function () { show(i - 1); });
    $('.lb-next', lb).addEventListener('click', function () { show(i + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
    var x0 = null;
    lb.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  /* ---------- WhatsApp flotante: se oculta donde ya hay botones de reserva ---------- */
  function initWsp() {
    if (!('IntersectionObserver' in window)) return;
    var zones = [$('#reservas'), $('.footer')].filter(Boolean), on = new Set();
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) on.add(e.target); else on.delete(e.target); });
      document.body.classList.toggle('wsp-off', on.size > 0);
    }, { threshold: 0 });
    zones.forEach(function (z) { io.observe(z); });
  }

  /* ---------- Opiniones de Google (assets/data/resenas.json, actualizado a diario) ---------- */
  function initOpiniones() {
    var grid = $('#opGrid'); if (!grid || !window.fetch) return;
    fetch('assets/data/resenas.json?d=' + new Date().toISOString().slice(0, 10)).then(function (r) { return r.json(); }).then(function (d) {
      if (d.rating) {
        $('#opRating').textContent = String(d.rating.toFixed ? d.rating.toFixed(1) : d.rating).replace('.', ',');
        $('#opScore .op-stars i').style.setProperty('--p', Math.round(d.rating / 5 * 1000) / 10 + '%');
      }
      if (d.total) $('#opTotal').textContent = d.total;
      if (d.mapa) { $('#opAll').href = d.mapa; $('#opScore').href = d.mapa; }
      if (!d.resenas || !d.resenas.length || grid.children.length) return;
      d.resenas.forEach(function (r) {
        var f = document.createElement('figure'); f.className = 'op';
        var st = document.createElement('span'); st.className = 'op-stars'; st.setAttribute('aria-label', r.estrellas + ' de 5 estrellas');
        var i = document.createElement('i'); i.style.setProperty('--p', Math.round(r.estrellas / 5 * 1000) / 10 + '%'); st.appendChild(i);
        var q = document.createElement('blockquote'); q.textContent = r.texto;
        var c = document.createElement('figcaption');
        var who = document.createElement(r.perfil ? 'a' : 'span'); who.textContent = r.autor;
        if (r.perfil) { who.href = r.perfil; who.target = '_blank'; who.rel = 'noopener nofollow'; }
        var when = document.createElement('span'); when.textContent = r.cuando || '';
        c.appendChild(who); c.appendChild(when);
        f.appendChild(st); f.appendChild(q); f.appendChild(c); grid.appendChild(f);
      });
      grid.hidden = false;
    }).catch(function () {});
  }

  /* ---------- Platos en recorrido horizontal (solo computadora) ---------- */
  function initHScroll() {
    var sec = $('#platos'), grid = sec && $('.dish-grid', sec); if (!grid) return;
    var mq = window.matchMedia('(min-width: 1024px) and (min-height: 600px)');
    var dist = 0, cur = 0, target = 0, raf = null;
    function measure() {
      if (!mq.matches) { sec.classList.remove('is-hscroll'); sec.style.height = ''; grid.style.removeProperty('--hx'); return; }
      sec.classList.add('is-hscroll');
      var wrapLeft = grid.getBoundingClientRect().left - (parseFloat(getComputedStyle(grid).getPropertyValue('--hx')) || 0);
      dist = Math.max(0, grid.scrollWidth - (window.innerWidth - wrapLeft) + wrapLeft * .6);
      sec.style.height = (window.innerHeight + dist) + 'px';
      tick();
    }
    function tick() {
      if (!sec.classList.contains('is-hscroll')) return;
      var r = sec.getBoundingClientRect();
      target = dist ? Math.min(1, Math.max(0, -r.top / dist)) : 0;
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function loop() {
      raf = null; cur += (target - cur) * .14; if (Math.abs(target - cur) < .0004) cur = target;
      grid.style.setProperty('--hx', (-cur * dist).toFixed(1) + 'px');
      sec.style.setProperty('--hp', cur.toFixed(4));
      if (cur !== target) raf = requestAnimationFrame(loop);
    }
    measure();
    window.addEventListener('scroll', tick, { passive: true });
    window.addEventListener('resize', measure);
    window.addEventListener('load', measure);
  }

  function initMisc() {
    var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  }

  function boot() {
    safe(initSplit, 'split');
    safe(initSplash, 'splash');
    safe(initNav, 'nav');
    safe(initHeroVideo, 'video');
    safe(initStatus, 'status');
    safe(initReveal, 'reveal');
    safe(initManifesto, 'manifesto');
    safe(initParallax, 'parallax');
    safe(initTilt, 'tilt');
    safe(initCarta, 'carta');
    safe(initForm, 'form');
    safe(initMenu, 'menu');
    safe(initMapa, 'mapa');
    safe(initGaleria, 'galeria');
    safe(initWsp, 'wsp');
    safe(initOpiniones, 'opiniones');
    safe(initHScroll, 'hscroll');
    safe(initMisc, 'misc');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
