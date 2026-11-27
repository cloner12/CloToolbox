(function () {
  'use strict';
  const { register, icon, copy, download, esc } = window.CloBox;
  const utf8 = new TextEncoder();
  const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const maxFile = 64 * 1024 * 1024;
  const ui = (value) => window.CloBoxLocale?.text(value) ?? value;
  const encodings = {
    letters: ['اصلاح ي و ك به ی و ک', (s) => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')],
    fa: ['رقم انگلیسی و عربی به فارسی', (s) => s.replace(/[0-9٠-٩]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d.charCodeAt(0) & 15])],
    en: ['رقم فارسی و عربی به انگلیسی', (s) => s.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) & 15))],
  };
  const named = (node, name) => Array.from(node.children).filter((child) => child.localName === name && child.namespaceURI === node.namespaceURI);
  const first = (node, name) => named(node, name)[0];

  function readXml(bytes) {
    const doc = new DOMParser().parseFromString(new TextDecoder('utf-8', { fatal: true }).decode(bytes), 'application/xml');
    if (doc.querySelector('parsererror') || doc.doctype) throw Error('یکی از بخش‌های XML فایل خوانده نشد.');
    return doc.documentElement;
  }

  function links(files, path) {
    const at = path.lastIndexOf('/');
    const rels = files[path.slice(0, at + 1) + '_rels/' + path.slice(at + 1) + '.rels'];
    if (!rels) return [];
    return named(readXml(rels), 'Relationship').filter((item) => item.getAttribute('TargetMode') !== 'External').map((item) => ({
      type: item.getAttribute('Type').split('/').pop(),
      path: decodeURIComponent(new URL(item.getAttribute('Target'), 'https://xlsx.invalid/' + path).pathname.slice(1)),
    }));
  }

  function cellPosition(address) {
    const match = /^\$?([A-Z]+)\$?(\d+)$/.exec(address || '');
    if (!match) return null;
    return [Array.from(match[1]).reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0), Number(match[2])];
  }

  function tableHeaders(files, sheet) {
    return links(files, sheet).filter((link) => link.type === 'table').flatMap((link) => {
      const table = readXml(files[link.path]);
      const rows = Number(table.getAttribute('headerRowCount') ?? 1);
      const [start, end = start] = (table.getAttribute('ref') || '').split(':').map(cellPosition);
      return start && end && rows > 0 ? [{ start, end, rows }] : [];
    });
  }

  function convertWorkbook(bytes, transform) {
    let size = 0;
    const files = window.fflate.unzipSync(bytes, { filter: (entry) => {
      size += entry.originalSize;
      if (size > 192 * 1024 * 1024) throw Error('حجم بازشدهٔ فایل برای پردازش در مرورگر زیاد است.');
      return true;
    } });
    if (!files['xl/workbook.xml'] || !files['[Content_Types].xml']) throw Error('ساختار فایل XLSX خوانده نشد.');
    if (Object.keys(files).some((path) => path.startsWith('_xmlsignatures/'))) throw Error('این فایل امضای دیجیتال دارد و باید با نسخهٔ بدون امضا کار کنی.');
    const parts = links(files, 'xl/workbook.xml');
    const sheets = parts.filter((part) => part.type === 'worksheet');
    if (!sheets.length) throw Error('کاربرگ قابل پردازش پیدا نشد.');
    const sharedPath = parts.find((part) => part.type === 'sharedStrings')?.path;
    const shared = sharedPath ? readXml(files[sharedPath]) : null;
    const strings = shared ? named(shared, 'si') : [];
    const uses = new Map();
    const protectedIndexes = new Set();
    const dirty = new Map();
    let count = 0;
    let sharedDirty = false;
    let nextIndex = strings.length;

    function changeText(container) {
      if (!container) return false;
      const nodes = [...named(container, 't'), ...named(container, 'r').flatMap((run) => named(run, 't'))];
      let changed = false;
      for (const node of nodes) {
        const value = transform(node.textContent);
        if (value === node.textContent) continue;
        node.textContent = value;
        changed = true;
      }
      return changed;
    }

    for (const { path } of sheets) {
      const root = readXml(files[path]);
      const headers = tableHeaders(files, path);
      const sheetData = first(root, 'sheetData');
      if (!sheetData) continue;
      for (const row of named(sheetData, 'row')) for (const cell of named(row, 'c')) {
        const type = cell.getAttribute('t');
        if (type !== 's' && type !== 'inlineStr' && type !== 'str') continue;
        const position = cellPosition(cell.getAttribute('r'));
        const protectedCell = first(cell, 'f') || (position && headers.some(({ start, end, rows }) =>
          position[0] >= start[0] && position[0] <= end[0] && position[1] >= start[1] && position[1] < start[1] + rows));
        const value = first(cell, 'v');
        if (type === 's' && value) {
          const index = Number(value.textContent);
          if (protectedCell) protectedIndexes.add(index);
          else {
            if (!uses.has(index)) uses.set(index, []);
            uses.get(index).push({ path, root, value });
          }
        } else if (!protectedCell && type === 'inlineStr' && changeText(first(cell, 'is'))) {
          dirty.set(path, root);
          count++;
        } else if (!protectedCell && type === 'str' && value) {
          const text = transform(value.textContent);
          if (text !== value.textContent) { value.textContent = text; dirty.set(path, root); count++; }
        }
      }
    }

    for (const [index, cells] of uses) {
      const original = strings[index];
      if (!original) throw Error('ارجاع به یکی از سلول‌های متنی نامعتبر است.');
      const isProtected = protectedIndexes.has(index);
      const item = isProtected ? original.cloneNode(true) : original;
      if (!changeText(item)) continue;
      sharedDirty = true;
      count += cells.length;
      if (isProtected) {
        shared.insertBefore(item, first(shared, 'extLst') || null);
        const id = String(nextIndex++);
        for (const { path, root, value } of cells) { value.textContent = id; dirty.set(path, root); }
      }
    }
    if (!count) return { bytes, count };
    if (sharedDirty) {
      if (shared.hasAttribute('uniqueCount')) shared.setAttribute('uniqueCount', String(nextIndex));
      dirty.set(sharedPath, shared);
    }
    const serializer = new XMLSerializer();
    for (const [path, root] of dirty) files[path] = utf8.encode(serializer.serializeToString(root));
    // Keep all unmodified OOXML part contents byte-for-byte, including images and table definitions.
    return { bytes: window.fflate.zipSync(files, { level: 3 }), count };
  }

  function readFile(file, limit = maxFile) {
    if (!file) throw Error('فایل را انتخاب کن.');
    if (file.size > limit) throw Error('حجم فایل برای پردازش در مرورگر زیاد است.');
    return file.arrayBuffer().then((buffer) => new Uint8Array(buffer));
  }

  function outputName(name, suffix) {
    return name.replace(/(\.[^.]+)?$/, (ext) => suffix + ext);
  }

  function renderFile(root) {
    root.innerHTML = `<form class="surface clobox-file"><div class="field"><label class="label" for="ctFile">فایل اکسل یا متنی</label>
      <input id="ctFile" type="file" accept=".xlsx,.txt,.csv,.tsv" required></div><div class="field"><label class="label" for="ctMode">عملیات</label>
      <select id="ctMode">${Object.entries(encodings).map(([id, [name]]) => `<option value="${id}">${esc(name)}</option>`).join('')}</select></div>
      <p class="help">پردازش آفلاین. در XLSX فقط متن سلول‌ها ویرایش می‌شود. تصاویر، فرمول‌ها، اعداد محاسباتی و عنوان ستون‌های جدول حفظ می‌شوند. فایل متنی باید UTF-8 باشد.</p>
      <div class="row"><button class="btn btn-primary">تبدیل و دانلود فایل</button><span class="help" role="status"></span></div></form>`;
    const form = root.querySelector('form');
    const status = form.querySelector('[role=status]');
    const button = form.querySelector('button');
    form.onsubmit = async (event) => {
      event.preventDefault();
      const file = form.querySelector('#ctFile').files[0];
      const transform = encodings[form.querySelector('#ctMode').value][1];
      button.disabled = true;
      status.textContent = 'در حال پردازش…';
      try {
        const bytes = await readFile(file);
        const name = outputName(file.name, '-edited');
        if (/\.xlsx$/i.test(file.name)) {
          const result = convertWorkbook(bytes, transform);
          download(name, new Blob([result.bytes], { type: xlsxType }));
          status.textContent = `${result.count} سلول متنی تغییر کرد.`;
        } else if (/\.(txt|csv|tsv)$/i.test(file.name)) {
          const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
          download(name, transform(text));
          status.textContent = 'فایل متنی آماده شد.';
        } else throw Error('فرمت فایل باید XLSX، TXT، CSV یا TSV باشد.');
      } catch (error) { status.textContent = error.message; }
      finally { button.disabled = false; }
    };
  }

  function renderUrl(root) {
    root.innerHTML = `<div class="surface"><form class="field"><label class="label" for="cpUrl">لینک HTTP یا HTTPS</label>
      <input type="text" inputmode="url" dir="ltr" id="cpUrl" placeholder="https://example.com/?q=test" required>
      <div class="clobox-actions"><button class="btn btn-primary btn-sm">خواندن لینک</button><span class="help" role="status"></span></div></form>
      <div id="cpEditor" hidden><div class="clobox-param"><strong>نام پارامتر</strong><strong>مقدار</strong><span></span></div><div class="clobox-params"></div>
      <div class="clobox-actions"><button type="button" class="btn btn-soft btn-sm" id="cpAdd">+ پارامتر</button></div>
      <div class="field"><label class="label" for="cpOut">لینک نهایی</label><input type="text" dir="ltr" id="cpOut" readonly></div>
      <button type="button" class="btn btn-soft btn-sm" id="cpCopy">${icon('copy')} کپی لینک</button></div></div>`;
    const $ = (id) => root.querySelector('#cp' + id);
    const list = root.querySelector('.clobox-params');
    let url;
    function update() {
      const query = new URLSearchParams();
      for (const row of list.children) {
        const [key, value] = row.querySelectorAll('input');
        if (key.value || value.value) query.append(key.value, value.value);
      }
      url.search = query.toString();
      $('Out').value = url.href;
    }
    function add(key = '', value = '') {
      const row = document.createElement('div');
      row.className = 'clobox-param';
      row.innerHTML = `<input type="text" dir="auto" aria-label="نام پارامتر"><input type="text" dir="auto" aria-label="مقدار پارامتر"><button type="button" class="btn btn-ghost btn-sm" aria-label="حذف پارامتر">${icon('trash')}</button>`;
      const [keyInput, valueInput] = row.querySelectorAll('input');
      keyInput.value = key;
      valueInput.value = value;
      row.oninput = update;
      row.querySelector('button').onclick = () => { row.remove(); update(); };
      list.append(row);
      return keyInput;
    }
    root.querySelector('form').onsubmit = (event) => {
      event.preventDefault();
      const status = root.querySelector('[role=status]');
      try {
        url = new URL($('Url').value.trim());
        if (!['http:', 'https:'].includes(url.protocol)) throw Error();
        list.replaceChildren();
        for (const [key, value] of url.searchParams) add(key, value);
        $('Editor').hidden = false;
        $('Out').value = url.href;
        status.textContent = '';
      } catch {
        $('Editor').hidden = true;
        status.textContent = 'یک لینک کامل HTTP یا HTTPS وارد کن.';
      }
    };
    $('Add').onclick = () => add().focus();
    $('Copy').onclick = () => copy($('Out').value);
  }

  function renderTranslate(root) {
    root.innerHTML = `<form class="surface"><div class="clobox-actions"><label for="ctLanguages">زبان ترجمه</label><select id="ctLanguages">
      <option value="en|fa">انگلیسی به فارسی</option><option value="fa|en">فارسی به انگلیسی</option></select></div>
      <div class="grid-2"><div class="field"><label class="label" for="ctSource">متن ورودی</label><textarea id="ctSource" dir="auto" required></textarea></div>
      <div class="field"><label class="label" for="ctResult">ترجمه</label><textarea id="ctResult" dir="auto" readonly></textarea></div></div>
      <div class="clobox-actions"><button class="btn btn-primary">ترجمه</button><button type="button" class="btn btn-ghost" id="ctCopy">${icon('copy')} کپی ترجمه</button><span class="help" role="status"></span></div>
      <p class="help">برای متن کوتاه تا ۵۰۰ بایت. با زدن «ترجمه»، متن به سرویس آنلاین MyMemory ارسال می‌شود.</p></form>`;
    const $ = (id) => root.querySelector('#ct' + id);
    const form = root.querySelector('form');
    const status = root.querySelector('[role=status]');
    const button = form.querySelector('button');
    let request;
    $('Copy').onclick = () => copy($('Result').value);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const input = $('Source').value.trim();
      if (!input || utf8.encode(input).length > 500) { status.textContent = 'متن کوتاه‌تر از ۵۰۱ بایت وارد کن.'; return; }
      const controller = new AbortController();
      request = controller;
      button.disabled = true;
      $('Result').value = '';
      status.textContent = 'در حال ترجمه…';
      try {
        const query = new URLSearchParams({ q: input, langpair: $('Languages').value });
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
        const response = await fetch('https://api.mymemory.translated.net/get?' + query, { signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
        const data = await response.json();
        if (data.quotaFinished) throw Error('سهمیهٔ ترجمهٔ MyMemory تمام شده.');
        if (!response.ok || Number(data.responseStatus) !== 200 || typeof data.responseData?.translatedText !== 'string') throw Error();
        const decoder = document.createElement('textarea');
        decoder.innerHTML = data.responseData.translatedText.replace(/</g, '&lt;');
        $('Result').value = decoder.value;
        status.textContent = 'ترجمه آماده است.';
      } catch (error) { status.textContent = error.message && error.message.startsWith('سهمیه') ? error.message : 'پاسخ ترجمه نرسید. اتصال را بررسی کن و دوباره امتحان کن.'; }
      finally { button.disabled = false; }
    };
    return () => request?.abort();
  }

  function repairSubtitle(bytes, encoding) {
    if (encoding === 'auto') {
      if (bytes[0] === 255 && bytes[1] === 254) encoding = 'utf-16le';
      else if (bytes[0] === 254 && bytes[1] === 255) encoding = 'utf-16be';
      else {
        try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch { encoding = 'windows-1256'; }
      }
    }
    if (encoding === 'mojibake') {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const windows = new TextDecoder('windows-1252');
      const reverse = new Map(Array.from({ length: 256 }, (_, code) => [windows.decode(Uint8Array.of(code)), code]));
      return text.replace(/[\x80-\xff\u0152-\u017e\u0192\u02c6\u02dc\u2013-\u203a\u20ac\u2122]+/g, (run) => {
        const data = Array.from(run, (char) => reverse.get(char));
        if (data.includes(undefined)) return run;
        try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(data)); }
        catch { return run; }
      });
    }
    return new TextDecoder(encoding, { fatal: true }).decode(bytes);
  }

  function renderSubtitle(root) {
    root.innerHTML = `<form class="surface clobox-file"><div class="field"><label for="csFile" class="label">فایل زیرنویس</label>
      <input id="csFile" type="file" accept=".srt,.ass,.ssa,.vtt,.sub" required></div><div class="field"><label class="label" for="csEncoding">کدگذاری ورودی</label>
      <select id="csEncoding"><option value="auto">تشخیص خودکار</option><option value="windows-1256">Windows-1256</option><option value="utf-8">UTF-8</option>
      <option value="utf-16le">UTF-16 LE</option><option value="utf-16be">UTF-16 BE</option><option value="mojibake">اصلاح متن به‌هم‌ریخته مثل Ø³Ù„Ø§Ù…</option></select></div>
      <div class="row"><button class="btn btn-primary">پیش‌نمایش</button><button type="button" class="btn btn-soft" id="csDownload" disabled>دانلود UTF-8</button></div>
      <div class="field"><label class="label" for="csPreview">پیش‌نمایش زیرنویس</label><textarea id="csPreview" dir="auto" readonly></textarea></div><span class="help" role="status"></span></form>`;
    const $ = (id) => root.querySelector('#cs' + id);
    const status = root.querySelector('[role=status]');
    let result;
    function reset() { result = null; $('Download').disabled = true; $('Preview').value = ''; status.textContent = ''; }
    $('File').onchange = $('Encoding').onchange = reset;
    root.querySelector('form').onsubmit = async (event) => {
      event.preventDefault();
      reset();
      const file = $('File').files[0];
      const encoding = $('Encoding').value;
      try {
        const text = repairSubtitle(await readFile(file, 8 * 1024 * 1024), encoding);
        if (file !== $('File').files[0] || encoding !== $('Encoding').value) return;
        if (text.includes('\0')) throw Error('فایل ورودی زیرنویس متنی نیست یا کدگذاری آن اشتباه انتخاب شده.');
        result = { name: outputName(file.name, '-utf8'), text };
        $('Preview').value = text.slice(0, 4500);
        $('Download').disabled = false;
        status.textContent = 'پیش‌نمایش آماده است. زمان‌بندی و ساختار زیرنویس حفظ شده.';
      } catch (error) { status.textContent = error.message; }
    };
    $('Download').onclick = () => { if (result) download(result.name, result.text); };
  }

  const sameBytes = (bytes, prefix, at = 0) => prefix.every((byte, index) => bytes[at + index] === byte);
  function imageType(bytes) {
    if (sameBytes(bytes, [137, 80, 78, 71, 13, 10, 26, 10])) return ['png', 'image/png'];
    if (sameBytes(bytes, [255, 216, 255])) return ['jpg', 'image/jpeg'];
    throw Error('عکس باید PNG یا JPEG باشد.');
  }
  function audioType(bytes, file) {
    const ascii = (start, length) => String.fromCharCode(...bytes.slice(start, start + length));
    const name = file.name.toLowerCase();
    const audioMime = file.type.startsWith('audio/');
    const mp3 = /\.mp3$/.test(name) || /^audio\/(?:mpeg|mp3)$/i.test(file.type);
    if (sameBytes(bytes, [82, 73, 70, 70]) && ascii(8, 4) === 'WAVE') return ['wav', 'audio/wav'];
    if (sameBytes(bytes, [102, 76, 97, 67])) return ['flac', 'audio/flac'];
    if (sameBytes(bytes, [79, 103, 103, 83]) && (audioMime || /\.(ogg|oga|opus)$/.test(name))) {
      return [/\.opus$/.test(name) ? 'opus' : 'ogg', 'audio/ogg'];
    }
    if (sameBytes(bytes, [26, 69, 223, 163]) && (audioMime || /\.webm$/.test(name))) return ['webm', 'audio/webm'];
    if (sameBytes(bytes, [70, 79, 82, 77]) && ['AIFF', 'AIFC'].includes(ascii(8, 4))) return ['aiff', 'audio/aiff'];
    if (sameBytes(bytes, [35, 33, 65, 77, 82, 10])) return ['amr', 'audio/amr'];
    if (sameBytes(bytes, [48, 26, 178, 117, 56, 67, 131, 42])) return ['wma', 'audio/x-ms-wma'];
    if (sameBytes(bytes, [49, 68, 51])) return ['mp3', 'audio/mpeg'];
    if (bytes.length >= 12 && ascii(4, 4) === 'ftyp' && (audioMime || /\.(m4a|mp4)$/.test(name) || /M4[AB]/.test(ascii(8, 4)))) {
      return ['m4a', 'audio/mp4'];
    }
    if ((bytes[0] & 0xff) === 0xff && (bytes[1] & 0xf6) === 0xf0) return ['aac', 'audio/aac'];
    if ((bytes[0] & 0xff) === 0xff && (bytes[1] & 0xe0) === 0xe0) return ['mp3', 'audio/mpeg'];
    if (mp3) return ['mp3', 'audio/mpeg'];
    throw Error('فایل موسیقی باید WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR یا WMA باشد.');
  }
  const partMagic = utf8.encode('CLOBOX-PART-1');
  const partAccept = '.png,.jpg,.jpeg,.wav,.mp3,.m4a,.ogg,.oga,.opus,.flac,.webm,.aac,.aiff,.amr,.wma';
  const restoreAccept = `${partAccept},.zip,.rar`;
  const partNamePattern = /\.(?:png|jpe?g|wav|mp3|m4a|ogg|oga|opus|flac|webm|aac|aiff|amr|wma)$/i;
  const maxArchiveFile = 256 * 1024 * 1024;
  const maxArchiveExtracted = 512 * 1024 * 1024;
  const encryptionChunkSize = 1024 * 1024;
  const maxEncryptedFile = 512 * 1024 * 1024;
  const encryptionIterations = 310000;
  const passwordWrapLabel = utf8.encode('CLOBOX-PASSWORD-KEY-1');
  const recoveryWrapLabel = utf8.encode('CLOBOX-RECOVERY-KEY-1');
  const encryptionLabel = utf8.encode('CLOBOX-ENCRYPTED-PART-1');

  function cryptoApi() {
    if (!window.crypto?.subtle) throw Error(ui('رمزنگاری در این مرورگر در دسترس نیست. از یک مرورگر جدید روی HTTPS یا localhost استفاده کن.'));
    return window.crypto.subtle;
  }

  function randomBytes(length) {
    return window.crypto.getRandomValues(new Uint8Array(length));
  }

  function bytesToBase64(bytes) {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64ToBytes(value) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) throw new Error('invalid base64');
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  }

  function validEncryption(value) {
    if (!value || value.v !== 1 || value.kdf !== 'PBKDF2-SHA256' || value.iterations !== encryptionIterations) return false;
    try {
      return [value.salt, value.pwNonce, value.pwKey, value.recNonce, value.recKey].every((item, index) => {
        const bytes = base64ToBytes(item);
        return bytes.length === [16, 12, 48, 12, 48][index];
      });
    } catch { return false; }
  }

  async function derivePasswordKey(password, salt) {
    const subtle = cryptoApi();
    const material = await subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', salt, iterations: encryptionIterations, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }

  async function encryptionHash(descriptor) {
    const digest = await cryptoApi().digest('SHA-256', utf8.encode(JSON.stringify(descriptor)));
    return bytesToBase64(new Uint8Array(digest));
  }

  async function createEncryption(password) {
    const subtle = cryptoApi();
    const dataKeyBytes = randomBytes(32);
    const dataKey = await subtle.importKey('raw', dataKeyBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const recoveryBytes = randomBytes(32);
    const recoveryKey = await subtle.importKey('raw', recoveryBytes, 'AES-GCM', false, ['encrypt']);
    const salt = randomBytes(16);
    const passwordNonce = randomBytes(12);
    const recoveryNonce = randomBytes(12);
    const passwordKey = await derivePasswordKey(password, salt);
    const [wrappedPassword, wrappedRecovery] = await Promise.all([
      subtle.encrypt({ name: 'AES-GCM', iv: passwordNonce, additionalData: passwordWrapLabel }, passwordKey, dataKeyBytes),
      subtle.encrypt({ name: 'AES-GCM', iv: recoveryNonce, additionalData: recoveryWrapLabel }, recoveryKey, dataKeyBytes),
    ]);
    const descriptor = {
      v: 1, kdf: 'PBKDF2-SHA256', iterations: encryptionIterations,
      salt: bytesToBase64(salt), pwNonce: bytesToBase64(passwordNonce), pwKey: bytesToBase64(new Uint8Array(wrappedPassword)),
      recNonce: bytesToBase64(recoveryNonce), recKey: bytesToBase64(new Uint8Array(wrappedRecovery)),
    };
    return { dataKey, recoveryKey: bytesToBase64(recoveryBytes), descriptor, encHash: await encryptionHash(descriptor) };
  }

  async function unwrapEncryptionKey(descriptor, secret) {
    const subtle = cryptoApi();
    const value = String(secret || '');
    if (!value) throw Error(ui('رمز یا کلید بازیابی را وارد کن.'));
    const recoveryValue = value.trim();
    if (/^[A-Za-z0-9_-]{43}$/.test(recoveryValue)) {
      try {
        const bytes = base64ToBytes(recoveryValue);
        if (bytes.length !== 32) throw new Error('invalid recovery key');
        const key = await subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
        const unwrapped = await subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(descriptor.recNonce), additionalData: recoveryWrapLabel }, key, base64ToBytes(descriptor.recKey));
        return subtle.importKey('raw', unwrapped, 'AES-GCM', false, ['decrypt']);
      } catch { /* Try the same value as a password. */ }
    }
    try {
      const key = await derivePasswordKey(value, base64ToBytes(descriptor.salt));
      const unwrapped = await subtle.decrypt({ name: 'AES-GCM', iv: base64ToBytes(descriptor.pwNonce), additionalData: passwordWrapLabel }, key, base64ToBytes(descriptor.pwKey));
      return subtle.importKey('raw', unwrapped, 'AES-GCM', false, ['decrypt']);
    } catch { throw Error(ui('رمز یا کلید بازیابی نادرست است.')); }
  }

  function encryptionAad(part, sequence) {
    const metadata = utf8.encode(JSON.stringify([part.id, part.total, part.index, part.size, part.name, part.chunks, part.payloadSize, part.encHash]));
    const counter = new Uint8Array(4);
    new DataView(counter.buffer).setUint32(0, sequence);
    const aad = new Uint8Array(encryptionLabel.length + metadata.length + counter.length);
    aad.set(encryptionLabel);
    aad.set(metadata, encryptionLabel.length);
    aad.set(counter, encryptionLabel.length + metadata.length);
    return aad;
  }

  async function encryptPart(blob, key, manifest, index, encHash) {
    const subtle = cryptoApi();
    const chunks = Math.ceil(blob.size / encryptionChunkSize);
    const payloadSize = blob.size + chunks * 28;
    const part = { ...manifest, index, chunks, payloadSize, encHash };
    const records = [];
    for (let sequence = 0; sequence < chunks; sequence++) {
      const start = sequence * encryptionChunkSize;
      const plain = new Uint8Array(await blob.slice(start, start + encryptionChunkSize).arrayBuffer());
      const nonce = randomBytes(12);
      const cipher = await subtle.encrypt({ name: 'AES-GCM', iv: nonce, additionalData: encryptionAad(part, sequence) }, key, plain);
      records.push(new Blob([nonce, cipher]));
    }
    return { records, chunks, payloadSize };
  }

  async function decryptPart(blob, part, key) {
    const subtle = cryptoApi();
    const plainSize = partRange(part.size, part.total, part.index)[1] - partRange(part.size, part.total, part.index)[0];
    const expectedSize = plainSize + part.chunks * 28;
    if (blob.size !== expectedSize || part.payloadSize !== expectedSize) throw Error(ui('دادهٔ رمزگذاری‌شده آسیب دیده است.'));
    const output = [];
    let offset = 0;
    for (let sequence = 0; sequence < part.chunks; sequence++) {
      const length = Math.min(encryptionChunkSize, plainSize - sequence * encryptionChunkSize);
      const recordSize = 12 + length + 16;
      const nonce = await readFile(blob.slice(offset, offset + 12));
      const cipher = await readFile(blob.slice(offset + 12, offset + recordSize));
      let plain;
      try {
        plain = await subtle.decrypt({ name: 'AES-GCM', iv: nonce, additionalData: encryptionAad(part, sequence) }, key, cipher);
      } catch { throw Error(ui('دادهٔ رمزگذاری‌شده آسیب دیده است.')); }
      if (plain.byteLength !== length) throw Error(ui('دادهٔ رمزگذاری‌شده آسیب دیده است.'));
      output.push(new Blob([plain]));
      offset += recordSize;
    }
    return output;
  }

  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  async function crc32(blob, chunks) {
    let value = 0xffffffff;
    const chunkSize = 1024 * 1024;
    for (const source of Array.isArray(blob) ? blob : [blob]) {
      for (let start = 0; start < source.size; start += chunkSize) {
        const bytes = new Uint8Array(await source.slice(start, start + chunkSize).arrayBuffer());
        for (let i = 0; i < bytes.length; i++) value = (value >>> 8) ^ crcTable[(value ^ bytes[i]) & 255];
        if (chunks) chunks.push(source.slice(start, start + chunkSize));
      }
    }
    return (value ^ 0xffffffff) >>> 0;
  }

  function partRange(size, total, index) {
    return [Math.floor(size * index / total), Math.floor(size * (index + 1) / total)];
  }

  function partFooter(manifest) {
    const json = utf8.encode(JSON.stringify(manifest));
    const length = new Uint8Array(4);
    new DataView(length.buffer).setUint32(0, json.length);
    return new Blob([json, length, partMagic]);
  }

  async function detectPartType(file) {
    const bytes = await readFile(file.slice(0, 12));
    try { return imageType(bytes); } catch {}
    try { return audioType(bytes, file); } catch {
      throw Error(ui('فایل باید عکس PNG یا JPEG، یا موسیقی WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR یا WMA باشد.'));
    }
  }

  async function restoreArchiveType(file) {
    const bytes = await readFile(file.slice(0, 8));
    if ([[80, 75, 3, 4], [80, 75, 5, 6]].some((signature) => sameBytes(bytes, signature))) return 'zip';
    if (sameBytes(bytes, [82, 97, 114, 33, 26, 7]) && (bytes[6] === 0 || (bytes[6] === 1 && bytes[7] === 0))) {
      if (file.size < 20) throw archiveIssue('فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.');
      return 'rar';
    }
    if (/\.(?:zip|rar)$/i.test(file.name)) throw archiveIssue('فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.');
    return null;
  }

  function archiveIssue(message, timeout = false) {
    const error = Error(ui(message));
    error.cloboxArchive = true;
    error.cloboxTimeout = timeout;
    return error;
  }

  function archiveDeadline(promise, timeout = 45000) {
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => reject(archiveIssue('زمان باز کردن آرشیو به پایان رسید. آرشیو کوچک‌تری یا با فرمت رایج‌تری را امتحان کن.', true)), timeout);
    });
    return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
  }

  async function readArchiveParts(file, budget, isCurrent) {
    if (!Number.isSafeInteger(file.size) || file.size > maxArchiveFile) throw archiveIssue('حجم فایل آرشیو باید حداکثر ۲۵۶ مگابایت باشد.');
    const ArchiveApi = window.CloBoxArchive;
    if (!ArchiveApi) throw archiveIssue('باز کردن آرشیو در این نسخهٔ مرورگر در دسترس نیست.');
    let opened = null;
    try {
      opened = await archiveDeadline(ArchiveApi.open(file));
      if (!isCurrent()) return null;
      const archiveEncrypted = await archiveDeadline(opened.hasEncryptedData());
      if (!isCurrent()) return null;
      if (archiveEncrypted) {
        throw archiveIssue('این آرشیو خودش رمز دارد. نسخهٔ بدون رمز آرشیو را انتخاب کن؛ رمز فایل‌های CloBox را در فیلد بازیابی وارد کن.');
      }
      if (!isCurrent()) return null;
      const entries = await archiveDeadline(opened.getFilesArray());
      if (!isCurrent()) return null;
      if (!entries.length && archiveEncrypted === null) {
        throw archiveIssue('این آرشیو خودش رمز دارد یا قابل خواندن نیست. نسخهٔ بدون رمز و سالم آرشیو را انتخاب کن.');
      }
      const candidates = entries.filter((entry) => partNamePattern.test(entry.file?.name || ''));
      if (!candidates.length) throw archiveIssue('در این آرشیو هیچ عکس یا موسیقی خروجی پیدا نشد.');
      if (budget.count + candidates.length > 65535) throw archiveIssue('تعداد فایل‌های داخل آرشیو بیش از حد است.');
      let expandedSize = 0;
      for (const entry of candidates) {
        if (!Number.isSafeInteger(entry.file.size) || entry.file.size < 0) throw archiveIssue('فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.');
        expandedSize += entry.file.size;
        if (!Number.isSafeInteger(expandedSize) || expandedSize > maxArchiveExtracted - budget.size) {
          throw archiveIssue('حجم بازشدهٔ آرشیوها باید حداکثر ۵۱۲ مگابایت باشد.');
        }
      }
      budget.count += candidates.length;
      budget.size += expandedSize;
      const extracted = await archiveDeadline(opened.extractSelected(candidates.map((entry) => entry.path)), 120000);
      if (!isCurrent()) return null;
      const expected = new Map(candidates.map((entry) => [entry.path, entry.file.size]));
      let actualSize = 0;
      for (const entry of extracted) {
        if (!entry?.file || !expected.has(entry.path) || entry.file.size !== expected.get(entry.path)) {
          throw archiveIssue('فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.');
        }
        actualSize += entry.file.size;
        if (!Number.isSafeInteger(actualSize) || actualSize > expandedSize) throw archiveIssue('فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.');
      }
      if (extracted.length !== candidates.length) throw archiveIssue('فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.');
      return extracted.map((entry) => entry.file);
    } catch (error) {
      if (error?.cloboxArchive) {
        if (error.cloboxTimeout) window.CloBoxArchiveCancel?.();
        throw error;
      }
      if (/passphrase|password|encrypted/i.test(String(error?.message || error))) {
        throw archiveIssue('این آرشیو خودش رمز دارد. نسخهٔ بدون رمز آرشیو را انتخاب کن؛ رمز فایل‌های CloBox را در فیلد بازیابی وارد کن.');
      }
      if (/entry limit/i.test(String(error?.message || error))) throw archiveIssue('تعداد فایل‌های داخل آرشیو بیش از حد است.');
      throw archiveIssue('فایل ZIP یا RAR خوانده نشد؛ آرشیو ممکن است آسیب دیده یا فرمتش پشتیبانی نشده باشد.');
    } finally {
      if (opened) await archiveDeadline(opened.close(), 5000).catch(() => window.CloBoxArchiveCancel?.());
    }
  }

  async function readPart(file) {
    await detectPartType(file);
    const footerSize = 4 + partMagic.length;
    const end = file.size - footerSize;
    if (end < 8) throw Error(ui('یکی از فایل‌ها تکهٔ CloBox ندارد.'));
    const footer = await readFile(file.slice(end));
    if (!sameBytes(footer, partMagic, 4)) throw Error(ui('یکی از فایل‌ها تکهٔ CloBox ندارد.'));
    const length = new DataView(footer.buffer).getUint32(0);
    if (!length || length > 4096 || end - length < 8) throw Error(ui('مشخصات یکی از تکه‌ها آسیب دیده است.'));
    let part;
    try {
      const json = await readFile(file.slice(end - length, end));
      part = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(json));
    } catch { throw Error(ui('مشخصات یکی از تکه‌ها آسیب دیده است.')); }
    if (!part || !/^[a-f0-9]{32}$/.test(part.id) || typeof part.name !== 'string' || !part.name || part.name.length > 255 ||
        !Number.isSafeInteger(part.total) || part.total < 1 || part.total > 65535 ||
        !Number.isSafeInteger(part.size) || part.size < part.total || part.size > 0xffffffff ||
        !Number.isSafeInteger(part.index) || part.index < 0 || part.index >= part.total ||
        !Number.isSafeInteger(part.crc) || part.crc < 0 || part.crc > 0xffffffff) {
      throw Error(ui('مشخصات یکی از تکه‌ها آسیب دیده است.'));
    }
    const [start, stop] = partRange(part.size, part.total, part.index);
    const plainLength = stop - start;
    const encrypted = part.enc !== undefined;
    let payloadLength = plainLength;
    if (encrypted) {
      const chunks = Math.ceil(plainLength / encryptionChunkSize);
      const payloadSize = plainLength + chunks * 28;
      if (!validEncryption(part.enc) || typeof part.encHash !== 'string' || part.encHash !== await encryptionHash(part.enc) ||
          part.chunks !== chunks || part.payloadSize !== payloadSize) {
        throw Error(ui('مشخصات یکی از تکه‌ها آسیب دیده است.'));
      }
      payloadLength = payloadSize;
    }
    const payloadEnd = end - length;
    const payloadStart = payloadEnd - payloadLength;
    if (payloadStart < 8) throw Error(ui('یکی از تکه‌ها ناقص است.'));
    return { ...part, blob: file.slice(payloadStart, payloadEnd) };
  }

  // Store entries as Blob slices so carrier files and output do not need one giant array buffer.
  async function storedZip(entries) {
    const body = [];
    const central = [];
    let offset = 0;
    let directorySize = 0;
    for (const { name, blob } of entries) {
      const label = utf8.encode(name);
      const local = new DataView(new ArrayBuffer(30));
      const entry = new DataView(new ArrayBuffer(46));
      const next = offset + 30 + label.length + blob.size;
      directorySize += 46 + label.length;
      if (next + directorySize + 22 > 0xffffffff) throw Error(ui('حجم فایل‌ها و خروجی‌ها برای یک ZIP معمولی بیش از حد است.'));
      const crc = await crc32(blob);
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true);
      local.setUint16(12, 33, true);
      local.setUint32(14, crc, true);
      local.setUint32(18, blob.size, true);
      local.setUint32(22, blob.size, true);
      local.setUint16(26, label.length, true);
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      entry.setUint16(6, 20, true);
      entry.setUint16(8, 0x0800, true);
      entry.setUint16(14, 33, true);
      entry.setUint32(16, crc, true);
      entry.setUint32(20, blob.size, true);
      entry.setUint32(24, blob.size, true);
      entry.setUint16(28, label.length, true);
      entry.setUint32(42, offset, true);
      body.push(local.buffer, label, blob);
      central.push(entry.buffer, label);
      offset = next;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, offset, true);
    return new Blob([...body, ...central, end.buffer], { type: 'application/zip' });
  }

  function renderParts(root) {
    const picker = (id, label) => `<div class="field"><span class="label" id="mp${id}Label">${label}</span>
      <input id="mp${id}" type="file" accept="${id === 'Parts' ? restoreAccept : partAccept}" multiple hidden>
      <div class="row" role="group" aria-labelledby="mp${id}Label"><button type="button" class="btn btn-soft" id="mp${id}Add">${icon('upload')} افزودن فایل‌ها</button>
        <span class="badge" aria-live="polite"><span id="mp${id}Count">0</span> <span>فایل انتخاب‌شده</span></span>
        <button type="button" class="btn btn-ghost btn-sm" id="mp${id}Clear" hidden>پاک کردن فهرست</button></div>
      <span class="help">فایل‌ها را یکجا یا در چند نوبت اضافه کن.</span>
      <details id="mp${id}Details" hidden><summary>فایل‌های اضافه‌شده</summary><ol class="clobox-steps" id="mp${id}List"></ol></details></div>`;
    root.innerHTML = `<div class="surface clobox-file">
      <div class="seg wide" id="mpTabs"><button type="button" class="active" aria-pressed="true" aria-controls="mpSplitForm">تقسیم فایل</button>
      <button type="button" aria-pressed="false" aria-controls="mpJoinForm">بازسازی فایل</button></div>
      <form id="mpSplitForm" class="clobox-file"><div class="field"><label class="label" for="mpFile">فایل اصلی</label><input id="mpFile" type="file" required></div>
        <label class="check"><input id="mpEncrypt" type="checkbox"><span>رمزگذاری فایل</span></label>
        <div id="mpPasswordFields" hidden>
          <div class="field"><label class="label" for="mpPassword">رمز</label><input id="mpPassword" type="password" minlength="8" autocomplete="new-password" dir="ltr"></div>
          <div class="field"><label class="label" for="mpPasswordConfirm">تکرار رمز</label><input id="mpPasswordConfirm" type="password" minlength="8" autocomplete="new-password" dir="ltr"></div>
          <p class="help" id="mpPasswordHelp">رمز باید حداقل ۸ نویسه باشد. یک کلید بازیابی هم دریافت می‌کنی؛ اگر رمز را فراموش کردی، با همان کلید می‌توانی فایل را برگردانی.</p>
        </div>
        ${picker('Covers', 'عکس‌ها یا موسیقی‌های نگهدارنده')}
        <p class="help" id="mpSplitHelp">عکس‌ها یا موسیقی‌ها را با هم انتخاب کن. برای هر فایل ورودی یک خروجی با همان فرمت ساخته می‌شود. فرمت‌های رایج شامل PNG، JPEG، WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR و WMA هستند.</p>
        <div class="row"><button class="btn btn-primary" id="mpSplit">ساخت فایل‌های خروجی</button><span class="help" id="mpSplitStatus" role="status"></span></div>
        <div class="clobox-file" id="mpResults" hidden>
          <div class="clobox-recovery" id="mpRecovery" hidden>
            <strong>کلید بازیابی</strong>
            <p class="help">این کلید را جدا از فایل‌های خروجی و در جای امنی نگه دار. فقط رمز اصلی یا این کلید می‌تواند فایل را باز کند؛ اگر هر دو را از دست بدهی، بازیابی ممکن نیست.</p>
            <div class="row"><input id="mpRecoveryKey" type="text" readonly dir="ltr" aria-label="کلید بازیابی"><button type="button" class="btn btn-soft btn-sm" id="mpRecoveryCopy">${icon('copy')} کپی کلید</button><button type="button" class="btn btn-ghost btn-sm" id="mpRecoveryDownload">${icon('download')} دریافت کلید</button></div>
          </div>
          <div class="row"><strong id="mpResultTitle">فایل‌های آمادهٔ دانلود</strong><button type="button" class="btn btn-soft btn-sm" id="mpZip">${icon('download')} دانلود همه در یک ZIP</button></div>
          <ol class="clobox-steps" id="mpResultList"></ol>
        </div>
      </form>
      <form id="mpJoinForm" class="clobox-file" hidden>${picker('Parts', 'همهٔ عکس‌ها، موسیقی‌ها یا آرشیوهای خروجی')}
        <div class="field"><label class="label" for="mpJoinSecret">رمز یا کلید بازیابی</label><input id="mpJoinSecret" type="password" autocomplete="current-password" dir="ltr"></div>
        <p class="help" id="mpJoinSecretHelp">اگر فایل‌های خروجی رمزگذاری شده باشند، رمز یا کلید بازیابی را وارد کن. برای خروجی‌های بدون رمز این فیلد را خالی بگذار.</p>
        <p class="help" id="mpJoinHelp">عکس‌ها یا موسیقی‌های خروجی را مستقیم یا در یک فایل ZIP یا RAR انتخاب کن تا یک فایل اصلی برگردد. ترتیب فایل‌ها مهم نیست. اگر خود آرشیو رمز دارد، نسخهٔ بدون رمز آن را انتخاب کن.</p>
        <div class="row"><button class="btn btn-primary" id="mpJoin">بازسازی و دانلود فایل اصلی</button><span class="help" id="mpJoinStatus" role="status"></span></div>
      </form>
      <p class="help" id="mpWarning">فایل‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. بعضی پخش‌کننده‌های موسیقی ممکن است به دادهٔ اضافه حساس باشند؛ نسخهٔ اصلی موسیقی را نگه دار. اگر رمزگذاری را فعال کنی، برای بازیابی به رمز یا کلید بازیابی نیاز داری.</p>
    </div>`;
    const $ = (id) => root.querySelector('#mp' + id);
    let ready = [];
    let recoveryKey = '';
    let splitRevision = 0;
    let joinRevision = 0;

    function clearResults() {
      splitRevision++;
      ready = [];
      recoveryKey = '';
      $('Results').hidden = true;
      $('Recovery').hidden = true;
      $('RecoveryKey').value = '';
      $('ResultList').replaceChildren();
      $('SplitStatus').textContent = '';
    }

    function renderResults() {
      $('Results').hidden = !ready.length;
      $('Recovery').hidden = !recoveryKey;
      $('RecoveryKey').value = recoveryKey;
      $('Zip').hidden = ready.length < 2;
      $('ResultList').replaceChildren();
      for (const { name, bytes, blob } of ready) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        const info = document.createElement('bdi');
        button.type = 'button';
        button.className = 'btn btn-ghost btn-sm';
        button.innerHTML = icon('download') + ' ' + ui('دانلود خروجی');
        button.onclick = () => download(name, blob);
        info.textContent = `${name} · ${bytes.toLocaleString('en-US')} B`;
        item.append(info, button);
        $('ResultList').append(item);
      }
    }

    function refreshCarrier() {
      $('Covers').accept = partAccept;
      $('Parts').accept = restoreAccept;
      $('CoversLabel').textContent = ui('عکس‌ها یا موسیقی‌های نگهدارنده');
      $('PartsLabel').textContent = ui('همهٔ عکس‌ها، موسیقی‌ها یا آرشیوهای خروجی');
      $('SplitHelp').textContent = ui('عکس‌ها یا موسیقی‌ها را با هم انتخاب کن. برای هر فایل ورودی یک خروجی با همان فرمت ساخته می‌شود. فرمت‌های رایج شامل PNG، JPEG، WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR و WMA هستند.');
      $('JoinHelp').textContent = ui('عکس‌ها یا موسیقی‌های خروجی را مستقیم یا در یک فایل ZIP یا RAR انتخاب کن تا یک فایل اصلی برگردد. ترتیب فایل‌ها مهم نیست. اگر خود آرشیو رمز دارد، نسخهٔ بدون رمز آن را انتخاب کن.');
      $('Warning').textContent = ui('فایل‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. بعضی پخش‌کننده‌های موسیقی ممکن است به دادهٔ اضافه حساس باشند؛ نسخهٔ اصلی موسیقی را نگه دار. اگر رمزگذاری را فعال کنی، برای بازیابی به رمز یا کلید بازیابی نیاز داری.');
      renderResults();
    }

    $('File').onchange = clearResults;
    $('Encrypt').onchange = () => {
      $('PasswordFields').hidden = !$('Encrypt').checked;
      if (!$('Encrypt').checked) {
        $('Password').value = '';
        $('PasswordConfirm').value = '';
      }
      clearResults();
    };
    $('Password').oninput = clearResults;
    $('PasswordConfirm').oninput = clearResults;
    $('JoinSecret').oninput = () => { joinRevision++; };
    $('RecoveryCopy').onclick = () => { if (recoveryKey) copy(recoveryKey); };
    $('RecoveryDownload').onclick = () => {
      if (!recoveryKey) return;
      download('clobox-recovery-key.txt', `${ui('کلید بازیابی CloBox')}\n\n${recoveryKey}\n\n${ui('این کلید را جدا از فایل‌های خروجی و در جای امنی نگه دار.')}\n`);
    };

    function collectFiles(id) {
      const files = [];
      const input = $(id);
      const list = $(id + 'List');
      function renderList(reset = true) {
        if (id === 'Parts') joinRevision++;
        if (reset && id === 'Parts') $('JoinStatus').textContent = '';
        if (reset && id === 'Covers') clearResults();
        $(id + 'Count').textContent = files.length;
        $(id + 'Clear').hidden = $(id + 'Details').hidden = !files.length;
        list.replaceChildren();
        for (const [index, file] of files.entries()) {
          const entry = document.createElement('li');
          const name = document.createElement('bdi');
          name.setAttribute('data-user-content', '');
          name.textContent = file.name;
          const remove = document.createElement('button');
          remove.type = 'button';
          remove.className = 'btn btn-ghost btn-sm';
          remove.setAttribute('aria-label', ui('برداشتن فایل از فهرست'));
          remove.innerHTML = icon('trash');
          remove.onclick = () => { files.splice(index, 1); renderList(); };
          entry.append(name, remove);
          list.append(entry);
        }
      }
      $(id + 'Add').onclick = () => input.click();
      $(id + 'Clear').onclick = () => { files.length = 0; renderList(); };
      input.onchange = () => {
        for (const file of input.files) files.push(file);
        input.value = '';
        renderList();
      };
      return { files, render: () => renderList(false) };
    }

    const coverSelection = collectFiles('Covers');
    const partSelection = collectFiles('Parts');

    const buttons = [...$('Tabs').querySelectorAll('button')];
    buttons.forEach((tab) => tab.onclick = () => {
      joinRevision++;
      for (const button of buttons) {
        const active = button === tab;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
        root.querySelector('#' + button.getAttribute('aria-controls')).hidden = !active;
      }
    });
    function makeFormHandler(action, run) {
      const form = $(action + 'Form');
      const button = $(action);
      const status = $(action + 'Status');
      form.onsubmit = async (event) => {
        event.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        status.textContent = ui('در حال پردازش…');
        try { await run(status); }
        catch (error) {
          status.textContent = error.name === 'NotReadableError' || error.name === 'NotFoundError'
            ? ui('فایل انتخاب‌شده خوانده نشد. یک کپی محلی از فایل را دوباره انتخاب کن و تلاش کن.')
            : ui(error.message);
        }
        finally { button.disabled = false; }
      };
    }

    makeFormHandler('Split', async (status) => {
      const input = $('File').files[0];
      const files = [...coverSelection.files];
      const total = files.length;
      if (!input || !total) throw Error(ui('یک فایل اصلی و دست‌کم یک فایل نگهدارنده انتخاب کن.'));
      if (total > 65535 || input.size > 0xffffffff || input.size < total) throw Error(ui('اندازهٔ فایل برای این تعداد فایل نگهدارنده مناسب نیست.'));
      if ($('Encrypt').checked && input.size > maxEncryptedFile) throw Error(ui('برای رمزگذاری، اندازهٔ فایل باید حداکثر ۵۱۲ مگابایت باشد.'));
      clearResults();
      const revision = splitRevision;
      let encryption = null;
      if ($('Encrypt').checked) {
        const password = $('Password').value;
        if (password.length < 8) throw Error(ui('رمز باید حداقل ۸ نویسه باشد.'));
        if (password !== $('PasswordConfirm').value) throw Error(ui('رمز و تکرار آن یکسان نیستند.'));
        status.textContent = ui('در حال آماده‌سازی رمزنگاری…');
        encryption = await createEncryption(password);
        if (splitRevision !== revision) return;
      }
      status.textContent = ui('در حال ساخت خروجی‌ها…');
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const manifest = { id, name: input.name, size: input.size, total };
      const entries = [];
      for (const [index, file] of files.entries()) {
        if (splitRevision !== revision) return;
        const [extension, mime] = await detectPartType(file);
        const [start, end] = partRange(input.size, total, index);
        const data = input.slice(start, end);
        let payloadParts = [data];
        let payloadSize = data.size;
        let encryptionMeta = {};
        if (encryption) {
          const encrypted = await encryptPart(data, encryption.dataKey, manifest, index, encryption.encHash);
          if (splitRevision !== revision) return;
          payloadParts = encrypted.records;
          payloadSize = encrypted.payloadSize;
          encryptionMeta = { enc: encryption.descriptor, encHash: encryption.encHash, chunks: encrypted.chunks, payloadSize: encrypted.payloadSize };
        }
        const chunks = [];
        const metadata = { ...manifest, index, ...encryptionMeta, crc: await crc32(payloadParts, chunks) };
        const name = `${id.slice(0, 8)}-${String(index + 1).padStart(String(total).length, '0')}.${extension}`;
        entries.push({ name, bytes: payloadSize, blob: new Blob([file, ...chunks, partFooter(metadata)], { type: mime }) });
      }
      if (splitRevision !== revision) return;
      ready = entries;
      recoveryKey = encryption?.recoveryKey || '';
      $('Password').value = '';
      $('PasswordConfirm').value = '';
      renderResults();
      status.textContent = total === 1 ? ui('خروجی آماده شد.') : ui('خروجی‌ها آماده شدند.');
    });

    $('Zip').onclick = async () => {
      const entries = ready;
      if (entries.length < 2 || $('Zip').disabled) return;
      $('Zip').disabled = true;
      $('SplitStatus').textContent = ui('در حال ساخت ZIP…');
      try {
        const zip = await storedZip(entries);
        if (ready !== entries) return;
        download('clobox-parts.zip', zip);
        $('SplitStatus').textContent = ui('ZIP آماده شد.');
      } catch (error) { if (ready === entries) $('SplitStatus').textContent = error.message; }
      finally { $('Zip').disabled = false; }
    };

    makeFormHandler('Join', async (status) => {
      const revision = ++joinRevision;
      const selected = [...partSelection.files];
      if (!selected.length) throw Error(ui('فایل‌های خروجی را انتخاب کن.'));
      const files = [];
      const archiveBudget = { size: 0, count: 0 };
      for (const file of selected) {
        const type = await restoreArchiveType(file);
        if (joinRevision !== revision) return;
        if (type) {
          status.textContent = ui('در حال باز کردن آرشیو…');
          const extracted = await readArchiveParts(file, archiveBudget, () => joinRevision === revision);
          if (joinRevision !== revision) return;
          for (const partFile of extracted) files.push(partFile);
        } else files.push(file);
      }
      if (files.length > 65535) throw archiveIssue('تعداد فایل‌های داخل آرشیو بیش از حد است.');
      status.textContent = ui('در حال پردازش…');
      const parts = new Map();
      let original;
      for (const file of files) {
        const part = await readPart(file);
        if (joinRevision !== revision) return;
        original ||= part;
        if (['id', 'name', 'size', 'total'].some((key) => original[key] !== part[key]) ||
            Boolean(original.enc) !== Boolean(part.enc) ||
            (original.enc && (JSON.stringify(original.enc) !== JSON.stringify(part.enc) || original.encHash !== part.encHash))) throw Error(ui('فایل‌ها به یک فایل مشترک تعلق ندارند.'));
        if (parts.has(part.index)) throw Error(ui('یکی از فایل‌ها دوبار انتخاب شده است.'));
        parts.set(part.index, part);
      }
      if (parts.size !== original.total) {
        const missing = original.total - parts.size;
        status.textContent = `${ui('تعداد فایل‌های جاافتاده')}: ${missing}`;
        return;
      }
      let dataKey = null;
      if (original.enc) {
        const secret = $('JoinSecret').value;
        if (!secret) throw Error(ui('رمز یا کلید بازیابی را وارد کن.'));
        status.textContent = ui('در حال رمزگشایی…');
        dataKey = await unwrapEncryptionKey(original.enc, secret);
        if (joinRevision !== revision) return;
      }
      const ordered = [];
      for (let index = 0; index < original.total; index++) {
        const part = parts.get(index);
        const chunks = [];
        const crc = await crc32(part.blob, original.enc ? null : chunks);
        if (joinRevision !== revision) return;
        if (crc !== part.crc) throw Error(ui('دادهٔ داخل یکی از فایل‌ها آسیب دیده است.'));
        const plain = original.enc ? await decryptPart(part.blob, part, dataKey) : chunks;
        if (joinRevision !== revision) return;
        ordered.push(...plain);
      }
      if (joinRevision !== revision) return;
      const filename = original.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').trim();
      download(filename || 'clobox-restored.bin', new Blob(ordered));
      $('JoinSecret').value = '';
      status.textContent = ui('فایل اصلی بازسازی شد.');
    });

    const languageChange = () => {
      refreshCarrier();
      coverSelection.render();
      partSelection.render();
    };
    document.addEventListener('clobox-language-change', languageChange);
    refreshCarrier();
    return () => {
      splitRevision++;
      joinRevision++;
      document.removeEventListener('clobox-language-change', languageChange);
    };
  }

  [
    ['file-text', 'dev', 'text', 'اصلاح حروف و ارقام فایل', 'یک‌دست کردن ی، ک و رقم‌ها در XLSX، TXT، CSV و TSV.', renderFile],
    ['url-params', 'convert', 'link', 'ویرایش پارامترهای لینک', 'پارامترها را بخوان، تغییر بده یا اضافه کن و لینک نهایی را کپی کن.', renderUrl],
    ['translate', 'convert', 'letters', 'مترجم فارسی و انگلیسی', 'ترجمهٔ آنلاین متن کوتاه از فارسی به انگلیسی و برعکس.', renderTranslate],
    ['subtitle', 'convert', 'text', 'تعمیر زیرنویس فارسی', 'تبدیل زیرنویس به UTF-8 و اصلاح حروف به‌هم‌ریخته.', renderSubtitle],
    ['archive-parts', 'convert', 'image', 'تقسیم فایل بین چند فایل', 'یک فایل را بین عکس‌ها یا موسیقی‌ها تقسیم کن و بعد فایل اصلی را از همهٔ خروجی‌ها برگردان.', renderParts],
  ].forEach(([id, cat, symbol, title, desc, render]) => register({ id, cat, icon: symbol, title, desc, short: desc, render }));
})();
