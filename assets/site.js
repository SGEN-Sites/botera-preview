/* Botera site script: one file, no dependencies. Store-aware shopping, motion, menus. */
(function () {
  'use strict';
  var C = window.BOTERA || { stores: [], states: {}, root: './', page: {} };
  var d = document, html = d.documentElement, W = window;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = W.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var IO = 'IntersectionObserver' in W;
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var ss = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  html.classList.remove('no-js');
  var byId = {}; C.stores.forEach(function (s) { byId[s.id] = s; });
  function store() { var id = ls.get('botera-store'); return byId[id] || null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  function toast(msg) { var t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('show'); }, 2600); }
  function seen(el, fn, opts) { if (!IO) { fn(true); return; } new IntersectionObserver(function (es) { es.forEach(function (en) { fn(en.isIntersecting, en); }); }, opts).observe(el); }

  // ------------------------------------------------------------ first screen first
  // Pictures below the first screen ship with data-src/data-srcset (the build parks them there). They are restored only
  // once the page has loaded, the first contentful paint is on screen and the hero picture (fetchpriority high) is
  // loaded, decoded and drawn; "load" alone can come before the first paint, and a loaded picture can still be a frame
  // or two from the screen. Then the browser's own lazy loading takes over. Closed panels wake when they open.
  var waitMs = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var painted = new Promise(function (res) { try { var po = new PerformanceObserver(function (l) { if (l.getEntriesByName('first-contentful-paint').length) { po.disconnect(); res(); } }); po.observe({ type: 'paint', buffered: true }); } catch (e) { res(); } setTimeout(res, 3000); });
  var drawn = function () { return Promise.race([new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(function () { r(); }); }); }), waitMs(500)]).then(function () { return waitMs(30); }); };
  var heroesIn = function () { return Promise.all($$('img[fetchpriority="high"]').map(function (im) { return (im.complete ? Promise.resolve() : new Promise(function (r) { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); setTimeout(r, 4000); })).then(function () { return im.decode && im.naturalWidth ? Promise.race([im.decode().catch(function () {}), waitMs(1500)]) : 0; }); })).then(drawn); };
  var pageLoaded = new Promise(function (r) { if (d.readyState === 'complete') r(); else W.addEventListener('load', r, { once: true }); });
  var firstScreen = Promise.all([painted.then(heroesIn), pageLoaded]);
  var showImg = function (im) { var s = im.getAttribute('data-srcset'); if (s != null) { im.setAttribute('srcset', s); im.removeAttribute('data-srcset'); } var u = im.getAttribute('data-src'); if (u != null) { im.setAttribute('src', u); im.removeAttribute('data-src'); } };
  var wakeImgs = function (el) { if (el) $$('img[data-src]', el).forEach(showImg); };
  firstScreen.then(function () { (W.requestIdleCallback || function (f) { return setTimeout(f, 1); })(function () { $$('img[data-src]').forEach(function (im) { if (!im.closest('.panel:not(.open), .mega:not(.open)')) showImg(im); }); }, { timeout: 1200 }); });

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
    $$('[data-status-for]').forEach(function (el) { var s = byId[el.getAttribute('data-status-for')]; if (!s) return; var st = status(s); var txt = st.text; if (el.hasAttribute('data-short')) txt = st.open ? txt.replace('Open now until', 'Open till') : txt.replace(/^Closed, opens ([^ ]+).*$/, 'Opens $1'); el.innerHTML = '<span class="dot' + (st.open ? '' : ' dot--closed') + '"></span>' + esc(txt); });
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
    // state identity: the chosen store's state colours the header chip and the promo bar
    if (s) html.setAttribute('data-st', s.state); else html.removeAttribute('data-st');
    $$('[data-st-abbr]').forEach(function (b) { if (s) { b.textContent = s.state.toUpperCase(); b.hidden = false; } else b.hidden = true; });
    var pr = $('.promo');
    if (pr && !pr.hasAttribute('data-promo-fixed') && s && C.states[s.state]) {
      var st2 = C.states[s.state];
      pr.classList.remove('promo--ma', 'promo--nj'); pr.classList.add('promo--' + s.state);
      $$('[data-promo-chip]', pr).forEach(function (el) { if (st2.chip) el.innerHTML = st2.chip; });
      $$('[data-promo]', pr).forEach(function (el) { el.textContent = st2.promo; });
    }
    $$('[data-store-name]').forEach(function (el) { el.textContent = s ? s.name : (el.closest('.sbar') ? 'Choose your Botera' : 'Choose your store'); });
    $$('[data-store-status]').forEach(function (el) { if (s) { var st = status(s); el.innerHTML = '<span class="dot' + (st.open ? '' : ' dot--closed') + '"></span><span class="st-l">' + esc(st.text) + '</span><span class="st-s">' + esc(st.open ? st.text.replace('Open now until', 'Open till') : st.text.replace(/^Closed, opens ([^ ]+).*$/, 'Opens $1')) + '</span>'; } });
    $$('[data-shop-label]').forEach(function (el) { el.textContent = s ? 'Shop ' + s.short : (el.closest('.hh') ? 'Shop your store' : 'Shop now'); });
    $$('[data-store-dir]').forEach(function (a) { if (s) a.href = s.maps; });
    $$('[data-fx-count]').forEach(function (el) { if (!el.hasAttribute('data-def')) el.setAttribute('data-def', el.textContent); var n = s && s.fx ? s.fx[el.getAttribute('data-fx-count')] : 0; el.textContent = n ? n.toLocaleString('en-US') + ' products at ' + s.short : el.getAttribute('data-def'); });
    $$('[data-pstore]').forEach(function (el) { el.classList.toggle('is-current', !!s && el.getAttribute('data-pstore') === s.id); });
    $$('[data-card]').forEach(function (el) { el.classList.toggle('is-on', !!s && el.getAttribute('data-card') === s.id); });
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
  if (!gate) html.classList.remove('lock');

  // ------------------------------------------------------------ header, mega menus (kept inside the header and the screen), panels
  var hdr = $('#hdr');
  function onScrollHdr() { if (hdr) hdr.classList.toggle('is-scrolled', W.scrollY > 24); }
  var openMega = null;
  function closeMega() { if (!openMega) return; openMega.btn.setAttribute('aria-expanded', 'false'); openMega.panel.classList.remove('open'); openMega = null; }
  function placeMega(btn, panel) {
    var bar = btn.closest('.hdr__bar'); if (!bar) return;
    var br = bar.getBoundingClientRect(), tr = btn.getBoundingClientRect(), pw = panel.offsetWidth, bw = bar.clientWidth;
    var left = tr.left + tr.width / 2 - br.left - pw / 2;
    left = Math.max(0, Math.min(bw - pw, left));
    panel.style.setProperty('--ml', Math.round(left) + 'px'); panel.style.setProperty('--mt', '0px');
  }
  $$('.nav__a[aria-controls]').forEach(function (btn) {
    var panel = d.getElementById(btn.getAttribute('aria-controls')); if (!panel) return;
    var open = function (by) { if (openMega && openMega.btn !== btn) closeMega(); wakeImgs(panel); placeMega(btn, panel); btn.setAttribute('aria-expanded', 'true'); panel.classList.add('open'); openMega = { btn: btn, panel: panel, by: by || 'click', at: Date.now() }; };
    // a click that follows a hover-open keeps the panel open (the hover already opened it); otherwise a click toggles
    btn.addEventListener('click', function (e) { e.stopPropagation(); if (openMega && openMega.btn === btn) { if (openMega.by === 'hover' && Date.now() - openMega.at < 1500) { openMega.by = 'click'; return; } closeMega(); } else open('click'); });
    var li = btn.parentElement, tm;
    li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { clearTimeout(tm); if (!openMega || openMega.btn !== btn) open('hover'); } });
    li.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { tm = setTimeout(function () { if (openMega && openMega.btn === btn) closeMega(); }, 180); } });
  });
  W.addEventListener('resize', function () { if (openMega) placeMega(openMega.btn, openMega.panel); });
  d.addEventListener('click', function (e) { if (openMega && !openMega.panel.contains(e.target)) closeMega(); });
  var scrim = $('#scrim'), openPanel = null, lastFocus = null;
  // locking scroll removes the scrollbar; pad the page by its width so nothing shifts sideways
  function lock(on) { var sb = on ? W.innerWidth - html.clientWidth : 0; html.style.paddingRight = sb > 0 ? sb + 'px' : ''; html.classList.toggle('lock', !!on); }
  function showPanel(id) {
    var p = d.getElementById(id); if (!p) return; closeMega(); if (openPanel) hidePanel(true);
    lastFocus = d.activeElement; wakeImgs(p); p.classList.add('open'); p.setAttribute('aria-hidden', 'false'); scrim && scrim.classList.add('open'); lock(true); openPanel = p; sbarState();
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
    var foot = $('#foot'); if (foot) seen(foot, function (on) { footVisible = on; sbarState(); }, { rootMargin: '0px 0px -10% 0px' });
    d.addEventListener('focusin', function (e) { if (e.target.matches('input, textarea, select')) { typing = true; sbarState(); } });
    d.addEventListener('focusout', function (e) { if (e.target.matches('input, textarea, select')) { typing = false; sbarState(); } });
  }

  // ------------------------------------------------------------ headline masks: released once a headline has risen (italic tails never clip)
  function doneSplit(h) {
    if (!h || h.classList.contains('done')) return;
    if (RM) { h.classList.add('done'); return; }
    var max = 0; $$('.wi', h).forEach(function (w) { var i = +(w.style.getPropertyValue('--i') || 0); if (i > max) max = i; });
    var ms = h.classList.contains('split--load') ? max * 70 + 120 + 1150 : max * 55 + 60 + 1000;
    setTimeout(function () { h.classList.add('done'); }, ms + 100);
  }
  $$('.split--load').forEach(doneSplit);

  // count-up numbers (the final value is in the markup; the script only animates towards it)
  function countUp(el) {
    var to = parseFloat(el.getAttribute('data-count-to')); if (isNaN(to) || RM) return;
    var dec = +(el.getAttribute('data-dec') || 0), t0 = null, D = 1500;
    (function step(t) { if (t0 == null) t0 = t; var p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3), v = to * e; el.textContent = dec ? v.toFixed(dec) : Math.round(v).toLocaleString('en-US'); if (p < 1) requestAnimationFrame(step); })(performance.now());
  }

  // ------------------------------------------------------------ reveals (+ settle sweep for fast flings)
  var footMark = $('[data-foot-mark]');
  function revealed(el) {
    if (el.classList.contains('split')) doneSplit(el);
    $$('[data-count-to]', el).forEach(countUp);
    if (el === footMark) setTimeout(function () { footMark.classList.add('is-live'); }, 1500);
  }
  var rvs = $$('.rv');
  if (RM || !IO) { rvs.forEach(function (e) { e.classList.add('in'); revealed(e); }); }
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); revealed(en.target); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    rvs.forEach(function (e) { io.observe(e); });
    var settle; W.addEventListener('scroll', function () { clearTimeout(settle); settle = setTimeout(function () { var vb = W.innerHeight; $$('.rv:not(.in)').forEach(function (e) { if (e.getBoundingClientRect().top < vb) { e.classList.add('in'); revealed(e); } }); }, 140); }, { passive: true });
  }

  // ------------------------------------------------------------ scroll-linked motion: parallax, wave drift, hero window, progress (only while scrolling)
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

  // ------------------------------------------------------------ pointer effects: tilt + glare, magnetic buttons, spotlights, doors
  if (fine && !RM) {
    d.addEventListener('pointermove', function (e) {
      var t = e.target.closest && e.target.closest('[data-tilt]');
      if (t) { var r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; var st = t.querySelector('.plinth__stage') || t; st.style.setProperty('--ty', ((x - 0.5) * 10).toFixed(2) + 'deg'); st.style.setProperty('--tx', ((0.5 - y) * 8).toFixed(2) + 'deg'); st.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); st.style.setProperty('--my', (y * 100).toFixed(1) + '%'); if (t.hasAttribute('data-door')) { t.style.setProperty('--gx', (x - 0.5).toFixed(3)); t.style.setProperty('--gy', (y - 0.5).toFixed(3)); } }
      var m = e.target.closest && e.target.closest('[data-mag]');
      if (m) { var b = m.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; m.style.transform = 'translate(' + ((mx - b.width / 2) * 0.14).toFixed(1) + 'px,' + ((my - b.height / 2) * 0.2).toFixed(1) + 'px)'; m.style.setProperty('--mx', mx + 'px'); m.style.setProperty('--my', my + 'px'); }
      var sp = e.target.closest && e.target.closest('[data-spot]');
      if (sp) { var s2 = sp.getBoundingClientRect(); sp.style.setProperty('--sx2', (e.clientX - s2.left) + 'px'); sp.style.setProperty('--sy2', (e.clientY - s2.top) + 'px'); }
    }, { passive: true });
    d.addEventListener('pointerout', function (e) {
      var t = e.target.closest && e.target.closest('[data-tilt]'); if (t && !t.contains(e.relatedTarget)) { var st = t.querySelector('.plinth__stage') || t; st.style.setProperty('--tx', '0deg'); st.style.setProperty('--ty', '0deg'); }
      var m = e.target.closest && e.target.closest('[data-mag]'); if (m && !m.contains(e.relatedTarget)) m.style.transform = '';
    });
  }

  // ------------------------------------------------------------ footer wordmark: letters lean toward the pointer
  if (footMark && fine && !RM) {
    var Ls = $$('.L', footMark);
    footMark.addEventListener('pointermove', function (e) { Ls.forEach(function (L) { var b = L.getBoundingClientRect(), dd = e.clientX - (b.left + b.width / 2), f = Math.max(0, 1 - Math.abs(dd) / 280); L.style.setProperty('--lift', (f * 34).toFixed(1)); L.style.setProperty('--lr', (f * (dd > 0 ? -5 : 5)).toFixed(2)); }); });
    footMark.addEventListener('pointerleave', function () { Ls.forEach(function (L) { L.style.setProperty('--lift', 0); L.style.setProperty('--lr', 0); }); });
  }

  // ------------------------------------------------------------ hero video: starts after the page has loaded (never competes with the first paint),
  // only on a fast connection, and plays only while visible; phones get the 960 file
  var hv = $('[data-hero-video]');
  if (hv && !RM) {
    var conn = navigator.connection || {}, slow = !!conn.saveData || /(^|-)(2g|3g)$/.test(conn.effectiveType || '');
    if (!slow) {
      var started = false;
      var go = function () { if (started) return; started = true; hv.preload = 'auto'; hv.load(); var p = hv.play(); if (p && p.catch) p.catch(function () { started = false; }); hv.addEventListener('playing', function () { hv.style.opacity = 1; }, { once: true }); };
      hv.style.opacity = 0; hv.style.transition = 'opacity 1.2s';
      var arm = function () { seen(hv, function (on) { if (on) { if (!started) go(); else hv.play().catch(function () {}); } else if (started) hv.pause(); }); };
      var later = function () { setTimeout(arm, 1500); };
      if (d.readyState === 'complete') later(); else W.addEventListener('load', later, { once: true });
      d.addEventListener('pointerdown', function once() { if (!started || hv.paused) { started = false; go(); } d.removeEventListener('pointerdown', once); }, { passive: true });
    }
  }

  // ------------------------------------------------------------ deals: every deal listed; the ticket advances when its progress line fills
  $$('[data-dx]').forEach(function (dx) {
    var its = $$('.dx__it', dx), cards = $$('.dx__card', dx), i = 0;
    if (its.length < 2) { dx.classList.add('is-paused'); return; }
    function show(n) {
      var prev = i; i = (n + its.length) % its.length; if (prev === i) return;
      its.forEach(function (b, k) { var on = k === i; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      cards.forEach(function (c, k) { c.classList.toggle('is-on', k === i); c.classList.toggle('is-out', k === prev); c.setAttribute('aria-hidden', k === i ? 'false' : 'true'); });
      var list = its[i].closest('.dx__list'); if (list && list.scrollWidth > list.clientWidth + 4) list.scrollTo({ left: its[i].parentElement.offsetLeft - 20, behavior: RM ? 'auto' : 'smooth' });
      setTimeout(function () { cards.forEach(function (c, k) { if (k !== i) c.classList.remove('is-out'); }); }, 900);
    }
    dx.addEventListener('click', function (e) { var b = e.target.closest('.dx__it'); if (b) show(+b.getAttribute('data-dx-i')); });
    dx.addEventListener('animationend', function (e) { if (e.animationName === 'dxfill' && e.target.closest && e.target.closest('.dx__it.is-on')) show(i + 1); });
    dx.addEventListener('keydown', function (e) { if (!e.target.closest('.dx__it')) return; var k = e.key; if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); show(i + 1); its[i].focus(); } else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); show(i - 1); its[i].focus(); } });
    seen(dx, function (on) { dx.classList.toggle('is-paused', !on); });
  });

  // ------------------------------------------------------------ reviews: three cards, the middle one active, advancing on its own
  $$('[data-rvw]').forEach(function (rv) {
    var cs = $$('.rvw__c', rv), dots = $$('[data-rvw-go]', rv), n = cs.length, i = 0, bar = $('.rvw__prog i', rv), stg = $('.rvw__stage', rv);
    if (n < 2) return;
    function layout() {
      cs.forEach(function (c, k) { var dd = k - i; if (dd > n / 2) dd -= n; if (dd < -n / 2) dd += n; c.setAttribute('data-o', Math.abs(dd) <= 2 ? String(dd) : 'x'); c.setAttribute('aria-hidden', dd === 0 ? 'false' : 'true'); });
      dots.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    function restart() { rv.classList.remove('is-run'); void rv.offsetWidth; if (!RM) rv.classList.add('is-run'); }
    function show(k) { i = (k + n) % n; layout(); restart(); }
    rv.addEventListener('click', function (e) {
      var g = e.target.closest('[data-rvw-go]'); if (g) { show(+g.getAttribute('data-rvw-go')); return; }
      if (e.target.closest('[data-rvw-next]')) { show(i + 1); return; }
      if (e.target.closest('[data-rvw-prev]')) { show(i - 1); return; }
      var c = e.target.closest('.rvw__c'); if (c) { var o = c.getAttribute('data-o'); if (o === '1') show(i + 1); else if (o === '-1') show(i - 1); }
    });
    if (bar) bar.addEventListener('animationend', function () { show(i + 1); });
    var sx = null;
    stg.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    stg.addEventListener('pointerup', function (e) { if (sx == null) return; var dd = e.clientX - sx; sx = null; if (Math.abs(dd) > 40) show(i + (dd < 0 ? 1 : -1)); });
    seen(rv, function (on) { rv.classList.toggle('is-paused', !on); });
    layout(); restart();
  });

  // ------------------------------------------------------------ marquees (community photos, brand wall) pause off screen
  $$('[data-pmq], [data-bwall]').forEach(function (m) { seen(m, function (on) { m.classList.toggle('is-off', !on); }); });

  // ------------------------------------------------------------ the store map: state zoom, leader lines from each card to its pin, linked hover
  $$('[data-mapx]').forEach(function (mx) {
    var frame = $('.mapx__frame', mx), stage = $('.mapx__stage', mx), lines = $('.mapx__lines', mx), land = $('.mapx__land', mx), cards = $$('.mapx__card', mx);
    var pinOf = function (id) { return $('.mapx__pin[data-pin="' + id + '"]', mx); };
    function legX(cl, k, right, cx, px, fr) { var s = cl.getBoundingClientRect(), m = (cx + px) / 2; return right ? Math.max(m, s.right - fr.left + 8 + 5 * k) : Math.min(m, s.left - fr.left - 8 - 5 * k); }
    function draw() {
      var fr = frame.getBoundingClientRect(); if (!fr.width) return;
      lines.setAttribute('viewBox', '0 0 ' + fr.width.toFixed(1) + ' ' + fr.height.toFixed(1));
      lines.innerHTML = cards.map(function (c) {
        var id = c.getAttribute('data-card'), p = pinOf(id); if (!p) return '';
        var a = c.getBoundingClientRect(), b = p.getBoundingClientRect(); if (!a.width) return '';
        var px = b.left + b.width / 2 - fr.left, py = b.top + b.height / 2 - fr.top;
        var right = px > a.left + a.width / 2 - fr.left, cx = (right ? a.right : a.left) - fr.left, cy = a.top + a.height / 2 - fr.top, m = legX(c.parentNode, Array.prototype.indexOf.call(c.parentNode.children, c), right, cx, px, fr);
        return '<path data-line="' + id + '" d="M' + cx.toFixed(1) + ' ' + cy.toFixed(1) + 'C' + m.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + m.toFixed(1) + ' ' + py.toFixed(1) + ' ' + px.toFixed(1) + ' ' + py.toFixed(1) + '"/>';
      }).join('');
    }
    // pins of one state closer than ~26px on screen are spread on a small circle around their centre (the cards and
    // leader lines follow), so every dot stays visible and separate at any zoom
    function spread() {
      var z = parseFloat(stage.style.getPropertyValue('--z')) || 1;
      ['ma', 'nj'].forEach(function (k) {
        var ps = Array.prototype.slice.call(mx.querySelectorAll('.mapx__pin--' + k)); if (ps.length < 2) return;
        var R = ps.map(function (p) { return { p: p, x: p.offsetLeft, y: p.offsetTop }; }), n = R.length;
        var cx = R.reduce(function (t, q) { return t + q.x; }, 0) / n, cy = R.reduce(function (t, q) { return t + q.y; }, 0) / n, need = 26 / z, minD = 1e9;
        for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) minD = Math.min(minD, Math.hypot(R[a].x - R[b].x, R[a].y - R[b].y));
        if (minD >= need) { R.forEach(function (q) { q.p.style.setProperty('--ox', '0px'); q.p.style.setProperty('--oy', '0px'); }); return; }
        R.forEach(function (q, i) { q.ang = (q.x === cx && q.y === cy) ? i * 2 * Math.PI / n : Math.atan2(q.y - cy, q.x - cx); });
        var angs = R.map(function (q) { return q.ang; }).sort(function (x, y) { return x - y; }), gap = 2 * Math.PI;
        for (var g = 0; g < n; g++) { var dd = (angs[(g + 1) % n] - angs[g] + 2 * Math.PI) % (2 * Math.PI); if (dd > 0) gap = Math.min(gap, dd); }
        var rad = need / (2 * Math.sin(Math.max(gap, 0.9) / 2));
        R.forEach(function (q) { q.p.style.setProperty('--ox', (cx + Math.cos(q.ang) * rad - q.x).toFixed(1) + 'px'); q.p.style.setProperty('--oy', (cy + Math.sin(q.ang) * rad - q.y).toFixed(1) + 'px'); });
      });
    }
    // each state's cards sit in a column of equal slots: give the slots to the stores in the order whose leader lines
    // cross least (then shortest), so no line runs across another line or another store's card (owner review 3)
    function perms(n) { var out = []; (function p(a, rest) { if (!rest.length) { out.push(a); return; } rest.forEach(function (x, i) { p(a.concat([x]), rest.slice(0, i).concat(rest.slice(i + 1))); }); })([], Array.from({ length: n }, function (_, i) { return i; })); return out; }
    function curvePts(cx, cy, px, py, m) { var pts = []; for (var i = 0; i <= 16; i++) { var t = i / 16, u = 1 - t; pts.push([u * u * u * cx + 3 * u * u * t * m + 3 * u * t * t * m + t * t * t * px, u * u * u * cy + 3 * u * u * t * cy + 3 * u * t * t * py + t * t * t * py]); } return pts; }
    function segX(a, b, c, d) { var d1 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), d2 = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]), d3 = (d[0] - c[0]) * (a[1] - c[1]) - (d[1] - c[1]) * (a[0] - c[0]), d4 = (d[0] - c[0]) * (b[1] - c[1]) - (d[1] - c[1]) * (b[0] - c[0]); return d1 * d2 < 0 && d3 * d4 < 0; }
    function crossN(P, Q) { for (var i = 1; i < P.length; i++) for (var j = 1; j < Q.length; j++) if (segX(P[i - 1], P[i], Q[j - 1], Q[j])) return 1; return 0; }
    function order() {
      var fr = frame.getBoundingClientRect(); if (!fr.width) return;
      $$('.mapx__cl', mx).forEach(function (cl) {
        var cs = $$('.mapx__card', cl); if (cs.length < 2 || cs.length > 4) return;
        var slots = cs.map(function (c) { var a = c.getBoundingClientRect(); return { l: a.left - fr.left, r: a.right - fr.left, y: a.top + a.height / 2 - fr.top }; });
        var pins = cs.map(function (c) { var p = pinOf(c.getAttribute('data-card')); if (!p) return null; var b = p.getBoundingClientRect(); return { c: c, x: b.left + b.width / 2 - fr.left, y: b.top + b.height / 2 - fr.top }; });
        if (pins.some(function (p) { return !p; }) || !(slots[0].r - slots[0].l)) return;
        var best = null;
        perms(cs.length).forEach(function (pm) {
          var cur = pm.map(function (pi, si) { var p = pins[pi], s = slots[si], cx = p.x > (s.l + s.r) / 2 ? s.r : s.l; return curvePts(cx, s.y, p.x, p.y, legX(cl, si, cx === s.r, cx, p.x, fr)); }), x = 0, len = 0;
          cur.forEach(function (P, i) { for (var k = 1; k < P.length; k++) len += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]); for (var j = i + 1; j < cur.length; j++) x += crossN(P, cur[j]); });
          if (!best || x * 1e6 + len < best.s) best = { s: x * 1e6 + len, pm: pm };
        });
        var want = best.pm.map(function (pi) { return pins[pi].c; });
        if (want.some(function (c, i) { return c !== cs[i]; })) want.forEach(function (c) { cl.appendChild(c); });
      });
    }
    var raf = 0; function drawFor(ms) { var end = performance.now() + ms; cancelAnimationFrame(raf); order(); (function f() { draw(); if (performance.now() < end) raf = requestAnimationFrame(f); else { order(); draw(); } })(); }
    function zoomTo(k) {
      mx.setAttribute('data-zoom', k);
      $$('button[data-zoom]', mx).forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-zoom') === k ? 'true' : 'false'); });
      var z = 1, tx = 0, ty = 0, g = k !== 'all' && $('.mapx__st--' + k + ' .top', mx);
      if (g && g.getBBox) {
        var bb = g.getBBox(), vb = land.viewBox.baseVal, x0 = bb.x / vb.width, y0 = bb.y / vb.height, w = bb.width / vb.width, h = bb.height / vb.height;
        z = Math.min(0.8 / w, 0.8 / h, 2.4); var cx = x0 + w / 2, cy = y0 + h / 2;
        tx = Math.max(1 / z - 1, Math.min(0, 0.5 / z - cx)); ty = Math.max(1 / z - 1, Math.min(0, 0.5 / z - cy));
      }
      stage.style.setProperty('--z', z.toFixed(3)); stage.style.setProperty('--zx', (tx * 100).toFixed(2) + '%'); stage.style.setProperty('--zy', (ty * 100).toFixed(2) + '%');
      spread(); drawFor(1400);
    }
    mx.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-zoom]'); if (b) { zoomTo(b.getAttribute('data-zoom')); return; }
      var g = e.target.closest('[data-st-hit]'); if (g && $('.mapx__tabs', mx)) { var k = g.getAttribute('data-st-hit'); zoomTo(mx.getAttribute('data-zoom') === k ? 'all' : k); }
    });
    function hot(id, on) { [$('.mapx__card[data-card="' + id + '"]', mx), pinOf(id), $('[data-line="' + id + '"]', lines), $('.lstore[data-lstore="' + id + '"]')].forEach(function (x) { if (x) x.classList.toggle('is-hot', on); }); }
    mx.addEventListener('pointerover', function (e) { var c = e.target.closest('.mapx__card'); if (c) hot(c.getAttribute('data-card'), true); });
    mx.addEventListener('pointerout', function (e) { var c = e.target.closest('.mapx__card'); if (c && !c.contains(e.relatedTarget)) hot(c.getAttribute('data-card'), false); });
    $$('.lstore[data-lstore]').forEach(function (b) { b.addEventListener('pointerenter', function () { hot(b.getAttribute('data-lstore'), true); }); b.addEventListener('pointerleave', function () { hot(b.getAttribute('data-lstore'), false); }); });
    if (fine && !RM) frame.addEventListener('pointermove', function (e) { var r2 = frame.getBoundingClientRect(); stage.style.setProperty('--px', (((e.clientX - r2.left) / r2.width - 0.5) * -16).toFixed(1) + 'px'); stage.style.setProperty('--py', (((e.clientY - r2.top) / r2.height - 0.5) * -12).toFixed(1) + 'px'); }, { passive: true });
    var z0 = mx.getAttribute('data-zoom') || 'all';
    if (z0 !== 'all') { stage.style.transition = 'none'; zoomTo(z0); void stage.offsetWidth; stage.style.transition = ''; }
    spread(); draw(); if (d.fonts && d.fonts.ready) d.fonts.ready.then(draw);
    W.addEventListener('resize', function () { drawFor(300); });
    seen(mx, function (on) { if (on) drawFor(1800); });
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
  // a square from the CDN whose spare area is a blur of the photo itself: the picture fills its card edge to edge
  function pimg(h, s) { if (!h) return ''; if (/^https?:/.test(h)) return h; return 'https://images.dutchie.com/' + h + '?auto=format%2Ccompress&fit=fill&fill=blur&q=70&w=' + s + '&h=' + s; }
  function pset(h) { return !h || /^https?:/.test(h) ? '' : [240, 360, 540].map(function (w) { return pimg(h, w) + ' ' + w + 'w'; }).join(', '); }
  var PSIZES = '(max-width: 600px) 46vw, (max-width: 1100px) 30vw, 264px';
  function money(n) { return n == null ? '' : '$' + (Math.round(n * 100) % 100 ? n.toFixed(2) : String(Math.round(n))); }
  var catNames = { flower: 'Flower', 'pre-rolls': 'Pre-Rolls', vaporizers: 'Vaporizers', edibles: 'Edibles', concentrates: 'Concentrates', tinctures: 'Tinctures', topicals: 'Topicals', accessories: 'Accessories', oral: 'Oral' };
  function card(p, s) {
    var sale = p.sp != null && p.sp < p.p;
    var flag = p.k ? '<span class="pc__flag pc__flag--staff">Staff pick</span>' : sale ? '<span class="pc__flag">On sale</span>' : '';
    var meta = [p.st, p.thc ? 'THC ' + p.thc : '', p.o && p.o[0] ? p.o[0] : ''].filter(Boolean).map(esc).join(' · ');
    var ps = pset(p.img);
    return '<article class="pc" data-pid="' + esc(p.i) + '" data-store="' + s.id + '"><button class="pc__stage" type="button" data-qv="' + esc(p.i) + '" aria-label="Quick view: ' + esc(p.n) + '">' + flag + (p.img ? '<img src="' + pimg(p.img, 360) + '"' + (ps ? ' srcset="' + ps + '" sizes="' + PSIZES + '"' : '') + ' alt="" loading="lazy" decoding="async" width="360" height="360">' : '<span class="pc__noimg">B</span>') + '</button>' +
      '<div class="pc__b"><span class="pc__brand">' + esc(p.b || catNames[p.c] || '') + '</span><h3 class="pc__name">' + esc(p.n) + '</h3><span class="pc__meta">' + meta + '</span>' +
      '<div class="pc__row"><span class="pc__price">' + (sale ? '<span class="sale">' + money(p.sp) + '</span><s>' + money(p.p) + '</s>' : money(p.p)) + '</span><a class="pc__order" href="' + esc(p.u) + '" target="_blank" rel="noopener" data-order aria-label="Order ' + esc(p.n) + ' at ' + esc(s.name) + ' (opens Botera’s live menu)">Order ↗</a></div></div></article>';
  }
  var feeds = {};
  function feed(id, kind) { var k = kind + id; if (!feeds[k]) feeds[k] = fetch(C.root + 'assets/data/' + kind + '-' + id + '.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); return feeds[k]; }
  // live rails fetch their store's feed only when they come near the viewport
  function fillRail(rl) {
    var s = store(), tr = $('.rail__track', rl), empty = $('[data-rail-empty]', rl);
    if (!s) { tr.innerHTML = ''; empty.hidden = false; return; }
    empty.hidden = true; tr.innerHTML = '<p class="muted" style="padding:20px">Loading ' + esc(s.name) + '…</p>';
    feed(s.id, 'picks').then(function (j) { if (store() === s) tr.innerHTML = j.products.map(function (p) { return card(p, s); }).join(''); }).catch(function () { tr.innerHTML = '<p class="muted">Menu unavailable right now.</p>'; });
  }
  var rails = $$('[data-live-rail]');
  function loadLiveRails() { rails.forEach(function (rl) { if (rl._near) fillRail(rl); }); }
  rails.forEach(function (rl) { seen(rl, function (on) { if (on && !rl._near) { rl._near = true; fillRail(rl); } }, { rootMargin: '900px 0px' }); });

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
  // The first 48 products are in the page; the store's full feed is fetched when idle or at the first filter use.
  var grid = $('[data-grid]');
  if (grid) {
    var sid = grid.getAttribute('data-store'), cat = grid.getAttribute('data-cat'), s = byId[sid], tools = $('[data-menu-tools]');
    var PAGE = 48, shown = PAGE, list = [], all = [], count = $('[data-count]'), moreWrap = $('[data-more-wrap]'), empty = $('[data-empty]');
    var params = new URLSearchParams(W.location.search);
    var F = { q: params.get('q') || '', sub: params.get('sub') || '', strain: params.get('strain') || '', brand: params.get('brand') || '', fx: params.get('fx') || '', tp: params.get('tp') || '', sort: params.get('sort') || '', sale: params.get('sale') === '1' };
    $$('[data-f]', tools).forEach(function (el) { var k = el.getAttribute('data-f'); if (el.type === 'checkbox') el.checked = !!F[k]; else if (F[k]) { if (el.tagName === 'SELECT' && !$('option[value="' + CSS.escape(F[k]) + '"]', el)) { var o = d.createElement('option'); o.value = F[k]; o.textContent = F[k].replace(/-/g, ' '); el.appendChild(o); } el.value = F[k]; } });
    var slug = function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
    var loaded = null;
    var ensure = function () { if (!loaded) loaded = feed(sid, 'menu').then(function (j) { all = j.products; return all; }); return loaded; };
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
    var anyF = Object.keys(F).some(function (k) { return F[k]; });
    if (anyF) ensure().then(apply).catch(function () {});
    else { var idle = W.requestIdleCallback || function (fn) { return setTimeout(fn, 2500); }; idle(function () { ensure().then(function () { list = all.filter(function (p) { return !cat || p.c === cat; }); if (moreWrap) moreWrap.hidden = list.length <= shown; }).catch(function () {}); }, { timeout: 5000 }); }
    var deb; tools && tools.addEventListener('input', function (e) { var el = e.target.closest('[data-f]'); if (!el) return; var k = el.getAttribute('data-f'); F[k] = el.type === 'checkbox' ? el.checked : el.value; shown = PAGE; clearTimeout(deb); deb = setTimeout(function () { ensure().then(apply); }, k === 'q' ? 180 : 0); });
    var more = $('[data-more]'); more && more.addEventListener('click', function () { ensure().then(function () { if (!list.length) list = all.filter(function (p) { return !cat || p.c === cat; }); shown += PAGE; render(); }); });
    if (s && !store()) setStore(s.id, { quiet: true }); // visiting a store's menu makes it the working store
  }

  // ------------------------------------------------------------ demo forms (clearly labelled; nothing is sent)
  $$('[data-demo-form]').forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); f.classList.add('sent'); }); });

  // ------------------------------------------------------------ boot
  if (C.page.store && byId[C.page.store] && !store() && ls.get('botera-age') === '1') setStore(C.page.store, { quiet: true });
  rewrite(); paintStatus(); frame(); setInterval(paintStatus, 60000);
})();
