(function () {
  'use strict';

  const DRAFT_KEY = 'clobox.content.draft.v1';
  const ROOTS = {
    sidebar: '#sidebar',
    head: '.mobile-head',
    preferences: '#preferences',
    view: '#view',
  };
  const PATCH_TYPES = new Set(['text', 'attr', 'image', 'style', 'hide', 'delete', 'order', 'block']);
  const ATTRS = new Set(['placeholder', 'title', 'alt', 'aria-label']);
  const STYLE_PROPS = new Set([
    'display', 'width', 'min-width', 'max-width', 'min-height', 'max-height',
    'margin', 'padding', 'text-align', 'background', 'background-color', 'color',
    'border-radius', 'border', 'gap', 'flex-direction', 'justify-content',
    'align-items', 'grid-column', 'grid-row', 'font-size', 'font-weight', 'translate',
  ]);

  let published = emptyConfig();
  let draft = null;
  let preview = false;
  let resolveReady;
  const ready = new Promise((resolve) => { resolveReady = resolve; });
  const toolDefaults = new Map();
  const groupDefaults = new Map();
  const appliedStyles = new WeakMap();

  function emptyConfig() {
    return { version: 1, meta: { title: '', description: '' }, menus: {}, tools: {}, links: [], patches: [] };
  }

  function str(value, max, fallback = '') {
    if (typeof value !== 'string') return fallback;
    return value.slice(0, max);
  }

  function pathArray(value) {
    if (!Array.isArray(value) || value.length > 40) return null;
    const out = [];
    for (const item of value) {
      if (!Number.isInteger(item) || item < 0 || item > 10000) return null;
      out.push(item);
    }
    return out;
  }

  function pathKey(path) {
    return path.join('.');
  }

  function safeCss(value) {
    const text = str(value, 300).trim();
    if (!text || !/^[a-z0-9#%.,+\-\s]+$/i.test(text)) return '';
    if (/\b(?:url|expression|javascript|behavior|binding|import)\b/i.test(text)) return '';
    return text;
  }

  function safeImage(value) {
    const text = str(value, 2200000).trim();
    if (!text) return '';
    if (/^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(text)) return text;
    try {
      const url = new URL(text, location.href);
      if (url.protocol === 'https:') return text;
      if (location.protocol === 'http:' && url.protocol === 'http:') return text;
      if (url.origin === location.origin) return text;
      if (location.protocol === 'file:' && url.protocol === 'file:') return text;
    } catch { /* Invalid URLs are ignored. */ }
    return '';
  }

  function safeLink(value) {
    const text = str(value, 2000).trim();
    if (!text) return '';
    if (text.startsWith('#')) return text;
    try {
      const url = new URL(text, location.href);
      if (url.protocol === 'https:') return text;
      if (location.protocol === 'http:' && url.protocol === 'http:') return text;
      if (url.origin === location.origin) return text;
      if (location.protocol === 'file:' && url.protocol === 'file:') return text;
    } catch { /* Invalid URLs are ignored. */ }
    return '';
  }

  function cleanPatch(input) {
    if (!input || typeof input !== 'object') return null;
    const type = str(input.type, 20);
    if (!PATCH_TYPES.has(type)) return null;
    const root = Object.hasOwn(ROOTS, input.root) ? input.root : '';
    const path = pathArray(input.path);
    if (!root || !path) return null;
    const patch = {
      id: str(input.id, 80) || 'p-' + Math.random().toString(36).slice(2, 10),
      root,
      route: str(input.route, 120, '*') || '*',
      path,
      type,
    };
    if (type === 'text') patch.value = str(input.value, 20000);
    if (type === 'attr') {
      if (!ATTRS.has(input.name)) return null;
      patch.name = input.name;
      patch.value = str(input.value, 4000);
    }
    if (type === 'image') {
      patch.value = safeImage(input.value);
      if (!patch.value) return null;
    }
    if (type === 'hide') patch.value = Boolean(input.value);
    if (type === 'style') {
      patch.value = {};
      const source = input.value && typeof input.value === 'object' ? input.value : {};
      for (const [name, raw] of Object.entries(source)) {
        if (!STYLE_PROPS.has(name)) continue;
        const value = safeCss(raw);
        if (value) patch.value[name] = value;
      }
    }
    if (type === 'order') {
      if (!Array.isArray(input.value) || input.value.length > 500) return null;
      patch.value = input.value.map(pathArray).filter(Boolean);
    }
    if (type === 'block') {
      const block = input.value && typeof input.value === 'object' ? input.value : {};
      if (!['row', 'column', 'image', 'text'].includes(block.kind)) return null;
      patch.value = {
        kind: block.kind,
        text: str(block.text, 4000, 'بلوک جدید'),
        image: safeImage(block.image),
        index: Number.isInteger(block.index) ? Math.max(0, Math.min(500, block.index)) : 0,
      };
    }
    return patch;
  }

  function validateConfig(input) {
    if (!input || typeof input !== 'object' || input.version !== 1) {
      throw new Error(window.CloBoxLocale?.text('ساختار فایل محتوا معتبر نیست.') || 'ساختار فایل محتوا معتبر نیست.');
    }
    const out = emptyConfig();
    out.meta.title = str(input.meta?.title, 300);
    out.meta.description = str(input.meta?.description, 1000);

    if (input.menus && typeof input.menus === 'object') {
      for (const [id, menu] of Object.entries(input.menus).slice(0, 50)) {
        if (!menu || typeof menu !== 'object') continue;
        out.menus[id] = {
          label: str(menu.label, 200),
          ids: Array.isArray(menu.ids) ? menu.ids.filter((v) => typeof v === 'string').slice(0, 500).map((v) => v.slice(0, 100)) : [],
        };
      }
    }

    if (input.tools && typeof input.tools === 'object') {
      for (const [id, tool] of Object.entries(input.tools).slice(0, 500)) {
        if (!tool || typeof tool !== 'object') continue;
        out.tools[id] = {
          title: str(tool.title, 300),
          navTitle: str(tool.navTitle, 300),
          desc: str(tool.desc, 2000),
          short: str(tool.short, 2000),
          hidden: Boolean(tool.hidden),
          tags: Array.isArray(tool.tags) ? tool.tags.filter((v) => typeof v === 'string').slice(0, 20).map((v) => v.slice(0, 100)) : null,
        };
      }
    }

    if (Array.isArray(input.links)) {
      out.links = input.links.slice(0, 100).map((link, index) => {
        const url = safeLink(link?.url);
        if (!url) return null;
        return {
          id: str(link?.id, 80) || 'link-' + index + '-' + Math.random().toString(36).slice(2, 7),
          group: str(link?.group, 80),
          label: str(link?.label, 300),
          url,
          icon: /^[a-z0-9-]{1,30}$/i.test(link?.icon || '') ? link.icon : 'external',
          hidden: Boolean(link?.hidden),
        };
      }).filter(Boolean);
    }

    if (Array.isArray(input.patches)) {
      out.patches = input.patches.slice(0, 2500).map(cleanPatch).filter(Boolean);
    }
    return out;
  }

  function clone(config) {
    return JSON.parse(JSON.stringify(config));
  }

  function currentConfig() {
    return preview && draft ? draft : published;
  }

  function saveDraft() {
    if (!draft) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); }
    catch { /* The editor still works for this session. */ }
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        draft = validateConfig(JSON.parse(raw));
        let migrated = false;
        for (const patch of draft?.patches || []) {
          if (patch.root === 'sidebar' && patch.route === '*' && patch.type === 'style' &&
              patch.path.length === 2 && patch.path[0] === 3 && patch.path[1] === 0 &&
              patch.value.translate === '-39px') {
            patch.value.translate = '0px';
            migrated = true;
          }
        }
        if (migrated) saveDraft();
      }
    } catch { draft = null; }
  }

  function getRoot(name) {
    return document.querySelector(ROOTS[name] || '');
  }

  function indexOfElement(parent, element) {
    return Array.from(parent.children).indexOf(element);
  }

  function elementPath(root, element) {
    const path = [];
    let node = element;
    while (node && node !== root) {
      const parent = node.parentElement;
      if (!parent) return null;
      const index = indexOfElement(parent, node);
      if (index < 0) return null;
      path.unshift(index);
      node = parent;
    }
    return node === root ? path : null;
  }

  function resolvePath(root, path) {
    let node = root;
    for (const index of path) {
      if (!node?.children?.[index]) return null;
      node = node.children[index];
    }
    return node;
  }

  function buildMap(roots) {
    const map = new Map();
    for (const [name, root] of Object.entries(roots)) {
      if (!root) continue;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      let node = root;
      while (node) {
        if (node !== root) {
          const path = elementPath(root, node);
          if (path) map.set(name + ':' + pathKey(path), node);
        }
        node = walker.nextNode();
      }
    }
    return map;
  }

  function createBlock(patch) {
    const value = patch.value;
    const block = document.createElement('div');
    block.className = 'clobox-content-block clobox-content-' + value.kind;
    block.dataset.cloboxInsert = patch.id;
    if (value.kind === 'row') block.style.display = 'flex';
    if (value.kind === 'column') block.style.display = 'grid';
    block.style.gap = '12px';
    block.style.width = '100%';
    if (value.kind === 'image') {
      const image = document.createElement('img');
      image.src = value.image;
      image.alt = value.text || 'تصویر';
      image.style.width = '100%';
      image.style.height = 'auto';
      image.style.borderRadius = '12px';
      block.appendChild(image);
    } else {
      const cell = document.createElement('div');
      cell.className = 'clobox-content-cell';
      cell.textContent = value.text || 'بلوک جدید';
      cell.style.minWidth = '0';
      if (value.kind === 'row') cell.style.flex = '1 1 180px';
      block.appendChild(cell);
      if (value.image) {
        const image = document.createElement('img');
        image.src = value.image;
        image.alt = '';
        image.style.width = '100%';
        image.style.height = 'auto';
        image.style.borderRadius = '12px';
        cell.appendChild(image);
      }
    }
    return block;
  }

  function restoreAppliedStyles(map) {
    for (const element of map.values()) {
      const props = appliedStyles.get(element);
      if (!props) continue;
      for (const prop of props) element.style.removeProperty(prop);
      appliedStyles.delete(element);
    }
  }

  function applyPatches(route) {
    const config = currentConfig();
    const roots = {};
    for (const name of Object.keys(ROOTS)) roots[name] = getRoot(name);

    for (const root of Object.values(roots)) {
      root?.querySelectorAll('[data-clobox-insert]').forEach((node) => node.remove());
    }

    let map = buildMap(roots);
    for (const patch of config.patches) {
      if (patch.type !== 'block' || !routeMatches(patch.route, route)) continue;
      const root = roots[patch.root];
      const parent = root && resolvePath(root, patch.path);
      if (!parent) continue;
      const block = createBlock(patch);
      const index = Math.min(patch.value.index, parent.children.length);
      parent.insertBefore(block, parent.children[index] || null);
      map = buildMap(roots);
    }

    restoreAppliedStyles(map);
    map = buildMap(roots);
    for (const patch of config.patches) {
      if (patch.type !== 'order' || !routeMatches(patch.route, route)) continue;
      const element = map.get(patch.root + ':' + pathKey(patch.path));
      if (!element || !element.isConnected) continue;
      const children = patch.value.map((path) => map.get(patch.root + ':' + pathKey(path))).filter((node) => node?.parentElement === element);
      children.forEach((node) => element.appendChild(node));
      map = buildMap(roots);
    }

    const order = ['text', 'attr', 'image', 'style', 'hide', 'delete'];
    for (const type of order) {
      for (const patch of config.patches) {
        if (patch.type !== type || !routeMatches(patch.route, route)) continue;
        const element = map.get(patch.root + ':' + pathKey(patch.path));
        if (!element || !element.isConnected) continue;
        if (type === 'text') element.textContent = patch.value;
        if (type === 'attr') element.setAttribute(patch.name, patch.value);
        if (type === 'image' && element.tagName === 'IMG') {
          element.src = patch.value;
          if (element.hasAttribute('alt')) element.alt = element.alt || '';
        }
        if (type === 'style') {
          let props = appliedStyles.get(element);
          if (!props) { props = new Set(); appliedStyles.set(element, props); }
          for (const [name, value] of Object.entries(patch.value)) {
            element.style.setProperty(name, value);
            props.add(name);
          }
        }
        if (type === 'hide') element.toggleAttribute('data-clobox-hidden', patch.value);
        if (type === 'delete') element.remove();
      }
    }

    const description = document.querySelector('meta[name="description"]');
    if (description && config.meta.description) description.content = config.meta.description;
    if ((!route || route === 'home') && config.meta.title) document.title = config.meta.title;
  }

  function routeMatches(pattern, route) {
    return pattern === '*' || pattern === route;
  }

  function applyToolConfig(tools, groups) {
    if (!toolDefaults.size) {
      for (const tool of tools) toolDefaults.set(tool.id, clone(tool));
    }
    if (!groupDefaults.size) {
      for (const group of groups) groupDefaults.set(group.id, clone(group));
    }
    for (const tool of tools) {
      const original = toolDefaults.get(tool.id);
      if (original) Object.assign(tool, clone(original));
    }
    for (const group of groups) {
      const original = groupDefaults.get(group.id);
      if (original) Object.assign(group, clone(original));
    }

    const config = currentConfig();
    for (const tool of tools) {
      const override = config.tools[tool.id];
      if (!override) continue;
      for (const key of ['title', 'navTitle', 'desc', 'short']) {
        if (override[key]) tool[key] = override[key];
      }
      if (override.tags) tool.tags = [...override.tags];
      tool.hidden = override.hidden;
    }
    for (const group of groups) {
      const override = config.menus[group.id];
      if (!override) continue;
      if (override.label) group.label = override.label;
      if (Array.isArray(override.ids)) group.ids = [...override.ids];
    }
  }

  function linksForGroup(groupId) {
    return currentConfig().links.filter((link) => link.group === groupId && !link.hidden);
  }

  function setDraft(input) {
    draft = validateConfig(input);
    saveDraft();
    document.dispatchEvent(new CustomEvent('clobox-content-draft'));
    return draft;
  }

  function clearDraft() {
    draft = null;
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* optional */ }
    document.dispatchEvent(new CustomEvent('clobox-content-draft'));
  }

  function setPreview(value) {
    preview = Boolean(value);
    if (preview && !draft) draft = clone(published);
    applyPatches(window.CloBox?.state?.current ? 'tool:' + window.CloBox.state.current : 'home');
  }

  function notifyToolsChanged() {
    document.dispatchEvent(new Event('clobox-tool-content-change'));
  }

  async function load() {
    loadDraft();
    try {
      const response = await fetch('clobox-content.json', { cache: 'no-store' });
      if (response.ok) published = validateConfig(await response.json());
    } catch { /* File URLs use built-in defaults. */ }
    resolveReady(true);
  }

  window.CloBoxContent = {
    ready,
    roots: ROOTS,
    get published() { return clone(published); },
    get draft() { return draft ? clone(draft) : null; },
    get config() { return clone(currentConfig()); },
    get preview() { return preview; },
    validateConfig,
    safeImage,
    safeLink,
    elementPath,
    resolvePath,
    applyToolConfig,
    applyPatches,
    linksForGroup,
    setDraft,
    clearDraft,
    setPreview,
    notifyToolsChanged,
    exportConfig() { return JSON.stringify(draft || published, null, 2); },
  };

  load();
})();
