/* Botera site script: one file, no dependencies. Store-aware shopping, motion, menus. */
(function () {
  'use strict';
  var C = window.BOTERA || { stores: [], states: {}, root: './', page: {} };
  var d = document, html = d.documentElement, W = window;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var ss = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  html.classList.remove('no-js');
  var byId = {}; C.stores.forEach(function (s) { byId[s.id] = s; });
  function store() { var id = ls.get('botera-store'); return byId[id] || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function toast(msg) { var t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600); }

  // ------------------------------------------------------------ time and store status (all stores are America/New_York)
  function nowNY() {
    var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), mins: (+p.hour % 24) * 60 + (+p.minute) };
  }
  function fmt(t) { var h = +t.slice(0, 2), m = t.slice(2), ap = h >= 12 ? 'pm' : 'am'; h = h % 12 || 12; return h + (m !== '00' ? ':' + m : '') + ap; }
  function status(s) {
    var n = nowNY(), h = s.hours[n.day];
    if (h) { var o = +h[0].slice(0, 2) * 60 + +h[0].slice(2), c = +h[1].slice(0, 2) * 60 + +h[1].slice(2); if (n.mins >= o && n.mins < c) return { open: true, text: 'Open now until ' + fmt(h[1]) }; if (n.mins < o) return { open: false, text: 'Closed, opens ' + fmt(h[0]) + ' today' }; }
    for (var i = 1; i < 8; i++) { var dd = (n.day + i) % 7; if (s.hours[dd]) return { open: false, text: 'Closed, opens ' + fmt(s.hours[dd][0]) + (i === 1 ? ' tomorrow' : ' ' + ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dd]) }; }
    return { open: false, text: 'Closed' };
  }
  function paintStatus() {
    $$('[data-status-for]').forEach(function (el) { var s = byId[el.getAttribute('data-status-for')]; if (!s) return; var st = status(s); el.innerHTML = '<span class="dot' + (st.open ? '' : ' dot--closed') + '"></span>' + esc(st.text); });
    var day = nowNY().day; $$('.hours [data-day]').forEach(function (el) { el.classList.toggle('today', +el.getAttribute('data-day') === day); });
  }

  // ------------------------------------------------------------ store-aware links: a link is only rewritten to a page that HAS products
  function rewrite() {
    var s = store();
    $$('[data-shop]').forEach(function (a) {
      if (!a.hasAttribute('data-default-href')) a.setAttribute('data-default-href', a.getAttribute('href') || '');
      var def = a.getAttribute('data-default-href'); var kind = a.getAttribute('data-shop'); var scope = a.getAttribute('data-state-scope');
      var href = def;
      if (s && (!scope || scope === s.state)) {
        if (kind === 'menu') { href = s.menu; var q = a.getAttribute('data-q'), qs = a.getAttribute('data-q-stores'); if (q && (!qs || qs.split(',').indexOf(s.id) >= 0)) href += '?q=' + encodeURIComponent(q); }
        else if (kind === 'cat') { var c = a.getAttribute('data-cat'); if (s.cats[c]) href = s.cat.replace('__CAT__', c); }
        else if (kind === 'deals') { href = (C.states[s.state] || {}).deals || def; }
        else if (kind === 'fx') { var f = a.getAttribute('data-fx'); href = s.menu + (s.fx[f] ? '?fx=' + f : ''); }
      }
      a.setAttribute('href', href);
    });
    $$('[data-store-name]').forEach(function (el) { el.textContent = s ? s.name : (el.closest('.sbar') ? 'Choose your Botera' : 'Choose your store'); });
    $$('[data-store-status]').forEach(function (el) { if (s) { var st = status(s); el.innerHTML = '<span class="dot' + (st.open ? '' : ' dot--closed') + '"></span>' + esc(st.text); } });
    $$('[data-shop-label]').forEach(function (el) { el.textContent = s ? 'Shop ' + s.short : (el.closest('.hh') ? 'Shop your store' : 'Shop now'); });
    $$('[data-store-dir]').forEach(function (a) { if (s) a.href = s.maps; });
    if (s && !C.page.state) { var st2 = C.states[s.state]; $$('[data-promo]').forEach(function (el) { if (st2) el.textContent = st2.promo; }); $$('[data-promo-state]').forEach(function (el) { el.textContent = st2 ? st2.abbr : ''; }); }
    $$('[data-pstore]').forEach(function (el) { el.classList.toggle('is-current', !!s && el.getAttribute('data-pstore') === s.id); });
    $$('[data-pin]').forEach(function (el) { el.classList.toggle('is-on', !!s && el.getAttribute('data-pin') === s.id); });
    $$('[data-lstore]').forEach(function (el) { el.classList.toggle('is-on', !!s && el.getAttribute('data-lstore') === s.id); });
    var note = $('[data-rail-store-note]'); if (note) note.textContent = s ? 'Showing ' + s.name + '. Each Order button opens that product on Botera’s live menu.' : '';
    $$('[data-statetabs]').forEach(function (tabs) { if (s && !tabs.getAttribute('data-touched')) selectStateTab(tabs, s.state); });
  }
  function setStore(id, opts) {
    if (!byId[id]) return; ls.set('botera-store', id); html.setAttribute('data-store', id); rewrite(); loadLiveRails();
    if (!opts || !opts.quiet) toast(byId[id].name + ' is now your store');
  }

  // ------------------------------------------------------------ age gate (fail closed: visible until confirmed)
  var gate = $('#gate');
  if (gate && ls.get('botera-age') !== '1') {
    html.classList.add('lock');
    var yes = $('[data-age="yes"]', gate), no = $('[data-age="no"]', gate);
    setTimeout(function () { if (yes) yes.focus({ preventScroll: true }); }, 60);
    yes && yes.addEventListener('click', function () {
      ls.set('botera-age', '1'); var r = $('input[name="gate-store"]:checked', gate);
      if (r) setStore(r.value, { quiet: true }); else if (C.page.store && !store()) setStore(C.page.store, { quiet: true });
      html.classList.add('aged'); html.classList.remove('lock'); gate.hidden = true;
    });
    no && no.addEventListener('click', function () { gate.classList.add('denied'); });
  } else if (gate) { gate.hidden = true; }

  // ------------------------------------------------------------ header, mega menus, panels
  var hdr = $('#hdr');
  function onScrollHdr() { if (hdr) hdr.classList.toggle('is-scrolled', W.scrollY > 24); }
  var openMega = null;
  function closeMega() { if (!openMega) return; openMega.btn.setAttribute('aria-expanded', 'false'); openMega.panel.classList.remove('open'); openMega = null; }
  $$('.nav__a[aria-controls]').forEach(function (btn) {
    var panel = d.getElementById(btn.getAttribute('aria-controls')); if (!panel) return;
    var open = function (by) { if (openMega && openMega.btn !== btn) closeMega(); btn.setAttribute('aria-expanded', 'true'); panel.classList.add('open'); openMega = { btn: btn, panel: panel, by: by || 'click', at: Date.now() }; };
    // a click that follows a hover-open keeps the panel open (the hover already opened it); otherwise a click toggles
    btn.addEventListener('click', function (e) { e.stopPropagation(); if (openMega && openMega.btn === btn) { if (openMega.by === 'hover' && Date.now() - openMega.at < 1500) { openMega.by = 'click'; return; } closeMega(); } else open('click'); });
    var li = btn.parentElement, tm;
    li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { clearTimeout(tm); if (!openMega || openMega.btn !== btn) open('hover'); } });
    li.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { tm = setTimeout(function () { if (openMega && openMega.btn === btn) closeMega(); }, 180); } });
  });
  d.addEventListener('click', function (e) { if (openMega && !openMega.panel.contains(e.target)) closeMega(); });
  var scrim = $('#scrim'), openPanel = null, lastFocus = null;
  function lock(on) { html.classList.toggle('lock', !!on); }
  function showPanel(id) {
    var p = d.getElementById(id); if (!p) return; closeMega(); if (openPanel) hidePanel(true);
    lastFocus = d.activeElement; p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); scrim && scrim.classList.add('open'); lock(true); openPanel = p; sbarState();
    var f = p.querySelector('button, a, input'); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 50);
    if (id === 'drawer') $$('.burger').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
  }
  function hidePanel(keepLock) {
    if (!openPanel) return; openPanel.classList.remove('open'); openPanel.setAttribute('aria-hidden', 'true'); scrim && scrim.classList.remove('open'); if (!keepLock) lock(false);
    $$('.burger').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); }); openPanel = null; sbarState();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  d.addEventListener('click', function (e) {
    var t = e.target.closest('[data-picker]'); if (t) { e.preventDefault(); showPanel('picker'); paintStatus(); return; }
    if (e.target.closest('.burger')) { showPanel('drawer'); return; }
    if (e.target.closest('[data-close]') || e.target === scrim) { hidePanel(); return; }
    var ch = e.target.closest('[data-choose]'); if (ch) { var id = ch.getAttribute('data-choose'); setStore(id); if (ch.getAttribute('data-go') === 'menu') { W.location.href = byId[id].menu; } else { hidePanel(); } return; }
    var cl = e.target.closest('[data-choose-link]'); if (cl) { var sid = cl.getAttribute('data-choose-link'); if (byId[sid] && (!store() || store().id !== sid)) { ls.set('botera-store', sid); } }
    var tab = e.target.closest('#picker [data-tab]'); if (tab) { $$('#picker [data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b === tab ? 'true' : 'false'); }); $$('#picker [data-tabpanel]').forEach(function (p) { p.hidden = p.getAttribute('data-tabpanel') !== tab.getAttribute('data-tab'); }); return; }
    if (e.target.closest('[data-nearest]')) { nearest(); return; }
    var pin = e.target.closest('[data-pin-store], [data-lstore]'); if (pin) { setStore(pin.getAttribute('data-pin-store') || pin.getAttribute('data-lstore')); return; }
    var ml = e.target.closest('[data-map-load]'); if (ml) { var box = ml.parentElement; var f = d.createElement('iframe'); f.src = box.getAttribute('data-map'); f.title = 'Map'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade'; box.appendChild(f); ml.remove(); return; }
    var qv = e.target.closest('[data-qv]'); if (qv) { quickView(qv.closest('[data-store]').getAttribute('data-store'), qv.getAttribute('data-qv')); return; }
    if (e.target.closest('[data-qv-close]')) { var dlg = $('#qv'); dlg && dlg.close(); return; }
    var stb = e.target.closest('[data-statetabs] button'); if (stb) { var tabs = stb.closest('[data-statetabs]'); tabs.setAttribute('data-touched', '1'); selectStateTab(tabs, stb.getAttribute('data-st')); return; }
  });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMega(); hidePanel(); } });
  function selectStateTab(tabs, st) {
    var sec = tabs.closest('section') || d; var found = false;
    $$('button', tabs).forEach(function (b) { var on = b.getAttribute('data-st') === st; if (on) found = true; b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    if (!found) return;
    $$('[data-stpanel]', sec).forEach(function (p) { p.hidden = p.getAttribute('data-stpanel') !== st; });
  }
  function nearest() {
    if (!navigator.geolocation) { toast('Location is not available in this browser'); return; }
    toast('Finding your nearest Botera…');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var la = pos.coords.latitude, lo = pos.coords.longitude, best = null, bd = 1e9;
      C.stores.forEach(function (s) { var dy = (s.geo.lat - la) * 111, dx = (s.geo.lng - lo) * 111 * Math.cos(la * Math.PI / 180), km = Math.sqrt(dx * dx + dy * dy); if (km < bd) { bd = km; best = s; } });
      if (best) { setStore(best.id, { quiet: true }); toast(best.name + ' is closest (about ' + Math.round(bd * 0.621) + ' mi)'); }
    }, function () { toast('Location was not shared. Pick a store from the list.'); showPanel('picker'); }, { timeout: 9000, maximumAge: 600000 });
  }

  // ------------------------------------------------------------ sticky store bar (past the hero, hidden at the footer / panels / typing)
  var sbar = $('#sbar'), footVisible = false, typing = false;
  function sbarState() {
    if (!sbar) return; var past = W.scrollY > Math.min(W.innerHeight * 0.55, 520);
    var show = past && !footVisible && !openPanel && !typing && ss.get('botera-sbar-x') !== '1' && !html.classList.contains('lock');
    sbar.classList.toggle('show', show);
  }
  if (sbar) {
    $('[data-sbar-x]', sbar).addEventListener('click', function () { ss.set('botera-sbar-x', '1'); sbarState(); });
    var foot = $('#foot'); if (foot && 'IntersectionObserver' in W) new IntersectionObserver(function (es) { footVisible = es[0].isIntersecting; sbarState(); }, { rootMargin: '0px 0px -10% 0px' }).observe(foot);
    d.addEventListener('focusin', function (e) { if (e.target.matches('input, textarea, select')) { typing = true; sbarState(); } });
    d.addEventListener('focusout', function (e) { if (e.target.matches('input, textarea, select')) { typing = false; sbarState(); } });
  }

  // ------------------------------------------------------------ reveals (+ settle sweep for fast flings)
  var rvs = $$('.rv');
  if (RM || !('IntersectionObserver' in W)) { rvs.forEach(function (e) { e.classList.add('in'); }); }
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    rvs.forEach(function (e) { io.observe(e); });
    var settle; W.addEventListener('scroll', function () { clearTimeout(settle); settle = setTimeout(function () { var vb = W.innerHeight; $$('.rv:not(.in)').forEach(function (e) { if (e.getBoundingClientRect().top < vb) e.classList.add('in'); }); }, 140); }, { passive: true });
  }

  // ------------------------------------------------------------ scroll-linked motion: parallax, strata, hero window, progress
  var pars = $$('[data-par]'), strata = $$('[data-strata]'), win = $('[data-hero-win]'), prog = $('#progress'), ticking = false;
  function frame() {
    ticking = false; var vh = W.innerHeight, y = W.scrollY;
    onScrollHdr(); sbarState();
    if (!RM) {
      pars.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return; var k = parseFloat(el.getAttribute('data-par')) || 0; el.style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) * k * -1).toFixed(1)); });
      strata.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; el.style.setProperty('--sx', ((r.top - vh / 2) * 0.6).toFixed(1)); });
      if (win) { var p = Math.min(1, Math.max(0, y / (vh * 0.9))); win.style.setProperty('--ws', (1 + p * 0.08).toFixed(3)); }
    }
    if (prog) { var h = d.documentElement.scrollHeight - vh; prog.style.setProperty('--prog', h > 0 ? (y / h).toFixed(4) : 0); }
  }
  W.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  W.addEventListener('resize', function () { requestAnimationFrame(frame); });

  // ------------------------------------------------------------ pointer effects: tilt + glare, magnetic buttons, spotlights, doors, map tilt
  var fine = W.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine && !RM) {
    d.addEventListener('pointermove', function (e) {
      var t = e.target.closest && e.target.closest('[data-tilt]');
      if (t) { var r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; var st = t.querySelector('.plinth__stage') || t; st.style.setProperty('--ty', ((x - 0.5) * 10).toFixed(2) + 'deg'); st.style.setProperty('--tx', ((0.5 - y) * 8).toFixed(2) + 'deg'); st.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); st.style.setProperty('--my', (y * 100).toFixed(1) + '%'); if (t.hasAttribute('data-door')) { t.style.setProperty('--gx', (x - 0.5).toFixed(3)); t.style.setProperty('--gy', (y - 0.5).toFixed(3)); t.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); t.style.setProperty('--my', (y * 100).toFixed(1) + '%'); } }
      var m = e.target.closest && e.target.closest('[data-mag]');
      if (m) { var b = m.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; m.style.transform = 'translate(' + ((mx - b.width / 2) * 0.14).toFixed(1) + 'px,' + ((my - b.height / 2) * 0.2).toFixed(1) + 'px)'; m.style.setProperty('--mx', mx + 'px'); m.style.setProperty('--my', my + 'px'); }
      var sp = e.target.closest && e.target.closest('[data-spot]');
      if (sp) { var s2 = sp.getBoundingClientRect(); sp.style.setProperty('--sx2', (e.clientX - s2.left) + 'px'); sp.style.setProperty('--sy2', (e.clientY - s2.top) + 'px'); }
      var mp = e.target.closest && e.target.closest('[data-map3d]');
      if (mp) { var q = mp.getBoundingClientRect(); var sc = mp.querySelector('.map3d__scene'); sc.style.setProperty('--mty', (((e.clientX - q.left) / q.width - 0.5) * 8).toFixed(2) + 'deg'); sc.style.setProperty('--mtx', ((0.5 - (e.clientY - q.top) / q.height) * -6).toFixed(2) + 'deg'); }
    }, { passive: true });
    d.addEventListener('pointerout', function (e) {
      var t = e.target.closest && e.target.closest('[data-tilt]'); if (t && !t.contains(e.relatedTarget)) { var st = t.querySelector('.plinth__stage') || t; st.style.setProperty('--tx', '0deg'); st.style.setProperty('--ty', '0deg'); }
      var m = e.target.closest && e.target.closest('[data-mag]'); if (m && !m.contains(e.relatedTarget)) m.style.transform = '';
    });
  }

  // ------------------------------------------------------------ hero video: plays only while visible; phones get the 960 file
  var hv = $('[data-hero-video]');
  if (hv && !RM) {
    var started = false;
    var go = function () { if (started) return; started = true; hv.preload = 'auto'; hv.load(); var p = hv.play(); if (p && p.catch) p.catch(function () { started = false; }); hv.addEventListener('playing', function () { hv.classList.add('on'); hv.style.opacity = 1; }, { once: true }); };
    hv.style.opacity = 0; hv.style.transition = 'opacity 1s';
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { if (!started) setTimeout(go, 900); else hv.play().catch(function () {}); } else if (started) hv.pause(); }); }).observe(hv);
    d.addEventListener('pointerdown', function once() { if (!started || hv.paused) { started = false; go(); } d.removeEventListener('pointerdown', once); }, { passive: true });
  }

  // ------------------------------------------------------------ deals spotlight
  $$('[data-ds]').forEach(function (ds) {
    var slides = $$('.ds__slide', ds), arts = $$('.ds__art .frame', ds), bar = $('.ds__bar i', ds), cnt = $('[data-ds-count]', ds), i = 0, t0 = performance.now(), hold = false, DUR = 6500;
    if (slides.length < 2) { if (bar) bar.style.setProperty('--p', 1); return; }
    function show(n) { i = (n + slides.length) % slides.length; slides.forEach(function (s, k) { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', k === i ? 'false' : 'true'); }); arts.forEach(function (a, k) { a.classList.toggle('on', k === i); }); if (cnt) cnt.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0'); t0 = performance.now(); }
    $('[data-ds-next]', ds).addEventListener('click', function () { show(i + 1); });
    $('[data-ds-prev]', ds).addEventListener('click', function () { show(i - 1); });
    ds.addEventListener('pointerenter', function () { hold = true; }); ds.addEventListener('pointerleave', function () { hold = false; t0 = performance.now(); });
    ds.addEventListener('focusin', function () { hold = true; }); ds.addEventListener('focusout', function () { hold = false; });
    var vis = false; if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(ds);
    (function loop(now) { if (!RM && vis && !hold && !ds.closest('[hidden]')) { var p = (now - t0) / DUR; if (p >= 1) show(i + 1); else if (bar) bar.style.setProperty('--p', p.toFixed(3)); } else { t0 = now - ((bar && parseFloat(bar.style.getPropertyValue('--p'))) || 0) * DUR; } requestAnimationFrame(loop); })(performance.now());
  });

  // ------------------------------------------------------------ review quotes
  $$('[data-quotes]').forEach(function (qq) {
    var qs = $$('.q', qq), i = 0, c = $('[data-q-count]', qq); if (qs.length < 2) return;
    function show(n) { i = (n + qs.length) % qs.length; qs.forEach(function (q, k) { q.classList.toggle('on', k === i); }); if (c) c.textContent = (i + 1) + ' / ' + qs.length; }
    $('[data-q-next]', qq).addEventListener('click', function () { show(i + 1); }); $('[data-q-prev]', qq).addEventListener('click', function () { show(i - 1); });
    if (!RM) setInterval(function () { if (!qq.matches(':hover') && !qq.contains(d.activeElement)) show(i + 1); }, 7000);
  });

  // ------------------------------------------------------------ rails: arrows + drag
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-rail-next], [data-rail-prev]'); if (!b) return;
    var id = b.getAttribute('data-rail-next') || b.getAttribute('data-rail-prev'); var tr = $('#' + id + ' .rail__track'); if (!tr) return;
    tr.scrollBy({ left: (b.hasAttribute('data-rail-next') ? 1 : -1) * tr.clientWidth * 0.85, behavior: RM ? 'auto' : 'smooth' });
  });
  $$('.rail__track, [data-drag]').forEach(function (tr) {
    var down = false, sx = 0, sl = 0, moved = false;
    tr.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') return; down = true; moved = false; sx = e.clientX; sl = tr.scrollLeft; });
    W.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx; if (Math.abs(dx) > 4) { moved = true; tr.classList.add('drag'); } tr.scrollLeft = sl - dx; });
    W.addEventListener('pointerup', function () { if (!down) return; down = false; setTimeout(function () { tr.classList.remove('drag'); }, 0); });
    tr.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  });

  // ------------------------------------------------------------ product rendering (shared by live rails + menu pages)
  function pimg(h, s) { if (!h) return ''; if (/^https?:/.test(h)) return h; return 'https://images.dutchie.com/' + h + '?auto=format%2Ccompress&fit=fill&fill=solid&fill-color=F3EADB&q=72&w=' + s + '&h=' + s; }
  function money(n) { return n == null ? '' : '$' + (Math.round(n * 100) % 100 ? n.toFixed(2) : String(Math.round(n))); }
  var catNames = { flower: 'Flower', 'pre-rolls': 'Pre-Rolls', vaporizers: 'Vaporizers', edibles: 'Edibles', concentrates: 'Concentrates', tinctures: 'Tinctures', topicals: 'Topicals', accessories: 'Accessories', oral: 'Oral' };
  function card(p, s) {
    var sale = p.sp != null && p.sp < p.p;
    var flag = p.k ? '<span class="pc__flag pc__flag--staff">Staff pick</span>' : sale ? '<span class="pc__flag">On sale</span>' : '';
    var meta = [p.st, p.thc ? 'THC ' + p.thc : '', p.o && p.o[0] ? p.o[0] : ''].filter(Boolean).map(esc).join(' · ');
    return '<article class="pc" data-pid="' + esc(p.i) + '" data-store="' + s.id + '"><button class="pc__stage" type="button" data-qv="' + esc(p.i) + '" aria-label="Quick view: ' + esc(p.n) + '">' + flag + (p.img ? '<img src="' + pimg(p.img, 360) + '" alt="" loading="lazy" decoding="async" width="360" height="360">' : '<span class="pc__noimg">B</span>') + '</button>' +
      '<div class="pc__b"><span class="pc__brand">' + esc(p.b || catNames[p.c] || '') + '</span><h3 class="pc__name">' + esc(p.n) + '</h3><span class="pc__meta">' + meta + '</span>' +
      '<div class="pc__row"><span class="pc__price">' + (sale ? '<span class="sale">' + money(p.sp) + '</span><s>' + money(p.p) + '</s>' : money(p.p)) + '</span><a class="pc__order" href="' + esc(p.u) + '" target="_blank" rel="noopener" data-order aria-label="Order ' + esc(p.n) + ' at ' + esc(s.name) + ' (opens Botera’s live menu)">Order ↗</a></div></div></article>';
  }
  var feeds = {};
  function feed(id, kind) { var k = kind + id; if (!feeds[k]) feeds[k] = fetch(C.root + 'assets/data/' + kind + '-' + id + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); return feeds[k]; }
  function loadLiveRails() {
    var s = store();
    $$('[data-live-rail]').forEach(function (rl) {
      var tr = $('.rail__track', rl), empty = $('[data-rail-empty]', rl);
      if (!s) { tr.innerHTML = ''; empty.hidden = false; return; }
      empty.hidden = true; tr.innerHTML = '<p class="muted" style="padding:20px">Loading ' + esc(s.name) + '…</p>';
      feed(s.id, 'picks').then(function (j) { tr.innerHTML = j.products.map(function (p) { return card(p, s); }).join(''); }).catch(function () { tr.innerHTML = '<p class="muted">Menu unavailable right now.</p>'; });
    });
  }

  // ------------------------------------------------------------ quick view
  function quickView(sid, pid) {
    var s = byId[sid], dlg = $('#qv'); if (!s || !dlg) return;
    feed(sid, 'menu').then(function (j) {
      var p = j.products.filter(function (x) { return x.i === pid; })[0]; if (!p) return;
      var sale = p.sp != null && p.sp < p.p;
      $('#qv-img').src = pimg(p.img, 720) || ''; $('#qv-img').alt = p.n;
      $('#qv-b').innerHTML = '<span class="pc__brand">' + esc(p.b) + '</span><h2 id="qv-h">' + esc(p.n) + '</h2>' +
        '<div class="qv__facts">' + [p.st ? '<span><b>Strain</b> ' + esc(p.st) + '</span>' : '', p.thc ? '<span><b>THC</b> ' + esc(p.thc) + '</span>' : '', p.cbd ? '<span><b>CBD</b> ' + esc(p.cbd) + '</span>' : '', '<span><b>Category</b> ' + esc(catNames[p.c] || p.c) + '</span>'].join('') + '</div>' +
        (p.o && p.o.length ? '<div class="qv__opts">' + p.o.map(function (o) { return '<span>' + esc(o) + '</span>'; }).join('') + '</div>' : '') +
        '<p class="pc__price" style="font-size:1.6rem;margin:4px 0">' + (sale ? '<span class="sale">' + money(p.sp) + '</span><s>' + money(p.p) + '</s>' : money(p.p)) + '</p>' +
        (p.sl && p.sl.length ? '<p class="demo-note">' + esc(p.sl[0]) + '</p>' : '') +
        (p.fx && p.fx.length ? '<p class="muted" style="margin:0"><b>Effect tags on the menu:</b> ' + esc(p.fx.join(', ').replace(/-/g, ' ')) + '</p>' : '') +
        (p.d ? '<div class="qv__desc">' + esc(p.d) + '</div>' : '') +
        '<div class="cta-row" style="margin-top:8px"><a class="btn" href="' + esc(p.u) + '" target="_blank" rel="noopener">Order at ' + esc(s.short) + ' ↗</a></div>' +
        '<p class="qv__live">Live ordering: opens this product on Botera’s live menu for ' + esc(s.name) + ', where the cart, final price and pickup are handled.</p>';
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    });
  }
  var qvd = $('#qv'); if (qvd) qvd.addEventListener('click', function (e) { if (e.target === qvd) qvd.close(); });

  // ------------------------------------------------------------ menu pages: filters, sort, search, show more
  var grid = $('[data-grid]');
  if (grid) {
    var sid = grid.getAttribute('data-store'), cat = grid.getAttribute('data-cat'), s = byId[sid], tools = $('[data-menu-tools]');
    var PAGE = 48, shown = PAGE, list = [], all = [], count = $('[data-count]'), moreWrap = $('[data-more-wrap]'), empty = $('[data-empty]');
    var params = new URLSearchParams(W.location.search);
    var F = { q: params.get('q') || '', sub: params.get('sub') || '', strain: params.get('strain') || '', brand: params.get('brand') || '', fx: params.get('fx') || '', tp: params.get('tp') || '', sort: params.get('sort') || '', sale: params.get('sale') === '1' };
    $$('[data-f]', tools).forEach(function (el) { var k = el.getAttribute('data-f'); if (el.type === 'checkbox') el.checked = !!F[k]; else if (F[k]) { if (el.tagName === 'SELECT' && !$('option[value="' + CSS.escape(F[k]) + '"]', el)) { var o = d.createElement('option'); o.value = F[k]; o.textContent = F[k].replace(/-/g, ' '); el.appendChild(o); } el.value = F[k]; } });
    var slug = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
    function apply() {
      var q = F.q.trim().toLowerCase();
      list = all.filter(function (p) {
        if (cat && p.c !== cat) return false;
        if (F.sub && p.s !== F.sub) return false;
        if (F.strain && slug(p.st) !== F.strain) return false;
        if (F.brand && p.bs !== F.brand) return false;
        if (F.fx && p.fx.indexOf(F.fx) < 0) return false;
        if (F.tp && p.tp.indexOf(F.tp) < 0) return false;
        if (F.sale && !(p.sp != null && p.sp < p.p)) return false;
        if (q && (p.n + ' ' + p.b + ' ' + (p.st || '') + ' ' + (p.s || '')).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
      var thc = function (p) { var m = String(p.thc || '').match(/[\d.]+/g); return m ? parseFloat(m[m.length - 1]) : -1; };
      if (F.sort === 'price-asc') list.sort(function (a, b) { return (a.sp || a.p || 1e9) - (b.sp || b.p || 1e9); });
      else if (F.sort === 'price-desc') list.sort(function (a, b) { return (b.sp || b.p || 0) - (a.sp || a.p || 0); });
      else if (F.sort === 'thc-desc') list.sort(function (a, b) { return thc(b) - thc(a); });
      else if (F.sort === 'name') list.sort(function (a, b) { return a.n.localeCompare(b.n); });
      render();
      var u = new URLSearchParams(); Object.keys(F).forEach(function (k) { if (F[k]) u.set(k, F[k] === true ? '1' : F[k]); });
      history.replaceState(null, '', W.location.pathname + (u.toString() ? '?' + u : ''));
    }
    function render() {
      grid.innerHTML = '<div class="pgrid">' + list.slice(0, shown).map(function (p) { return card(p, s); }).join('') + '</div>';
      if (count) count.textContent = list.length.toLocaleString('en-US') + ' product' + (list.length === 1 ? '' : 's');
      if (moreWrap) moreWrap.hidden = list.length <= shown; if (empty) empty.hidden = list.length > 0;
    }
    feed(sid, 'menu').then(function (j) { all = j.products; var any = Object.keys(F).some(function (k) { return F[k]; }); if (any) apply(); else { list = all.filter(function (p) { return !cat || p.c === cat; }); if (moreWrap) moreWrap.hidden = list.length <= shown; } }).catch(function () {});
    var deb; tools && tools.addEventListener('input', function (e) { var el = e.target.closest('[data-f]'); if (!el) return; var k = el.getAttribute('data-f'); F[k] = el.type === 'checkbox' ? el.checked : el.value; shown = PAGE; clearTimeout(deb); deb = setTimeout(apply, k === 'q' ? 180 : 0); });
    var more = $('[data-more]'); more && more.addEventListener('click', function () { if (!all.length) return; if (!list.length) list = all.filter(function (p) { return !cat || p.c === cat; }); shown += PAGE; render(); });
    if (s && !store()) setStore(s.id, { quiet: true }); // visiting a store's menu makes it the working store
  }

  // ------------------------------------------------------------ demo forms (clearly labelled; nothing is sent)
  $$('[data-demo-form]').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); f.classList.add('sent'); }); });

  // ------------------------------------------------------------ boot
  if (C.page.store && byId[C.page.store] && !store() && ls.get('botera-age') === '1') setStore(C.page.store, { quiet: true });
  rewrite(); paintStatus(); loadLiveRails(); frame(); setInterval(paintStatus, 60000);
})();
