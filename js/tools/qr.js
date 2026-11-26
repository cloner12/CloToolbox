(function () {
  'use strict';
  const { icon, esc, copy, toast, download, debounce, roundRect } = window.CloBox;

  const TYPES = [
    { id: 'text', label: 'متن / لینک', icon: 'link' },
    { id: 'wifi', label: 'وای‌فای', icon: 'wifi' },
    { id: 'vcard', label: 'مخاطب', icon: 'id' },
    { id: 'email', label: 'ایمیل', icon: 'mail' },
    { id: 'sms', label: 'پیامک', icon: 'phone' },
    { id: 'tel', label: 'تماس', icon: 'phone' },
    { id: 'geo', label: 'موقعیت', icon: 'pin' },
  ];

  const THEMES = [
    { id: 'ocean', name: 'اقیانوس', c1: '#1d4ed8', c2: '#0891b2', bg: '#ffffff' },
    { id: 'violet', name: 'بنفش', c1: '#6d28d9', c2: '#be185d', bg: '#ffffff' },
    { id: 'forest', name: 'جنگل', c1: '#047857', c2: '#14532d', bg: '#f7fdf9' },
    { id: 'sunset', name: 'غروب', c1: '#b45309', c2: '#be123c', bg: '#fffaf5' },
    { id: 'night', name: 'شب', c1: '#0f172a', c2: '#1e3a8a', bg: '#eef4ff' },
    { id: 'gold', name: 'طلایی', c1: '#78350f', c2: '#a16207', bg: '#fffdf5' },
  ];

  function register() {
    CloBox.register({
      id: 'qr',
      title: 'کیوآر استودیو',
      icon: 'qr',
      cat: 'qr',
      short: 'ساخت کیوآر گرادیانی و خوشگل با لوگو، خواندن از عکس یا دوربین، و تبدیل وای‌فای و مخاطب به کد.',
      desc: 'کیوآر دلخواهت را بساز، شکل و رنگش را عوض کن، لوگو بگذار، از عکس یا دوربین بخوان و محتوای آماده مثل وای‌فای، مخاطب، ایمیل و موقعیت را به کیوآر تبدیل کن.',
      tags: ['ساخت', 'خواندن', 'وای‌فای', 'لوگو'],
      keywords: 'qrcode qr کیو آر کد بارکد اسکنر scanner wifi vcard',
      render,
    });
  }

  function render(root) {
    const content = {
      text: 'https://example.com',
      ssid: 'CloBox-WiFi',
      wifiPass: '',
      wifiEnc: 'WPA',
      wifiHidden: false,
      name: 'CloBox',
      org: '',
      vPhone: '',
      vEmail: '',
      vUrl: 'https://example.com',
      emailTo: '',
      emailSubject: '',
      emailBody: '',
      smsNumber: '',
      smsMessage: '',
      tel: '',
      lat: '35.6892',
      lng: '51.3890',
    };

    const opts = {
      type: 'text',
      dot: 'square',
      eye: 'square',
      c1: '#1d4ed8',
      c2: '#0891b2',
      bg: '#ffffff',
      transparent: false,
      margin: 4,
      ecc: 'M',
      logoSize: 18,
      size: 1024,
    };

    let qr = null;
    let payload = '';
    let logoImg = null;
    let logoName = '';
    let camStream = null;
    let camRaf = null;
    let lastScanTime = 0;
    let lastScanData = '';
    let destroyed = false;

    root.innerHTML =
      '<div class="surface">' +
        '<div class="seg wide tool-tabs" id="qrTabs">' +
          '<button type="button" class="active" data-qr-tab="make">' + icon('qr') + 'ساخت کیوآر</button>' +
          '<button type="button" data-qr-tab="read">' + icon('camera') + 'خواندن کیوآر</button>' +
        '</div>' +

        '<div class="tab-pane" id="qrMakePane">' +
          '<div class="qr-layout">' +
            '<div class="qr-form">' +
              '<div class="section-title">' + icon('spark') + 'محتوا<span class="sub">چه چیزی داخل کد باشد؟</span></div>' +
              '<div class="content-type-grid" id="qrTypes">' + TYPES.map((t) =>
                '<button type="button" data-type="' + t.id + '" class="' + (opts.type === t.id ? 'active' : '') + '">' + icon(t.icon) + '<span>' + t.label + '</span></button>'
              ).join('') + '</div>' +
              '<div id="qrFields"></div>' +
              '<div class="divider"></div>' +
              '<div class="section-title">' + icon('color') + 'ظاهر کیوآر<span class="sub">خوشگلش کن</span></div>' +
              '<div class="row" style="justify-content:space-between;margin-bottom:10px">' +
                '<span class="tiny muted-2">تم آماده</span>' +
                '<div class="theme-dots" id="qrThemes">' + THEMES.map((t) =>
                  '<button type="button" class="theme-dot' + (t.id === 'ocean' ? ' active' : '') + '" data-theme="' + t.id + '" title="' + t.name + '" aria-label="تم ' + t.name + '" style="background:linear-gradient(135deg,' + t.c1 + ',' + t.c2 + ')"></button>'
                ).join('') + '</div>' +
              '</div>' +
              '<div class="grid-2">' +
                '<div class="field"><label class="label" for="qrDot">شکل ماژول‌ها</label><select id="qrDot">' +
                  '<option value="square" selected>مربع</option><option value="dots">دایره‌ای</option>' +
                '</select></div>' +
                '<div class="field"><label class="label" for="qrEye">شکل گوشه‌ها</label><select id="qrEye">' +
                  '<option value="square" selected>مربع</option><option value="rounded">گرد</option><option value="circle">دایره‌ای</option>' +
                '</select></div>' +
              '</div>' +
              '<div class="color-row">' +
                '<div class="field"><label class="label" for="qrC1">رنگ اول</label><input type="color" id="qrC1" value="' + opts.c1 + '" /></div>' +
                '<div class="field"><label class="label" for="qrC2">رنگ دوم</label><input type="color" id="qrC2" value="' + opts.c2 + '" /></div>' +
              '</div>' +
              '<div class="field">' +
                '<div class="label"><span>پس‌زمینه</span><label class="switch"><input type="checkbox" id="qrTransparent" /><span class="track"></span><span>شفاف</span></label></div>' +
                '<input type="color" id="qrBg" value="' + opts.bg + '" />' +
              '</div>' +
              '<div class="grid-2">' +
                '<div class="field"><label class="label">حاشیه (Quiet Zone)<span class="hint-txt">ماژول</span></label>' +
                  '<div class="slider-row"><input type="range" id="qrMargin" min="0" max="8" value="' + opts.margin + '" /><span class="slider-val" id="qrMarginVal">' + opts.margin + '</span></div></div>' +
                '<div class="field"><label class="label" for="qrEcc">تصحیح خطا</label><select id="qrEcc">' +
                  '<option value="L">L — کم (۷٪)</option><option value="M" selected>M — متوسط (۱۵٪)</option><option value="Q">Q — بالا (۲۵٪)</option><option value="H">H — حداکثر (۳۰٪)</option>' +
                '</select></div>' +
              '</div>' +
              '<div class="field">' +
                '<div class="label"><span>لوگو وسط کد</span><span class="hint-txt">اختیاری · PNG شفاف</span></div>' +
                '<div class="row">' +
                  '<button type="button" class="btn btn-ghost btn-sm" id="qrLogoBtn">' + icon('image') + 'انتخاب لوگو</button>' +
                  '<button type="button" class="btn btn-danger btn-sm" id="qrLogoRemove" hidden>' + icon('trash') + 'حذف لوگو</button>' +
                  '<span class="help" id="qrLogoName">بدون لوگو</span>' +
                  '<input type="file" id="qrLogoFile" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden />' +
                '</div>' +
              '</div>' +
              '<div class="field" id="qrLogoSizeField" hidden>' +
                '<label class="label">اندازه لوگو<span class="slider-val" id="qrLogoSizeVal">۱۸٪</span></label>' +
                '<input type="range" id="qrLogoSize" min="10" max="24" value="18" />' +
              '</div>' +
              '<div class="field"><label class="label" for="qrSize">اندازه فایل خروجی</label><select id="qrSize">' +
                '<option value="512">۵۱۲ پیکسل</option><option value="1024" selected>۱۰۲۴ پیکسل</option><option value="2048">۲۰۴۸ پیکسل</option>' +
              '</select></div>' +
            '</div>' +

            '<div class="qr-preview">' +
              '<div class="qr-stage" id="qrStage"><canvas id="qrCanvas"></canvas><div class="empty-state" id="qrError" hidden></div></div>' +
              '<div class="qr-actions">' +
                '<button type="button" class="btn btn-primary" id="qrPng">' + icon('download') + 'دانلود PNG</button>' +
                '<button type="button" class="btn btn-ghost" id="qrSvg">' + icon('code') + 'دانلود SVG</button>' +
                '<button type="button" class="btn btn-ghost" id="qrCopyImg">' + icon('copy') + 'کپی تصویر</button>' +
                '<button type="button" class="btn btn-ghost" id="qrCopyData">' + icon('link') + 'کپی محتوا</button>' +
              '</div>' +
              '<div class="qr-meta" id="qrMeta"></div>' +
              '<div class="note info" style="margin-top:12px">' + icon('spark') +
                '<div>برای اسکن بهتر، حاشیه را کم نکن و اگر لوگو گذاشتی سطح تصحیح خطا را روی <b>H</b> بگذار. متن‌های کوتاه‌تر، کد درشت‌تر و خواناتر می‌سازند.</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="tab-pane" id="qrReadPane" hidden>' +
          '<div class="qr-layout">' +
            '<div>' +
              '<div class="section-title">' + icon('upload') + 'از روی عکس<span class="sub">PNG، JPG یا اسکرین‌شات</span></div>' +
              '<label class="dropzone" id="qrDrop">' +
                '<input type="file" id="qrFile" accept="image/*" hidden />' +
                '<span class="dz-ico">' + icon('image') + '</span>' +
                '<h4>عکس کیوآر را بکش و رها کن</h4>' +
                '<p>یا کلیک کن تا فایل انتخاب شود — می‌توانی مستقیم از کلیپ‌بورد Paste کنی (Ctrl+V)</p>' +
              '</label>' +
              '<div id="scanPreview" style="margin-top:10px"></div>' +
              '<div id="scanResult" style="margin-top:10px"></div>' +
            '</div>' +
            '<div>' +
              '<div class="section-title">' + icon('camera') + 'با دوربین<span class="sub">زنده</span></div>' +
              '<div class="camera-wrap" id="camWrap">' +
                '<video id="qrVideo" playsinline muted hidden></video>' +
                '<div class="camera-placeholder" id="camPlaceholder">' + icon('camera') +
                  '<div>برای اسکن، دوربین را روشن کن<br /><small>به مجوز دوربین نیاز دارد · HTTPS یا localhost</small></div>' +
                '</div>' +
                '<div class="camera-frame" id="camFrame" hidden></div>' +
              '</div>' +
              '<div class="row" style="margin-top:10px">' +
                '<button type="button" class="btn btn-primary btn-sm" id="camStart">' + icon('camera') + 'روشن کردن دوربین</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="camStop" hidden>' + icon('stop') + 'توقف</button>' +
              '</div>' +
              '<div class="scan-status" id="camStatus"><span class="status-dot"></span><span>دوربین خاموش است</span></div>' +
              '<div class="note info" style="margin-top:12px">' + icon('shield') +
                '<div>تصویر دوربین هیچ‌جا ارسال نمی‌شود؛ اسکن کاملاً روی همین دستگاه انجام می‌شود.</div>' +
              '</div>' +
              '<canvas id="camCanvas" hidden></canvas>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const $ = (sel) => root.querySelector(sel);
    const $$ = (sel) => Array.from(root.querySelectorAll(sel));
    const fieldsEl = $('#qrFields');
    const canvas = $('#qrCanvas');
    const stage = $('#qrStage');
    const errorEl = $('#qrError');
    const metaEl = $('#qrMeta');

    const schedule = debounce(() => renderQR(), 150);

    function switchTab(tab) {
      $$('[data-qr-tab]').forEach((b) => b.classList.toggle('active', b.dataset.qrTab === tab));
      $('#qrMakePane').hidden = tab !== 'make';
      $('#qrReadPane').hidden = tab !== 'read';
      if (tab !== 'read') stopCamera(true);
      if (tab === 'make' && !qr) renderQR();
    }

    function renderTypeButtons() {
      $$('#qrTypes [data-type]').forEach((b) => b.classList.toggle('active', b.dataset.type === opts.type));
    }

    function renderFields() {
      fieldsEl.innerHTML = fieldsHTML();
    }

    function fieldsHTML() {
      switch (opts.type) {
        case 'wifi':
          return '<div class="grid-2">' +
            '<div class="field"><label class="label" for="cf_ssid">نام شبکه (SSID)</label><input id="cf_ssid" data-cfield="ssid" value="' + esc(content.ssid) + '" placeholder="WiFi-Home" /></div>' +
            '<div class="field"><label class="label" for="cf_wifipass">رمز شبکه</label><input id="cf_wifipass" data-cfield="wifiPass" value="' + esc(content.wifiPass) + '" placeholder="••••••••" /></div>' +
            '</div>' +
            '<div class="grid-2">' +
            '<div class="field"><label class="label" for="cf_wifienc">رمزنگاری</label><select id="cf_wifienc" data-cfield="wifiEnc">' +
              ['WPA', 'WEP', 'nopass'].map((v) => '<option value="' + v + '"' + (content.wifiEnc === v ? ' selected' : '') + '>' + (v === 'nopass' ? 'بدون رمز' : v) + '</option>').join('') +
            '</select></div>' +
            '<div class="field"><label class="label">شبکه مخفی</label><label class="check" style="height:40px"><input type="checkbox" data-cfield="wifiHidden"' + (content.wifiHidden ? ' checked' : '') + ' /> بله، SSID مخفی است</label></div>' +
            '</div>' +
            '<div class="help">گوشی هنگام اسکن، این شبکه را شناسایی و پیشنهاد اتصال می‌دهد. برای رمزهای ساده از WPA استفاده کن.</div>';

        case 'vcard':
          return '<div class="grid-2">' +
            '<div class="field"><label class="label" for="cf_name">نام و نام خانوادگی</label><input id="cf_name" data-cfield="name" value="' + esc(content.name) + '" placeholder="مثلاً علی رضایی" /></div>' +
            '<div class="field"><label class="label" for="cf_org">شرکت / سازمان</label><input id="cf_org" data-cfield="org" value="' + esc(content.org) + '" placeholder="CloBox" /></div>' +
            '</div>' +
            '<div class="grid-2">' +
            '<div class="field"><label class="label" for="cf_vphone">موبایل</label><input id="cf_vphone" data-cfield="vPhone" value="' + esc(content.vPhone) + '" placeholder="09120000000" class="ltr" /></div>' +
            '<div class="field"><label class="label" for="cf_vemail">ایمیل</label><input id="cf_vemail" data-cfield="vEmail" value="' + esc(content.vEmail) + '" placeholder="name@example.com" class="ltr" /></div>' +
            '</div>' +
            '<div class="field"><label class="label" for="cf_vurl">وب‌سایت</label><input id="cf_vurl" data-cfield="vUrl" value="' + esc(content.vUrl) + '" placeholder="https://example.com" class="ltr" /></div>' +
            '<div class="help">با اسکن، کارت مخاطب ساخته می‌شود و می‌توانی مستقیم ذخیره‌اش کنی.</div>';

        case 'email':
          return '<div class="field"><label class="label" for="cf_emailto">ایمیل گیرنده</label><input id="cf_emailto" data-cfield="emailTo" type="text" value="' + esc(content.emailTo) + '" placeholder="hello@example.com" class="ltr" /></div>' +
            '<div class="field"><label class="label" for="cf_emailsubject">موضوع</label><input id="cf_emailsubject" data-cfield="emailSubject" value="' + esc(content.emailSubject) + '" placeholder="سلام!" /></div>' +
            '<div class="field"><label class="label" for="cf_emailbody">متن ایمیل</label><textarea id="cf_emailbody" data-cfield="emailBody" class="rtl" style="min-height:90px" placeholder="چی بنویسیم؟">' + esc(content.emailBody) + '</textarea></div>';

        case 'sms':
          return '<div class="field"><label class="label" for="cf_smsnumber">شماره موبایل</label><input id="cf_smsnumber" data-cfield="smsNumber" value="' + esc(content.smsNumber) + '" placeholder="09120000000" class="ltr" /></div>' +
            '<div class="field"><label class="label" for="cf_smsmessage">متن پیامک</label><textarea id="cf_smsmessage" data-cfield="smsMessage" class="rtl" style="min-height:90px" placeholder="سلام، این یک پیام آزمایشی است.">' + esc(content.smsMessage) + '</textarea></div>';

        case 'tel':
          return '<div class="field"><label class="label" for="cf_tel">شماره تماس</label><input id="cf_tel" data-cfield="tel" value="' + esc(content.tel) + '" placeholder="+98 21 1234 5678" class="ltr" />' +
            '<div class="help">اسکنر بلافاصله شماره‌گیر را باز می‌کند. پیش‌شماره کشور را فراموش نکن.</div></div>';

        case 'geo':
          return '<div class="grid-2">' +
            '<div class="field"><label class="label" for="cf_lat">عرض جغرافیایی (Latitude)</label><input id="cf_lat" data-cfield="lat" value="' + esc(content.lat) + '" placeholder="35.6892" class="ltr" /></div>' +
            '<div class="field"><label class="label" for="cf_lng">طول جغرافیایی (Longitude)</label><input id="cf_lng" data-cfield="lng" value="' + esc(content.lng) + '" placeholder="51.3890" class="ltr" /></div>' +
            '</div>' +
            '<div class="help">با اسکن، موقعیت روی نقشه گوشی باز می‌شود. عرض و طول را از Google Maps کپی کن.</div>';

        default:
          return '<div class="field"><label class="label" for="cf_text">متن یا لینک<span class="hint-txt">هر چیزی که اسکنر باید نشان دهد</span></label>' +
            '<textarea id="cf_text" data-cfield="text" class="rtl" placeholder="مثلاً https://example.com">' + esc(content.text) + '</textarea>' +
            '<div class="help">لینک، شماره، توکن، پیام فارسی یا هر متن دیگری. کیوآر از UTF-8 پشتیبانی می‌کند.</div></div>';
      }
    }

    function wifiEsc(value) {
      return String(value || '').replace(/([\\;,:,"])/g, '\\$1');
    }

    function vEsc(value) {
      return String(value || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    }

    function splitWifiFields(str) {
      const out = [];
      let current = '';
      let escaped = false;
      for (const ch of str) {
        if (escaped) { current += '\\' + ch; escaped = false; }
        else if (ch === '\\') escaped = true;
        else if (ch === ';') { out.push(current); current = ''; }
        else current += ch;
      }
      if (current) out.push(current);
      return out;
    }

    function buildPayload() {
      switch (opts.type) {
        case 'text':
          if (!content.text.trim()) throw new Error('متن کیوآر خالی است');
          return content.text;
        case 'wifi': {
          if (!content.ssid.trim()) throw new Error('نام شبکه (SSID) را وارد کن');
          let out = 'WIFI:T:' + (content.wifiEnc || 'WPA') + ';S:' + wifiEsc(content.ssid) + ';';
          if (content.wifiEnc !== 'nopass' && content.wifiPass) out += 'P:' + wifiEsc(content.wifiPass) + ';';
          if (content.wifiHidden) out += 'H:true;';
          return out + ';';
        }
        case 'vcard': {
          if (!content.name.trim() && !content.vPhone.trim() && !content.vEmail.trim()) {
            throw new Error('حداقل نام، شماره یا ایمیل مخاطب را وارد کن');
          }
          const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
          lines.push('N:' + vEsc(content.name) + ';;;;');
          lines.push('FN:' + vEsc(content.name || content.vPhone || content.vEmail));
          if (content.org) lines.push('ORG:' + vEsc(content.org));
          if (content.vPhone) lines.push('TEL;TYPE=CELL:' + vEsc(content.vPhone.replace(/\s/g, '')));
          if (content.vEmail) lines.push('EMAIL:' + vEsc(content.vEmail));
          if (content.vUrl) lines.push('URL:' + vEsc(content.vUrl));
          lines.push('END:VCARD');
          return lines.join('\n');
        }
        case 'email': {
          if (!content.emailTo.trim()) throw new Error('ایمیل گیرنده را وارد کن');
          const params = [];
          if (content.emailSubject) params.push('subject=' + encodeURIComponent(content.emailSubject));
          if (content.emailBody) params.push('body=' + encodeURIComponent(content.emailBody));
          return 'mailto:' + content.emailTo.trim() + (params.length ? '?' + params.join('&') : '');
        }
        case 'sms': {
          if (!content.smsNumber.trim()) throw new Error('شماره پیامک را وارد کن');
          return 'SMSTO:' + content.smsNumber.replace(/\s/g, '') + ':' + (content.smsMessage || '');
        }
        case 'tel': {
          if (!content.tel.trim()) throw new Error('شماره تماس را وارد کن');
          return 'tel:' + content.tel.replace(/[\s()-]/g, '');
        }
        case 'geo': {
          const lat = Number(content.lat);
          const lng = Number(content.lng);
          if (!content.lat.trim() || !content.lng.trim() || Number.isNaN(lat) || Number.isNaN(lng)) {
            throw new Error('عرض و طول جغرافیایی معتبر وارد کن');
          }
          return 'geo:' + lat + ',' + lng;
        }
      }
      return '';
    }

    function makeQRCode(text) {
      qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      const code = qrcode(0, opts.ecc);
      code.addData(text);
      code.make();
      return code;
    }

    function isFinderCell(r, c, n) {
      return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    }

    function isTimingCell(r, c, n) {
      return (r === 6 && c >= 8 && c < n - 8) ||
        (c === 6 && r >= 8 && r < n - 8);
    }

    function drawQRTo(target, size) {
      const ctx = target.getContext('2d');
      target.width = size;
      target.height = size;
      ctx.clearRect(0, 0, size, size);
      if (!opts.transparent) {
        ctx.fillStyle = opts.bg;
        ctx.fillRect(0, 0, size, size);
      }
      const n = qr.getModuleCount();
      const total = n + opts.margin * 2;
      const cell = size / total;
      const pad = opts.margin * cell;
      const grad = ctx.createLinearGradient(pad, pad, size - pad, size - pad);
      grad.addColorStop(0, opts.c1);
      grad.addColorStop(1, opts.c2);
      ctx.fillStyle = grad;

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!qr.isDark(r, c) || isFinderCell(r, c, n)) continue;
          const x = pad + c * cell;
          const y = pad + r * cell;
          if (isTimingCell(r, c, n)) ctx.fillRect(x, y, cell, cell);
          else drawModule(ctx, x, y, cell);
        }
      }

      const eyes = [[0, 0], [n - 7, 0], [0, n - 7]];
      eyes.forEach(([c, r]) => drawEye(ctx, pad + c * cell, pad + r * cell, cell, grad));

      if (logoImg) drawLogo(ctx, size, grad);
    }

    function drawStandardQR(target, size) {
      target.width = target.height = size;
      const ctx = target.getContext('2d');
      const n = qr.getModuleCount();
      const margin = Math.max(4, opts.margin);
      const step = Math.floor(size / (n + 2 * margin));
      const start = Math.floor((size - n * step) / 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#000';
      for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
          if (qr.isDark(row, col)) ctx.fillRect(start + col * step, start + row * step, step, step);
        }
      }
    }

    function decodeQR(pixels) {
      const { data, width, height } = pixels;
      // Canvas returns transparent pixels as transparent black. Composite
      // those pixels onto white so the quiet zone and light cells stay light.
      for (let i = 3; i < data.length; i += 4) {
        const alpha = data[i] / 255;
        if (alpha === 1) continue;
        for (let channel = i - 3; channel < i; channel++) {
          data[channel] = data[channel] * alpha + 255 * (1 - alpha);
        }
        data[i] = 255;
      }
      return jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
    }

    function drawModule(ctx, x, y, cell) {
      if (opts.dot === 'dots') {
        ctx.beginPath();
        ctx.arc(x + cell / 2, y + cell / 2, cell * 0.49, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
    }

    function eyeRadii() {
      if (opts.eye === 'circle') return [3.5, 2.5, 1.5];
      if (opts.eye === 'rounded') return [1.6, 1.05, 0.95];
      return [0, 0, 0];
    }

    function drawEye(ctx, x, y, cell, grad) {
      const w = cell * 7;
      const [outerR, innerR, centerR] = eyeRadii().map(radius => radius * cell);
      ctx.fillStyle = grad;
      roundRect(ctx, x, y, w, w, outerR);
      ctx.fill();

      if (opts.transparent) {
        ctx.globalCompositeOperation = 'destination-out';
        roundRect(ctx, x + cell, y + cell, cell * 5, cell * 5, innerR);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.fillStyle = opts.bg;
        roundRect(ctx, x + cell, y + cell, cell * 5, cell * 5, innerR);
        ctx.fill();
      }
      ctx.fillStyle = grad;
      roundRect(ctx, x + cell * 2, y + cell * 2, cell * 3, cell * 3, centerR);
      ctx.fill();
    }

    function drawLogo(ctx, size, grad) {
      const plate = size * (opts.logoSize / 100);
      const cx = size / 2;
      const cy = size / 2;
      const imgSize = plate * 0.82;
      ctx.save();
      ctx.fillStyle = opts.transparent ? '#ffffff' : opts.bg;
      roundRect(ctx, cx - plate / 2, cy - plate / 2, plate, plate, plate * 0.2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, imgSize / 2, 0, Math.PI * 2);
      ctx.clip();
      try { ctx.drawImage(logoImg, cx - imgSize / 2, cy - imgSize / 2, imgSize, imgSize); } catch (e) { /* ignore */ }
      ctx.restore();
    }

    function renderQR() {
      if (destroyed) return;
      try {
        const nextPayload = buildPayload();
        if (!nextPayload.trim()) throw new Error('محتوای کیوآر خالی است');
        const code = makeQRCode(nextPayload);
        qr = code;
        payload = nextPayload;
        drawQRTo(canvas, 640);
        const readable = decodeQR(imagePixels(canvas))?.data === payload;
        errorEl.hidden = true;
        canvas.hidden = false;
        const n = qr.getModuleCount();
        const version = (n - 17) / 4;
        const bytes = new TextEncoder().encode(payload).length;
        metaEl.innerHTML = '<span class="badge">نسخه ' + version + '</span><span class="badge">' + n + '×' + n + ' ماژول</span><span class="badge">ECC ' + opts.ecc + '</span><span>' + bytes + ' بایت</span>' + (logoImg ? '<span class="badge violet">لوگو</span>' : '');
        if (!readable) {
          const english = document.documentElement.lang === 'en';
          const note = document.createElement('span');
          note.textContent = english
            ? 'This design may be hard to scan. Try more contrast or a smaller logo.'
            : 'خواندن این طرح ممکن است سخت باشد. کنتراست را بیشتر یا لوگو را کوچک‌تر کن.';
          const standard = document.createElement('button');
          standard.type = 'button';
          standard.className = 'btn btn-ghost btn-sm';
          standard.textContent = english ? 'Download standard PNG' : 'دانلود نسخهٔ استاندارد PNG';
          standard.addEventListener('click', () => downloadPNG(true));
          metaEl.append(note, standard);
        }
      } catch (err) {
        qr = null;
        canvas.hidden = true;
        errorEl.hidden = false;
        errorEl.innerHTML = icon('qr') + '<div>' + esc(err.message || 'ساخت کیوآر ممکن نشد') + '</div>' +
          '<div class="help" style="margin-top:6px">متن را کوتاه‌تر کن، حاشیه را کم کن یا سطح تصحیح خطا را پایین بیاور.</div>';
        metaEl.innerHTML = '';
      }
    }

    function buildSVG() {
      if (!qr) return '';
      const n = qr.getModuleCount();
      const m = opts.margin;
      const total = n + m * 2;
      const gradId = 'qrGrad';
      const parts = [];
      parts.push('<svg xmlns="http://www.w3.org/2000/svg" width="' + opts.size + '" height="' + opts.size + '" viewBox="0 0 ' + total + ' ' + total + '">');
      parts.push('<defs><linearGradient id="' + gradId + '" gradientUnits="userSpaceOnUse" x1="' + m + '" y1="' + m + '" x2="' + (total - m) + '" y2="' + (total - m) + '"><stop offset="0" stop-color="' + opts.c1 + '"/><stop offset="1" stop-color="' + opts.c2 + '"/></linearGradient>');
      const eyes = [[0, 0], [n - 7, 0], [0, n - 7]];
      const [outerR, innerR, centerR] = eyeRadii();
      eyes.forEach(([c, r], i) => {
        const x = m + c;
        const y = m + r;
        parts.push('<mask id="eye' + i + '"><rect x="' + x + '" y="' + y + '" width="7" height="7" rx="' + outerR + '" fill="#fff"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" rx="' + innerR + '" fill="#000"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" rx="' + centerR + '" fill="#fff"/></mask>');
      });
      const hasLogo = !!logoImg;
      let logoPlate = 0;
      let logoImgSize = 0;
      if (hasLogo) {
        logoPlate = total * (opts.logoSize / 100);
        logoImgSize = logoPlate * 0.82;
        parts.push('<clipPath id="logoClip"><circle cx="' + (total / 2) + '" cy="' + (total / 2) + '" r="' + (logoImgSize / 2) + '"/></clipPath>');
      }
      parts.push('</defs>');
      if (!opts.transparent) parts.push('<rect width="' + total + '" height="' + total + '" fill="' + opts.bg + '"/>');

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!qr.isDark(r, c) || isFinderCell(r, c, n)) continue;
          const x = m + c;
          const y = m + r;
          if (isTimingCell(r, c, n) || opts.dot === 'square') {
            parts.push('<rect x="' + x + '" y="' + y + '" width="1.01" height="1.01" fill="url(#' + gradId + ')"/>');
          } else {
            parts.push('<circle cx="' + (x + 0.5) + '" cy="' + (y + 0.5) + '" r="0.49" fill="url(#' + gradId + ')"/>');
          }
        }
      }
      eyes.forEach(([c, r], i) => {
        parts.push('<rect x="' + (m + c) + '" y="' + (m + r) + '" width="7" height="7" fill="url(#' + gradId + ')" mask="url(#eye' + i + ')"/>');
      });
      if (hasLogo) {
        parts.push('<rect x="' + (total / 2 - logoPlate / 2) + '" y="' + (total / 2 - logoPlate / 2) + '" width="' + logoPlate + '" height="' + logoPlate + '" rx="' + (logoPlate * 0.2) + '" fill="' + (opts.transparent ? '#ffffff' : opts.bg) + '"/>');
        parts.push('<image href="' + logoImg.src + '" x="' + (total / 2 - logoImgSize / 2) + '" y="' + (total / 2 - logoImgSize / 2) + '" width="' + logoImgSize + '" height="' + logoImgSize + '" clip-path="url(#logoClip)" preserveAspectRatio="xMidYMid slice"/>');
      }
      parts.push('</svg>');
      return parts.join('');
    }

    function exportCanvas(standard = false) {
      const out = document.createElement('canvas');
      if (standard) drawStandardQR(out, opts.size);
      else drawQRTo(out, opts.size);
      return out;
    }

    function downloadPNG(standard = false) {
      if (!qr) { toast('اول محتوای کیوآر را درست کن', 'err'); return; }
      const out = exportCanvas(standard);
      out.toBlob((blob) => {
        if (blob) download('clobox-qr-' + (standard ? 'standard-' : '') + Date.now() + '.png', blob);
      }, 'image/png');
      toast('PNG آماده دانلود شد');
    }

    function downloadSVG() {
      if (!qr) { toast('اول محتوای کیوآر را درست کن', 'err'); return; }
      download('clobox-qr-' + Date.now() + '.svg', buildSVG(), 'image/svg+xml;charset=utf-8');
      toast('SVG آماده دانلود شد');
    }

    async function copyImage() {
      if (!qr) { toast('کیوآر آماده نیست', 'err'); return; }
      try {
        if (!navigator.clipboard || typeof ClipboardItem === 'undefined') throw new Error('unsupported');
        const out = exportCanvas();
        const blob = await new Promise((resolve) => out.toBlob(resolve, 'image/png'));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('تصویر کیوآر کپی شد');
      } catch (e) {
        toast('کپی تصویر در این مرورگر ممکن نیست؛ از دانلود PNG استفاده کن', 'err');
      }
    }

    /* ---------- reader ---------- */
    function analyze(data) {
      const out = { kind: 'text', label: 'متن', rows: [], url: '', raw: String(data || '') };
      const raw = out.raw;
      if (/^https?:\/\//i.test(raw)) {
        out.kind = 'url'; out.label = 'لینک'; out.url = raw; out.rows.push(['آدرس', raw]);
        try { out.rows.push(['دامنه', new URL(raw).hostname]); } catch (e) { /* ignore */ }
        return out;
      }
      if (/^WIFI:/i.test(raw)) {
        out.kind = 'wifi'; out.label = 'وای‌فای';
        const parts = splitWifiFields(raw.slice(5)).filter(Boolean);
        const kv = {};
        parts.forEach((part) => {
          const idx = part.indexOf(':');
          if (idx > 0) kv[part.slice(0, idx).toUpperCase()] = part.slice(idx + 1).replace(/\\([\\;,:"])/g, '$1');
        });
        out.rows.push(['نام شبکه', kv.S || '—']);
        if (kv.T && kv.T !== 'nopass') out.rows.push(['رمزنگاری', kv.T]);
        if (kv.P) out.rows.push(['رمز', kv.P]);
        if (kv.H === 'true') out.rows.push(['مخفی', 'بله']);
        out.fields = { ssid: kv.S || '', wifiPass: kv.P || '', wifiEnc: kv.T || 'WPA', wifiHidden: kv.H === 'true' };
        return out;
      }
      if (/^BEGIN:VCARD/i.test(raw)) {
        out.kind = 'vcard'; out.label = 'کارت مخاطب';
        const map = {};
        raw.split(/\r?\n/).forEach((line) => {
          const m = line.match(/^(FN|TEL[^:]*|EMAIL[^:]*|ORG|TITLE|URL|ADR[^:]*):(.*)$/i);
          if (m) map[m[1].split(';')[0].toUpperCase()] = m[2].replace(/\\n/g, ' ').replace(/\\([,;\\])/g, '$1');
        });
        if (map.FN) out.rows.push(['نام', map.FN]);
        if (map.TEL) out.rows.push(['تلفن', map.TEL]);
        if (map.EMAIL) out.rows.push(['ایمیل', map.EMAIL]);
        if (map.ORG) out.rows.push(['سازمان', map.ORG]);
        if (map.TITLE) out.rows.push(['عنوان', map.TITLE]);
        if (map.URL) out.rows.push(['وب‌سایت', map.URL]);
        out.fields = { name: map.FN || '', vPhone: map.TEL || '', vEmail: map.EMAIL || '', org: map.ORG || '', vUrl: map.URL || '' };
        try {
          const telMatch = raw.match(/TEL[^:]*:([^\r\n]+)/i);
          const mailMatch = raw.match(/EMAIL[^:]*:([^\r\n]+)/i);
          if (map.FN) out.fields.name = map.FN;
          if (telMatch) out.fields.vPhone = telMatch[1].trim();
          if (mailMatch) out.fields.vEmail = mailMatch[1].trim();
        } catch (e) { /* ignore */ }
        return out;
      }
      if (/^mailto:/i.test(raw)) {
        out.kind = 'email'; out.label = 'ایمیل';
        const rest = raw.slice(7);
        const [addr, query] = rest.split('?');
        const params = new URLSearchParams(query || '');
        out.rows.push(['به', addr]);
        if (params.get('subject')) out.rows.push(['موضوع', params.get('subject')]);
        if (params.get('body')) out.rows.push(['متن', params.get('body')]);
        out.fields = { emailTo: addr, emailSubject: params.get('subject') || '', emailBody: params.get('body') || '' };
        return out;
      }
      if (/^(SMSTO:|sms:)/i.test(raw)) {
        out.kind = 'sms'; out.label = 'پیامک';
        let number = '';
        let message = '';
        if (/^SMSTO:/i.test(raw)) {
          const rest = raw.slice(6);
          const idx = rest.indexOf(':');
          number = idx > 0 ? rest.slice(0, idx) : rest;
          message = idx > 0 ? rest.slice(idx + 1) : '';
        } else {
          const rest = raw.slice(4);
          const [num, body] = rest.split('?');
          number = num;
          const p = new URLSearchParams(body || '');
          message = p.get('body') || '';
        }
        out.rows.push(['شماره', number]);
        if (message) out.rows.push(['متن', message]);
        out.fields = { smsNumber: number, smsMessage: message };
        return out;
      }
      if (/^tel:/i.test(raw)) {
        out.kind = 'tel'; out.label = 'شماره تماس';
        const number = raw.slice(4);
        out.rows.push(['شماره', number]);
        out.fields = { tel: number };
        return out;
      }
      if (/^geo:/i.test(raw)) {
        out.kind = 'geo'; out.label = 'موقعیت';
        const coords = raw.slice(4).split(',');
        out.rows.push(['عرض', coords[0] || '—']);
        out.rows.push(['طول', coords[1] || '—']);
        out.fields = { lat: coords[0] || '', lng: coords[1] || '' };
        return out;
      }
      if (/^otpauth:/i.test(raw)) {
        out.kind = 'otp'; out.label = 'کد یکبارمصرف';
        try {
          const u = new URL(raw);
          out.rows.push(['سرویس', decodeURIComponent(u.pathname.replace(/^\/\/?/, '').split(':')[0] || '—')]);
          out.rows.push(['اکانت', u.searchParams.get('label') || '—']);
          out.rows.push(['نوع', u.searchParams.get('algorithm') || 'SHA1']);
          out.rows.push(['رقم', u.searchParams.get('digits') || '6']);
        } catch (e) { /* ignore */ }
        return out;
      }
      out.rows.push(['طول محتوا', raw.length + ' کاراکتر']);
      return out;
    }

    function showScanResult(data) {
      const resultEl = $('#scanResult');
      if (!resultEl) return;
      const info = analyze(data);
      const details = info.rows.map(([k, v]) => '<div class="kv-row"><span>' + esc(k) + '</span><b>' + esc(v) + '</b></div>').join('');
      const openLink = info.url ? '<a class="btn btn-ghost btn-sm" href="' + esc(info.url) + '" target="_blank" rel="noopener noreferrer">' + icon('external') + 'باز کردن لینک</a>' : '';
      resultEl.innerHTML =
        '<div class="scan-result-card">' +
          '<div class="out-head"><div class="out-label">' + icon('check') + 'نتیجه اسکن</div><span class="badge good">' + esc(info.label) + '</span></div>' +
          '<div class="content-box">' + esc(data) + '</div>' +
          (details ? '<div class="kv" style="margin-top:9px">' + details + '</div>' : '') +
          '<div class="row" style="margin-top:10px">' +
            '<button type="button" class="btn btn-soft btn-sm" id="scanCopy">' + icon('copy') + 'کپی محتوا</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="scanToQr">' + icon('qr') + 'ساخت کیوآر از این محتوا</button>' +
            openLink +
          '</div>' +
        '</div>';
      const copyBtn = $('#scanCopy', resultEl);
      if (copyBtn) copyBtn.addEventListener('click', () => copy(data));
      const toQr = $('#scanToQr', resultEl);
      if (toQr) toQr.addEventListener('click', () => applyToGenerator(info));
    }

    function showScanError(message) {
      const resultEl = $('#scanResult');
      if (!resultEl) return;
      resultEl.innerHTML = '<div class="note">' + icon('camera') + '<div><b>کیوآر پیدا نشد.</b> ' + esc(message || 'تصویر واضح‌تری انتخاب کن یا کد را مستقیم مقابل دوربین بگیر.') + '</div></div>';
    }

    function applyToGenerator(info) {
      switch (info.kind) {
        case 'wifi':
          opts.type = 'wifi';
          Object.assign(content, info.fields);
          break;
        case 'vcard':
          opts.type = 'vcard';
          Object.assign(content, info.fields);
          break;
        case 'email':
          opts.type = 'email';
          Object.assign(content, info.fields);
          break;
        case 'sms':
          opts.type = 'sms';
          Object.assign(content, info.fields);
          break;
        case 'tel':
          opts.type = 'tel';
          Object.assign(content, info.fields);
          break;
        case 'geo':
          opts.type = 'geo';
          Object.assign(content, info.fields);
          break;
        default:
          opts.type = 'text';
          content.text = info.url || info.raw || content.text;
      }
      switchTab('make');
      renderTypeButtons();
      renderFields();
      renderQR();
      toast('محتوا برای ساخت کیوآر آماده شد');
    }

    function imagePixels(img) {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      const scale = Math.min(1, 1600 / Math.max(width, height));
      const work = document.createElement('canvas');
      work.width = Math.max(1, Math.round(width * scale));
      work.height = Math.max(1, Math.round(height * scale));
      const ctx = work.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, work.width, work.height);
      return ctx.getImageData(0, 0, work.width, work.height);
    }

    function handleImageFile(file) {
      if (!file) return;
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(file.name)) {
        toast('فایل باید عکس باشد', 'err');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (destroyed) return;
        const img = new Image();
        img.onload = () => {
          if (destroyed) return;
          try {
            const code = decodeQR(imagePixels(img));
            const preview = $('#scanPreview');
            if (preview) {
              preview.innerHTML = '<div class="scan-img-wrap"><img src="' + esc(reader.result) + '" alt="تصویر کیوآر" /><button type="button" class="remove-img" id="scanClear" aria-label="حذف تصویر">' + icon('close') + '</button></div>';
              const clear = $('#scanClear', preview);
              if (clear) clear.addEventListener('click', () => {
                preview.innerHTML = '';
                const r = $('#scanResult');
                if (r) r.innerHTML = '';
              });
            }
            if (code && code.data) {
              showScanResult(code.data);
              setCamStatus('کیوآر از عکس خوانده شد', 'ok');
            } else {
              showScanError('در این عکس کیوآر واضحی پیدا نشد. کیفیت، زاویه یا کنتراست را بررسی کن.');
            }
          } catch (e) {
            showScanError('پردازش تصویر ممکن نشد.');
          }
        };
        img.onerror = () => toast('تصویر باز نشد', 'err');
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }

    function setCamStatus(text, type) {
      const status = $('#camStatus');
      if (!status) return;
      status.classList.toggle('ok', type === 'ok');
      status.classList.toggle('err', type === 'err');
      const span = status.querySelector('span:last-child');
      if (span) span.textContent = text;
    }

    function stopCamera(keepStatus) {
      if (camRaf) cancelAnimationFrame(camRaf);
      camRaf = null;
      if (camStream) {
        camStream.getTracks().forEach((track) => track.stop());
        camStream = null;
      }
      const video = $('#qrVideo');
      if (video) { video.srcObject = null; video.hidden = true; }
      const ph = $('#camPlaceholder');
      if (ph) ph.hidden = false;
      const frame = $('#camFrame');
      if (frame) frame.hidden = true;
      const start = $('#camStart');
      if (start) start.hidden = false;
      const stop = $('#camStop');
      if (stop) stop.hidden = true;
      if (!keepStatus) setCamStatus('دوربین خاموش است');
    }

    async function startCamera() {
      if (camStream) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCamStatus('این مرورگر از دوربین پشتیبانی نمی‌کند', 'err');
        return;
      }
      setCamStatus('در حال دریافت دسترسی دوربین…');
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        const video = $('#qrVideo');
        video.srcObject = camStream;
        video.hidden = false;
        $('#camPlaceholder').hidden = true;
        $('#camFrame').hidden = false;
        $('#camStart').hidden = true;
        $('#camStop').hidden = false;
        await video.play();
        setCamStatus('دوربین روشن شد؛ کد را داخل کادر بگیر');
        scanLoop(0);
      } catch (err) {
        const names = { NotAllowedError: 'مجوز دوربین رد شد', NotFoundError: 'دوربینی پیدا نشد', SecurityError: 'به HTTPS نیاز دارد' };
        setCamStatus((names[err.name] || 'خطای دوربین') + ' — ' + err.name, 'err');
        stopCamera(true);
      }
    }

    function scanLoop(ts) {
      if (destroyed || !camStream) return;
      camRaf = requestAnimationFrame(scanLoop);
      const video = $('#qrVideo');
      if (!video || video.readyState < 2) return;
      if (ts - lastScanTime < 220) return;
      lastScanTime = ts;
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      if (!vw || !vh) return;
      const work = $('#camCanvas');
      work.width = vw;
      work.height = vh;
      const ctx = work.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, vw, vh);
      const pixels = ctx.getImageData(0, 0, vw, vh);
      let code = null;
      try { code = decodeQR(pixels); } catch (e) { /* ignore */ }
      if (code && code.data && code.data !== lastScanData) {
        lastScanData = code.data;
        showScanResult(code.data);
        setCamStatus('کیوآر شناسایی شد', 'ok');
        if (navigator.vibrate) navigator.vibrate(60);
      }
    }

    document.addEventListener('paste', onPaste);

    function onPaste(e) {
      if ($('#qrReadPane').hidden) return;
      const items = e.clipboardData && e.clipboardData.items ? Array.from(e.clipboardData.items) : [];
      const imageItem = items.find((item) => item.type && item.type.indexOf('image/') === 0);
      if (imageItem) {
        e.preventDefault();
        handleImageFile(imageItem.getAsFile());
      }
    }

    /* ---------- events ---------- */
    $$('[data-qr-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.qrTab));
    });

    $('#qrTypes').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      opts.type = btn.dataset.type;
      renderTypeButtons();
      renderFields();
      schedule();
    });

    fieldsEl.addEventListener('input', (e) => {
      const el = e.target.closest('[data-cfield]');
      if (!el) return;
      content[el.dataset.cfield] = el.type === 'checkbox' ? el.checked : el.value;
      schedule();
    });
    fieldsEl.addEventListener('change', (e) => {
      const el = e.target.closest('[data-cfield]');
      if (!el || el.tagName !== 'SELECT') return;
      content[el.dataset.cfield] = el.value;
      schedule();
    });

    $('#qrDot').addEventListener('change', (e) => { opts.dot = e.target.value; renderQR(); });
    $('#qrEye').addEventListener('change', (e) => { opts.eye = e.target.value; renderQR(); });
    $('#qrC1').addEventListener('input', (e) => { opts.c1 = e.target.value; clearTheme(); schedule(); });
    $('#qrC2').addEventListener('input', (e) => { opts.c2 = e.target.value; clearTheme(); schedule(); });
    $('#qrBg').addEventListener('input', (e) => { opts.bg = e.target.value; schedule(); });
    $('#qrTransparent').addEventListener('change', (e) => {
      opts.transparent = e.target.checked;
      stage.classList.toggle('transparent', opts.transparent);
      $('#qrBg').disabled = opts.transparent;
      renderQR();
    });
    $('#qrMargin').addEventListener('input', (e) => {
      opts.margin = Number(e.target.value);
      $('#qrMarginVal').textContent = opts.margin;
      schedule();
    });
    $('#qrEcc').addEventListener('change', (e) => { opts.ecc = e.target.value; renderQR(); });
    $('#qrSize').addEventListener('change', (e) => { opts.size = Number(e.target.value); });

    $('#qrThemes').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-theme]');
      if (!btn) return;
      const theme = THEMES.find((t) => t.id === btn.dataset.theme);
      if (!theme) return;
      opts.c1 = theme.c1;
      opts.c2 = theme.c2;
      opts.bg = theme.bg;
      opts.transparent = false;
      $('#qrTransparent').checked = false;
      $('#qrBg').disabled = false;
      stage.classList.remove('transparent');
      $('#qrC1').value = theme.c1;
      $('#qrC2').value = theme.c2;
      $('#qrBg').value = theme.bg;
      $$('#qrThemes .theme-dot').forEach((d) => d.classList.toggle('active', d === btn));
      renderQR();
    });

    function clearTheme() {
      $$('#qrThemes .theme-dot').forEach((d) => d.classList.remove('active'));
    }

    $('#qrLogoBtn').addEventListener('click', () => $('#qrLogoFile').click());
    $('#qrLogoFile').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('فقط فایل تصویری انتخاب کن', 'err'); return; }
      if (file.size > 1.5 * 1024 * 1024) { toast('حجم لوگو باید کمتر از ۱.۵ مگابایت باشد', 'err'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          logoImg = img;
          logoName = file.name;
          opts.ecc = 'H';
          $('#qrEcc').value = 'H';
          $('#qrLogoRemove').hidden = false;
          $('#qrLogoSizeField').hidden = false;
          $('#qrLogoName').textContent = file.name.length > 26 ? file.name.slice(0, 24) + '…' : file.name;
          renderQR();
          toast('لوگو اضافه شد؛ سطح تصحیح خطا روی H تنظیم شد');
        };
        img.onerror = () => toast('تصویر لوگو باز نشد', 'err');
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
    $('#qrLogoRemove').addEventListener('click', () => {
      logoImg = null;
      logoName = '';
      $('#qrLogoRemove').hidden = true;
      $('#qrLogoSizeField').hidden = true;
      $('#qrLogoName').textContent = 'بدون لوگو';
      renderQR();
    });
    $('#qrLogoSize').addEventListener('input', (e) => {
      opts.logoSize = Number(e.target.value);
      $('#qrLogoSizeVal').textContent = opts.logoSize + '٪';
      schedule();
    });

    $('#qrPng').addEventListener('click', () => downloadPNG());
    $('#qrSvg').addEventListener('click', downloadSVG);
    $('#qrCopyImg').addEventListener('click', copyImage);
    $('#qrCopyData').addEventListener('click', () => {
      if (!payload) { toast('محتوایی برای کپی نیست', 'err'); return; }
      copy(payload);
    });

    const drop = $('#qrDrop');
    drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      drop.classList.remove('drag');
      const file = e.dataTransfer.files && e.dataTransfer.files[0];
      handleImageFile(file);
    });
    $('#qrFile').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImageFile(file);
      e.target.value = '';
    });
    $('#camStart').addEventListener('click', startCamera);
    $('#camStop').addEventListener('click', () => stopCamera(false));

    renderFields();
    renderQR();

    return function cleanup() {
      destroyed = true;
      stopCamera(true);
      document.removeEventListener('paste', onPaste);
      if (logoImg) logoImg = null;
    };
  }

  register();
})();
