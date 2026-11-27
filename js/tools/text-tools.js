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

  const trailer = utf8.encode('CLOBOX-ARCHIVE-1');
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
  async function carrierType(file, carrier) {
    const bytes = await readFile(file.slice(0, 12));
    return carrier === 'audio' ? audioType(bytes, file) : imageType(bytes);
  }
  function archiveType(bytes) {
    if ([[80, 75, 3, 4], [80, 75, 5, 6]].some((sig) => sameBytes(bytes, sig))) return 'zip';
    if (sameBytes(bytes, [82, 97, 114, 33, 26, 7]) && (bytes[6] === 0 || (bytes[6] === 1 && bytes[7] === 0))) return 'rar';
    throw Error('فایل پیوست باید ZIP یا RAR باشد.');
  }

  async function embeddedArchive(image) {
    const footerSize = trailer.length + 4;
    if (image.size < footerSize + 8) return null;
    const footer = await readFile(image.slice(-footerSize));
    if (!sameBytes(footer, trailer, 4)) return null;
    const length = new DataView(footer.buffer).getUint32(0);
    const end = image.size - footerSize;
    const start = end - length;
    if (start < 8 || length > maxFile) throw Error('آرشیو پیوست آسیب دیده است.');
    const file = image.slice(start, end);
    return { file, extension: archiveType(await readFile(file.slice(0, 8))) };
  }

  function renderArchive(root) {
    root.innerHTML = `<div class="surface clobox-file">
      <div class="seg wide"><button type="button" id="caMakeTab" class="active" aria-pressed="true" aria-controls="caMakeForm">ساخت عکس</button>
      <button type="button" id="caExtractTab" aria-pressed="false" aria-controls="caExtractForm">استخراج آرشیو</button></div>
      <form class="clobox-file" id="caMakeForm">
        <div class="field"><label class="label" for="caImage">عکس PNG یا JPEG</label><input id="caImage" type="file" accept=".png,.jpg,.jpeg" required></div>
        <div class="field"><label class="label" for="caArchive">فایل ZIP یا RAR</label><input id="caArchive" type="file" accept=".zip,.rar" required></div>
        <div class="row"><button class="btn btn-primary" id="caMake">ساخت و دانلود عکس</button><span class="help" id="caMakeStatus" role="status"></span></div>
      </form>
      <form class="clobox-file" id="caExtractForm" hidden>
        <div class="field"><label class="label" for="caPacked">عکس ساخته‌شده با CloBox</label><input id="caPacked" type="file" accept=".png,.jpg,.jpeg" required></div>
        <div class="row"><button class="btn btn-primary" id="caExtract" disabled>استخراج و دانلود</button><span class="badge" id="caType" hidden></span><span class="help" id="caExtractStatus" role="status"></span></div>
      </form>
      <p class="help">آرشیو به انتهای فایل اضافه می‌شود و رمزگذاری نمی‌شود. تغییر اندازه یا ارسال به سرویس‌هایی که عکس را دوباره فشرده می‌کنند ممکن است آرشیو را از بین ببرد.</p>
      <div><a class="btn btn-ghost btn-sm" href="#/archive-parts">تقسیم فایل بین چند فایل</a></div></div>`;
    const $ = (id) => root.querySelector('#ca' + id);
    function setTab(extract) {
      $('MakeForm').hidden = extract;
      $('ExtractForm').hidden = !extract;
      $('MakeTab').classList.toggle('active', !extract);
      $('ExtractTab').classList.toggle('active', extract);
      $('MakeTab').setAttribute('aria-pressed', String(!extract));
      $('ExtractTab').setAttribute('aria-pressed', String(extract));
    }
    $('MakeTab').onclick = () => setTab(false);
    $('ExtractTab').onclick = () => setTab(true);

    $('MakeForm').onsubmit = async (event) => {
      event.preventDefault();
      if ($('Make').disabled) return;
      const image = $('Image').files[0];
      const payload = $('Archive').files[0];
      $('Make').disabled = true;
      $('MakeStatus').textContent = '';
      try {
        if (!image || !payload) throw Error('عکس و آرشیو را انتخاب کن.');
        if (image.size > maxFile || payload.size > maxFile) throw Error('حجم فایل برای پردازش در مرورگر زیاد است.');
        const [ext, mime] = imageType(await readFile(image.slice(0, 8)));
        archiveType(await readFile(payload.slice(0, 8)));
        if (await embeddedArchive(image)) throw Error('این عکس از قبل آرشیو دارد. برای ساخت، عکس اصلی را انتخاب کن.');
        if ($('Image').files[0] !== image || $('Archive').files[0] !== payload) return;
        const length = new Uint8Array(4);
        new DataView(length.buffer).setUint32(0, payload.size);
        download(image.name.replace(/\.[^.]+$/, '') + '-archive.' + ext, new Blob([image, payload, length, trailer], { type: mime }));
        $('MakeStatus').textContent = 'عکس و آرشیو آماده شد.';
      } catch (error) { $('MakeStatus').textContent = error.message; }
      finally { $('Make').disabled = false; }
    };

    let archive = null;
    $('Packed').onchange = async () => {
      archive = null;
      $('Type').hidden = true;
      $('Extract').disabled = true;
      const image = $('Packed').files[0];
      $('ExtractStatus').textContent = image ? 'در حال بررسی عکس…' : '';
      if (!image) return;
      try {
        imageType(await readFile(image.slice(0, 8)));
        const found = await embeddedArchive(image);
        if ($('Packed').files[0] !== image) return;
        if (!found) throw Error('آرشیو ساخته‌شده با CloBox در این عکس پیدا نشد.');
        archive = found;
        $('Type').textContent = archive.extension.toUpperCase();
        $('Type').hidden = false;
        $('ExtractStatus').textContent = 'آرشیو داخل عکس پیدا شد.';
        $('Extract').disabled = false;
      } catch (error) { if ($('Packed').files[0] === image) $('ExtractStatus').textContent = error.message; }
    };
    $('ExtractForm').onsubmit = (event) => {
      event.preventDefault();
      if (!archive) return;
      download('clobox-extracted.' + archive.extension, archive.file);
      $('ExtractStatus').textContent = 'آرشیو استخراج شد.';
    };
  }

  const partMagic = utf8.encode('CLOBOX-PART-1');
  const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
    for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
    return value;
  });

  async function crc32(blob, chunks) {
    let value = 0xffffffff;
    const chunkSize = 1024 * 1024;
    for (let start = 0; start < blob.size; start += chunkSize) {
      const bytes = new Uint8Array(await blob.slice(start, start + chunkSize).arrayBuffer());
      for (let i = 0; i < bytes.length; i++) value = (value >>> 8) ^ crcTable[(value ^ bytes[i]) & 255];
      if (chunks) chunks.push(new Blob([bytes]));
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

  async function readPart(file, carrier) {
    await carrierType(file, carrier);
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
    const payloadEnd = end - length;
    const payloadStart = payloadEnd - (stop - start);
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
      <input id="mp${id}" type="file" accept=".png,.jpg,.jpeg" multiple hidden>
      <div class="row" role="group" aria-labelledby="mp${id}Label"><button type="button" class="btn btn-soft" id="mp${id}Add">${icon('upload')} افزودن فایل‌ها</button>
        <span class="badge" aria-live="polite"><span id="mp${id}Count">0</span> <span>فایل انتخاب‌شده</span></span>
        <button type="button" class="btn btn-ghost btn-sm" id="mp${id}Clear" hidden>پاک کردن فهرست</button></div>
      <span class="help">فایل‌ها را یکجا یا در چند نوبت اضافه کن.</span>
      <details id="mp${id}Details" hidden><summary>فایل‌های اضافه‌شده</summary><ol class="clobox-steps" id="mp${id}List"></ol></details></div>`;
    root.innerHTML = `<div class="surface clobox-file">
      <div class="field"><label class="label" for="mpCarrier">نوع فایل‌های نگهدارنده</label>
        <select id="mpCarrier"><option value="image">عکس‌های PNG یا JPEG</option><option value="audio">موسیقی‌های رایج</option></select></div>
      <div class="seg wide" id="mpTabs"><button type="button" class="active" aria-pressed="true" aria-controls="mpSplitForm">تقسیم فایل</button>
      <button type="button" aria-pressed="false" aria-controls="mpJoinForm">بازسازی فایل</button></div>
      <form id="mpSplitForm" class="clobox-file"><div class="field"><label class="label" for="mpFile">فایل اصلی</label><input id="mpFile" type="file" required></div>
        ${picker('Covers', 'عکس‌های PNG یا JPEG')}
        <p class="help" id="mpSplitHelp">یک عکس خروجی به‌ازای هر عکس ورودی ساخته می‌شود. اگر فقط یک عکس بدهی، کل فایل داخل همان عکس قرار می‌گیرد.</p>
        <div class="row"><button class="btn btn-primary" id="mpSplit">ساخت فایل‌های خروجی</button><span class="help" id="mpSplitStatus" role="status"></span></div>
        <div class="clobox-file" id="mpResults" hidden>
          <div class="row"><strong id="mpResultTitle">فایل‌های آمادهٔ دانلود</strong><button type="button" class="btn btn-soft btn-sm" id="mpZip">${icon('download')} دانلود همه در یک ZIP</button></div>
          <ol class="clobox-steps" id="mpResultList"></ol>
        </div>
      </form>
      <form id="mpJoinForm" class="clobox-file" hidden>${picker('Parts', 'همهٔ عکس‌های خروجی')}
        <p class="help" id="mpJoinHelp">عکس‌های خروجی را انتخاب کن تا یک فایل اصلی برگردد. اگر عکس‌ها را یکجا در ZIP گرفتی، اول آن را باز کن. ترتیب عکس‌ها مهم نیست.</p>
        <div class="row"><button class="btn btn-primary" id="mpJoin">بازسازی و دانلود فایل اصلی</button><span class="help" id="mpJoinStatus" role="status"></span></div>
      </form>
      <p class="help" id="mpWarning">عکس‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. تکه‌ها رمزگذاری نمی‌شوند.</p>
    </div>`;
    const $ = (id) => root.querySelector('#mp' + id);
    let carrier = 'image';
    let ready = [];
    let splitRevision = 0;

    function carrierCopy() {
      return carrier === 'audio' ? {
        accept: '.wav,.mp3,.m4a,.ogg,.oga,.opus,.flac,.webm,.aac,.aiff,.amr,.wma',
        picker: 'موسیقی‌های رایج',
        joinPicker: 'همهٔ موسیقی‌های خروجی',
        splitHelp: 'یک موسیقی خروجی به‌ازای هر موسیقی ورودی ساخته می‌شود. اگر فقط یک موسیقی بدهی، کل فایل داخل همان موسیقی قرار می‌گیرد. فرمت‌های رایج شامل WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR و WMA هستند.',
        joinHelp: 'موسیقی‌های خروجی را انتخاب کن تا یک فایل اصلی برگردد. اگر موسیقی‌ها را یکجا در ZIP گرفتی، اول آن را باز کن. ترتیب موسیقی‌ها مهم نیست.',
        warning: 'موسیقی‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. تکه‌ها رمزگذاری نمی‌شوند و بعضی پخش‌کننده‌ها ممکن است به دادهٔ اضافه حساس باشند؛ نسخهٔ اصلی موسیقی را نگه دار.'
      } : {
        accept: '.png,.jpg,.jpeg',
        picker: 'عکس‌های PNG یا JPEG',
        joinPicker: 'همهٔ عکس‌های خروجی',
        splitHelp: 'یک عکس خروجی به‌ازای هر عکس ورودی ساخته می‌شود. اگر فقط یک عکس بدهی، کل فایل داخل همان عکس قرار می‌گیرد.',
        joinHelp: 'عکس‌های خروجی را انتخاب کن تا یک فایل اصلی برگردد. اگر عکس‌ها را یکجا در ZIP گرفتی، اول آن را باز کن. ترتیب عکس‌ها مهم نیست.',
        warning: 'عکس‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. تکه‌ها رمزگذاری نمی‌شوند.'
      };
    }

    function clearResults() {
      splitRevision++;
      ready = [];
      $('Results').hidden = true;
      $('ResultList').replaceChildren();
      $('SplitStatus').textContent = '';
    }

    function renderResults() {
      $('Results').hidden = !ready.length;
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
      const copy = carrierCopy();
      $('Covers').accept = copy.accept;
      $('Parts').accept = copy.accept;
      $('CoversLabel').textContent = ui(copy.picker);
      $('PartsLabel').textContent = ui(copy.joinPicker);
      $('SplitHelp').textContent = ui(copy.splitHelp);
      $('JoinHelp').textContent = ui(copy.joinHelp);
      $('Warning').textContent = ui(copy.warning);
      renderResults();
    }

    $('File').onchange = clearResults;

    function collectFiles(id) {
      const files = [];
      const input = $(id);
      const list = $(id + 'List');
      function renderList(reset = true) {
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
    $('Carrier').onchange = () => {
      carrier = $('Carrier').value;
      coverSelection.files.length = 0;
      partSelection.files.length = 0;
      coverSelection.render();
      partSelection.render();
      clearResults();
      $('JoinStatus').textContent = '';
      refreshCarrier();
    };

    const buttons = [...$('Tabs').querySelectorAll('button')];
    buttons.forEach((tab) => tab.onclick = () => {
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
      clearResults();
      const revision = splitRevision;
      status.textContent = ui('در حال ساخت خروجی‌ها…');
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const manifest = { id, name: input.name, size: input.size, total };
      const entries = [];
      for (const [index, file] of files.entries()) {
        if (splitRevision !== revision) return;
        const [extension, mime] = await carrierType(file, carrier);
        const [start, end] = partRange(input.size, total, index);
        const data = input.slice(start, end);
        const chunks = [];
        const metadata = { ...manifest, index, crc: await crc32(data, chunks) };
        const name = `${id.slice(0, 8)}-${String(index + 1).padStart(String(total).length, '0')}.${extension}`;
        entries.push({ name, bytes: data.size, blob: new Blob([file, ...chunks, partFooter(metadata)], { type: mime }) });
      }
      if (splitRevision !== revision) return;
      ready = entries;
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
        download(carrier === 'audio' ? 'clobox-audio-parts.zip' : 'clobox-image-parts.zip', zip);
        $('SplitStatus').textContent = ui('ZIP آماده شد.');
      } catch (error) { if (ready === entries) $('SplitStatus').textContent = error.message; }
      finally { $('Zip').disabled = false; }
    };

    makeFormHandler('Join', async (status) => {
      const files = [...partSelection.files];
      if (!files.length) throw Error(ui('فایل‌های خروجی را انتخاب کن.'));
      const parts = new Map();
      let original;
      for (const file of files) {
        const part = await readPart(file, carrier);
        original ||= part;
        if (['id', 'name', 'size', 'total'].some((key) => original[key] !== part[key])) throw Error(ui('فایل‌ها به یک فایل مشترک تعلق ندارند.'));
        if (parts.has(part.index)) throw Error(ui('یکی از فایل‌ها دوبار انتخاب شده است.'));
        parts.set(part.index, part);
      }
      if (parts.size !== original.total) {
        const missing = original.total - parts.size;
        status.textContent = `${ui('تعداد فایل‌های جاافتاده')}: ${missing}`;
        return;
      }
      const ordered = [];
      for (let index = 0; index < original.total; index++) {
        const { blob, crc } = parts.get(index);
        const chunks = [];
        if (await crc32(blob, chunks) !== crc) throw Error(ui('دادهٔ داخل یکی از فایل‌ها آسیب دیده است.'));
        ordered.push(...chunks);
      }
      const filename = original.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '').trim();
      download(filename || 'clobox-restored.bin', new Blob(ordered));
      status.textContent = ui('فایل اصلی بازسازی شد.');
    });

    const languageChange = () => {
      refreshCarrier();
      coverSelection.render();
      partSelection.render();
    };
    document.addEventListener('clobox-language-change', languageChange);
    refreshCarrier();
    return () => document.removeEventListener('clobox-language-change', languageChange);
  }

  [
    ['file-text', 'dev', 'text', 'اصلاح حروف و ارقام فایل', 'یک‌دست کردن ی، ک و رقم‌ها در XLSX، TXT، CSV و TSV.', renderFile],
    ['url-params', 'convert', 'link', 'ویرایش پارامترهای لینک', 'پارامترها را بخوان، تغییر بده یا اضافه کن و لینک نهایی را کپی کن.', renderUrl],
    ['translate', 'convert', 'letters', 'مترجم فارسی و انگلیسی', 'ترجمهٔ آنلاین متن کوتاه از فارسی به انگلیسی و برعکس.', renderTranslate],
    ['subtitle', 'convert', 'text', 'تعمیر زیرنویس فارسی', 'تبدیل زیرنویس به UTF-8 و اصلاح حروف به‌هم‌ریخته.', renderSubtitle],
    ['archive-image', 'convert', 'image', 'آرشیو داخل عکس', 'افزودن ZIP یا RAR به PNG یا JPEG و استخراج دوبارهٔ آن.', renderArchive],
    ['archive-parts', 'convert', 'image', 'تقسیم فایل بین چند فایل', 'یک فایل را بین عکس‌ها یا موسیقی‌ها تقسیم کن و بعد فایل اصلی را از همهٔ خروجی‌ها برگردان.', renderParts],
  ].forEach(([id, cat, symbol, title, desc, render]) => register({ id, cat, icon: symbol, title, desc, short: desc, render }));
})();
