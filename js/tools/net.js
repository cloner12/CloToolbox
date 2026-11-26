(function () {
  'use strict';
  const { icon, esc, toast, copy } = window.CloBox;

  function faToEn(value) {
    const fa = '۰۱۲۳۴۵۶۷۸۹';
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, (d) => String(fa.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  }

  function toEnNumber(value) {
    const clean = faToEn(value).replace(/[,\s٬]/g, '');
    if (clean === '') return null;
    const num = Number(clean);
    return isFinite(num) ? num : null;
  }

  function formatNum(value, digits) {
    if (!isFinite(value)) return '—';
    return value.toLocaleString('en-US', { maximumFractionDigits: digits == null ? 6 : digits });
  }

  /* ============================ IP ============================ */
  function renderIp(root) {
    root.innerHTML =
      '<div class="surface">' +
        '<div class="ip-hero">' +
          '<span class="ip-ico">' + icon('globe') + '</span>' +
          '<div class="ip-info"><span>آدرس آی‌پی عمومی تو</span><b id="ipValue">در حال دریافت…</b><small class="help" id="ipProvider">اتصال به سرویس عمومی</small></div>' +
          '<div class="row">' +
            '<button type="button" class="btn btn-soft btn-sm" id="ipRefresh">' + icon('refresh') + 'به‌روزرسانی</button>' +
            '<button type="button" class="icon-btn" data-copy-target="#ipValue" aria-label="کپی آی‌پی">' + icon('copy') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="out-head"><span class="out-label">' + icon('globe') + 'موقعیت و شبکه</span><span class="badge" id="ipStatus">در حال اتصال</span></div>' +
        '<div class="ip-grid" id="ipTiles"></div>' +
        '<div class="note" id="ipError" style="margin-top:12px" hidden></div>' +
        '<div class="divider"></div>' +
        '<div class="section-title">' + icon('network') + 'اطلاعات مرورگر و دستگاه<span class="sub">بدون ارسال به سرور</span></div>' +
        '<div class="browser-info" id="browserInfo"></div>' +
        '<div class="row" style="margin-top:12px"><button type="button" class="btn btn-ghost btn-sm" id="ipCopyAll">' + icon('copy') + 'کپی خلاصهٔ شبکه</button><button type="button" class="btn btn-ghost btn-sm" id="ipCopyBrowser">' + icon('copy') + 'کپی اطلاعات مرورگر</button></div>' +
        '<div class="note info" style="margin-top:13px">' + icon('shield') +
          '<div>برای نمایش آی‌پی عمومی، این ابزار تنها ابزار CloBox است که از اینترنت استفاده می‌کند و درخواست را به سرویس عمومی <span class="mono-inline">ipwho.is</span> با جایگزین <span class="mono-inline">ipapi.co</span> می‌فرستد. اطلاعات مرورگر فقط محلی خوانده می‌شود و ارسال نمی‌شود.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    let controller = null;
    let disposed = false;
    let summary = '';
    let browserSummary = '';

    function setError(message) {
      const box = $('#ipError');
      box.hidden = false;
      box.innerHTML = icon('wifi') + '<div>' + esc(message) + '</div>';
      $('#ipStatus').className = 'badge bad';
      $('#ipStatus').textContent = 'اتصال ناموفق';
      $('#ipProvider').textContent = 'سرویس در دسترس نیست';
      $('#ipValue').textContent = '—';
    }

    function renderBrowserInfo() {
      const nav = navigator;
      const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
      const rows = [
        ['پلتفرم', (nav.userAgentData && nav.userAgentData.platform) || nav.platform || '—'],
        ['زبان', nav.language || '—'],
        ['هستهٔ پردازنده', nav.hardwareConcurrency ? nav.hardwareConcurrency + ' هسته' : 'نامشخص'],
        ['حافظهٔ دستگاه', nav.deviceMemory ? nav.deviceMemory + ' GB' : 'نامشخص'],
        ['رزولوشن صفحه', screen.width + ' × ' + screen.height],
        ['پنجره', window.innerWidth + ' × ' + window.innerHeight],
        ['پیکسل ریشو', String(window.devicePixelRatio || 1)],
        ['منطقهٔ زمانی', Intl.DateTimeFormat().resolvedOptions().timeZone || '—'],
        ['نوع اتصال', conn ? (conn.effectiveType || 'نامشخص') + (conn.downlink ? ' · ' + conn.downlink + ' Mbps' : '') : 'نامشخص'],
        ['وضعیت شبکه', nav.onLine ? 'آنلاین' : 'آفلاین'],
        ['کوکی', nav.cookieEnabled ? 'فعال' : 'غیرفعال'],
        ['صفحهٔ لمسی', (nav.maxTouchPoints || 0) > 0 ? 'بله' : 'خیر'],
      ];
      const html = rows.map((row) => '<div class="bi-row"><span>' + row[0] + '</span><b>' + esc(row[1]) + '</b></div>').join('') +
        '<div class="bi-row" style="grid-column:1/-1"><span>User-Agent</span><b>' + esc(nav.userAgent) + '</b></div>';
      $('#browserInfo').innerHTML = html;
      browserSummary = rows.map((row) => row[0] + ': ' + row[1]).join('\n') + '\nUser-Agent: ' + nav.userAgent;
    }

    function renderTiles(data) {
      const tiles = [
        ['کشور', data.country ? (data.flag ? data.flag + ' ' : '') + data.country : '—'],
        ['شهر', data.city || '—'],
        ['منطقه', data.region || '—'],
        ['سرویس‌دهنده', data.isp || '—'],
        ['سازمان', data.org || '—'],
        ['ASN', data.asn || '—'],
        ['نوع شبکه', data.type || '—'],
        ['منطقهٔ زمانی', data.timezone || '—'],
        ['مختصات', data.lat != null && data.lng != null ? data.lat + ' , ' + data.lng : '—'],
      ];
      $('#ipTiles').innerHTML = tiles.map((tile) => {
        const mono = tile[0] === 'ASN' || tile[0] === 'مختصات';
        return '<div class="ip-tile"><span>' + tile[0] + '</span><b class="' + (mono ? 'mono-val' : '') + '">' + esc(tile[1]) + '</b></div>';
      }).join('');
    }

    async function trySources(signal) {
      const sources = [
        {
          name: 'ipwho.is',
          url: 'https://ipwho.is/',
          map: (data) => {
            if (!data || data.success === false) throw new Error(data && data.message ? data.message : 'پاسخ نامعتبر');
            return {
              ip: data.ip,
              country: data.country,
              city: data.city,
              region: data.region,
              isp: data.connection && data.connection.isp,
              org: data.connection && data.connection.org,
              asn: data.connection && data.connection.asn,
              type: data.type,
              timezone: data.timezone && data.timezone.id,
              lat: data.latitude,
              lng: data.longitude,
              flag: data.flag && data.flag.emoji,
            };
          },
        },
        {
          name: 'ipapi.co',
          url: 'https://ipapi.co/json/',
          map: (data) => {
            if (!data || data.error) throw new Error(data && data.reason ? data.reason : 'پاسخ نامعتبر');
            return {
              ip: data.ip,
              country: data.country_name,
              city: data.city,
              region: data.region,
              isp: data.org,
              org: data.org,
              asn: data.asn,
              type: data.version ? 'IPv' + data.version : '',
              timezone: data.timezone,
              lat: data.latitude,
              lng: data.longitude,
              flag: data.country_code ? String.fromCodePoint.apply(null, Array.from(data.country_code).map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '',
            };
          },
        },
      ];
      let lastError = null;
      for (const source of sources) {
        try {
          const response = await fetch(source.url, { signal: signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const data = await response.json();
          return { name: source.name, data: source.map(data) };
        } catch (err) {
          if (err.name === 'AbortError') throw err;
          lastError = err;
        }
      }
      throw lastError || new Error('هیچ سرویسی پاسخ نداد');
    }

    async function load() {
      if (disposed) return;
      if (controller) controller.abort();
      controller = new AbortController();
      const signal = controller.signal;
      const timeout = setTimeout(() => controller.abort(), 9000);
      $('#ipStatus').className = 'badge';
      $('#ipStatus').textContent = 'در حال اتصال…';
      $('#ipValue').textContent = 'در حال دریافت…';
      $('#ipProvider').textContent = 'اتصال به سرویس عمومی';
      $('#ipError').hidden = true;
      try {
        const result = await trySources(signal);
        if (disposed) return;
        const data = result.data;
        $('#ipValue').textContent = data.ip || '—';
        $('#ipStatus').className = 'badge good';
        $('#ipStatus').textContent = 'متصل';
        $('#ipProvider').textContent = 'از طریق ' + result.name;
        renderTiles(data);
        summary = [
          'IP: ' + (data.ip || '—'),
          'Country: ' + (data.country || '—'),
          'City: ' + (data.city || '—'),
          'ISP: ' + (data.isp || '—'),
          'ASN: ' + (data.asn || '—'),
          'Timezone: ' + (data.timezone || '—'),
        ].join('\n');
      } catch (err) {
        if (disposed) return;
        if (err.name === 'AbortError') setError('زمان پاسخ سرویس تمام شد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.');
        else setError('دریافت آی‌پی ممکن نشد. ممکن است سرویس موقتاً در دسترس نباشد یا اتصال اینترنت قطع باشد.');
        $('#ipTiles').innerHTML = '';
      } finally {
        clearTimeout(timeout);
      }
    }

    $('#ipRefresh').addEventListener('click', load);
    $('#ipCopyAll').addEventListener('click', () => {
      if (!summary) { toast('اول آی‌پی را دریافت کن', 'err'); return; }
      copy(summary);
    });
    $('#ipCopyBrowser').addEventListener('click', () => copy(browserSummary));
    renderBrowserInfo();
    load();
    return () => { disposed = true; if (controller) controller.abort(); };
  }

  /* ============================ subnet ============================ */
  function ipToInt(ip) {
    const parts = String(ip).trim().split('.');
    if (parts.length !== 4) throw new Error('آدرس IPv4 باید چهار بخش داشته باشد');
    let value = 0;
    parts.forEach((part) => {
      if (!/^\d{1,3}$/.test(part)) throw new Error('بخش‌های آی‌پی باید عدد باشند');
      const n = Number(part);
      if (n < 0 || n > 255) throw new Error('هر بخش آی‌پی باید بین ۰ تا ۲۵۵ باشد');
      value = value * 256 + n;
    });
    return value >>> 0;
  }

  function intToIp(value) {
    const n = value >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
  }

  function maskToIp(mask) {
    return intToIp(mask);
  }

  function subnetClass(first) {
    if (first < 128) return 'A';
    if (first < 192) return 'B';
    if (first < 224) return 'C';
    if (first < 240) return 'D — Multicast';
    return 'E — Reserved';
  }

  function ipScope(ipInt) {
    if (((ipInt & 0xff000000) >>> 0) === 0x0a000000) return 'خصوصی — 10.0.0.0/8';
    if (((ipInt & 0xfff00000) >>> 0) === 0xac100000) return 'خصوصی — 172.16.0.0/12';
    if (((ipInt & 0xffff0000) >>> 0) === 0xc0a80000) return 'خصوصی — 192.168.0.0/16';
    if (((ipInt & 0xff000000) >>> 0) === 0x7f000000) return 'لوکال‌هاست — 127.0.0.0/8';
    if (((ipInt & 0xffff0000) >>> 0) === 0xa9fe0000) return 'Link-local — 169.254.0.0/16';
    if (((ipInt & 0xf0000000) >>> 0) === 0xe0000000) return 'Multicast — 224.0.0.0/4';
    if (((ipInt & 0xf0000000) >>> 0) === 0xf0000000) return 'رزرو‌شده — 240.0.0.0/4';
    if (ipInt === 0) return 'این شبکه — 0.0.0.0/8';
    return 'عمومی';
  }

  function renderSubnet(root) {
    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div class="field"><label class="label" for="subnetInput">آدرس IPv4 / CIDR</label><input id="subnetInput" class="mono" value="192.168.1.10/24" placeholder="192.168.1.10/24" /></div>' +
          '<div class="field"><label class="label" for="subnetPrefix">پیشوند شبکه</label><input id="subnetPrefix" class="mono" type="number" min="0" max="32" value="24" /></div>' +
        '</div>' +
        '<div class="note" id="subnetError" style="margin-bottom:12px" hidden></div>' +
        '<div class="subnet-hero" id="subnetHero"></div>' +
        '<div class="binary-box" id="subnetBinary" style="margin-bottom:12px">—</div>' +
        '<div class="kv" id="subnetInfo"></div>' +
        '<div class="row" style="margin-top:12px">' +
          '<div class="chip-list"><button type="button" class="chip-btn" data-subnet-example="192.168.1.10/24">192.168.1.10/24</button><button type="button" class="chip-btn" data-subnet-example="10.0.0.5/8">10.0.0.5/8</button><button type="button" class="chip-btn" data-subnet-example="203.0.113.7/29">203.0.113.7/29</button><button type="button" class="chip-btn" data-subnet-example="172.16.20.1/20">172.16.20.1/20</button></div>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="subnetCopy">' + icon('copy') + 'کپی نتیجه</button>' +
        '</div>' +
        '<div class="note info" style="margin-top:13px">' + icon('network') +
          '<div>محاسبه برای IPv4 است. در پیشوند <span class="mono-inline">/31</span> هر دو آدرس قابل استفاده‌اند و در <span class="mono-inline">/32</span> یک آدرس وجود دارد (RFC 4632 و 3021).</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    let lastResult = '';

    function fail(message) {
      const box = $('#subnetError');
      box.hidden = false;
      box.innerHTML = icon('close') + '<div>' + esc(message) + '</div>';
      $('#subnetHero').innerHTML = '';
      $('#subnetBinary').textContent = '—';
      $('#subnetInfo').innerHTML = '';
      lastResult = '';
    }

    function calculate() {
      const raw = $('#subnetInput').value.trim();
      if (!raw) { fail('آدرس و پیشوند شبکه را وارد کن.'); return; }
      const pieces = raw.split('/');
      if (pieces.length > 2) { fail('فقط یک اسلش برای CIDR مجاز است.'); return; }
      let prefix;
      let ipText = pieces[0].trim();
      if (pieces[1] != null && pieces[1].trim() !== '') {
        prefix = Number(faToEn(pieces[1]).trim());
        $('#subnetPrefix').value = prefix;
      } else {
        prefix = Number(faToEn($('#subnetPrefix').value).trim());
      }
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) { fail('پیشوند شبکه باید عددی بین ۰ تا ۳۲ باشد.'); return; }
      let ipInt;
      try {
        ipInt = ipToInt(ipText);
      } catch (err) {
        fail(err.message);
        return;
      }
      $('#subnetError').hidden = true;
      const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
      const wildcard = (~mask) >>> 0;
      const network = (ipInt & mask) >>> 0;
      const broadcast = (network | wildcard) >>> 0;
      const total = Math.pow(2, 32 - prefix);
      const usable = prefix === 32 ? 1 : prefix === 31 ? 2 : total - 2;
      const firstHost = prefix >= 31 ? network : network + 1;
      const lastHost = prefix >= 31 ? broadcast : broadcast - 1;
      const parts = intToIp(ipInt).split('.');
      const bits = parts.map((p) => Number(p).toString(2).padStart(8, '0'));
      const bitHtml = bits.map((byte, i) => {
        const chars = Array.from(byte).map((bit, j) => {
          const index = i * 8 + j;
          return '<span style="color:' + (index < prefix ? '#5eead4' : '#64748b') + '">' + bit + '</span>';
        }).join('');
        return chars + (i < 3 ? '.' : '');
      }).join('');

      $('#subnetHero').innerHTML =
        '<div class="stat"><span>آدرس شبکه</span><b>' + intToIp(network) + '</b></div>' +
        '<div class="stat"><span>برادکست</span><b>' + intToIp(broadcast) + '</b></div>' +
        '<div class="stat"><span>ماسک</span><b>' + maskToIp(mask) + '</b></div>' +
        '<div class="stat"><span>میزبان قابل استفاده</span><b>' + formatNum(usable, 0) + '</b></div>' +
        '<div class="stat"><span>محدودهٔ میزبان‌ها</span><b style="font-size:11px">' + (usable > 0 ? intToIp(firstHost) + ' – ' + intToIp(lastHost) : '—') + '</b></div>' +
        '<div class="stat"><span>کل آدرس‌ها</span><b>' + formatNum(total, 0) + '</b></div>';
      $('#subnetBinary').innerHTML = bitHtml;
      $('#subnetInfo').innerHTML =
        '<div class="kv-row"><span>CIDR</span><b>' + intToIp(network) + '/' + prefix + '</b></div>' +
        '<div class="kv-row"><span>آدرس وارد شده</span><b>' + intToIp(ipInt) + '</b></div>' +
        '<div class="kv-row"><span>کلاس آدرس</span><b>' + subnetClass(Number(parts[0])) + '</b></div>' +
        '<div class="kv-row"><span>محدوده</span><b>' + ipScope(ipInt) + '</b></div>' +
        '<div class="kv-row"><span>ماسک وایلدکارد</span><b>' + intToIp(wildcard) + '</b></div>' +
        '<div class="kv-row"><span>بیت شبکه / میزبان</span><b>' + prefix + ' / ' + (32 - prefix) + '</b></div>' +
        '<div class="kv-row"><span>اولین میزبان</span><b>' + (usable > 0 ? intToIp(firstHost) : '—') + '</b></div>' +
        '<div class="kv-row"><span>آخرین میزبان</span><b>' + (usable > 0 ? intToIp(lastHost) : '—') + '</b></div>' +
        '<div class="kv-row"><span>آدرس شبکه</span><b>' + intToIp(network) + '</b></div>' +
        '<div class="kv-row"><span>آدرس برادکست</span><b>' + intToIp(broadcast) + '</b></div>';

      lastResult = [
        'IP: ' + intToIp(ipInt),
        'CIDR: ' + intToIp(network) + '/' + prefix,
        'Network: ' + intToIp(network),
        'Broadcast: ' + intToIp(broadcast),
        'Netmask: ' + intToIp(mask),
        'Wildcard: ' + intToIp(wildcard),
        'Host range: ' + (usable > 0 ? intToIp(firstHost) + ' - ' + intToIp(lastHost) : '—'),
        'Usable hosts: ' + usable,
        'Total addresses: ' + total,
      ].join('\n');
    }

    $('#subnetInput').addEventListener('input', calculate);
    $('#subnetPrefix').addEventListener('input', () => {
      const ipPart = $('#subnetInput').value.split('/')[0].trim() || '192.168.1.10';
      $('#subnetInput').value = ipPart + '/' + ($('#subnetPrefix').value || '0');
      calculate();
    });
    root.querySelectorAll('[data-subnet-example]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#subnetInput').value = btn.dataset.subnetExample;
        calculate();
      });
    });
    $('#subnetCopy').addEventListener('click', () => {
      if (!lastResult) { toast('نتیجهٔ معتبری برای کپی وجود ندارد', 'err'); return; }
      copy(lastResult);
    });
    calculate();
  }

  /* ============================ storage ============================ */
  function formatDuration(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '—';
    if (seconds < 1) return formatNum(seconds * 1000, 0) + ' میلی‌ثانیه';
    if (seconds < 60) return formatNum(seconds, 2) + ' ثانیه';
    if (seconds < 3600) {
      const min = Math.floor(seconds / 60);
      return formatNum(min, 0) + ' دقیقه و ' + formatNum(seconds % 60, 0) + ' ثانیه';
    }
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return formatNum(hours, 0) + ' ساعت و ' + formatNum(mins, 0) + ' دقیقه';
  }

  function renderStorage(root) {
    const units = [
      ['B', 1, 'بایت'],
      ['KB', 1e3, 'کیلوبایت اعشاری'],
      ['MB', 1e6, 'مگابایت اعشاری'],
      ['GB', 1e9, 'گیگابایت اعشاری'],
      ['TB', 1e12, 'ترابایت اعشاری'],
      ['PB', 1e15, 'پتابایت اعشاری'],
      ['KiB', 1024, 'کیبی‌بایت'],
      ['MiB', Math.pow(1024, 2), 'مبی‌بایت'],
      ['GiB', Math.pow(1024, 3), 'گیبی‌بایت'],
      ['TiB', Math.pow(1024, 4), 'تبی‌بایت'],
      ['PiB', Math.pow(1024, 5), 'پیبی‌بایت'],
    ];

    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div class="field"><label class="label" for="storageInput">مقدار</label><input id="storageInput" class="mono" value="1" inputmode="decimal" /></div>' +
          '<div class="field"><label class="label" for="storageUnit">واحد</label><select id="storageUnit">' +
            units.map((unit, i) => '<option value="' + i + '"' + (unit[0] === 'GB' ? ' selected' : '') + '>' + unit[0] + ' — ' + unit[2] + '</option>').join('') +
          '</select></div>' +
        '</div>' +
        '<div class="base-grid" id="storageCards" style="margin-top:12px"></div>' +
        '<div class="divider"></div>' +
        '<div class="section-title">' + icon('zap') + 'زمان انتقال تقریبی<span class="sub">با سرعت واقعی شبکه</span></div>' +
        '<div class="calc-row">' +
          '<div class="field"><label class="label" for="storageSpeed">سرعت اتصال (Mbps)</label><input id="storageSpeed" class="mono" type="number" min="1" step="1" value="100" /></div>' +
          '<div class="calc-result" id="storageTime" style="margin-top:0"></div>' +
        '</div>' +
        '<div class="note info" style="margin-top:13px">' + icon('disk') +
          '<div>واحدهای اعشاری (KB، MB، GB) بر پایهٔ ۱۰۰۰ هستند و واحدهای باینری (KiB، MiB، GiB) بر پایهٔ ۱۰۲۴. سازندگان حافظه معمولاً واحد اعشاری و سیستم‌عامل واحد باینری را نشان می‌دهد؛ ریشهٔ اختلاف ظاهر حافظه همین است.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function trimForCopy(n) {
      if (!isFinite(n)) return '0';
      return String(Number(n.toPrecision(12)));
    }

    function update() {
      const value = toEnNumber($('#storageInput').value);
      const unit = units[Number($('#storageUnit').value)] || units[3];
      if (value == null || value < 0) {
        $('#storageCards').innerHTML = '<div class="help">مقدار معتبر و نامنفی وارد کن.</div>';
        $('#storageTime').innerHTML = '<span class="help">—</span>';
        return;
      }
      const bytes = value * unit[1];
      const cards = [
        ['بایت', 'B', bytes],
        ['کیلوبایت', 'KB', bytes / 1e3],
        ['مگابایت', 'MB', bytes / 1e6],
        ['گیگابایت', 'GB', bytes / 1e9],
        ['ترابایت', 'TB', bytes / 1e12],
        ['پتابایت', 'PB', bytes / 1e15],
        ['کیبی‌بایت', 'KiB', bytes / 1024],
        ['مبی‌بایت', 'MiB', bytes / Math.pow(1024, 2)],
        ['گیبی‌بایت', 'GiB', bytes / Math.pow(1024, 3)],
        ['تبی‌بایت', 'TiB', bytes / Math.pow(1024, 4)],
        ['پیبی‌بایت', 'PiB', bytes / Math.pow(1024, 5)],
      ];
      $('#storageCards').innerHTML = cards.map((card) => {
        const shown = card[0] === 'بایت' ? formatNum(card[2], 0) : formatNum(card[2], 6);
        const copyValue = trimForCopy(card[2]);
        return '<div class="base-card"><div class="bc-label"><span>' + card[0] + ' · ' + card[1] + '</span><button type="button" class="inline-copy" data-copy="' + copyValue + '" aria-label="کپی">' + icon('copy') + '</button></div><div class="bc-val">' + shown + '</div></div>';
      }).join('');

      const speed = Number($('#storageSpeed').value);
      if (!(speed > 0)) {
        $('#storageTime').innerHTML = '<span class="help">سرعت را وارد کن</span>';
        return;
      }
      const seconds = (bytes * 8) / (speed * 1000000);
      $('#storageTime').innerHTML = '<span class="help">با سرعت ' + formatNum(speed, 0) + ' Mbps</span><b>' + formatDuration(seconds) + '</b><small>برای ' + formatNum(bytes, 0) + ' بایت</small>';
    }

    $('#storageInput').addEventListener('input', update);
    $('#storageUnit').addEventListener('change', update);
    $('#storageSpeed').addEventListener('input', update);
    update();
  }

  /* ============================ percent ============================ */
  function renderPercent(root) {
    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div class="base-card" style="padding:16px">' +
            '<div class="section-title">' + icon('percent') + 'درصد از یک عدد</div>' +
            '<div class="calc-row"><div class="field"><label class="label" for="p1p">درصد</label><input id="p1p" class="mono" value="25" inputmode="decimal" /></div><div class="field"><label class="label" for="p1v">از عدد</label><input id="p1v" class="mono" value="80" inputmode="decimal" /></div></div>' +
            '<div class="calc-result" id="p1out"><span>نتیجه</span><b>—</b></div>' +
            '<div class="help" style="margin-top:7px">فرمول: درصد × عدد ÷ ۱۰۰</div>' +
          '</div>' +
          '<div class="base-card" style="padding:16px">' +
            '<div class="section-title">' + icon('percent') + 'چند درصد از عدد</div>' +
            '<div class="calc-row"><div class="field"><label class="label" for="p2a">عدد اول</label><input id="p2a" class="mono" value="15" inputmode="decimal" /></div><div class="field"><label class="label" for="p2b">عدد کل</label><input id="p2b" class="mono" value="60" inputmode="decimal" /></div></div>' +
            '<div class="calc-result" id="p2out"><span>نتیجه</span><b>—</b></div>' +
            '<div class="help" style="margin-top:7px">فرمول: عدد اول ÷ عدد کل × ۱۰۰</div>' +
          '</div>' +
          '<div class="base-card" style="padding:16px">' +
            '<div class="section-title">' + icon('refresh') + 'تغییر درصدی</div>' +
            '<div class="calc-row"><div class="field"><label class="label" for="p3a">از</label><input id="p3a" class="mono" value="200" inputmode="decimal" /></div><div class="field"><label class="label" for="p3b">به</label><input id="p3b" class="mono" value="250" inputmode="decimal" /></div></div>' +
            '<div class="calc-result" id="p3out"><span>نتیجه</span><b>—</b></div>' +
            '<div class="help" style="margin-top:7px">افزایش یا کاهش نسبت به مقدار اولیه</div>' +
          '</div>' +
          '<div class="base-card" style="padding:16px">' +
            '<div class="section-title">' + icon('percent') + 'افزایش / کاهش</div>' +
            '<div class="calc-row"><div class="field"><label class="label" for="p4v">مقدار</label><input id="p4v" class="mono" value="1000000" inputmode="decimal" /></div><div class="field"><label class="label" for="p4p">درصد</label><input id="p4p" class="mono" value="9" inputmode="decimal" /></div></div>' +
            '<div class="field" style="margin-top:8px"><select id="p4dir"><option value="add">افزایش درصدی</option><option value="sub">کاهش درصدی</option></select></div>' +
            '<div class="calc-result" id="p4out"><span>نتیجه</span><b>—</b></div>' +
          '</div>' +
        '</div>' +
        '<div class="note info" style="margin-top:14px">' + icon('percent') +
          '<div>برای محاسبهٔ مالیات، تخفیف، رشد فروش یا سود و زیان مناسب است. اعداد اعشاری و ارقام فارسی هم پذیرفته می‌شوند. نتایج به‌صورت زنده و محلی محاسبه می‌شوند.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function out(id, value, suffix, cls) {
      const box = $(id);
      if (value == null || !isFinite(value)) {
        box.innerHTML = '<span>نتیجه</span><b>—</b>';
        return;
      }
      box.innerHTML = '<span>نتیجه</span><b' + (cls ? ' style="color:' + cls + '"' : '') + '>' + formatNum(value, 6) + (suffix || '') + '</b>';
    }

    function calc() {
      const p1p = toEnNumber($('#p1p').value);
      const p1v = toEnNumber($('#p1v').value);
      out('#p1out', p1p != null && p1v != null ? (p1p * p1v) / 100 : null, '');

      const p2a = toEnNumber($('#p2a').value);
      const p2b = toEnNumber($('#p2b').value);
      out('#p2out', p2a != null && p2b ? (p2a / p2b) * 100 : null, '٪');

      const p3a = toEnNumber($('#p3a').value);
      const p3b = toEnNumber($('#p3b').value);
      let change = null;
      if (p3a != null && p3b != null && p3a !== 0) change = ((p3b - p3a) / Math.abs(p3a)) * 100;
      const changeCls = change == null ? '' : change > 0 ? '#34d399' : change < 0 ? '#fca5a5' : '';
      out('#p3out', change, '٪', changeCls);

      const p4v = toEnNumber($('#p4v').value);
      const p4p = toEnNumber($('#p4p').value);
      let result = null;
      if (p4v != null && p4p != null) {
        result = $('#p4dir').value === 'sub' ? p4v * (1 - p4p / 100) : p4v * (1 + p4p / 100);
      }
      out('#p4out', result, '');
    }

    ['p1p', 'p1v', 'p2a', 'p2b', 'p3a', 'p3b', 'p4v', 'p4p'].forEach((id) => $('#' + id).addEventListener('input', calc));
    $('#p4dir').addEventListener('change', calc);
    calc();
  }

  /* ============================ register ============================ */
  CloBox.register({
    id: 'ip',
    title: 'آی‌پی من',
    icon: 'globe',
    cat: 'net',
    short: 'نمایش آی‌پی عمومی، موقعیت تقریبی، ارائه‌دهنده و اطلاعات مرورگر.',
    desc: 'آی‌پی عمومی‌ات را ببین، کشور و شهر تقریبی، سرویس‌دهنده و ASN را بررسی کن و اطلاعات مرورگر و دستگاه را بدون ارسال جایی ببین.',
    tags: ['IP', 'Location', 'Browser'],
    keywords: 'ip آی پی آی‌پی موقعیت country isp مرورگر network',
    render: renderIp,
  });

  CloBox.register({
    id: 'subnet',
    title: 'ماشین‌حساب زیرشبکه',
    icon: 'network',
    cat: 'net',
    short: 'محاسبهٔ آدرس شبکه، برادکست، ماسک و محدودهٔ میزبان‌ها از روی CIDR.',
    desc: 'یک آدرس IPv4 با پیشوند CIDR وارد کن تا آدرس شبکه، برادکست، ماسک، وایلدکارد، تعداد میزبان‌ها و محدودهٔ قابل استفاده را ببینی.',
    tags: ['IPv4', 'CIDR', 'Netmask'],
    keywords: 'subnet subnetting زیرشبکه cidr netmask broadcast ipv4 ماسک',
    render: renderSubnet,
  });

  CloBox.register({
    id: 'storage',
    title: 'حجم داده',
    icon: 'disk',
    cat: 'calc',
    short: 'تبدیل بایت به کیلو، مگا، گیگا و واحدهای باینری با زمان انتقال.',
    desc: 'حجم داده را بین واحدهای اعشاری و باینری تبدیل کن و ببین با سرعت مشخصی مثل ۱۰۰ مگابیت، انتقال آن چقدر طول می‌کشد.',
    tags: ['Storage', 'MB', 'Mbps'],
    keywords: 'storage حجم داده بایت کیلوبایت مگابایت گیگابایت دانلود سرعت',
    render: renderStorage,
  });

  CloBox.register({
    id: 'percent',
    title: 'ماشین‌حساب درصد',
    icon: 'percent',
    cat: 'calc',
    short: 'چهار محاسبهٔ پرکاربرد درصد، افزایش و کاهش در یک صفحه.',
    desc: 'درصد از عدد، سهم درصدی، تغییر بین دو عدد و افزایش یا کاهش درصدی را سریع حساب کن؛ برای تخفیف، مالیات و رشد مناسب است.',
    tags: ['درصد', 'تخفیف', 'رشد'],
    keywords: 'percent درصد محاسبه تخفیف مالیات افزایش کاهش',
    render: renderPercent,
  });
})();
