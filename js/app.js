(function () {
  'use strict';

  const TOOLS = [];
  const CATS = {
    qr: { label: 'کیوآر و کد', glow: 'var(--soft-bg)' },
    convert: { label: 'تبدیل و رمز', glow: 'var(--soft-bg)' },
    dev: { label: 'برنامه‌نویس', glow: 'var(--soft-bg)' },
    net: { label: 'شبکه و سیستم', glow: 'var(--soft-bg)' },
    calc: { label: 'محاسبات', glow: 'var(--soft-bg)' },
  };
  const NAV_GROUPS = [
    { id: 'texts', label: 'متن و زبان', ids: ['text', 'translate', 'lorem', 'letters'] },
    { id: 'files', label: 'فایل و رسانه', ids: ['file-text', 'subtitle', 'archive-parts', 'qr', 'morse'] },
    { id: 'links', label: 'لینک و تلگرام', ids: ['telegram', 'url', 'url-params', 'encoding'] },
    { id: 'network', label: 'شبکه و امنیت', ids: ['site-check', 'ip', 'subnet', 'hash', 'password', 'jwt'] },
    { id: 'developer', label: 'برنامه‌نویسی', ids: ['json', 'regex', 'uuid', 'timestamp', 'color'] },
    { id: 'numbers', label: 'عدد و محاسبه', ids: ['base', 'storage', 'percent', 'bill-split'] },
  ];

  const state = { q: '', cat: 'all', current: null, cleanup: null };
  const pinned = new Set();
  const openGroups = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem('clobox.pinned') || '[]');
    if (Array.isArray(saved)) saved.forEach((id) => pinned.add(id));
  } catch { /* Storage is optional. */ }

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function icon(name) {
    return '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  function norm(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[\u200c\u200f\u200e]/g, '')
      .replace(/[ًٌٍَُِّْ]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toast(message, type) {
    const stack = $('#toasts');
    if (!stack) return;
    const box = document.createElement('div');
    box.className = 'toast' + (type === 'err' ? ' err' : '');
    box.innerHTML = icon(type === 'err' ? 'close' : 'check') + '<span>' + esc(message) + '</span>';
    stack.appendChild(box);
    setTimeout(() => {
      box.classList.add('out');
      setTimeout(() => box.remove(), 260);
    }, 2300);
  }

  function copyText(text) {
    const value = String(text == null ? '' : text);
    if (!value) { toast('چیزی برای کپی وجود ندارد', 'err'); return; }
    const done = () => toast('در کلیپ‌بورد کپی شد');
    const fail = () => toast('کپی نشد؛ متن را دستی انتخاب کن', 'err');
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(value).then(done).catch(() => legacyCopy(value, done, fail));
    } else {
      legacyCopy(value, done, fail);
    }
  }

  function legacyCopy(value, done, fail) {
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      ok ? done() : fail();
    } catch (e) { fail(); }
  }

  function download(filename, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function debounce(fn, ms) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms == null ? 180 : ms);
    };
  }

  function copyChip(text) {
    return '<button class="copy-chip" type="button" data-copy="' + esc(text) + '" aria-label="کپی">' + icon('copy') + '</button>';
  }

  function copyTargetChip(target) {
    return '<button class="copy-chip" type="button" data-copy-target="' + esc(target || '.output') + '" aria-label="کپی">' + icon('copy') + '</button>';
  }

  function register(tool) {
    if (!tool || !tool.id) return;
    const existing = TOOLS.findIndex((t) => t.id === tool.id);
    if (existing >= 0) TOOLS.splice(existing, 1);
    TOOLS.push(tool);
  }

  function getTool(id) {
    const tool = TOOLS.find((t) => t.id === id);
    return tool && !tool.hidden ? tool : null;
  }

  function toolMatches(tool, q) {
    if (!q) return true;
    const labels = [tool.title, tool.short, tool.desc, tool.navTitle, tool.keywords, (tool.tags || []).join(' ')];
    const hay = norm([...labels, ...labels.map((item) => window.CloBoxLocale?.text(item))].join(' '));
    return hay.includes(norm(q));
  }

  let commandOpen = false;
  let commandItems = [];
  let commandIndex = 0;
  let commandReturnFocus = null;

  function t(fa, en) {
    return document.documentElement.lang === 'en' ? en : fa;
  }

  function commandActions() {
    const unlocked = window.CloBoxAdmin?.isUnlocked();
    const actions = [
      { id: 'home', icon: 'home', label: t('رفتن به خانه', 'Go home'), desc: t('صفحهٔ اصلی و همهٔ ابزارها', 'Homepage and all tools'), aliases: ['home', 'خانه', 'صفحه اصلی'] },
      { id: 'language', icon: 'globe', label: t('تغییر زبان', 'Switch language'), desc: t('جابه‌جایی بین فارسی و انگلیسی', 'Switch between Persian and English'), aliases: ['lang', 'language', 'زبان', 'فارسی', 'english'] },
      { id: 'appearance', icon: 'color', label: t('شخصی‌سازی ظاهر', 'Customize appearance'), desc: t('بازکردن رنگ‌ها و تم‌ها از منو', 'Open colors and themes from the menu'), aliases: ['theme', 'appearance', 'ظاهر', 'رنگ', 'تم'] },
    ];
    if (unlocked) actions.push({
      id: 'admin', icon: 'settings', label: t('بخش مدیریت محتوا', 'Content admin'), desc: t('ویرایش محلی صفحه‌ها و ابزارها', 'Edit pages and tools locally'), aliases: ['admin', 'مدیریت', 'ادمین', 'ویرایش'],
    });
    return actions;
  }

  function openCommand(value = '') {
    const center = $('#commandCenter');
    if (!center) return;
    commandReturnFocus = document.activeElement;
    commandOpen = true;
    commandIndex = 0;
    center.hidden = false;
    document.body.classList.add('clobox-command-open');
    closeSidebar();
    const input = $('#commandInput');
    input.value = value;
    renderCommands();
    input.focus();
    input.select();
  }

  function closeCommand(restoreFocus = true) {
    const center = $('#commandCenter');
    if (!center || !commandOpen) return;
    commandOpen = false;
    center.hidden = true;
    document.body.classList.remove('clobox-command-open');
    document.body.style.overflow = '';
    if (restoreFocus && commandReturnFocus?.isConnected) commandReturnFocus.focus({ preventScroll: true });
  }

  function renderCommands() {
    const input = $('#commandInput');
    const results = $('#commandResults');
    if (!input || !results) return;
    const value = input.value.trim();
    const isCommand = value.startsWith('/');
    const query = norm(isCommand ? value.slice(1) : value);
    const actions = commandActions();
    if (isCommand && ['admin', 'مدیریت', 'ادمین'].includes(query) && !window.CloBoxAdmin?.isUnlocked()) {
      actions.push({ id: 'admin', icon: 'lock', label: t('ورود به مدیریت محتوا', 'Open content admin'), desc: t('قفل محلی؛ تغییرها فقط در این مرورگر ذخیره می‌شوند', 'Local lock; changes stay in this browser'), aliases: ['admin', 'مدیریت', 'ادمین'] });
    }
    const filteredActions = actions.filter((action) => !query || norm([action.label, action.desc, ...action.aliases].join(' ')).includes(query));
    const tools = isCommand && query && !filteredActions.length ? [] : TOOLS.filter((tool) => getTool(tool.id) && (!query || toolMatches(tool, query))).slice(0, isCommand ? 6 : 14);
    commandItems = [...filteredActions, ...tools.map((tool) => ({ id: tool.id, icon: tool.icon, label: tool.navTitle || tool.title, desc: tool.short, aliases: [], tool: true }))];
    commandIndex = Math.max(0, Math.min(commandIndex, commandItems.length - 1));
    results.innerHTML = commandItems.length ? commandItems.map((item, index) =>
      '<button class="command-result' + (index === commandIndex ? ' is-active' : '') + '" type="button" role="option" aria-selected="' + (index === commandIndex) + '" data-command-index="' + index + '">' +
        '<span class="command-result-icon">' + icon(item.icon) + '</span>' +
        '<span class="command-result-copy"><strong>' + esc(window.CloBoxLocale?.text(item.label) || item.label) + '</strong><small>' + esc(window.CloBoxLocale?.text(item.desc) || item.desc) + '</small></span>' +
        '<span class="command-result-kind">' + esc(item.tool ? t('ابزار', 'Tool') : t('فرمان', 'Action')) + '</span>' +
      '</button>').join('') : '<div class="command-empty">' + esc(t('چیزی پیدا نشد؛ نام ابزار یا فرمان دیگری را امتحان کن.', 'Nothing found. Try another tool or command.')) + '</div>';
    const active = results.querySelector('.is-active');
    active?.scrollIntoView({ block: 'nearest' });
  }

  function runCommand(index) {
    const item = commandItems[index];
    if (!item) return;
    closeCommand(false);
    if (item.tool) {
      if (location.hash === '#/' + item.id) route();
      else location.hash = '#/' + item.id;
      return;
    }
    if (item.id === 'home') {
      if (location.hash === '#/' || !location.hash) route();
      else location.hash = '#/';
    }
    if (item.id === 'language') document.getElementById('mobileLanguageToggle')?.click();
    if (item.id === 'appearance') {
      openSidebar();
      setTimeout(() => {
        const picker = $('#themePicker');
        if (!picker) return;
        picker.open = true;
        picker.querySelector('summary')?.focus();
      }, 60);
    }
    if (item.id === 'admin') {
      window.CloBoxAdmin?.open();
      window.CloBoxAdmin?.showPanel();
    }
  }

  function setupCommandCenter() {
    $('#commandLauncher')?.addEventListener('click', () => openCommand());
    $('#commandClose')?.addEventListener('click', () => closeCommand());
    $('[data-command-close]')?.addEventListener('click', () => closeCommand());
    $('#commandInput')?.addEventListener('input', () => { commandIndex = 0; renderCommands(); });
    $('#commandResults')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-command-index]');
      if (button) runCommand(Number(button.dataset.commandIndex));
    });
    $('#commandResults')?.addEventListener('pointermove', (event) => {
      const button = event.target.closest('[data-command-index]');
      if (!button || Number(button.dataset.commandIndex) === commandIndex) return;
      commandIndex = Number(button.dataset.commandIndex);
      $$('.command-result', $('#commandResults')).forEach((node, index) => {
        node.classList.toggle('is-active', index === commandIndex);
        node.setAttribute('aria-selected', String(index === commandIndex));
      });
    });
  }

  function renderNav() {
    const nav = $('#nav');
    if (!nav) return;
    let html = '<a class="nav-item' + (state.current ? '' : ' active') + '" href="#/">' + icon('home') + '<span>خانه و جستجو</span></a>';
    [{ id: 'pinned', label: 'سنجاق‌شده‌ها', ids: [...pinned] }, ...NAV_GROUPS].forEach((group) => {
      const items = group.ids.map(getTool).filter(Boolean);
      const links = window.CloBoxContent?.linksForGroup(group.id) || [];
      if (!items.length && !links.length) return;
      const open = group.id === 'pinned' || openGroups.has(group.id) || group.ids.includes(state.current);
      html += '<details class="nav-group nav-category" data-group="' + group.id + '"' + (open ? ' open' : '') + '>';
      html += '<summary>' + esc(group.label) + '</summary>';
      items.forEach((t) => {
        html += '<a class="nav-item' + (state.current === t.id ? ' active' : '') + '" href="#/' + t.id + '" data-nav-id="' + t.id + '">' +
          icon(t.icon) + '<span>' + esc(t.navTitle || t.title) + '</span></a>';
      });
      links.forEach((link) => {
        html += '<a class="nav-item" href="' + esc(link.url) + '" data-custom-link="' + esc(link.id) + '">' +
          icon(link.icon) + '<span>' + esc(link.label) + '</span></a>';
      });
      html += '</details>';
    });
    html += '<div class="nav-empty" id="navEmpty" hidden>ابزاری با این نام پیدا نشد</div>';
    nav.innerHTML = html;
    $$('summary', nav).forEach((summary) => summary.addEventListener('click', () => {
      const group = summary.parentElement;
      if (group.open) openGroups.delete(group.dataset.group); else openGroups.add(group.dataset.group);
    }));
    applyNavFilter();
  }

  function applyNavFilter() {
    const nav = $('#nav');
    if (!nav) return;
    let visible = 0;
    $$('.nav-group', nav).forEach((group) => {
      let groupVisible = 0;
      $$('.nav-item', group).forEach((a) => {
        const tool = a.dataset.navId ? getTool(a.dataset.navId) : null;
        const custom = a.dataset.customLink ? a.textContent : '';
        const show = a.dataset.customLink ? !state.q || norm(custom).includes(norm(state.q)) : !tool || toolMatches(tool, state.q);
        a.hidden = !show;
        if (show) groupVisible++;
      });
      group.hidden = groupVisible === 0;
      if (state.q) group.open = groupVisible > 0;
      else group.open = group.dataset.group === 'pinned' || openGroups.has(group.dataset.group)
        || Boolean(group.querySelector('.nav-item.active'));
      visible += groupVisible;
    });
    const empty = $('#navEmpty');
    if (empty) empty.hidden = visible > 0;
  }

  function toolCard(tool) {
    const cat = CATS[tool.cat] || CATS.dev;
    return '<a class="tool-card" href="#/' + tool.id + '" data-card-id="' + tool.id + '" data-cat="' + tool.cat + '" style="--card-glow:' + cat.glow + '">' +
      '<div class="card-top"><span class="tool-ico">' + icon(tool.icon) + '</span><span class="card-arrow">' + icon('arrow') + '</span></div>' +
      '<h3>' + esc(tool.title) + '</h3>' +
      '<p>' + esc(tool.short) + '</p>' +
      '<div class="tags">' + (tool.tags || []).map((tag) => '<span class="tag">' + esc(tag) + '</span>').join('') + '</div>' +
      '</a>';
  }

  function renderHome() {
    state.current = null;
    renderNav();
    const view = $('#view');
    document.title = window.CloBoxContent?.config.meta.title || 'CloBox — جعبه‌ابزار برنامه‌نویس';
    const favorites = [...pinned].map(getTool).filter(Boolean);
    const fallbackChips = [
      { id: 'qr', label: 'کیوآر استودیو', icon: 'qr' },
      { id: 'morse', label: 'کد مورس', icon: 'morse' },
      { id: 'base', label: 'تبدیل مبنا', icon: 'base' },
      { id: 'ip', label: 'آی‌پی من', icon: 'globe' },
    ].map((chip) => {
      const tool = getTool(chip.id);
      return tool ? { ...chip, label: tool.navTitle || tool.title, icon: tool.icon } : chip;
    }).filter((chip) => getTool(chip.id));
    const chips = favorites.length ? favorites.map((tool) => ({ id: tool.id, label: tool.navTitle || tool.title, icon: tool.icon })) : fallbackChips;
    const visibleTools = TOOLS.filter((tool) => !tool.hidden);
    const cats = [{ id: 'all', label: 'همه' }, ...NAV_GROUPS];

    view.innerHTML =
      '<section class="home-hero">' +
        '<div class="hero-copy">' +
          '<h1 class="hero-title">جعبه‌ابزار <span class="grad-text">CloBox</span></h1>' +
          '<p class="hero-sub">ابزارهای آنلاین برای تبدیل، محاسبه، متن، فایل و کدنویسی.</p>' +
          '<div class="hero-search">' +
            icon('search').replace('<svg', '<svg class="search-ico"') +
            '<input id="heroSearch" type="search" placeholder="دنبال چه ابزاری می‌گردی؟ مثلاً QR، هش، مبنا…" autocomplete="off" aria-label="جستجوی ابزار" />' +
            '<span class="kbd-hint">Ctrl + K</span>' +
          '</div>' +
          '<div class="hero-chips">' + chips.map((c) => '<a class="chip" href="#/' + c.id + '">' + icon(c.icon) + esc(c.label) + '</a>').join('') + '</div>' +
        '</div>' +
        '<div class="hero-visual" aria-hidden="true">' +
          '<span class="orbit orbit-1"></span><span class="orbit orbit-2"></span>' +
          '<span class="float-chip chip-a">sha256 · a91f…</span>' +
          '<span class="float-chip chip-b">1010 1100</span>' +
          '<span class="float-chip chip-c">·–·– / ··</span>' +
          '<div class="qr-float"><canvas id="heroQr" width="372" height="372"></canvas><div class="qr-caption"><i></i> CLOBOX · OFFLINE TOOLKIT</div></div>' +
        '</div>' +
      '</section>' +
      '<section id="toolsSection">' +
        '<div class="section-head">' +
          '<h2>' + icon('spark') + 'همه ابزارها <span class="count-pill">' + visibleTools.length + ' ابزار</span></h2>' +
          '<div class="filter-row">' + cats.map((c) => '<button class="filter-btn' + (state.cat === c.id ? ' active' : '') + '" type="button" data-filter-cat="' + c.id + '">' + esc(c.label) + '</button>').join('') + '</div>' +
        '</div>' +
        '<div class="tool-grid" id="toolGrid">' + visibleTools.map(toolCard).join('') +
          '<div class="home-empty" id="homeEmpty" hidden>' + icon('search') + '<div>چیزی پیدا نشد. عبارت ساده‌تری امتحان کن.</div></div>' +
        '</div>' +
      '</section>' +
      '<div class="home-note">' + icon('shield') +
        '<div><b>حریم خصوصی</b> تبدیل فایل‌ها و محاسبات در مرورگر انجام می‌شوند. ابزارهای آی‌پی، ترجمه و ارسال تلگرام هنگام درخواست به سرویس‌های خود وصل می‌شوند.</div>' +
        '<span class="note-tag">OFFLINE-FIRST</span>' +
      '</div>';

    const heroInput = $('#heroSearch');
    heroInput.value = state.q;
    heroInput.addEventListener('input', handleSearchInput);
    heroInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const grid = $('#toolsSection');
        if (grid) grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });

    $$('[data-filter-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.cat = btn.dataset.filterCat;
        $$('[data-filter-cat]').forEach((b) => b.classList.toggle('active', b === btn));
        applyHomeFilter();
      });
    });

    applyHomeFilter();
    drawHeroQR();
  }

  function applyHomeFilter() {
    const grid = $('#toolGrid');
    if (!grid) return;
    const q = norm(state.q);
    let visible = 0;
    $$('.tool-card', grid).forEach((card) => {
      const tool = getTool(card.dataset.cardId);
      if (!tool) return;
      const catOk = state.cat === 'all' || NAV_GROUPS.find((group) => group.id === state.cat)?.ids.includes(tool.id);
      const qOk = !q || toolMatches(tool, q);
      const show = catOk && qOk;
      card.hidden = !show;
      if (show) visible++;
    });
    const empty = $('#homeEmpty');
    if (empty) empty.hidden = visible > 0;
  }

  function drawHeroQR() {
    const canvas = $('#heroQr');
    if (!canvas || typeof qrcode !== 'function') return;
    try {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      const qr = qrcode(0, 'M');
      qr.addData('CloBox — جعبه‌ابزار برنامه‌نویس');
      qr.make();
      const count = qr.getModuleCount();
      const size = 420;
      const margin = 26;
      const cell = (size - margin * 2) / count;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const css = getComputedStyle(document.documentElement);
      const paper = css.getPropertyValue('--qr-paper').trim() || '#f4f8ff';
      const accent = css.getPropertyValue('--accent').trim() || '#4f8dff';
      const accent2 = css.getPropertyValue('--accent-2').trim() || '#22d3ee';
      const accent3 = css.getPropertyValue('--accent-3').trim() || '#8b5cf6';
      roundRect(ctx, 0, 0, size, size, 30);
      ctx.fillStyle = paper;
      ctx.fill();

      const grad = ctx.createLinearGradient(margin, margin, size - margin, size - margin);
      grad.addColorStop(0, accent);
      grad.addColorStop(0.55, accent2);
      grad.addColorStop(1, accent3);
      ctx.fillStyle = grad;

      const finderZones = [
        [0, 0], [count - 7, 0], [0, count - 7],
      ];
      const inFinder = (r, c) => finderZones.some(([fc, fr]) => c >= fc && c < fc + 7 && r >= fr && r < fr + 7);

      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (!qr.isDark(r, c) || inFinder(r, c)) continue;
          const x = margin + c * cell;
          const y = margin + r * cell;
          roundRect(ctx, x + cell * 0.08, y + cell * 0.08, cell * 0.84, cell * 0.84, cell * 0.26);
          ctx.fill();
        }
      }

      finderZones.forEach(([fc, fr]) => {
        const x = margin + fc * cell;
        const y = margin + fr * cell;
        roundRect(ctx, x, y, cell * 7, cell * 7, cell * 1.7);
        ctx.fill();
        roundRect(ctx, x + cell, y + cell, cell * 5, cell * 5, cell * 1.1);
        ctx.fillStyle = paper;
        ctx.fill();
        ctx.fillStyle = grad;
        roundRect(ctx, x + cell * 2, y + cell * 2, cell * 3, cell * 3, cell * 0.8);
        ctx.fill();
      });
    } catch (e) { /* decorative only */ }
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, radius); return; }
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function handleSearchInput(event) {
    if (event.target.value.startsWith('/')) {
      event.target.value = '';
      setQuery('');
      openCommand('/');
    } else setQuery(event.target.value);
  }

  function setQuery(value) {
    state.q = value || '';
    const side = $('#sideSearch');
    if (side && document.activeElement !== side) side.value = state.q;
    const hero = $('#heroSearch');
    if (hero && document.activeElement !== hero) hero.value = state.q;
    applyNavFilter();
    applyHomeFilter();
  }

  function renderToolPage(tool) {
    state.current = tool.id;
    renderNav();
    const view = $('#view');
    const cat = CATS[tool.cat] || CATS.dev;
    document.title = tool.title + ' — CloBox';
    view.innerHTML =
      '<div class="page-head">' +
        '<div class="crumbs"><a href="#/">خانه</a>' + icon('arrow') + '<span>' + esc(tool.title) + '</span></div>' +
        '<div class="page-title">' +
          '<span class="tool-ico">' + icon(tool.icon) + '</span>' +
          '<div><h1>' + esc(tool.title) + '</h1><p>' + esc(tool.desc) + '</p>' +
            '<div class="page-meta"><span class="badge">' + esc(cat.label) + '</span>' +
            (tool.tags || []).map((t) => '<span class="badge badge-muted">' + esc(t) + '</span>').join('') +
            '<button type="button" class="btn btn-ghost btn-sm" id="pinTool"></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div id="toolRoot"></div>';
    const pin = $('#pinTool');
    function refreshPin() {
      const active = pinned.has(tool.id);
      pin.innerHTML = icon('pin') + (active ? 'برداشتن سنجاق' : 'سنجاق به خانه');
      pin.setAttribute('aria-pressed', String(active));
    }
    pin.onclick = () => {
      if (pinned.has(tool.id)) pinned.delete(tool.id);
      else pinned.add(tool.id);
      try { localStorage.setItem('clobox.pinned', JSON.stringify([...pinned])); }
      catch { toast('سنجاق تا بستن صفحه باقی می‌ماند'); }
      refreshPin();
      renderNav();
    };
    refreshPin();
    try {
      const cleanup = tool.render($('#toolRoot'));
      if (typeof cleanup === 'function') state.cleanup = cleanup;
    } catch (err) {
      $('#toolRoot').innerHTML = '<div class="surface"><div class="note"><div>خطا در بارگذاری ابزار: ' + esc(err.message) + '</div></div></div>';
      console.error(err);
    }
  }

  function renderNotFound() {
    state.current = null;
    renderNav();
    document.title = 'پیدا نشد — CloBox';
    $('#view').innerHTML = '<div class="surface"><div class="empty-state">' + icon('search') +
      '<div>این ابزار وجود ندارد یا هنوز ساخته نشده است.</div>' +
      '<div style="margin-top:14px"><a class="btn btn-soft" href="#/">' + icon('home') + 'بازگشت به خانه</a></div></div></div>';
  }

  function cleanupTool() {
    if (typeof state.cleanup === 'function') {
      try { state.cleanup(); } catch (e) { /* ignore */ }
    }
    state.cleanup = null;
  }

  function refreshContent() {
    window.CloBoxContent?.applyToolConfig(TOOLS, NAV_GROUPS);
    if (location.hash.replace(/^#\/?/, '').split('?')[0] === 'admin') {
      cleanupTool();
      const current = state.current && TOOLS.find((tool) => tool.id === state.current && !tool.hidden);
      current ? renderToolPage(current) : renderHome();
      window.CloBoxContent?.applyPatches(current ? 'tool:' + current.id : 'home');
    } else {
      route();
    }
  }

  function route() {
    cleanupTool();
    closeSidebar();
    const raw = location.hash.replace(/^#\/?/, '').split('?')[0];
    const view = $('#view');
    let id = raw;
    if (raw) {
      try { id = decodeURIComponent(raw); } catch { id = raw; }
    }
    if (id === 'admin' && window.CloBoxAdmin?.open) {
      window.CloBoxAdmin.open();
      return;
    }
    if (!id) {
      renderHome();
    } else {
      const tool = getTool(id);
      tool ? renderToolPage(tool) : renderNotFound();
    }
    window.CloBoxContent?.applyPatches(id ? 'tool:' + id : 'home');
    view.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function syncSidebarAccessibility() {
    const sidebar = $('#sidebar');
    const menu = $('#menuBtn');
    if (!sidebar) return;
    const hidden = window.innerWidth <= 1024 && !sidebar.classList.contains('open');
    sidebar.inert = hidden;
    if (hidden) sidebar.setAttribute('aria-hidden', 'true');
    else sidebar.removeAttribute('aria-hidden');
    if (menu) menu.setAttribute('aria-expanded', String(!hidden && sidebar.classList.contains('open')));
  }

  function openSidebar() {
    const sidebar = $('#sidebar');
    const scrim = $('#scrim');
    if (!sidebar) return;
    sidebar.classList.add('open');
    if (scrim) scrim.hidden = false;
    document.body.style.overflow = 'hidden';
    syncSidebarAccessibility();
    $('#sideClose')?.focus();
  }

  function closeSidebar() {
    const sidebar = $('#sidebar');
    const scrim = $('#scrim');
    if (!sidebar) return;
    const restoreFocus = window.innerWidth <= 1024 && sidebar.classList.contains('open');
    sidebar.classList.remove('open');
    if (scrim) scrim.hidden = true;
    document.getElementById('themePicker')?.removeAttribute('open');
    document.body.style.overflow = '';
    syncSidebarAccessibility();
    if (restoreFocus) $('#menuBtn')?.focus();
  }

  function tickClock() {
    const el = $('#headClock');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleTimeString(document.documentElement.lang === 'en' ? 'en-GB' : 'fa-IR', { hour: '2-digit', minute: '2-digit' });
  }

  async function init() {
    if (window.CloBoxContent) {
      try {
        await window.CloBoxContent.ready;
        window.CloBoxContent.applyToolConfig(TOOLS, NAV_GROUPS);
      } catch { /* Built-in content remains available. */ }
    }
    renderNav();
    $('#menuBtn') && $('#menuBtn').addEventListener('click', openSidebar);
    $('#sideClose') && $('#sideClose').addEventListener('click', closeSidebar);
    $('#scrim') && $('#scrim').addEventListener('click', closeSidebar);
    syncSidebarAccessibility();

    setupCommandCenter();
    const sideSearch = $('#sideSearch');
    sideSearch?.addEventListener('input', handleSearchInput);

    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-copy], [data-copy-target]');
      if (!btn) return;
      let text = btn.getAttribute('data-copy');
      if (text == null || btn.hasAttribute('data-copy-target')) {
        const target = btn.getAttribute('data-copy-target') || '.output';
        const root = btn.closest('.output-wrap, .surface, .tool-root, #toolRoot') || document;
        const node = root.querySelector(target) || document.querySelector(target);
        text = node ? (node.innerText || node.textContent || '') : '';
      }
      copyText(text);
    });

    document.addEventListener('keydown', (e) => {
      if (commandOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeCommand();
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!commandItems.length) return;
          commandIndex = (commandIndex + (e.key === 'ArrowDown' ? 1 : -1) + commandItems.length) % commandItems.length;
          renderCommands();
          $('#commandInput')?.focus();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          runCommand(commandIndex);
        } else if (e.key === 'Tab') {
          e.preventDefault();
          $('#commandInput')?.focus();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth <= 1024) openSidebar();
        setTimeout(() => sideSearch && sideSearch.focus(), 60);
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target;
        if (target === sideSearch || target?.id === 'heroSearch') {
          if (!target.value) {
            e.preventDefault();
            openCommand();
          }
          return;
        }
        if (!target.closest('input, textarea, select, [contenteditable="true"]')) {
          e.preventDefault();
          openCommand();
        }
      }
      if (e.key === 'Escape') closeSidebar();
    });

    window.addEventListener('hashchange', route);
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1024) closeSidebar();
      else syncSidebarAccessibility();
    });
    tickClock();
    document.addEventListener('clobox-language-change', () => {
      tickClock();
      if (commandOpen) renderCommands();
      applyNavFilter();
      applyHomeFilter();
      window.CloBoxContent?.applyPatches(state.current ? 'tool:' + state.current : 'home');
    });
    document.addEventListener('clobox-theme-change', drawHeroQR);
    document.addEventListener('clobox-tool-content-change', refreshContent);
    setInterval(tickClock, 20000);
    route();
  }

  window.CloBox = {
    tools: TOOLS,
    cats: CATS,
    navGroups: NAV_GROUPS,
    register,
    getTool,
    icon,
    esc,
    norm,
    copy: copyText,
    toast,
    download,
    debounce,
    copyChip,
    copyTargetChip,
    roundRect,
    state,
    renderNav,
    renderHome,
    refreshContent,
    route,
  };

  document.addEventListener('DOMContentLoaded', init);
})();
