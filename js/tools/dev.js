(function () {
  'use strict';
  const { icon, esc, toast, copy, download } = window.CloBox;

  /* ============================ helpers ============================ */
  function bytesOf(text) {
    return new TextEncoder().encode(String(text == null ? '' : text)).length;
  }

  const ui = (value) => window.CloBoxLocale?.text(value) ?? value;

  function formatLocalDate(ms) {
    try {
      const locale = document.documentElement.lang === 'en' ? 'en-GB' : 'fa-IR';
      return new Date(ms).toLocaleString(locale, { dateStyle: 'full', timeStyle: 'medium' });
    } catch (e) {
      return new Date(ms).toISOString();
    }
  }

  function randomInt(max) {
    if (!(max > 0)) return 0;
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      const limit = Math.floor(0xFFFFFFFF / max) * max;
      do { window.crypto.getRandomValues(buf); } while (buf[0] >= limit);
      return buf[0] % max;
    }
    throw new Error(ui('تولید تصادفی امن در این مرورگر در دسترس نیست.'));
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function kvRow(label, value) {
    return '<div class="kv-row"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
  }

  function sortKeysDeep(value) {
    if (Array.isArray(value)) return value.map(sortKeysDeep);
    if (value && typeof value === 'object') {
      const out = Object.create(null);
      Object.keys(value).sort((a, b) => a.localeCompare(b)).forEach((key) => { out[key] = sortKeysDeep(value[key]); });
      return out;
    }
    return value;
  }

  function jsonStructure(value) {
    let keys = 0;
    let depth = 0;
    (function walk(node, level) {
      depth = Math.max(depth, level);
      if (Array.isArray(node)) {
        node.forEach((item) => walk(item, level + 1));
      } else if (node && typeof node === 'object') {
        Object.keys(node).forEach((key) => { keys++; walk(node[key], level + 1); });
      }
    })(value, 0);
    return { keys, depth };
  }

  /* ============================ hash ============================ */
  function renderHash(root) {
    const algorithms = [
      ['MD5', 'MD5', 128], ['SHA-1', 'SHA1', 160], ['SHA-224', 'SHA224', 224], ['SHA-256', 'SHA256', 256],
      ['SHA-384', 'SHA384', 384], ['SHA-512', 'SHA512', 512], ['SHA-3 (512)', 'SHA3', 512], ['RIPEMD-160', 'RIPEMD160', 160],
    ].filter((item) => window.CryptoJS && typeof window.CryptoJS[item[1]] === 'function');

    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div>' +
            '<div class="field"><label class="label" for="hashInput">متن ورودی</label><textarea id="hashInput" class="rtl" style="min-height:196px" placeholder="متن یا رمز عبور…">CloBox</textarea></div>' +
            '<div class="row" style="margin-top:10px">' +
              '<label class="switch"><input type="checkbox" id="hashUpper" /><span class="track"></span><span>نتیجه با حروف بزرگ</span></label>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="hashClear">' + icon('trash') + 'پاک کردن</button>' +
            '</div>' +
            '<div class="help" id="hashStat" style="margin-top:8px">—</div>' +
          '</div>' +
          '<div>' +
            '<div class="out-head"><span class="out-label">' + icon('shield') + 'هش‌های هم‌زمان</span><span class="badge">محلی</span></div>' +
            '<div class="hash-list" id="hashList"></div>' +
          '</div>' +
        '</div>' +
        '<div class="note info" style="margin-top:14px">' + icon('shield') +
          '<div>هش یک‌طرفه است و برای ذخیرهٔ رمز عبور به‌تنهایی امن نیست؛ چون سریع محاسبه می‌شود، برای رمزها از bcrypt یا Argon2 با salt استفاده کن. همهٔ محاسبات این بخش داخل مرورگر انجام می‌شود.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    const list = $('#hashList');
    list.innerHTML = algorithms.map((item, i) =>
      '<div class="hash-row">' +
        '<div class="hr-head"><span>' + item[0] + '</span><span>' + item[2] + ' بیت</span></div>' +
        '<div class="hr-val" id="hashVal' + i + '">—</div>' +
        '<button type="button" class="inline-copy" data-copy-target="#hashVal' + i + '" aria-label="کپی">' + icon('copy') + '</button>' +
      '</div>'
    ).join('');

    function update() {
      const text = $('#hashInput').value;
      const upper = $('#hashUpper').checked;
      algorithms.forEach((item, i) => {
        const node = $('#hashVal' + i);
        try {
          let value = String(window.CryptoJS[item[1]](text));
          if (upper) value = value.toUpperCase();
          node.textContent = value;
        } catch (err) {
          node.textContent = 'این الگوریتم در دسترس نیست';
        }
      });
      $('#hashStat').textContent = text.length + ' کاراکتر · ' + bytesOf(text) + ' بایت UTF-8 · ' + algorithms.length + ' الگوریتم';
    }

    $('#hashInput').addEventListener('input', update);
    $('#hashUpper').addEventListener('change', update);
    $('#hashClear').addEventListener('click', () => { $('#hashInput').value = ''; update(); $('#hashInput').focus(); });
    update();
  }

  /* ============================ password ============================ */
  function renderPassword(root) {
    const SETS = {
      lower: 'abcdefghijklmnopqrstuvwxyz',
      upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      digits: '0123456789',
      symbols: '!@#$%^&*()-_=+[]{};:,.?/|~',
    };
    const AMBIGUOUS = 'il1Lo0O';
    let history = [];

    root.innerHTML =
      '<div class="surface">' +
        '<div class="secret-box"><div class="secret-val" id="passValue"></div>' +
          '<div class="secret-actions">' +
            '<button type="button" class="icon-btn" data-copy-target="#passValue" aria-label="کپی رمز">' + icon('copy') + '</button>' +
            '<button type="button" class="icon-btn" id="passRefresh" aria-label="تولید دوباره">' + icon('refresh') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="row" style="margin-top:9px"><span class="badge good" id="passBadge">—</span><span class="help" id="passMeta"></span></div>' +
        '<div class="divider"></div>' +
        '<div class="slider-row" style="max-width:360px"><span class="help">طول رمز</span><input type="range" id="passLen" min="8" max="64" value="20" /><span class="slider-val" id="passLenVal">20</span></div>' +
        '<div class="pass-options" id="passSets">' +
          '<label class="check"><input type="checkbox" data-set="lower" checked /> حروف کوچک (a-z)</label>' +
          '<label class="check"><input type="checkbox" data-set="upper" checked /> حروف بزرگ (A-Z)</label>' +
          '<label class="check"><input type="checkbox" data-set="digits" checked /> ارقام (0-9)</label>' +
          '<label class="check"><input type="checkbox" data-set="symbols" checked /> کاراکترهای ویژه</label>' +
          '<label class="check"><input type="checkbox" id="passNoAmbiguous" /> حذف نویسه‌های شبیه (l، 1، O، 0)</label>' +
        '</div>' +
        '<div class="row"><button type="button" class="btn btn-primary btn-sm" id="passGen">' + icon('refresh') + 'تولید رمز جدید</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="passClearHistory">' + icon('trash') + 'پاک کردن تاریخچه</button>' +
        '</div>' +
        '<div class="section-title" style="margin-top:18px">' + icon('key') + 'رمزهای این جلسه' +
          '<span class="sub">فقط در حافظهٔ همین تب</span></div>' +
        '<div class="uuid-list" id="passHistory"></div>' +
        '<div class="note info" style="margin-top:14px">' + icon('shield') +
          '<div>رمزها با <span class="mono-inline">crypto.getRandomValues</span> تولید می‌شوند و به هیچ سروری فرستاده نمی‌شوند. با بستن یا رفرش صفحه، تاریخچه پاک می‌شود.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function pool() {
      const noAmbiguous = $('#passNoAmbiguous').checked;
      let chars = '';
      root.querySelectorAll('[data-set]').forEach((box) => {
        if (!box.checked) return;
        let set = SETS[box.dataset.set];
        if (noAmbiguous) set = Array.from(set).filter((ch) => AMBIGUOUS.indexOf(ch) === -1).join('');
        chars += set;
      });
      return chars;
    }

    function strength(entropy) {
      if (entropy < 45) return { label: 'ضعیف', cls: 'bad' };
      if (entropy < 75) return { label: 'متوسط', cls: 'warn' };
      if (entropy < 110) return { label: 'قوی', cls: 'good' };
      return { label: 'بسیار قوی', cls: 'good' };
    }

    function record(value) {
      history.unshift(value);
      history = history.slice(0, 6);
      renderHistory();
    }

    function renderHistory() {
      const box = $('#passHistory');
      if (!history.length) {
        box.innerHTML = '<div class="help" style="padding:8px 2px">هنوز رمزی ثبت نشده است.</div>';
        return;
      }
      box.innerHTML = history.map((pass) =>
        '<div class="uuid-row"><code>' + esc(pass) + '</code>' +
          '<button type="button" class="icon-btn" data-copy="' + esc(pass) + '" aria-label="کپی">' + icon('copy') + '</button>' +
        '</div>'
      ).join('');
    }

    function generate(addToHistory) {
      if (!window.crypto?.getRandomValues) {
        $('#passValue').textContent = ui('تولید رمز امن در این مرورگر در دسترس نیست.');
        $('#passBadge').className = 'badge bad';
        $('#passBadge').textContent = ui('نیازمند Web Crypto');
        $('#passMeta').textContent = '';
        return;
      }
      const length = Number($('#passLen').value);
      let chars = pool();
      if (!chars) {
        root.querySelector('[data-set="lower"]').checked = true;
        chars = SETS.lower;
      }
      const selected = Array.from(root.querySelectorAll('[data-set]:checked')).map((box) => {
        let set = SETS[box.dataset.set];
        if ($('#passNoAmbiguous').checked) set = Array.from(set).filter((ch) => AMBIGUOUS.indexOf(ch) === -1).join('');
        return set;
      }).filter(Boolean);
      const out = [];
      selected.forEach((set) => { if (out.length < length) out.push(set[randomInt(set.length)]); });
      while (out.length < length) out.push(chars[randomInt(chars.length)]);
      shuffle(out);
      const value = out.join('');
      $('#passValue').textContent = value;
      const entropy = Math.round(length * Math.log2(chars.length));
      const grade = strength(entropy);
      const badge = $('#passBadge');
      badge.className = 'badge ' + grade.cls;
      badge.textContent = grade.label + ' · ' + entropy + ' بیت آنتروپی';
      $('#passMeta').textContent = length + ' کاراکتر · ' + chars.length + ' نویسهٔ ممکن';
      if (addToHistory) record(value);
    }

    $('#passLen').addEventListener('input', (e) => {
      $('#passLenVal').textContent = e.target.value;
      generate(false);
    });
    root.querySelectorAll('#passSets input').forEach((box) => box.addEventListener('change', () => generate(false)));
    $('#passGen').addEventListener('click', () => generate(true));
    $('#passRefresh').addEventListener('click', () => generate(true));
    $('#passClearHistory').addEventListener('click', () => { history = []; renderHistory(); toast('تاریخچه پاک شد'); });
    generate(true);
  }

  /* ============================ uuid ============================ */
  function uuidV4() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    const bytes = new Uint8Array(16);
    if (!window.crypto?.getRandomValues) throw new Error(ui('تولید تصادفی امن در این مرورگر در دسترس نیست.'));
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }

  function uuidV7() {
    const bytes = new Uint8Array(16);
    if (!window.crypto?.getRandomValues) throw new Error(ui('تولید تصادفی امن در این مرورگر در دسترس نیست.'));
    window.crypto.getRandomValues(bytes);
    let ts = BigInt(Date.now());
    for (let i = 5; i >= 0; i--) {
      bytes[i] = Number(ts & 255n);
      ts >>= 8n;
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x70;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }

  function renderUuid(root) {
    let version = 'v4';
    let list = [];

    root.innerHTML =
      '<div class="surface">' +
        '<div class="seg" id="uuidVersion">' +
          '<button type="button" class="active" data-uuid-version="v4">' + icon('id') + 'UUID v4 — تصادفی</button>' +
          '<button type="button" data-uuid-version="v7">' + icon('clock') + 'UUID v7 — زمانی</button>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:14px">' +
          '<div class="field"><label class="label" for="uuidCount">تعداد</label><div class="slider-row"><input type="range" id="uuidCount" min="1" max="20" value="5" /><span class="slider-val" id="uuidCountVal">5</span></div></div>' +
          '<div class="field" style="justify-content:flex-end"><button type="button" class="btn btn-primary" id="uuidGen" style="width:100%">' + icon('refresh') + 'تولید دوباره</button></div>' +
        '</div>' +
        '<div class="out-head" style="margin-top:14px"><span class="out-label">' + icon('id') + 'شناسه‌ها</span><span class="badge" id="uuidStat">—</span></div>' +
        '<div class="uuid-list" id="uuidList"></div>' +
        '<div class="row" style="margin-top:12px"><button type="button" class="btn btn-soft btn-sm" id="uuidCopyAll">' + icon('copy') + 'کپی همه</button><span class="help">روی آیکن هر ردیف بزنی فقط همان مقدار کپی می‌شود.</span></div>' +
        '<div class="note info" style="margin-top:14px">' + icon('id') +
          '<div><b>v4</b> کاملاً تصادفی است و برای اکثر کاربردها بهترین انتخاب. <b>v7</b> مهر زمانی دارد و در دیتابیس‌ها ترتیب و ایندکس بهتری می‌سازد؛ اگر شناسه‌ها باید مرتب باشند، v7 را انتخاب کن.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function generate() {
      const count = Number($('#uuidCount').value);
      try {
        list = Array.from({ length: count }, () => (version === 'v7' ? uuidV7() : uuidV4()));
      } catch {
        list = [];
        $('#uuidList').textContent = ui('تولید شناسه امن در این مرورگر در دسترس نیست.');
        $('#uuidStat').textContent = ui('نیازمند Web Crypto');
        return;
      }
      $('#uuidList').innerHTML = list.map((id) =>
        '<div class="uuid-row"><code>' + id + '</code><button type="button" class="icon-btn" data-copy="' + id + '" aria-label="کپی">' + icon('copy') + '</button></div>'
      ).join('');
      $('#uuidStat').textContent = count + ' عدد · نسخهٔ ' + version.toUpperCase();
    }

    $('#uuidVersion').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-uuid-version]');
      if (!btn) return;
      version = btn.dataset.uuidVersion;
      root.querySelectorAll('[data-uuid-version]').forEach((b) => b.classList.toggle('active', b === btn));
      generate();
    });
    $('#uuidCount').addEventListener('input', (e) => { $('#uuidCountVal').textContent = e.target.value; generate(); });
    $('#uuidGen').addEventListener('click', generate);
    $('#uuidCopyAll').addEventListener('click', () => copy(list.join('\n')));
    generate();
  }

  /* ============================ timestamp ============================ */
  function localInputValue(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function renderTimestamp(root) {
    root.innerHTML =
      '<div class="surface">' +
        '<div class="timestamp-live">' +
          '<div class="ts-card"><span>یونیکس (ثانیه)</span><b id="tsLiveSec">—</b><small>Unix timestamp</small></div>' +
          '<div class="ts-card"><span>میلی‌ثانیه</span><b id="tsLiveMs" style="font-size:12px">—</b><small>Milliseconds</small></div>' +
          '<div class="ts-card"><span>ISO 8601 (UTC)</span><b id="tsLiveIso" style="font-size:11px">—</b><small id="tsLiveFa">—</small></div>' +
        '</div>' +
        '<div class="row" style="margin-top:10px">' +
          '<button type="button" class="btn btn-ghost btn-sm" id="tsCopyNow">' + icon('copy') + 'کپی ثانیهٔ فعلی</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="tsNow">' + icon('clock') + 'گذاشتن زمان الان</button>' +
          '<span class="help">هر ثانیه به‌روز می‌شود.</span>' +
        '</div>' +
        '<div class="divider"></div>' +
        '<div class="grid-2">' +
          '<div>' +
            '<div class="section-title">' + icon('clock') + 'تایم‌استمپ ← تاریخ</div>' +
            '<div class="field"><label class="label" for="tsInput">ثانیه یا میلی‌ثانیه</label><input id="tsInput" class="mono" value="" /></div>' +
            '<div class="out-head"><span class="out-label">تاریخ معادل</span><span class="badge" id="tsBadge">—</span></div>' +
            '<div class="output-wrap"><div class="code-box" id="tsOut" style="min-height:150px">—</div><button type="button" class="copy-chip" data-copy-target="#tsOut" aria-label="کپی">' + icon('copy') + '</button></div>' +
          '</div>' +
          '<div>' +
            '<div class="section-title">' + icon('clock') + 'تاریخ ← تایم‌استمپ</div>' +
            '<div class="field"><label class="label" for="tsDate">تاریخ و ساعت (محلی)</label><input type="datetime-local" id="tsDate" /></div>' +
            '<div class="out-head"><span class="out-label">معادل یونیکس</span><span class="badge">Local</span></div>' +
            '<div class="output-wrap"><div class="code-box" id="tsDateOut" style="min-height:150px">—</div><button type="button" class="copy-chip" data-copy-target="#tsDateOut" aria-label="کپی">' + icon('copy') + '</button></div>' +
          '</div>' +
        '</div>' +
        '<div class="note info" style="margin-top:14px">' + icon('clock') +
          '<div>تایم‌استمپ ۱۰ رقمی ثانیه است و ۱۳ رقمی میلی‌ثانیه. نمایش تاریخ به تقویم و منطقهٔ زمانی سیستم تو بستگی دارد.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    let timer = null;

    function updateLive() {
      const now = new Date();
      $('#tsLiveSec').textContent = Math.floor(now.getTime() / 1000);
      $('#tsLiveMs').textContent = now.getTime();
      $('#tsLiveIso').textContent = now.toISOString();
      $('#tsLiveFa').textContent = formatLocalDate(now.getTime());
    }

    function fromTimestamp() {
      const raw = $('#tsInput').value.trim();
      const badge = $('#tsBadge');
      const out = $('#tsOut');
      if (!raw) { out.textContent = '—'; badge.textContent = 'خالی'; badge.className = 'badge'; return; }
      const num = Number(raw.replace(/[,\s]/g, ''));
      if (!isFinite(num)) { out.textContent = 'مقدار عددی معتبر نیست.'; badge.textContent = 'نامعتبر'; badge.className = 'badge bad'; return; }
      const ms = Math.abs(num) >= 100000000000 ? num : num * 1000;
      const date = new Date(ms);
      if (isNaN(date.getTime())) { out.textContent = 'تاریخ معتبر نیست.'; badge.textContent = 'نامعتبر'; badge.className = 'badge bad'; return; }
      badge.textContent = Math.abs(num) >= 100000000000 ? 'میلی‌ثانیه' : 'ثانیه';
      badge.className = 'badge good';
      out.textContent = [
        ui('تاریخ محلی') + ': ' + formatLocalDate(ms),
        'ISO 8601  : ' + date.toISOString(),
        'UTC       : ' + date.toUTCString(),
        ui('ثانیه') + ': ' + Math.floor(ms / 1000),
        ui('میلی‌ثانیه') + ': ' + ms,
      ].join('\n');
    }

    function fromDate() {
      const value = $('#tsDate').value;
      const out = $('#tsDateOut');
      if (!value) { out.textContent = '—'; return; }
      const date = new Date(value);
      if (isNaN(date.getTime())) { out.textContent = 'تاریخ معتبر نیست.'; return; }
      out.textContent = [
        ui('یونیکس (ثانیه)') + ': ' + Math.floor(date.getTime() / 1000),
        ui('میلی‌ثانیه') + ': ' + date.getTime(),
        'ISO 8601       : ' + date.toISOString(),
        ui('تاریخ محلی') + ': ' + formatLocalDate(date.getTime()),
      ].join('\n');
    }

    function useNow() {
      const now = new Date();
      $('#tsInput').value = Math.floor(now.getTime() / 1000);
      $('#tsDate').value = localInputValue(now);
      fromTimestamp();
      fromDate();
    }

    $('#tsInput').addEventListener('input', fromTimestamp);
    $('#tsDate').addEventListener('input', fromDate);
    $('#tsNow').addEventListener('click', useNow);
    $('#tsCopyNow').addEventListener('click', () => copy(String(Math.floor(Date.now() / 1000))));
    updateLive();
    timer = setInterval(updateLive, 1000);
    useNow();
    function updateLanguage() { updateLive(); fromTimestamp(); fromDate(); }
    document.addEventListener('clobox-language-change', updateLanguage);
    return () => { clearInterval(timer); document.removeEventListener('clobox-language-change', updateLanguage); };
  }

  /* ============================ json ============================ */
  function renderJson(root) {
    const sample = {
      name: 'CloBox',
      version: 1,
      offline: true,
      tools: ['qr', 'morse', 'hash', 'ip'],
      meta: { lang: 'fa', theme: 'dark-blue' },
    };
    let pretty = true;
    let sorted = false;

    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div>' +
            '<div class="field"><label class="label" for="jsonInput">JSON ورودی</label><textarea id="jsonInput" class="mono" style="min-height:280px" spellcheck="false"></textarea></div>' +
            '<div class="row" style="margin-top:9px">' +
              '<button type="button" class="btn btn-soft btn-sm" id="jsonPretty">' + icon('braces') + 'مرتب</button>' +
              '<button type="button" class="btn btn-soft btn-sm" id="jsonMin">فشرده</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="jsonSort">' + icon('hash') + 'کلیدها A-Z</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="jsonSample">' + icon('refresh') + 'نمونه</button>' +
            '</div>' +
          '</div>' +
          '<div>' +
            '<div class="out-head"><span class="out-label">' + icon('braces') + 'خروجی</span><span class="badge" id="jsonStatus">—</span></div>' +
            '<div class="output-wrap"><div class="code-box" id="jsonOut" data-user-content style="min-height:280px;max-height:280px"></div><button type="button" class="copy-chip" data-copy-target="#jsonOut" aria-label="کپی">' + icon('copy') + '</button></div>' +
            '<div class="row" style="margin-top:9px"><button type="button" class="btn btn-ghost btn-sm" id="jsonDownload">' + icon('download') + 'دانلود .json</button><span class="help" id="jsonNote"></span></div>' +
          '</div>' +
        '</div>' +
        '<div class="stat-grid" id="jsonStats" style="margin-top:13px"></div>' +
        '<div class="note info" style="margin-top:13px">' + icon('braces') +
          '<div>JSON وارد شده فقط در مرورگر تو پردازش می‌شود. خطای ساختار با شمارهٔ خط گزارش می‌شود و خروجی مرتب‌شده را می‌توانی مستقیم دانلود کنی.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    $('#jsonInput').value = JSON.stringify(sample, null, 2);

    function stats(value, text) {
      const info = jsonStructure(value);
      const box = $('#jsonStats');
      box.innerHTML =
        '<div class="stat"><span>کلیدها</span><b>' + info.keys + '</b></div>' +
        '<div class="stat"><span>عمق</span><b>' + info.depth + '</b></div>' +
        '<div class="stat"><span>کاراکتر</span><b>' + text.length + '</b></div>' +
        '<div class="stat"><span>حجم</span><b>' + bytesOf(text) + ' <small>بایت</small></b></div>';
    }

    function run() {
      const raw = $('#jsonInput').value.trim();
      const out = $('#jsonOut');
      const status = $('#jsonStatus');
      const note = $('#jsonNote');
      if (!raw) {
        out.className = 'code-box';
        out.textContent = '';
        status.className = 'badge';
        status.textContent = 'خالی';
        note.textContent = '';
        $('#jsonStats').innerHTML = '';
        return;
      }
      try {
        let value = JSON.parse(raw);
        if (sorted) value = sortKeysDeep(value);
        const text = pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
        out.className = 'code-box';
        out.textContent = text;
        status.className = 'badge good';
        status.textContent = 'معتبر';
        note.textContent = pretty ? 'مرتب‌شده با ۲ فاصله' : 'فشرده بدون فاصله';
        stats(value, text);
      } catch (err) {
        out.className = 'code-box err';
        out.textContent = err.message;
        status.className = 'badge bad';
        status.textContent = 'نامعتبر';
        note.textContent = 'خطا در ساختار JSON';
        $('#jsonStats').innerHTML = '';
      }
    }

    $('#jsonInput').addEventListener('input', window.CloBox.debounce(run, 160));
    $('#jsonPretty').addEventListener('click', () => { pretty = true; run(); });
    $('#jsonMin').addEventListener('click', () => { pretty = false; run(); });
    $('#jsonSort').addEventListener('click', () => { sorted = !sorted; toast(sorted ? 'کلیدها به صورت الفبایی مرتب می‌شوند' : 'ترتیب اصلی کلیدها حفظ می‌شود'); run(); });
    $('#jsonSample').addEventListener('click', () => { $('#jsonInput').value = JSON.stringify(sample, null, 2); run(); });
    $('#jsonDownload').addEventListener('click', () => {
      run();
      const text = $('#jsonOut').textContent;
      if (!text || !$('#jsonStatus').classList.contains('good')) { toast('اول یک JSON معتبر وارد کن', 'err'); return; }
      download('clobox.json', text, 'application/json;charset=utf-8');
    });
    run();
  }

  /* ============================ regex ============================ */
  function renderRegex(root) {
    const sampleText = 'برای ارتباط با تیم فنی به support@clobox.dev یا admin@example.com ایمیل بزن.\nشمارهٔ پشتیبانی: 021-88776655';
    root.innerHTML =
      '<div class="surface">' +
        '<div class="field"><label class="label" for="regexPattern">الگوی RegExp</label>' +
          '<div class="regex-pattern-row"><input id="regexPattern" class="mono" spellcheck="false" value="([\\w.+-]+)@(\\w+)\\.(\\w+)" />' +
            '<div class="regex-flags" id="regexFlags">' +
              ['g', 'i', 'm', 's', 'u'].map((flag) => '<label title="فلگ ' + flag + '"><input type="checkbox" value="' + flag + '"' + (flag === 'g' || flag === 'i' ? ' checked' : '') + ' />' + flag + '</label>').join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:13px">' +
          '<div class="field" style="margin-bottom:0"><label class="label" for="regexText">متن آزمایش</label><textarea id="regexText" class="rtl" style="min-height:182px" spellcheck="false"></textarea></div>' +
          '<div><div class="out-head"><span class="out-label">' + icon('regex') + 'هایلایت مطابقت‌ها</span><span class="badge" id="regexCount">—</span></div>' +
            '<div class="regex-text" id="regexView" style="min-height:182px">—</div>' +
          '</div>' +
        '</div>' +
        '<div class="section-title" style="margin-top:16px">' + icon('regex') + 'گروه‌های مطابقت</div>' +
        '<div style="overflow:auto;border:1px solid var(--line);border-radius:11px">' +
          '<table class="table"><thead><tr><th>#</th><th>مطابقت</th><th>گروه‌ها</th><th>موقعیت</th></tr></thead><tbody id="regexRows"></tbody></table>' +
        '</div>' +
        '<div class="note info" style="margin-top:14px">' + icon('regex') +
          '<div>فلگ <span class="mono-inline">g</span> همهٔ مطابقت‌ها، <span class="mono-inline">i</span> بی‌توجه به بزرگی حروف، <span class="mono-inline">m</span> چندخطی و <span class="mono-inline">s</span> نقطه را در خط جدید هم می‌بیند. برای الگوهای سنگین مراقب بازگشت نمایی باش.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    $('#regexText').value = sampleText;

    function flags() {
      return Array.from(root.querySelectorAll('#regexFlags input:checked')).map((box) => box.value).join('');
    }

    function run() {
      const pattern = $('#regexPattern').value;
      const text = $('#regexText').value;
      const view = $('#regexView');
      view.removeAttribute('data-user-content');
      const countBadge = $('#regexCount');
      const rows = $('#regexRows');
      if (!pattern) {
        view.className = 'regex-text';
        view.textContent = 'الگو را وارد کن.';
        countBadge.className = 'badge';
        countBadge.textContent = 'خالی';
        rows.innerHTML = '<tr class="empty-row"><td colspan="4">الگویی وارد نشده است</td></tr>';
        return;
      }
      let re;
      try {
        re = new RegExp(pattern, flags());
      } catch (err) {
        view.className = 'regex-text';
        view.style.color = '#fca5a5';
        view.textContent = 'الگوی نامعتبر: ' + err.message;
        countBadge.className = 'badge bad';
        countBadge.textContent = 'نامعتبر';
        rows.innerHTML = '<tr class="empty-row"><td colspan="4">الگو را اصلاح کن</td></tr>';
        return;
      }
      view.className = 'regex-text';
      view.setAttribute('data-user-content', '');
      view.style.color = '';
      const global = flags().indexOf('g') >= 0;
      let html = '';
      let last = 0;
      let match;
      let count = 0;
      const tableRows = [];
      let guard = 0;
      while ((match = re.exec(text)) !== null) {
        if (guard++ > 5000) break;
        const start = match.index;
        const end = start + match[0].length;
        html += esc(text.slice(last, start)) + '<mark>' + esc(match[0] || '∅') + '</mark>';
        last = end;
        count++;
        const groups = match.slice(1).map((g, i) => (g == null ? 'گروه ' + (i + 1) + ': —' : 'گروه ' + (i + 1) + ': ' + g)).join(' · ');
        tableRows.push('<tr><td>' + count + '</td><td class="mono-cell" data-user-content>' + esc(match[0] || '∅') + '</td><td class="mono-cell" data-user-content>' + esc(groups || '—') + '</td><td class="mono-cell">' + start + '–' + end + '</td></tr>');
        if (match[0] === '') {
          re.lastIndex++;
          if (re.lastIndex > text.length) break;
        }
        if (!global) break;
        if (count >= 500) break;
      }
      html += esc(text.slice(last));
      view.innerHTML = html || '—';
      countBadge.className = count ? 'badge good' : 'badge warn';
      countBadge.textContent = count ? count + ' مطابقت' : 'بدون مطابقت';
      rows.innerHTML = tableRows.length ? tableRows.join('') : '<tr class="empty-row"><td colspan="4">موردی پیدا نشد</td></tr>';
    }

    $('#regexPattern').addEventListener('input', run);
    $('#regexText').addEventListener('input', run);
    root.querySelectorAll('#regexFlags input').forEach((box) => box.addEventListener('change', run));
    run();
  }

  /* ============================ text ============================ */
  const TEXT_ALPHABETS = ['ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی', 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];

  function readTextCount(value) {
    const digits = value.trim().replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15));
    return /^\d+$/.test(digits) ? BigInt(digits) : null;
  }

  function shiftText(text, amount) {
    const letters = new Map();
    for (const alphabet of TEXT_ALPHABETS) {
      const size = BigInt(alphabet.length);
      const offset = Number((amount % size + size) % size);
      for (let i = 0; i < alphabet.length; i++) {
        letters.set(alphabet[i], alphabet[(i + offset) % alphabet.length]);
      }
    }
    return Array.from(text, (letter) => letters.get(letter) ?? letter).join('');
  }

  function renderText(root) {
    const FA = '۰۱۲۳۴۵۶۷۸۹';
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('fa', { granularity: 'grapheme' }) : null;
    const characters = (text) => segmenter ? Array.from(segmenter.segment(text), (item) => item.segment) : Array.from(text);
    const transforms = [
      ['upper', 'بزرگ کردن', (s) => s.toUpperCase()],
      ['lower', 'کوچک کردن', (s) => s.toLowerCase()],
      ['title', 'حرف اول کلمه‌ها', (s) => s.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1))],
      ['reverse', 'معکوس کاراکترها', (s) => Array.from(s).reverse().join('')],
      ['reverseWords', 'معکوس کلمه‌ها', (s) => s.split(/\s+/).reverse().join(' ')],
      ['trim', 'حذف فاصله‌های دو سر', (s) => s.trim()],
      ['trimLines', 'تریم همه خطوط', (s) => s.split('\n').map((line) => line.trim()).join('\n')],
      ['spaces', 'یکسان‌سازی فاصله‌ها', (s) => s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n')],
      ['noSpaces', 'حذف همه فاصله‌ها', (s) => s.replace(/\s+/g, '')],
      ['removeEmpty', 'حذف خط‌های خالی', (s) => s.split('\n').filter((line) => line.trim()).join('\n')],
      ['dedupe', 'حذف خط‌های تکراری', (s) => Array.from(new Set(s.split('\n'))).join('\n')],
      ['sort', 'مرتب‌سازی خطوط', (s) => s.split('\n').sort((a, b) => a.localeCompare(b, 'fa')).join('\n')],
      ['sortLen', 'مرتب‌سازی بر اساس طول', (s) => s.split('\n').sort((a, b) => a.length - b.length).join('\n')],
      ['faDigits', 'ارقام فارسی', (s) => s.replace(/[0-9]/g, (d) => FA[Number(d)])],
      ['enDigits', 'ارقام انگلیسی', (s) => s.replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))],
      ['faLetters', 'اصلاح ي و ك فارسی', (s) => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')],
      ['urlEncode', 'کدگذاری URL', (s) => encodeURIComponent(s).replace(/[!'()*]/g, (ch) => '%' + ch.charCodeAt(0).toString(16).toUpperCase())],
      ['diacritics', 'حذف اعراب', (s) => s.replace(/[\u064B-\u065F\u0670\u0640]/g, '')],
      ['invisible', 'حذف نویسه‌های پنهان', (s) => s.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')],
      ['slug', 'ساخت اسلاگ', (s) => s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s+/g, '-').replace(/-+/g, '-')],
      ['stripHtml', 'حذف تگ‌های HTML', (s) => s.replace(/<[^>]*>/g, '')],
      ['escapeHtml', 'امن‌سازی HTML', (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')],
    ];

    root.innerHTML =
      '<div class="surface">' +
        '<div class="field"><label class="label" for="textInput">متن ورودی</label><textarea id="textInput" class="rtl" style="min-height:130px" placeholder="متن را اینجا بنویس…"></textarea></div>' +
        '<div class="stat-grid" id="textStats" style="margin-top:10px"></div>' +
        '<div class="section-title" style="margin-top:16px">' + icon('text') + 'ویرایش سفارشی</div>' +
        '<div class="seg wide tool-tabs" aria-label="ویرایش سفارشی">' +
          '<button type="button" class="active" data-text-edit="replace" aria-pressed="true">جایگزینی</button>' +
          '<button type="button" data-text-edit="cut" aria-pressed="false">حذف کاراکتر</button>' +
          '<button type="button" data-text-edit="shift" aria-pressed="false">شیفت حروف</button>' +
          '<button type="button" data-text-edit="affix" aria-pressed="false">پیشوند و پسوند</button>' +
        '</div>' +
        '<form class="tab-pane" id="textEditReplace">' +
          '<div class="grid-2"><div class="field"><label class="label" for="textFind">عبارت مورد جست‌وجو</label><textarea id="textFind" dir="auto" rows="2" style="min-height:64px" required></textarea></div>' +
          '<div class="field"><label class="label" for="textReplacement">جایگزین</label><textarea id="textReplacement" dir="auto" rows="2" style="min-height:64px" placeholder="برای حذف عبارت، خالی بگذار"></textarea></div></div>' +
          '<button class="btn btn-primary btn-sm">جایگزینی همه</button>' +
        '</form>' +
        '<form class="tab-pane" id="textEditCut" hidden>' +
          '<div class="grid-2"><div class="field"><label class="label" for="textCutCount">تعداد کاراکتر</label><input id="textCutCount" type="text" inputmode="numeric" value="4" required></div>' +
          '<div class="field"><label class="label" for="textCutSide">از کجا حذف شود؟</label><select id="textCutSide"><option value="start">از ابتدای متن</option><option value="end">از انتهای متن</option></select></div></div>' +
          '<div class="row"><button class="btn btn-primary btn-sm">حذف کاراکترها</button><label><input type="checkbox" id="textCutLines"> جداگانه روی هر خط</label></div>' +
        '</form>' +
        '<form class="tab-pane" id="textEditShift" hidden>' +
          '<div class="grid-2"><div class="field"><label class="label" for="textShiftCount">تعداد شیفت</label><input id="textShiftCount" type="text" inputmode="numeric" value="3" required></div>' +
          '<div class="field"><label class="label" for="textShiftSide">جهت شیفت</label><select id="textShiftSide"><option value="right">راست · جلو در الفبا</option><option value="left">چپ · عقب در الفبا</option></select></div></div>' +
          '<div class="row"><button class="btn btn-primary btn-sm">اعمال شیفت</button><span class="help">فارسی و انگلیسی، با گردش در انتهای هر الفبا</span></div>' +
        '</form>' +
        '<form class="tab-pane" id="textEditAffix" hidden>' +
          '<div class="grid-2"><div class="field"><label class="label" for="textPrefix">ابتدای هر خط</label><input id="textPrefix" type="text" dir="auto"></div>' +
          '<div class="field"><label class="label" for="textSuffix">انتهای هر خط</label><input id="textSuffix" type="text" dir="auto"></div></div>' +
          '<button class="btn btn-primary btn-sm">افزودن به خطوط</button></form>' +
        '<div class="section-title" style="margin-top:16px">' + icon('text') + 'عملیات<span class="sub">روی ورودی اعمال می‌شود</span></div>' +
        '<div class="transform-grid" id="textActions"></div>' +
        '<div class="out-head" style="margin-top:16px"><span class="out-label">' + icon('text') + 'خروجی</span><span class="help" id="textOutMeta"></span></div>' +
        '<div class="output-wrap"><div class="output rtl-out" id="textOutput" style="min-height:110px"></div><button type="button" class="copy-chip" id="textCopy" aria-label="کپی">' + icon('copy') + '</button></div>' +
        '<div class="row" style="margin-top:10px">' +
          '<button type="button" class="btn btn-ghost btn-sm" id="textToInput">' + icon('swap') + 'خروجی → ورودی</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="textClear">' + icon('trash') + 'پاک کردن همه</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="textCompare" disabled>مقایسهٔ قبل و بعد</button>' +
        '</div>' +
        '<div id="textDiff" class="output clobox-diff" dir="auto" hidden></div>' +
        '<div class="section-title" style="margin-top:16px">' + icon('swap') + 'ترکیب عملیات</div>' +
        '<div class="clobox-actions"><button type="button" class="btn btn-soft btn-sm" id="textAddStep" disabled>+ آخرین عملیات</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="textRunSteps" disabled>اجرای زنجیره</button></div>' +
        '<ol id="textSteps" class="clobox-steps"></ol>' +
        '<div class="clobox-actions"><input id="textRecipeName" type="text" aria-label="نام ترکیب" placeholder="نام ترکیب">' +
          '<button type="button" class="btn btn-soft btn-sm" id="textSaveRecipe" disabled>ذخیرهٔ ترکیب</button>' +
          '<select id="textRecipes" aria-label="ترکیب‌های ذخیره‌شده"></select>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="textLoadRecipe">بارگذاری</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="textDeleteRecipe">حذف ذخیره</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="textClearRecipes">پاک کردن همه</button></div>' +
        '<div class="note info" style="margin-top:13px">' + icon('text') +
          '<div>تبدیل‌ها روی متن کامل اعمال می‌شوند و برای پاک‌سازی سریع متن‌های کپی‌شده از وب یا فایل مناسب‌اند. متن شما جایی ارسال نمی‌شود. ترکیب‌های ذخیره‌شده بدون رمزنگاری در مرورگر می‌مانند و پس از ۳۰ روز خودکار حذف می‌شوند.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    $('#textInput').value = 'CloBox\nجعبه‌ابزار برنامه‌نویس';
    $('#textActions').innerHTML = transforms.map((item) =>
      '<button type="button" class="btn btn-soft" data-transform="' + item[0] + '">' + esc(item[1]) + '</button>'
    ).join('');

    function updateStats() {
      const text = $('#textInput').value;
      const lines = text ? text.split('\n').length : 0;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      $('#textStats').innerHTML =
        '<div class="stat"><span>کاراکتر</span><b>' + characters(text).length + '</b></div>' +
        '<div class="stat"><span>کلمه</span><b>' + words + '</b></div>' +
        '<div class="stat"><span>خط</span><b>' + lines + '</b></div>' +
        '<div class="stat"><span>حجم</span><b>' + bytesOf(text) + ' <small>بایت</small></b></div>';
    }

    let hasResult = false;
    let previousInput = '';
    let lastStep = null;
    let steps = [];
    let recipes = [];
    try {
      const saved = JSON.parse(localStorage.getItem('clobox.text.recipes') || '[]');
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      if (Array.isArray(saved)) {
        recipes = saved.filter((recipe) => typeof recipe?.name === 'string' && Array.isArray(recipe.steps))
          .flatMap((recipe) => Number.isFinite(recipe.savedAt) ? (recipe.savedAt >= cutoff ? [recipe] : []) : [{ ...recipe, savedAt: Date.now() }]);
        if (recipes.length !== saved.length || saved.some((recipe) => !Number.isFinite(recipe?.savedAt))) localStorage.setItem('clobox.text.recipes', JSON.stringify(recipes));
      }
    } catch { /* Storage is optional. */ }

    function runStep(step, source) {
      const basic = transforms.find(([id]) => id === step.type);
      if (basic) return basic[2](source);
      if (step.type === 'replace') return source.split(step.find).join(step.replacement);
      if (step.type === 'affix') return source.split('\n').map((line) => step.prefix + line + step.suffix).join('\n');
      const amount = BigInt(step.amount);
      if (step.type === 'shift') return shiftText(source, step.side === 'right' ? amount : -amount);
      if (step.type !== 'cut') throw Error('عملیات ذخیره‌شده نامعتبر است.');
      function cut(text) {
        const letters = characters(text);
        const count = amount > BigInt(letters.length) ? letters.length : Number(amount);
        return (step.side === 'start' ? letters.slice(count) : letters.slice(0, letters.length - count)).join('');
      }
      return step.lines ? source.split('\n').map(cut).join('\n') : cut(source);
    }

    function stepLabel(step) {
      const basic = transforms.find(([id]) => id === step.type);
      if (basic) return basic[1];
      if (step.type === 'replace') return `جایگزینی «${step.find}» ← «${step.replacement}»`;
      if (step.type === 'affix') return `افزودن «${step.prefix}» و «${step.suffix}» به هر خط`;
      if (step.type === 'shift') return `شیفت ${step.amount} به ${step.side === 'right' ? 'راست' : 'چپ'}`;
      return `حذف ${step.amount} از ${step.side === 'start' ? 'ابتدا' : 'انتها'}${step.lines ? 'ی هر خط' : ''}`;
    }

    function applyStep(step) {
      const done = apply((source) => runStep(step, source), step.type === 'replace'
        ? () => ($('#textInput').value.split(step.find).length - 1) + ' جایگزینی' : null);
      if (done) { lastStep = step; $('#textAddStep').disabled = false; }
    }

    function apply(transform, details) {
      const source = $('#textInput').value;
      if (!source) { toast('اول متنی وارد کن', 'err'); return; }
      let result;
      try { result = transform(source); }
      catch { toast('عملیات روی این متن قابل اجرا نیست', 'err'); return false; }
      hasResult = true;
      previousInput = source;
      $('#textDiff').hidden = true;
      $('#textCompare').disabled = false;
      $('#textOutput').textContent = result;
      $('#textOutMeta').textContent = [details?.(), characters(result).length + ' کاراکتر', bytesOf(result) + ' بایت'].filter(Boolean).join(' · ');
      updateStats();
      return true;
    }

    const editPanels = { replace: $('#textEditReplace'), cut: $('#textEditCut'), shift: $('#textEditShift'), affix: $('#textEditAffix') };
    const editTabs = root.querySelectorAll('[data-text-edit]');
    editTabs.forEach((button) => button.addEventListener('click', () => {
      for (const [name, panel] of Object.entries(editPanels)) panel.hidden = name !== button.dataset.textEdit;
      editTabs.forEach((tab) => {
        tab.classList.toggle('active', tab === button);
        tab.setAttribute('aria-pressed', String(tab === button));
      });
    }));
    editPanels.replace.addEventListener('submit', (event) => {
      event.preventDefault();
      const find = $('#textFind').value;
      const replacement = $('#textReplacement').value;
      if (!find) return toast('عبارت مورد جست‌وجو را وارد کن', 'err');
      applyStep({ type: 'replace', find, replacement });
    });
    editPanels.cut.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = readTextCount($('#textCutCount').value);
      if (amount === null) return toast('تعداد را به شکل عدد صحیح نامنفی وارد کن', 'err');
      applyStep({ type: 'cut', amount: String(amount), side: $('#textCutSide').value, lines: $('#textCutLines').checked });
    });
    editPanels.shift.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = readTextCount($('#textShiftCount').value);
      if (amount === null) return toast('تعداد شیفت را به شکل عدد صحیح نامنفی وارد کن', 'err');
      applyStep({ type: 'shift', amount: String(amount), side: $('#textShiftSide').value });
    });
    editPanels.affix.addEventListener('submit', (event) => {
      event.preventDefault();
      applyStep({ type: 'affix', prefix: $('#textPrefix').value, suffix: $('#textSuffix').value });
    });

    $('#textActions').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-transform]');
      if (!btn) return;
      const item = transforms.find((t) => t[0] === btn.dataset.transform);
      if (item) applyStep({ type: item[0] });
    });

    function renderSteps() {
      const list = $('#textSteps');
      list.replaceChildren();
      steps.forEach((step, index) => {
        const entry = document.createElement('li');
        entry.textContent = stepLabel(step);
        for (const [label, action] of [['↑', 'up'], ['↓', 'down'], ['حذف', 'remove']]) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn btn-ghost btn-sm';
          button.textContent = label;
          button.setAttribute('aria-label', { up: 'انتقال به بالا', down: 'انتقال به پایین', remove: 'حذف عملیات' }[action]);
          button.disabled = (action === 'up' && index === 0) || (action === 'down' && index === steps.length - 1);
          button.onclick = () => {
            if (action === 'remove') steps.splice(index, 1);
            else {
              const other = index + (action === 'up' ? -1 : 1);
              [steps[index], steps[other]] = [steps[other], steps[index]];
            }
            renderSteps();
          };
          entry.append(button);
        }
        list.append(entry);
      });
      $('#textRunSteps').disabled = $('#textSaveRecipe').disabled = !steps.length;
    }

    function renderRecipes(name = '') {
      const menu = $('#textRecipes');
      menu.replaceChildren(new Option('ترکیب‌های ذخیره‌شده', ''));
      recipes.forEach((recipe) => menu.add(new Option(recipe.name, recipe.name)));
      menu.value = name;
    }

    function saveRecipes() {
      try { localStorage.setItem('clobox.text.recipes', JSON.stringify(recipes)); return true; }
      catch { toast('ذخیره در مرورگر انجام نشد', 'err'); return false; }
    }

    $('#textAddStep').onclick = () => { if (lastStep) { steps.push(lastStep); renderSteps(); } };
    $('#textRunSteps').onclick = () => apply((source) => steps.reduce((text, step) => runStep(step, text), source));
    $('#textSaveRecipe').onclick = () => {
      const name = $('#textRecipeName').value.trim();
      if (!name) return toast('برای ترکیب یک نام بنویس', 'err');
      recipes = [...recipes.filter((recipe) => recipe.name !== name), { name, steps: [...steps], savedAt: Date.now() }];
      if (saveRecipes()) toast('ترکیب ذخیره شد');
      renderRecipes(name);
    };
    $('#textLoadRecipe').onclick = () => {
      const recipe = recipes.find((item) => item.name === $('#textRecipes').value);
      if (!recipe) return toast('یک ترکیب انتخاب کن', 'err');
      steps = [...recipe.steps];
      $('#textRecipeName').value = recipe.name;
      renderSteps();
    };
    $('#textDeleteRecipe').onclick = () => {
      const name = $('#textRecipes').value;
      if (!name) return;
      recipes = recipes.filter((recipe) => recipe.name !== name);
      saveRecipes();
      renderRecipes();
    };
    $('#textClearRecipes').onclick = () => {
      if (!recipes.length) return;
      if (!confirm(ui('همهٔ ترکیب‌های ذخیره‌شده پاک شوند؟'))) return;
      recipes = [];
      saveRecipes();
      renderRecipes();
      toast(ui('همهٔ ترکیب‌ها پاک شدند'));
    };
    renderRecipes();

    $('#textCompare').onclick = () => {
      const output = $('#textDiff');
      output.hidden = !output.hidden;
      if (output.hidden) return;
      const before = characters(previousInput);
      const after = characters($('#textOutput').textContent);
      output.replaceChildren();
      const segments = [];
      function record(kind, text) {
        if (!text) return;
        const previous = segments.at(-1);
        if (previous?.kind === kind) previous.text += text;
        else segments.push({ kind, text });
      }
      let start = 0;
      while (start < Math.min(before.length, after.length) && before[start] === after[start]) start++;
      let suffix = 0;
      while (suffix < Math.min(before.length, after.length) - start && before.at(-1 - suffix) === after.at(-1 - suffix)) suffix++;
      record('same', before.slice(0, start).join(''));
      const a = before.slice(start, before.length - suffix);
      const b = after.slice(start, after.length - suffix);
      if (a.length && b.length && (a.length + 1) * (b.length + 1) <= 500000) {
        const width = b.length + 1;
        const matches = new Uint32Array((a.length + 1) * width);
        for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) {
          const k = i * width + j;
          matches[k] = a[i] === b[j] ? 1 + matches[k + width + 1] : Math.max(matches[k + 1], matches[k + width]);
        }
        let i = 0, j = 0;
        while (i < a.length || j < b.length) {
          if (i < a.length && j < b.length && a[i] === b[j]) { record('same', a[i]); i++; j++; }
          else if (i < a.length && (j === b.length || matches[(i + 1) * width + j] >= matches[i * width + j + 1])) record('del', a[i++]);
          else record('ins', b[j++]);
        }
      } else {
        if (a.length && b.length) {
          const note = document.createElement('p');
          note.className = 'help';
          note.textContent = 'برای این متن بلند، کل ناحیهٔ تغییر نمایش داده می‌شود.';
          output.append(note);
        }
        record('del', a.join(''));
        record('ins', b.join(''));
      }
      if (suffix) record('same', before.slice(-suffix).join(''));
      if (!a.length && !b.length) { output.append('متن تغییری نکرد.'); return; }
      for (const { kind, text } of segments) {
        if (kind === 'same') output.append(text);
        else {
          const marked = document.createElement(kind);
          marked.textContent = text.replace(/[ \t\n\u200c]/g, (space) => ({ ' ': '·', '\t': '⇥', '\n': '↵\n', '\u200c': '⟦نیم‌فاصله⟧' })[space]);
          output.append(marked);
        }
      }
    };
    $('#textInput').addEventListener('input', updateStats);
    $('#textCopy').addEventListener('click', () => copy($('#textOutput').textContent));
    $('#textToInput').addEventListener('click', () => {
      const out = $('#textOutput').textContent;
      if (!hasResult) { toast('اول یک عملیات انجام بده', 'err'); return; }
      $('#textInput').value = out;
      hasResult = false;
      $('#textCompare').disabled = true;
      $('#textDiff').hidden = true;
      $('#textOutput').textContent = '';
      $('#textOutMeta').textContent = '';
      updateStats();
    });
    $('#textClear').addEventListener('click', () => {
      hasResult = false;
      $('#textCompare').disabled = true;
      $('#textDiff').hidden = true;
      $('#textInput').value = '';
      $('#textOutput').textContent = '';
      $('#textOutMeta').textContent = '';
      updateStats();
      $('#textInput').focus();
    });
    updateStats();
  }

  /* ============================ lorem ============================ */
  function renderLorem(root) {
    const faSentences = [
      'جعبه‌ابزار برنامه‌نویس باید سریع، ساده و آفلاین باشد.',
      'هر ابزار کوچک می‌تواند بخشی از یک کار روزمره را آسان‌تر کند.',
      'طراحی خوب یعنی کاربر بدون فکر کردن بفهمد چه کاری باید انجام دهد.',
      'کیوآر کدها امروز در منو، بلیت و کارت ویزیت همه‌جا حضور دارند.',
      'کدهای تمیزتر، نگهداری آسان‌تر و خطاهای کمتری به همراه دارند.',
      'پیش از انتشار، رفتار برنامه را در مرورگرهای مختلف بررسی کن.',
      'حریم خصوصی کاربر فقط یک گزینه در تنظیمات نیست؛ یک تصمیم طراحی است.',
      'محاسبات محلی سرعت را بیشتر و نگرانی‌های امنیتی را کمتر می‌کند.',
      'متن جایگزین برای دیدن ساختار صفحه و تست تایپوگرافی استفاده می‌شود.',
      'یک رابط کاربری آرام، تمرکز را روی محتوا نگه می‌دارد.',
    ];
    const enSentences = [
      'CloBox is a small offline toolbox for everyday developer tasks.',
      'Good tools should be fast, focused, and easy to understand.',
      'A clean interface keeps attention on the content instead of the chrome.',
      'QR codes connect the physical world to digital information.',
      'Local processing reduces network calls and improves privacy.',
      'Readable code is cheaper to maintain and safer to change.',
      'Small utilities often save more time than large platforms.',
      'Design decisions become easier when the constraints are clear.',
      'Testing edge cases early prevents surprises later.',
      'Placeholder text helps teams evaluate layout before final copy.',
    ];
    let language = 'fa';
    let kind = 'paragraphs';

    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div class="field"><label class="label" for="loremKind">نوع خروجی</label><select id="loremKind"><option value="paragraphs">پاراگراف</option><option value="sentences">جمله</option><option value="words">کلمه</option></select></div>' +
          '<div class="field"><label class="label" for="loremCount">تعداد</label><div class="slider-row"><input type="range" id="loremCount" min="1" max="20" value="3" /><span class="slider-val" id="loremCountVal">3</span></div></div>' +
        '</div>' +
        '<div class="row" style="margin-top:2px">' +
          '<div class="seg" id="loremLang"><button type="button" class="active" data-lorem-lang="fa">فارسی</button><button type="button" data-lorem-lang="en">English</button></div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="loremGen">' + icon('refresh') + 'تولید متن</button>' +
          '<span class="help" id="loremHint"></span>' +
        '</div>' +
        '<div class="out-head" style="margin-top:14px"><span class="out-label">' + icon('lorem') + 'متن جایگزین</span></div>' +
        '<div class="output-wrap"><div class="output rtl-out" id="loremOut" style="min-height:250px;max-height:360px;overflow:auto;white-space:pre-wrap"></div><button type="button" class="copy-chip" data-copy-target="#loremOut" aria-label="کپی">' + icon('copy') + '</button></div>' +
        '<div class="row" style="margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" id="loremDownload">' + icon('download') + 'دانلود TXT</button><span class="help">متن برای طرح‌بندی و تست تایپوگرافی است و معنای واقعی ندارد.</span></div>' +
        '<div class="note info" style="margin-top:13px">' + icon('lorem') +
          '<div>در حالت «کلمه» می‌توانی تا ۱۰۰ کلمه بسازی. همهٔ خروجی‌ها محلی تولید می‌شوند و جمله‌ها تصادفی ترکیب می‌شوند.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function pickSentence(bank) {
      return bank[randomInt(bank.length)];
    }

    function buildParagraph(bank) {
      const count = 3 + randomInt(3);
      const parts = [];
      let last = -1;
      for (let i = 0; i < count; i++) {
        let index = randomInt(bank.length);
        if (index === last) index = (index + 1) % bank.length;
        parts.push(bank[index]);
        last = index;
      }
      return parts.join(' ');
    }

    function generate() {
      const bank = language === 'fa' ? faSentences : enSentences;
      const count = Number($('#loremCount').value);
      let text = '';
      if (kind === 'paragraphs') {
        text = Array.from({ length: count }, () => buildParagraph(bank)).join('\n\n');
      } else if (kind === 'sentences') {
        text = Array.from({ length: count }, () => pickSentence(bank)).join(' ');
      } else {
        const words = (language === 'fa' ? 'ابزار مرورگر ساده سریع امن متن کیوآر تبدیل محاسبه شبکه برنامه‌نویس طراحی رابط کاربری داده فایل جستجو تنظیمات خروجی ورودی' : 'tool browser simple fast secure text code convert calculate network developer design interface data file search settings output input').split(' ');
        text = Array.from({ length: count }, () => words[randomInt(words.length)]).join(' ');
      }
      const out = $('#loremOut');
      out.textContent = text;
      out.style.direction = language === 'fa' ? 'rtl' : 'ltr';
      out.style.textAlign = language === 'fa' ? 'right' : 'left';
      out.style.fontFamily = language === 'fa' ? 'Vazirmatn' : 'var(--mono)';
      $('#loremHint').textContent = count + ' ' + (kind === 'paragraphs' ? 'پاراگراف' : kind === 'sentences' ? 'جمله' : 'کلمه') + ' ساخته شد';
    }

    $('#loremKind').addEventListener('change', (e) => {
      kind = e.target.value;
      const slider = $('#loremCount');
      if (kind === 'words') { slider.max = '100'; slider.value = '30'; }
      else { slider.max = '20'; slider.value = '3'; }
      $('#loremCountVal').textContent = slider.value;
      generate();
    });
    $('#loremCount').addEventListener('input', (e) => { $('#loremCountVal').textContent = e.target.value; generate(); });
    $('#loremLang').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lorem-lang]');
      if (!btn) return;
      language = btn.dataset.loremLang;
      root.querySelectorAll('[data-lorem-lang]').forEach((b) => b.classList.toggle('active', b === btn));
      $('#loremOut').classList.toggle('rtl-out', language === 'fa');
      generate();
    });
    $('#loremGen').addEventListener('click', generate);
    $('#loremDownload').addEventListener('click', () => {
      const text = $('#loremOut').textContent;
      if (!text) { toast('اول متن تولید کن', 'err'); return; }
      download('clobox-lorem.txt', text, 'text/plain;charset=utf-8');
    });
    generate();
  }

  /* ============================ color ============================ */
  function parseHex(value) {
    let hex = String(value || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(hex)) hex = hex.split('').map((ch) => ch + ch).join('');
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16),
    };
  }

  function rgbToHex(rgb) {
    return '#' + [rgb.r, rgb.g, rgb.b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function rgbToHsl(rgb) {
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hslToRgb(hsl) {
    const h = ((hsl.h % 360) + 360) % 360;
    const s = hsl.s / 100;
    const l = hsl.l / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h / 60) % 2 - 1));
    const m = l - c / 2;
    let r = 0;
    let g = 0;
    let b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
  }

  function rgbToCmyk(rgb) {
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const k = 1 - Math.max(r, g, b);
    if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
    return {
      c: Math.round(((1 - r - k) / (1 - k)) * 100),
      m: Math.round(((1 - g - k) / (1 - k)) * 100),
      y: Math.round(((1 - b - k) / (1 - k)) * 100),
      k: Math.round(k * 100),
    };
  }

  function relativeLuminance(rgb) {
    const channel = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
  }

  function contrastRatio(a, b) {
    const la = relativeLuminance(a);
    const lb = relativeLuminance(b);
    const hi = Math.max(la, lb);
    const lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  function mixColor(rgb, target, amount) {
    return {
      r: Math.round(rgb.r + (target.r - rgb.r) * amount),
      g: Math.round(rgb.g + (target.g - rgb.g) * amount),
      b: Math.round(rgb.b + (target.b - rgb.b) * amount),
    };
  }

  function gradeContrast(ratio) {
    if (ratio >= 7) return 'AAA';
    if (ratio >= 4.5) return 'AA';
    if (ratio >= 3) return 'AA Large';
    return 'ضعیف';
  }

  function renderColor(root) {
    let color = { r: 37, g: 99, b: 235 };

    root.innerHTML =
      '<div class="surface">' +
        '<div class="color-hero" id="colorHero"><span class="ch-label" id="colorHeroHex">#2563EB</span><span class="ch-label">CLOBOX</span></div>' +
        '<div class="color-row" style="margin-top:12px">' +
          '<div class="field"><label class="label" for="colorPicker">انتخاب رنگ</label><input type="color" id="colorPicker" value="#2563eb" /></div>' +
          '<div class="field"><label class="label" for="colorHex">کد رنگ</label><input id="colorHex" class="mono" value="#2563eb" placeholder="#2563EB" /></div>' +
        '</div>' +
        '<div class="base-grid" id="colorCards" style="margin-top:12px"></div>' +
        '<div class="section-title" style="margin-top:18px">' + icon('color') + 'سایه‌ها و روشن‌ترها<span class="sub">برای انتخاب کلیک کن</span></div>' +
        '<div class="swatch-strip" id="colorSwatches"></div>' +
        '<div class="grid-2" style="margin-top:16px">' +
          '<div><div class="section-title">کنتراست متن</div><div id="colorContrast"></div></div>' +
          '<div><div class="section-title">رنگ‌های هماهنگ</div><div class="swatch-strip" id="colorHarmony" style="height:60px"></div><div class="help" style="margin-top:6px">مکمل، مشابه و سه‌گانه</div></div>' +
        '</div>' +
        '<div class="note info" style="margin-top:14px">' + icon('color') +
          '<div>تبدیل‌ها بین HEX، RGB، HSL و CMYK استاندارد هستند. نسبت کنتراست بر اساس WCAG محاسبه می‌شود؛ برای متن معمولی عدد ۴٫۵ و برای متن بزرگ ۳ کافی است.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function copyButton(value) {
      return '<button type="button" class="inline-copy" data-copy="' + esc(value) + '" aria-label="کپی">' + icon('copy') + '</button>';
    }

    function render() {
      const hex = rgbToHex(color);
      const hsl = rgbToHsl(color);
      const rgb = 'rgb(' + color.r + ', ' + color.g + ', ' + color.b + ')';
      const hslText = 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)';
      const cmyk = rgbToCmyk(color);
      const cmykText = 'cmyk(' + cmyk.c + '%, ' + cmyk.m + '%, ' + cmyk.y + '%, ' + cmyk.k + '%)';

      const hero = $('#colorHero');
      hero.style.background = hex;
      $('#colorHeroHex').textContent = hex;
      const dark = relativeLuminance(color) > 0.45;
      hero.querySelectorAll('.ch-label').forEach((el) => { el.style.color = dark ? '#0b1220' : '#ffffff'; });
      $('#colorHex').value = hex;
      $('#colorPicker').value = hex.toLowerCase();

      $('#colorCards').innerHTML =
        '<div class="base-card"><div class="bc-label"><span>HEX</span>' + copyButton(hex) + '</div><div class="bc-val">' + hex + '</div></div>' +
        '<div class="base-card"><div class="bc-label"><span>RGB</span>' + copyButton(rgb) + '</div><div class="bc-val">' + rgb + '</div></div>' +
        '<div class="base-card"><div class="bc-label"><span>HSL</span>' + copyButton(hslText) + '</div><div class="bc-val">' + hslText + '</div></div>' +
        '<div class="base-card"><div class="bc-label"><span>CMYK</span>' + copyButton(cmykText) + '</div><div class="bc-val">' + cmykText + '</div></div>';

      const white = { r: 255, g: 255, b: 255 };
      const black = { r: 0, g: 0, b: 0 };
      const tints = [
        mixColor(color, white, 0.85), mixColor(color, white, 0.65), mixColor(color, white, 0.45), mixColor(color, white, 0.22),
        color,
        mixColor(color, black, 0.22), mixColor(color, black, 0.45), mixColor(color, black, 0.65), mixColor(color, black, 0.85),
      ];
      $('#colorSwatches').innerHTML = tints.map((tint) => {
        const value = rgbToHex(tint);
        return '<span style="background:' + value + '" title="' + value + '" data-color="' + value + '"></span>';
      }).join('');

      const harmony = [hsl.h + 180, hsl.h - 30, hsl.h + 30, hsl.h + 120, hsl.h + 240].map((hue) => rgbToHex(hslToRgb({ h: hue, s: Math.max(hsl.s, 35), l: Math.max(28, Math.min(68, hsl.l)) })));
      $('#colorHarmony').innerHTML = harmony.map((value) => '<span style="background:' + value + '" title="' + value + '" data-color="' + value + '"></span>').join('');

      const whiteRatio = contrastRatio(color, white);
      const blackRatio = contrastRatio(color, black);
      $('#colorContrast').innerHTML =
        '<div class="contrast-card"><span>متن سفید روی این رنگ</span><b style="color:#fff">' + whiteRatio.toFixed(2) + ' : 1 · ' + gradeContrast(whiteRatio) + '</b></div>' +
        '<div class="contrast-card"><span>متن سیاه روی این رنگ</span><b style="color:#0b1220">' + blackRatio.toFixed(2) + ' : 1 · ' + gradeContrast(blackRatio) + '</b></div>';
    }

    function applyHex(value, fromField) {
      const parsed = parseHex(value);
      if (!parsed) return false;
      color = parsed;
      render();
      if (fromField) $('#colorHex').value = rgbToHex(color);
      return true;
    }

    $('#colorPicker').addEventListener('input', (e) => applyHex(e.target.value, true));
    $('#colorHex').addEventListener('input', (e) => {
      if (parseHex(e.target.value)) applyHex(e.target.value, false);
    });
    $('#colorHex').addEventListener('blur', (e) => {
      if (!parseHex(e.target.value)) { $('#colorHex').value = rgbToHex(color); toast('کد رنگ معتبر نیست', 'err'); }
    });
    root.addEventListener('click', (e) => {
      const swatch = e.target.closest('[data-color]');
      if (!swatch) return;
      applyHex(swatch.dataset.color, true);
    });
    render();
  }

  /* ============================ jwt ============================ */
  function bytesToB64url(bytes) {
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function b64urlEncode(text) {
    return bytesToB64url(new TextEncoder().encode(text));
  }

  function b64urlDecode(text) {
    let value = String(text).replace(/-/g, '+').replace(/_/g, '/');
    while (value.length % 4) value += '=';
    const binary = atob(value);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function renderJwt(root) {
    const samplePayload = {
      sub: '1234567890',
      name: 'CloBox',
      role: 'developer',
      iat: 1516239022,
      exp: 1900000000,
    };
    const sampleToken = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })) + '.' + b64urlEncode(JSON.stringify(samplePayload)) + '.demo-signature-not-verified';

    root.innerHTML =
      '<div class="surface">' +
        '<div class="seg wide tool-tabs" id="jwtTabs">' +
          '<button type="button" class="active" data-jwt-tab="decode">' + icon('jwt') + 'رمزگشایی توکن</button>' +
          '<button type="button" data-jwt-tab="build">' + icon('lock') + 'ساخت توکن HS256</button>' +
        '</div>' +
        '<div class="tab-pane" data-jwt-pane="decode">' +
          '<div class="field"><label class="label" for="jwtToken">توکن JWT</label><textarea id="jwtToken" class="mono" style="min-height:104px" spellcheck="false" placeholder="eyJhbGciOi…"></textarea></div>' +
          '<div class="row" style="margin-top:8px">' +
            '<button type="button" class="btn btn-soft btn-sm" id="jwtDecode">' + icon('jwt') + 'رمزگشایی</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="jwtSample">' + icon('refresh') + 'نمونه</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="jwtClear">' + icon('trash') + 'پاک کردن</button>' +
            '<span class="badge" id="jwtStatus" style="margin-inline-start:auto">—</span>' +
          '</div>' +
          '<div class="grid-2" style="margin-top:13px">' +
            '<div><div class="out-head"><span class="out-label">' + icon('braces') + 'Header</span></div><div class="output-wrap"><div class="code-box" id="jwtHeader" style="max-height:190px">—</div><button type="button" class="copy-chip" data-copy-target="#jwtHeader" aria-label="کپی">' + icon('copy') + '</button></div></div>' +
            '<div><div class="out-head"><span class="out-label">' + icon('braces') + 'Payload</span></div><div class="output-wrap"><div class="code-box" id="jwtPayload" style="max-height:190px">—</div><button type="button" class="copy-chip" data-copy-target="#jwtPayload" aria-label="کپی">' + icon('copy') + '</button></div></div>' +
          '</div>' +
          '<div class="section-title" style="margin-top:16px">' + icon('clock') + 'Claims<span class="sub">زمان‌ها به وقت محلی</span></div>' +
          '<div class="kv" id="jwtClaims"><div class="kv-row"><span>وضعیت</span><b>توکن را وارد کن</b></div></div>' +
          '<div class="note" style="margin-top:13px">' + icon('shield') +
            '<div>این ابزار فقط محتوای توکن را باز می‌کند و امضا را اعتبارسنجی نمی‌کند. هرگز توکن حاوی اطلاعات حساس را در اختیار سرویس‌های ناشناس قرار نده؛ همه‌چیز اینجا محلی است.</div>' +
          '</div>' +
        '</div>' +
        '<div class="tab-pane" data-jwt-pane="build" hidden>' +
          '<div class="grid-2">' +
            '<div class="field"><label class="label" for="jwtPayloadInput">Payload (JSON)</label><textarea id="jwtPayloadInput" class="mono" style="min-height:180px" spellcheck="false"></textarea></div>' +
            '<div>' +
              '<div class="field"><label class="label" for="jwtSecret">کلید مخفی (HS256)</label><input id="jwtSecret" class="mono" value="clobox-secret" /></div>' +
              '<div class="field"><label class="label" for="jwtAlg">الگوریتم</label><input id="jwtAlg" class="mono" value="HS256" disabled /></div>' +
              '<button type="button" class="btn btn-primary" id="jwtBuild" style="width:100%">' + icon('lock') + 'ساخت توکن</button>' +
            '</div>' +
          '</div>' +
          '<div class="out-head" style="margin-top:13px"><span class="out-label">' + icon('jwt') + 'توکن ساخته‌شده</span><span class="badge" id="jwtBuiltBadge">—</span></div>' +
          '<div class="output-wrap"><div class="output" id="jwtBuilt" style="min-height:78px">—</div><button type="button" class="copy-chip" data-copy-target="#jwtBuilt" aria-label="کپی">' + icon('copy') + '</button></div>' +
          '<div class="row" style="margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" id="jwtCopyBuilt">' + icon('copy') + 'کپی توکن</button><span class="help" id="jwtBuildHint"></span></div>' +
          '<div class="note info" style="margin-top:13px">' + icon('lock') +
            '<div>امضا با <span class="mono-inline">HMAC-SHA256</span> و Web Crypto ساخته می‌شود. این توکن برای آزمایش است؛ در محیط واقعی کلید را در سرور نگه دار و از کتابخانه‌های استاندارد استفاده کن.</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    $('#jwtToken').value = sampleToken;
    $('#jwtPayloadInput').value = JSON.stringify({
      sub: '1234567890',
      name: 'CloBox',
      role: 'developer',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    }, null, 2);
    $('#jwtBuilt').textContent = '—';

    function claimValue(key, value) {
      if ((key === 'exp' || key === 'iat' || key === 'nbf') && typeof value === 'number') {
        return formatLocalDate(value * 1000) + '  (' + value + ')';
      }
      if (value && typeof value === 'object') return JSON.stringify(value);
      return String(value);
    }

    function decodeToken() {
      const token = $('#jwtToken').value.trim();
      const status = $('#jwtStatus');
      if (!token) {
        status.className = 'badge';
        status.textContent = 'خالی';
        $('#jwtHeader').textContent = '—';
        $('#jwtPayload').textContent = '—';
        $('#jwtClaims').innerHTML = '<div class="kv-row"><span>وضعیت</span><b>توکن را وارد کن</b></div>';
        return;
      }
      const parts = token.split('.');
      if (parts.length !== 3) {
        status.className = 'badge bad';
        status.textContent = 'ساختار نامعتبر';
        $('#jwtHeader').textContent = 'توکن باید سه بخش داشته باشد: header.payload.signature';
        $('#jwtPayload').textContent = '—';
        $('#jwtClaims').innerHTML = '';
        return;
      }
      let header;
      let payload;
      try {
        header = JSON.parse(b64urlDecode(parts[0]));
        payload = JSON.parse(b64urlDecode(parts[1]));
        if (!header || typeof header !== 'object' || Array.isArray(header) || !payload || typeof payload !== 'object' || Array.isArray(payload)) {
          throw Error(ui('Header یا Payload معتبر نیست.'));
        }
      } catch (err) {
        status.className = 'badge bad';
        status.textContent = 'قابل خواندن نیست';
        $('#jwtHeader').textContent = 'Header یا Payload معتبر نیست.';
        $('#jwtPayload').textContent = err.message;
        $('#jwtClaims').innerHTML = '';
        return;
      }
      $('#jwtHeader').textContent = JSON.stringify(header, null, 2);
      $('#jwtPayload').textContent = JSON.stringify(payload, null, 2);
      const now = Math.floor(Date.now() / 1000);
      let statusText = parts[2] ? 'دارای امضا' : 'بدون امضا';
      status.className = 'badge';
      if (typeof payload.exp === 'number') {
        if (payload.exp < now) {
          statusText = 'منقضی شده';
          status.className = 'badge bad';
        } else {
          statusText = ui('منقضی نمی‌شود تا') + ' ' + formatLocalDate(payload.exp * 1000);
          status.className = 'badge good';
        }
      } else if (typeof payload.nbf === 'number' && payload.nbf > now) {
        statusText = 'هنوز فعال نشده';
        status.className = 'badge warn';
      }
      const alg = header.alg ? header.alg : 'نامشخص';
      status.textContent = alg + ' · ' + statusText;

      const keys = Object.keys(payload);
      $('#jwtClaims').innerHTML = keys.length ? keys.map((key) => kvRow(key, claimValue(key, payload[key]))).join('') : '<div class="kv-row"><span>Payload</span><b>خالی است</b></div>';
    }

    function buildToken() {
      const payloadText = $('#jwtPayloadInput').value.trim();
      const secret = $('#jwtSecret').value;
      const out = $('#jwtBuilt');
      const badge = $('#jwtBuiltBadge');
      if (!payloadText) { toast('Payload را وارد کن', 'err'); return; }
      if (!secret) { toast('کلید مخفی را وارد کن', 'err'); return; }
      let payload;
      try {
        payload = JSON.parse(payloadText);
      } catch (err) {
        badge.className = 'badge bad';
        badge.textContent = 'JSON نامعتبر';
        out.textContent = err.message;
        return;
      }
      if (!window.crypto || !window.crypto.subtle) {
        badge.className = 'badge bad';
        badge.textContent = 'نیازمند HTTPS';
        out.textContent = 'برای ساخت امضا مرورگر باید در بستر امن (HTTPS یا localhost) اجرا شود.';
        return;
      }
      badge.className = 'badge';
      badge.textContent = 'در حال ساخت…';
      const header = { alg: 'HS256', typ: 'JWT' };
      const data = b64urlEncode(JSON.stringify(header)) + '.' + b64urlEncode(JSON.stringify(payload));
      window.crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
        .then((key) => window.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)))
        .then((sig) => {
          const token = data + '.' + bytesToB64url(new Uint8Array(sig));
          out.textContent = token;
          badge.className = 'badge good';
          badge.textContent = 'ساخته شد';
          $('#jwtBuildHint').textContent = token.length + ' کاراکتر';
        })
        .catch((err) => {
          badge.className = 'badge bad';
          badge.textContent = 'خطا';
          out.textContent = err.message || 'ساخت امضا شکست خورد';
        });
    }

    $('#jwtDecode').addEventListener('click', decodeToken);
    $('#jwtToken').addEventListener('input', window.CloBox.debounce(decodeToken, 220));
    $('#jwtSample').addEventListener('click', () => { $('#jwtToken').value = sampleToken; decodeToken(); });
    $('#jwtClear').addEventListener('click', () => {
      $('#jwtToken').value = '';
      decodeToken();
      $('#jwtToken').focus();
    });
    $('#jwtTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jwt-tab]');
      if (!btn) return;
      root.querySelectorAll('[data-jwt-tab]').forEach((b) => b.classList.toggle('active', b === btn));
      root.querySelectorAll('[data-jwt-pane]').forEach((pane) => { pane.hidden = pane.dataset.jwtPane !== btn.dataset.jwtTab; });
    });
    $('#jwtBuild').addEventListener('click', buildToken);
    $('#jwtCopyBuilt').addEventListener('click', () => {
      const text = $('#jwtBuilt').textContent;
      if (!text || text === '—') { toast('اول توکن را بساز', 'err'); return; }
      copy(text);
    });
    decodeToken();
    document.addEventListener('clobox-language-change', decodeToken);
    return () => document.removeEventListener('clobox-language-change', decodeToken);
  }

  /* ============================ register ============================ */
  CloBox.register({
    id: 'hash',
    title: 'هش و چکسام',
    icon: 'shield',
    cat: 'dev',
    short: 'MD5، SHA-1، SHA-256، SHA-512، SHA-3 و RIPEMD-160 به‌صورت هم‌زمان و محلی.',
    desc: 'متن را بنویس و هش آن را با هشت الگوریتم رایج ببین، با حروف بزرگ یا کوچک کپی کن. برای چکسام فایل و مقایسهٔ سریع مناسب است.',
    tags: ['SHA-256', 'MD5', 'Checksum'],
    keywords: 'hash هش چکسام sha256 sha512 md5 ripemd checksum',
    render: renderHash,
  });

  CloBox.register({
    id: 'password',
    title: 'سازندهٔ رمز',
    icon: 'key',
    cat: 'dev',
    short: 'رمز تصادفی قوی با طول دلخواه، انتخاب نویسه‌ها و نمایش آنتروپی.',
    desc: 'با crypto.getRandomValues رمز تصادفی بساز، طول و نوع نویسه‌ها را انتخاب کن و قدرت رمز را بر اساس آنتروپی ببین. تاریخچه فقط تا بستن تب نگه داشته می‌شود.',
    tags: ['رمز', 'امنیت', 'Random'],
    keywords: 'password رمز عبور پسورد تولید امن entropy آنتروپی',
    render: renderPassword,
  });

  CloBox.register({
    id: 'uuid',
    title: 'تولید UUID',
    icon: 'id',
    cat: 'dev',
    short: 'ساخت UUID نسخهٔ ۴ تصادفی و نسخهٔ ۷ زمانی، تک‌تک یا گروهی.',
    desc: 'شناسهٔ یکتا بساز و آن را در شناسه‌های دیتابیس، فایل یا API استفاده کن. نسخهٔ ۷ برای مرتب‌سازی زمانی مناسب‌تر است.',
    tags: ['UUID v4', 'UUID v7', 'شناسه'],
    keywords: 'uuid guid شناسه یکتا v4 v7 random',
    render: renderUuid,
  });

  CloBox.register({
    id: 'timestamp',
    title: 'تایم‌استمپ',
    icon: 'clock',
    cat: 'dev',
    short: 'تبدیل دوطرفهٔ یونیکس، میلی‌ثانیه، ISO و تاریخ محلی، با ساعت زنده.',
    desc: 'زمان الان را به ثانیه، میلی‌ثانیه و ISO ببین یا هر تایم‌استمپی را به تاریخ خوانا تبدیل کن. مسیر برگشت از تاریخ به یونیکس هم آماده است.',
    tags: ['Unix', 'ISO 8601', 'زمان'],
    keywords: 'timestamp تایم استمپ یونیکس زمان تاریخ iso unix',
    render: renderTimestamp,
  });

  CloBox.register({
    id: 'json',
    title: 'مرتب‌ساز JSON',
    icon: 'braces',
    cat: 'dev',
    short: 'اعتبارسنجی، مرتب‌سازی، فشرده‌سازی و آمار ساختار JSON در یک صفحه.',
    desc: 'JSON را بچسبان تا خطاهایش را دقیق ببینی، مرتب یا فشرده‌اش کنی، کلیدها را الفبایی کنی و خروجی را دانلود کنی.',
    tags: ['JSON', 'Validator', 'Pretty'],
    keywords: 'json فرمت مرتب فشرده validate beautify minify',
    render: renderJson,
  });

  CloBox.register({
    id: 'regex',
    title: 'تستر Regex',
    icon: 'regex',
    cat: 'dev',
    short: 'آزمایش الگوی منظم با فلگ‌ها، هایلایت مطابقت‌ها و جدول گروه‌ها.',
    desc: 'الگوی regex را بنویس و روی متن آزمایش کن؛ همهٔ مطابقت‌ها هایلایت می‌شوند و گروه‌های هر مطابقت با موقعیت دقیق نمایش داده می‌شود.',
    tags: ['Regex', 'Groups', 'Flags'],
    keywords: 'regex regexp الگو منظم گروه فلگ هایلایت',
    render: renderRegex,
  });

  CloBox.register({
    id: 'text',
    title: 'ابزار متن',
    icon: 'text',
    cat: 'dev',
    short: 'جایگزینی عبارت، حذف کاراکتر، شیفت حروف و پاک‌سازی متن.',
    desc: 'عبارت‌ها را جایگزین کن، از ابتدا یا انتهای متن کاراکتر بردار، حروف را در الفبا جابه‌جا کن یا خطوط را مرتب کن.',
    tags: ['Text', 'Cleanup', 'Slug'],
    keywords: 'متن تبدیل حروف بزرگ کوچک مرتب خط فاصله اسلاگ slug جایگزین حذف کاراکتر شیفت سزار caesar',
    render: renderText,
  });

  CloBox.register({
    id: 'lorem',
    title: 'متن لورم',
    icon: 'lorem',
    cat: 'dev',
    short: 'تولید متن جایگزین فارسی یا انگلیسی برای طراحی و تست چیدمان.',
    desc: 'برای پر کردن طرح‌ها به پاراگراف، جمله یا کلمهٔ جایگزین نیاز داری؟ تعداد و زبان را انتخاب کن و متن را مستقیم کپی یا دانلود کن.',
    tags: ['Lorem', 'Placeholder', 'فارسی'],
    keywords: 'lorem ipsum لورم متن جایگزین تست طرح',
    render: renderLorem,
  });

  CloBox.register({
    id: 'color',
    title: 'رنگ و کنتراست',
    icon: 'color',
    cat: 'dev',
    short: 'تبدیل HEX، RGB، HSL و CMYK با پالت سایه‌ها و سنجش کنتراست WCAG.',
    desc: 'یک رنگ انتخاب کن و کدهایش را در چهار فرمت ببین، سایه‌ها و رنگ‌های هماهنگ بساز و بررسی کن متن سفید یا سیاه روی آن خواناست.',
    tags: ['HEX', 'WCAG', 'Palette'],
    keywords: 'color رنگ hex rgb hsl cmyk کنتراست پالت',
    render: renderColor,
  });

  CloBox.register({
    id: 'jwt',
    title: 'JWT',
    icon: 'jwt',
    cat: 'dev',
    short: 'رمزگشایی هدر و Payload توکن JWT و ساخت توکن آزمایشی HS256.',
    desc: 'توکن JWT را باز کن، زمان انقضا و Claims را ببین و در حالت ساخت، با کلید مخفی توکن HS256 بساز. امضا به‌صورت محلی محاسبه می‌شود.',
    tags: ['JWT', 'HS256', 'Claims'],
    keywords: 'jwt token توکن hs256 claims امضا payload',
    render: renderJwt,
  });
})();
