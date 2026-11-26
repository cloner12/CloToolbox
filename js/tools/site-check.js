(function () {
  'use strict';
  const { register, icon, copy } = window.CloBox;

  function parseTarget(text) {
    const value = text.trim();
    if (!value) throw Error('دامنه یا آدرس سایت را وارد کن.');
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : 'https://' + value);
    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname || url.username || url.password) {
      throw Error('یک آدرس HTTP یا HTTPS بدون نام کاربری و گذرواژه وارد کن.');
    }
    return url;
  }

  async function measureHttp(target, signal) {
    const options = { credentials: 'omit', redirect: 'follow', cache: 'no-store', referrerPolicy: 'no-referrer', signal };
    let started = performance.now();
    try {
      const response = await fetch(target, { ...options, method: 'HEAD' });
      if (response.status !== 405 && response.status !== 501) {
        return { response, elapsed: Math.round(performance.now() - started) };
      }
    } catch (error) {
      if (signal.aborted || !(error instanceof TypeError)) throw error;
    }
    started = performance.now();
    const response = await fetch(target, { ...options, method: 'GET', mode: 'no-cors' });
    const elapsed = Math.round(performance.now() - started);
    if (response.body) void response.body.cancel().catch(() => {});
    return { response, elapsed };
  }

  function render(root) {
    root.innerHTML = `<form class="surface clobox-file"><div class="field"><label class="label" for="scTarget">آدرس سایت یا دامنه</label>
      <input id="scTarget" type="text" dir="ltr" inputmode="url" placeholder="example.com" required></div>
      <div class="field"><label class="label" for="scMode">نوع بررسی</label><select id="scMode"><option value="http">زمان پاسخ HTTP</option><option value="dns">رکوردهای DNS</option><option value="url">ساختار و نشانه‌های آدرس</option></select></div>
      <div class="field" id="scDnsField" hidden><label class="label" for="scDnsType">نوع رکورد DNS</label><select id="scDnsType"><option>A</option><option>AAAA</option><option>MX</option><option>TXT</option><option>NS</option><option>CNAME</option><option>CAA</option></select></div>
      <div class="row"><button class="btn btn-primary">بررسی</button><button type="button" class="btn btn-ghost" id="scCopy">${icon('copy')} کپی نتیجه</button><span class="help" role="status"></span></div>
      <p class="help" id="scHint"></p><div id="scOut" class="output clobox-diff" dir="auto"></div></form>`;
    const $ = (id) => root.querySelector('#sc' + id);
    const form = root.querySelector('form');
    const button = form.querySelector('button');
    const status = form.querySelector('[role=status]');
    let controller;
    function updateMode() {
      const mode = $('Mode').value;
      $('DnsField').hidden = mode !== 'dns';
      $('Hint').textContent = {
        http: 'زمان رسیدن پاسخ HTTP از همین مرورگر اندازه‌گیری می‌شود. برای پینگ ICMP از دستور ping در ترمینال استفاده کن.',
        dns: 'فقط نام دامنه و نوع رکورد برای Google Public DNS فرستاده می‌شود.',
        url: 'آدرس فقط در مرورگر تجزیه می‌شود و هیچ درخواستی به سایت ارسال نمی‌شود.',
      }[mode];
    }
    $('Mode').onchange = updateMode;
    $('Copy').onclick = () => copy($('Out').textContent);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const mode = $('Mode').value;
      const type = $('DnsType').value;
      const label = window.CloBoxLocale?.text || ((value) => value);
      const browserHeaders = ['content-type', 'cache-control', 'content-length', 'strict-transport-security', 'content-security-policy', 'x-content-type-options'];
      $('Out').textContent = '';
      status.textContent = 'در حال بررسی…';
      button.disabled = true;
      controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      let target;
      try {
        target = parseTarget($('Target').value);
        const fields = [];
        if (mode === 'url') {
          fields.push(`${label('دامنه')}  ${target.hostname}`, `${label('پروتکل')}  ${target.protocol.slice(0, -1)}`,
            `${label('پورت')}  ${target.port || (target.protocol === 'https:' ? '443' : '80')}`,
            `${label('مسیر')}  ${target.pathname}`, `${label('تعداد پارامترها')}  ${Array.from(target.searchParams).length}`);
          if (target.protocol === 'http:') fields.push(label('این آدرس از HTTP استفاده می‌کند.'));
          if (target.hostname.split('.').some((part) => part.startsWith('xn--'))) fields.push(label('دامنه شامل برچسب Punycode است. املای آدرس را بررسی کن.'));
        } else if (mode === 'dns') {
          const query = new URLSearchParams({ name: target.hostname, type, edns_client_subnet: '0.0.0.0/0' });
          const response = await fetch('https://dns.google/resolve?' + query, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
          if (!response.ok) throw Error('سرویس DNS پاسخ معتبر نداد.');
          const result = await response.json();
          fields.push(`DNS status  ${result.Status}`, `DNSSEC AD  ${Boolean(result.AD)}`);
          if (!result.Answer?.length) fields.push(label('رکوردی برای این درخواست برنگشت.'));
          const names = { 1: 'A', 28: 'AAAA', 15: 'MX', 16: 'TXT', 2: 'NS', 5: 'CNAME', 257: 'CAA' };
          for (const record of result.Answer || []) fields.push(`${record.name}  ${names[record.type] || record.type}  TTL ${record.TTL}  ${record.data}`);
        } else {
          const { response, elapsed } = await measureHttp(target, controller.signal);
          fields.push(`${label('زمان پاسخ HTTP')}  ${elapsed} ms`);
          if (response.status) {
            fields.push(`HTTP  ${response.status}`);
            for (const key of browserHeaders) if (response.headers.has(key)) fields.push(`${key}  ${response.headers.get(key)}`);
          } else fields.push(label('مرورگر وضعیت و هدرهای این پاسخ را در اختیار ابزار نگذاشت.'));
        }
        $('Out').textContent = fields.join('\n');
        status.textContent = 'بررسی کامل شد.';
      } catch (error) {
        if (mode === 'http' && target && (controller.signal.aborted || error instanceof TypeError)) {
          status.textContent = controller.signal.aborted ? 'مهلت پاسخ تمام شد.' : 'مرورگر نتوانست زمان پاسخ HTTP را اندازه بگیرد.';
          const host = target.hostname.replace(/^\[|\]$/g, '');
          const hint = label('این نتیجه برای تعیین وضعیت سایت کافی نیست. برای پینگ ICMP، دستور زیر را در ترمینال اجرا کن.');
          $('Out').textContent = /^[a-z0-9][a-z0-9.:-]*$/i.test(host) ? `${hint}\n\nping ${host}` : '';
        } else {
          status.textContent = controller.signal.aborted ? 'مهلت پاسخ تمام شد.' : !target && error instanceof TypeError
            ? 'یک آدرس معتبر وارد کن.'
            : error instanceof TypeError ? 'اتصال برقرار نشد یا مرورگر درخواست را محدود کرد.' : error.message;
        }
      } finally {
        clearTimeout(timeout);
        button.disabled = false;
      }
    };
    updateMode();
    return () => controller?.abort();
  }

  register({ id: 'site-check', cat: 'net', icon: 'network', title: 'بررسی سایت و DNS',
    short: 'زمان پاسخ HTTP، رکوردهای DNS و بررسی ساختار آدرس سایت.',
    desc: 'زمان پاسخ سایت را ببین، رکوردهای DNS را بخوان و آدرس را بررسی کن.',
    keywords: 'ping latency domain dns headers security پینگ دامنه هدر امنیت', render });
})();
