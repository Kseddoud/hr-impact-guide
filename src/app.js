(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DATA = window.HR_DATA || { availability: [], kpis: [] };
  var AUTOPLAY_MS = 8000;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- Hero counters ---------- */
  var withData = DATA.availability.filter(function (r) { return r[1] || r[2] || r[3] || r[4]; }).length;
  $('#stat-countries').setAttribute('data-count', withData);
  $$('[data-count]').forEach(function (el) {
    var end = +el.getAttribute('data-count'), pre = el.getAttribute('data-prefix') || '', suf = el.getAttribute('data-suffix') || '';
    var txt = function (v) { return pre.replace('&gt;', '>').replace('&lt;', '<') + v + suf; };
    if (reduced) { el.textContent = txt(end); return; }
    var t0 = performance.now();
    (function tick(t) {
      var p = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - p, 3);
      el.textContent = txt(Math.round(end * e));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  });

  /* ---------- Tabs ---------- */
  var tabs = $$('.tabs button'), ind = $('.tabs .ind');
  var hints = {
    guide: 'Follow the steps, or click any step.',
    avail: 'Which countries feed each data scope.',
    defs: 'How the main KPIs are calculated.'
  };
  function moveInd() {
    var b = $('.tabs button[aria-selected="true"]');
    if (!b) return;
    ind.style.width = b.offsetWidth + 'px';
    ind.style.transform = 'translateX(' + b.offsetLeft + 'px)';
  }
  function showView(name) {
    tabs.forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.view === name)); });
    $$('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    $('#tabhint').textContent = hints[name];
    moveInd();
    if (name === 'guide') { go(cur); } else { stopTimer(); endStep(); }
    if (name === 'avail') animateBars();
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { showView(b.dataset.view); }); });
  window.addEventListener('resize', function () { moveInd(); place(); });

  /* ---------- Guided tour: a walk through a real dashboard tab (Workforce) ---------- */
  var STEPS = [
    {
      t: 'Move between tabs', x: 'The NAVIGATE icons on the left open the other tabs: Workforce, Arrivals & departures, Compensation & Benefits, Safety and Time. The same bar is on every tab.',
      page: 'dash', focus: ['nav'], ptr: '.nv1', click: true,
      run: function () { return cycle('.nv', '.nv', 1000); }
    },
    {
      t: 'Choose the period', x: 'Pick the year or period at the top right. All the figures and charts of the tab update together.',
      page: 'dash', focus: ['period'], ptr: '.m-period b', click: true
    },
    {
      t: 'Filter the population', x: 'Click the FILTER icon to open the filter panel: country, site, gender, activity rate, age, job category, contract type. Your filters follow you from one tab to the next.',
      page: 'dash', focus: ['filt'], ptr: '.fbtn', click: true,
      run: function () { return later(function () { mock.classList.add('fp'); movePtr('.m-fpanel span:nth-of-type(1)', true); }, 1300, function () { mock.classList.remove('fp'); }); }
    },
    {
      t: 'Read the KPIs', x: 'Each tile gives one key figure. Click the “i” to see how it is calculated. Groups of fewer than 10 workers are hidden (hatched tile) to protect confidentiality.',
      page: 'dash', focus: ['kpi'], ptr: '.m-kpis .tile:nth-child(1) .info', click: true
    },
    {
      t: 'Click a chart to cross-filter', x: 'Click a bar in any chart and every other chart follows. A red dot on the filter icon reminds you that a filter is active; use the Reset button to clear everything.',
      page: 'dash', focus: ['charts', 'filt'], ptr: '.c-gender .pick', click: true,
      run: function () {
        later(function () { mock.classList.add('xf'); }, 1300);
        return later(function () { movePtr('.rbtn', true); }, 3800, function () { mock.classList.remove('xf'); });
      }
    },
    {
      t: 'Details and export', x: 'Details opens a standalone table with the numbers behind the charts. Under EXPORT, download the data or save the page as an image.',
      page: 'dash', focus: ['detail', 'exp'], ptr: '.m-detail', click: true
    },
    {
      t: 'Check data availability', x: 'Use the INFO icon to come back to this Documentation page. Before drawing conclusions, check which countries feed each scope: a ✔ means the data is available.',
      page: 'doc', doc: 'av', focus: ['info', 'toggle'], ptr: '.m-toggle b:nth-of-type(1)', click: true, cta: ['Open Data availability', 'avail']
    },
    {
      t: 'Read the definitions', x: 'The definitions list the main KPIs with the exact rule used to calculate them, so everyone reads the numbers the same way.',
      page: 'doc', doc: 'df', focus: ['toggle'], ptr: '.m-toggle b:nth-of-type(2)', click: true, cta: ['Open KPI definitions', 'defs']
    }
  ];
  var cur = 0, playing = !reduced, hover = false, cleanup = null, timers = [];
  var mock = $('#mock'), ptr = $('#pointer'), prog = $('#progress');

  function later(fn, ms, undo) {
    var id = setTimeout(fn, reduced ? 0 : ms);
    timers.push(id);
    return function () { clearTimeout(id); if (undo) undo(); };
  }
  function cycle(sel, hotSel, ms) {
    var items = $$(hotSel, mock), i = 0;
    function tick() {
      items.forEach(function (n, k) { n.classList.toggle('hot', k === i); });
      movePtr(items[i], false);
      i = (i + 1) % items.length;
    }
    tick();
    var id = setInterval(tick, ms);
    return function () { clearInterval(id); items.forEach(function (n) { n.classList.remove('hot'); }); };
  }
  function endStep() {
    timers.forEach(clearTimeout); timers = [];
    if (cleanup) { cleanup(); cleanup = null; }
    mock.classList.remove('fp', 'xf');
  }
  function movePtr(target, click) {
    var el = typeof target === 'string' ? $(target, mock) : target;
    if (!el) return;
    var m = mock.getBoundingClientRect(), r = el.getBoundingClientRect();
    ptr.style.transform = 'translate(' + Math.round(r.left - m.left + r.width * 0.55) + 'px,' + Math.round(r.top - m.top + r.height * 0.5) + 'px)';
    ptr.classList.remove('click');
    if (click) { void ptr.offsetWidth; ptr.classList.add('click'); }
  }
  function place() { var s = STEPS[cur]; if (s && !cleanup && !timers.length) movePtr(s.ptr, s.click); }

  $('#steps').innerHTML = STEPS.map(function (s, i) {
    var cta = s.cta ? '<button type="button" class="cta" data-view="' + s.cta[1] + '">' + esc(s.cta[0]) + ' →</button>' : '';
    return '<li class="step" data-i="' + i + '" tabindex="0"><div class="row"><span class="num">' + (i + 1) + '</span><strong>' + esc(s.t) + '</strong></div>' +
      '<div class="body"><div><p>' + esc(s.x) + '</p>' + cta + '</div></div></li>';
  }).join('');
  $('#dots').innerHTML = STEPS.map(function (_, i) { return '<button type="button" data-i="' + i + '" aria-label="Step ' + (i + 1) + '"></button>'; }).join('');

  function go(i) {
    endStep();
    cur = (i + STEPS.length) % STEPS.length;
    var s = STEPS[cur];
    $$('.step').forEach(function (li, k) { li.classList.toggle('active', k === cur); li.classList.toggle('done', k < cur); });
    $$('#dots button').forEach(function (d, k) { d.classList.toggle('on', k === cur); });
    $('#prev').disabled = cur === 0;
    $('#next').textContent = cur === STEPS.length - 1 ? 'Restart' : 'Next';

    mock.dataset.page = s.page;
    if (s.doc) mock.dataset.doc = s.doc;
    mock.classList.add('focus');
    $$('[data-t]', mock).forEach(function (n) { n.classList.toggle('on', s.focus.indexOf(n.dataset.t) > -1 && n.dataset.t !== 'fpanel'); });
    movePtr(s.ptr, s.click);
    if (s.run) cleanup = s.run();
    var li = $('.step.active');
    if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    startTimer();
  }

  function startTimer() {
    prog.classList.remove('run', 'paused'); void prog.offsetWidth;
    prog.style.width = '0';
    if (!playing || !$('#view-guide').classList.contains('active')) return;
    prog.style.setProperty('--dur', AUTOPLAY_MS + 'ms');
    prog.classList.add('run');
    if (hover) prog.classList.add('paused');
  }
  function stopTimer() { prog.classList.remove('run', 'paused'); prog.style.width = '0'; }
  prog.addEventListener('animationend', function () { if (playing) go(cur + 1); });

  function setPlaying(v) {
    playing = v;
    var b = $('#play');
    b.setAttribute('aria-pressed', String(v));
    b.textContent = v ? '❚❚ Pause' : '▶ Play';
    startTimer();
  }
  $('#play').addEventListener('click', function () { setPlaying(!playing); });
  $('#prev').addEventListener('click', function () { go(cur - 1); });
  $('#next').addEventListener('click', function () { go(cur + 1); });
  $('#steps').addEventListener('click', function (e) {
    var b = e.target.closest('.cta');
    if (b) { showView(b.dataset.view); return; }
    var li = e.target.closest('.step'); if (li) go(+li.dataset.i);
  });
  $('#steps').addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.i) { e.preventDefault(); go(+e.target.dataset.i); } });
  $('#dots').addEventListener('click', function (e) { if (e.target.dataset.i) go(+e.target.dataset.i); });
  var stage = $('#stage');
  stage.addEventListener('mouseenter', function () { hover = true; prog.classList.add('paused'); });
  stage.addEventListener('mouseleave', function () { hover = false; prog.classList.remove('paused'); });
  document.addEventListener('keydown', function (e) {
    if (!$('#view-guide').classList.contains('active') || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') go(cur + 1);
    if (e.key === 'ArrowLeft') go(cur - 1);
  });

  /* ---------- Data availability ---------- */
  var SCOPES = [['Workforce', 1], ['Time', 2], ['Safety', 3], ['C&B', 4]];
  var AV = DATA.availability, total = 0, rows = [];
  function setAvail(list) {
    AV = list; total = AV.length;
    rows = AV.slice().sort(function (a, b) {
      var ca = a[1] + a[2] + a[3] + a[4], cb = b[1] + b[2] + b[3] + b[4];
      return cb - ca || a[0].localeCompare(b[0]);
    });
    $('#stat-countries').textContent = AV.filter(function (r) { return r[1] || r[2] || r[3] || r[4]; }).length;
    $('#scopes').innerHTML = SCOPES.map(function (sc, i) {
      var n = AV.filter(function (r) { return r[sc[1]]; }).length;
      return '<div class="scope" style="animation-delay:' + i * 60 + 'ms"><strong>' + esc(sc[0]) + '<em>' + n + '</em></strong><small>of ' + total + ' countries</small><div class="bar"><span data-w="' + (total ? Math.round(n / total * 100) : 0) + '"></span></div></div>';
    }).join('');
    animateBars();
  }
  function animateBars() {
    $$('.bar span').forEach(function (b) { b.style.width = '0'; });
    setTimeout(function () { $$('.bar span').forEach(function (b) { b.style.width = b.dataset.w + '%'; }); }, 60);
  }

  var onlyData = false, avQ = '';
  function mark(v) { return v ? '<u>✔</u>' : '<u class="n">–</u>'; }
  function renderAvail() {
    var q = avQ.trim().toLowerCase();
    var list = rows.filter(function (r) {
      return (!onlyData || r[1] || r[2] || r[3] || r[4]) && (!q || r[0].toLowerCase().indexOf(q) > -1);
    });
    $('#av-body').innerHTML = list.map(function (r, i) {
      var n = r[1] + r[2] + r[3] + r[4], cov = '';
      for (var k = 0; k < 4; k++) cov += '<i class="' + (k < n ? 'on' : '') + '"></i>';
      return '<tr style="animation-delay:' + Math.min(i, 14) * 20 + 'ms"><td>' + esc(r[0]) + '</td><td>' + mark(r[1]) + '</td><td>' + mark(r[2]) + '</td><td>' + mark(r[3]) + '</td><td>' + mark(r[4]) + '</td><td><span class="cov" title="' + n + ' of 4 scopes">' + cov + '</span></td></tr>';
    }).join('');
    $('#av-empty').hidden = list.length > 0;
  }
  $('#av-search').addEventListener('input', function (e) { avQ = e.target.value; renderAvail(); });
  $('#av-only').addEventListener('click', function (e) {
    onlyData = !onlyData; e.currentTarget.setAttribute('aria-pressed', String(onlyData)); renderAvail();
  });

  /* Live availability: read the validation fields of the workbook data source through the Tableau Extensions API.
     Any failure keeps the snapshot from data.js. */
  var SOURCE = 'HR_IMPACT';
  var FIELDS = [['Country', 'country'], ['Validated Workforce', 'wf'], ['Validated Time', 'tm'], ['Validated Safety', 'sa'], ['Validated C&B', 'cb']];
  function truthy(v) {
    if (v && typeof v === 'object' && 'value' in v) v = v.value;
    return v === true || /^(true|yes|1|✔)$/i.test(String(v));
  }
  function setSource(text, live) {
    var el = $('#av-source');
    el.textContent = text; el.className = live ? 'live' : '';
  }
  function loadLive() {
    if (!(window.tableau && tableau.extensions)) return Promise.reject(new Error('Not running inside Tableau'));
    return tableau.extensions.initializeAsync().then(function () {
      return tableau.extensions.workbook.getAllDataSourcesAsync();
    }).then(function (sources) {
      var src = sources.filter(function (d) { return d.name === SOURCE; })[0];
      if (!src || typeof src.queryAsync !== 'function') throw new Error('Data source "' + SOURCE + '" is unavailable');
      return src.queryAsync({
        fields: FIELDS.map(function (f) { return { fieldCaption: f[0], fieldAlias: f[1] }; }),
        filters: []
      });
    }).then(function (res) {
      if (!res || !Array.isArray(res.data) || !res.data.length) throw new Error('Empty response');
      var map = {};
      res.data.forEach(function (r) {
        var c = r.country && typeof r.country === 'object' && 'value' in r.country ? r.country.value : r.country;
        if (c === null || c === undefined || c === '') return;
        c = String(c);
        var cur = map[c] || (map[c] = [c, 0, 0, 0, 0]);
        ['wf', 'tm', 'sa', 'cb'].forEach(function (k, i) { if (truthy(r[k])) cur[i + 1] = 1; });
      });
      var list = Object.keys(map).map(function (k) { return map[k]; });
      if (!list.length) throw new Error('No countries returned');
      return list;
    });
  }

  /* ---------- KPI definitions ---------- */
  var group = 'All', kQ = '';
  var groups = ['All'].concat(DATA.kpis.reduce(function (a, k) { if (a.indexOf(k.group) < 0) a.push(k.group); return a; }, []));
  function renderGroups() {
    $('#kpi-groups').innerHTML = groups.map(function (g) { return '<button type="button" data-g="' + esc(g) + '" aria-pressed="' + (g === group) + '">' + esc(g) + '</button>'; }).join('');
  }
  function hl(text, q) {
    var t = esc(text);
    if (!q) return t;
    var re = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig');
    return t.replace(re, '<mark>$1</mark>');
  }
  function renderKpis() {
    var q = kQ.trim();
    var list = DATA.kpis.filter(function (k) {
      return (group === 'All' || k.group === group) && (!q || (k.name + ' ' + k.text).toLowerCase().indexOf(q.toLowerCase()) > -1);
    });
    $('#kpi-list').innerHTML = list.map(function (k, i) {
      return '<article class="kpi" style="animation-delay:' + Math.min(i, 12) * 35 + 'ms"><header><h3>' + hl(k.name, esc(q)) + '</h3><span class="tag">' + esc(k.group) + '</span></header><p>' + hl(k.text, esc(q)) + '</p></article>';
    }).join('');
    $('#kpi-empty').hidden = list.length > 0;
    $('#kpi-count').textContent = list.length + ' of ' + DATA.kpis.length + ' KPIs';
  }
  $('#kpi-groups').addEventListener('click', function (e) {
    var g = e.target.dataset && e.target.dataset.g;
    if (!g) return;
    group = g; renderGroups(); renderKpis();
  });
  $('#kpi-search').addEventListener('input', function (e) { kQ = e.target.value; renderKpis(); });

  /* ---------- Init ---------- */
  setAvail(DATA.availability); renderAvail(); renderGroups(); renderKpis();
  setSource('Snapshot of the validation table.', false);
  loadLive().then(function (list) {
    setAvail(list); renderAvail(); setSource('Live from the dashboard data source.', true);
  }).catch(function (e) {
    if (window.console) console.warn('HR Impact guide: live availability unavailable, using snapshot.', e);
  });
  setPlaying(playing);
  var h = (location.hash || '').replace('#', '');
  if (h === 'avail' || h === 'defs') { moveInd(); showView(h); }
  else {
    var m = /^step([1-8])$/.exec(h);
    showView('guide');
    go(m ? +m[1] - 1 : 0);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveInd(); place(); });
})();
