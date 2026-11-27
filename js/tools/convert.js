(function () {
  'use strict';
  const { icon, esc, toast, copy, copyTargetChip, download } = window.CloBox;

  /* ============================ shared helpers ============================ */
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faToEnDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
      .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  }

  const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
  const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
  const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
  const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
  const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون'];
  const FRACTION_SCALES = ['', 'دهم', 'صدم', 'هزارم', 'ده‌هزارم', 'صد‌هزارم'];
  for (const scale of ['میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون']) {
    FRACTION_SCALES.push(scale + 'م', 'ده‌' + scale + 'م', 'صد‌' + scale + 'م');
  }
  const FRACTION_VALUES = Object.fromEntries(FRACTION_SCALES.slice(1).map((word, index) => [word, index + 1]));

  function threeDigitToWords(n) {
    const parts = [];
    const h = Math.floor(n / 100);
    const rest = n % 100;
    if (h) parts.push(HUNDREDS[h]);
    if (rest >= 10 && rest < 20) {
      parts.push(TEENS[rest - 10]);
    } else {
      const t = Math.floor(rest / 10);
      const o = rest % 10;
      if (t) parts.push(TENS[t]);
      if (o) parts.push(ONES[o]);
    }
    return parts.join(' و ');
  }

  function numberToPersianWords(raw) {
    let s = faToEnDigits(raw).trim().replace(/[,\s]/g, '').replace(/٫/g, '.');
    if (s === '') throw new Error('عدد را وارد کن');
    let negative = false;
    if (s.startsWith('-')) { negative = true; s = s.slice(1); }
    if (!/^\d+(\.\d+)?$/.test(s)) throw new Error('عدد معتبر نیست؛ فقط رقم، ممیز و علامت منفی مجاز است');
    const bits = s.split('.');
    const intPart = bits[0].replace(/^0+/, '') || '0';
    const fracPart = (bits[1] || '').replace(/0+$/, '');
    if (intPart.length > 18) throw new Error('عدد حداکثر ۱۸ رقم پشتیبانی می‌شود');
    if (fracPart.length > FRACTION_SCALES.length - 1) throw new Error('بخش اعشاری حداکثر ۱۸ رقم پشتیبانی می‌شود');
    const groups = [];
    let rest = intPart;
    while (rest.length) {
      groups.unshift(rest.slice(-3));
      rest = rest.slice(0, -3);
    }
    const words = [];
    groups.forEach((group, index) => {
      const value = parseInt(group, 10);
      if (!value) return;
      const scale = SCALES[groups.length - 1 - index];
      words.push(threeDigitToWords(value) + (scale ? ' ' + scale : ''));
    });
    let out = words.join(' و ') || 'صفر';
    if (fracPart) {
      const fractionWords = Array.from(fracPart).map((digit, index) => {
        if (!Number(digit)) return '';
        return ONES[Number(digit)] + ' ' + FRACTION_SCALES[index + 1];
      }).filter(Boolean);
      out += ' ممیز ' + fractionWords.join(' و ');
    }
    return negative ? 'منفی ' + out : out;
  }

  const WORD_VALUES = {};
  ONES.forEach((w, i) => { if (i) WORD_VALUES[w] = i; });
  TEENS.forEach((w, i) => { WORD_VALUES[w] = 10 + i; });
  TENS.forEach((w, i) => { if (i >= 2) WORD_VALUES[w] = i * 10; });
  HUNDREDS.forEach((w, i) => { if (i) WORD_VALUES[w] = i * 100; });
  WORD_VALUES['یکصد'] = 100;
  WORD_VALUES['هزار'] = 1000;
  WORD_VALUES['میلیون'] = 1000000;
  WORD_VALUES['میلیارد'] = 1000000000;
  WORD_VALUES['تریلیون'] = 1000000000000;
  WORD_VALUES['کوادریلیون'] = 1000000000000000;

  function fractionWordsToNumber(tokens) {
    if (!tokens.some((token) => Object.prototype.hasOwnProperty.call(FRACTION_VALUES, token))) return null;
    const parts = [...tokens];
    let negative = false;
    if (parts[0] === 'منفی') { negative = true; parts.shift(); }
    const decimalIndex = parts.findIndex((token) => token === 'ممیز' || token === 'نقطه');
    if (decimalIndex >= 0 && parts.slice(0, decimalIndex).some((token) => Object.prototype.hasOwnProperty.call(FRACTION_VALUES, token))) {
      throw new Error('ممیز باید پیش از عبارت اعشاری بیاید');
    }
    const integerTokens = decimalIndex >= 0 ? parts.slice(0, decimalIndex) : [];
    const fractionTokens = decimalIndex >= 0 ? parts.slice(decimalIndex + 1) : parts;
    let numerator = 0n;
    let scaled = 0n;
    let exponent = 0;
    let sawDenominator = false;
    let sawNumerator = false;
    for (const token of fractionTokens) {
      if (token === 'و') continue;
      if (Object.prototype.hasOwnProperty.call(FRACTION_VALUES, token)) {
        const denominator = FRACTION_VALUES[token];
        if (!sawNumerator && numerator === 0n) numerator = 1n;
        if (!sawDenominator) {
          exponent = denominator;
          scaled = numerator;
          sawDenominator = true;
        } else if (denominator > exponent) {
          scaled = scaled * (10n ** BigInt(denominator - exponent)) + numerator;
          exponent = denominator;
        } else {
          scaled += numerator * (10n ** BigInt(exponent - denominator));
        }
        numerator = 0n;
        sawNumerator = false;
        continue;
      }
      if (token === 'صفر') { sawNumerator = true; continue; }
      if (Object.prototype.hasOwnProperty.call(WORD_VALUES, token)) {
        numerator += BigInt(WORD_VALUES[token]);
        sawNumerator = true;
        continue;
      }
      if (/^\d+$/.test(token)) {
        numerator += BigInt(token);
        sawNumerator = true;
        continue;
      }
      throw new Error('کلمهٔ «' + token + '» را نمی‌شناسم');
    }
    if (!sawDenominator) return null;
    if (numerator !== 0n) throw new Error('بعد از مخرج اعشار، عدد دیگری بدون مخرج معتبر نیست');
    const integer = integerTokens.length ? wordsToNumber(integerTokens.join(' ')) : '0';
    const fraction = scaled.toString().padStart(exponent, '0').replace(/0+$/, '');
    const out = integer + (fraction ? '.' + fraction : '');
    return negative ? '-' + out : out;
  }

  function wordsToNumber(raw) {
    const text = faToEnDigits(raw).replace(/[،,]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) throw new Error('عبارت عددی را وارد کن');
    const tokens = text.split(' ');
    const fraction = fractionWordsToNumber(tokens);
    if (fraction !== null) return fraction;
    let negative = false;
    let total = 0n;
    let current = 0n;
    let decimal = false;
    let frac = '';
    let sawValue = false;
    tokens.forEach((token) => {
      if (!token || token === 'و') return;
      if (token === 'منفی') { negative = true; return; }
      if (token === 'ممیز' || token === 'نقطه') { decimal = true; return; }
      if (decimal) {
        if (token === 'صفر') { frac += '0'; sawValue = true; return; }
        const d = ONES.indexOf(token);
        if (d > 0) { frac += d; sawValue = true; return; }
        throw new Error('بعد از «ممیز» فقط رقم‌های یک تا نه یا صفر مجاز است');
      }
      if (token === 'صفر') { sawValue = true; return; }
      if (Object.prototype.hasOwnProperty.call(WORD_VALUES, token)) {
        const value = WORD_VALUES[token];
        if (value >= 1000) {
          total += (current === 0n ? 1n : current) * BigInt(value);
          current = 0n;
        } else {
          current += BigInt(value);
        }
        sawValue = true;
        return;
      }
      if (/^\d+$/.test(token)) {
        current += BigInt(token);
        sawValue = true;
        return;
      }
      throw new Error('کلمهٔ «' + token + '» را نمی‌شناسم');
    });
    if (!sawValue) throw new Error('عبارت شامل عددی نیست');
    let out = (total + current).toString();
    if (frac) out += '.' + frac;
    if (negative) out = '-' + out;
    return out;
  }

  /* ============================ morse ============================ */
  const MORSE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
    K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
    U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
    '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
    '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.',
    '$': '...-..-', '@': '.--.-.',
  };
  const MORSE_REVERSE = {};
  Object.keys(MORSE).forEach((key) => { MORSE_REVERSE[MORSE[key]] = key; });

  const FA_TRANSLIT = {
    'ا': 'a', 'آ': 'a', 'أ': 'a', 'إ': 'a', 'ب': 'b', 'پ': 'p', 'ت': 't', 'ث': 's', 'ج': 'j', 'چ': 'ch',
    'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'ژ': 'zh', 'س': 's', 'ش': 'sh', 'ص': 's',
    'ض': 'z', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh', 'ف': 'f', 'ق': 'q', 'ک': 'k', 'ك': 'k', 'گ': 'g',
    'ل': 'l', 'م': 'm', 'ن': 'n', 'و': 'v', 'ه': 'h', 'ی': 'y', 'ي': 'y', 'ء': 'a', 'ة': 'h', 'ؤ': 'o', 'ئ': 'y',
  };

  function toMorse(text, transliterate) {
    let latin = String(text || '');
    if (transliterate) latin = latin.replace(/[آ-یءأإؤئ]/g, (ch) => FA_TRANSLIT[ch] || '');
    latin = faToEnDigits(latin);
    return latin
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => Array.from(word.toUpperCase()).map((ch) => MORSE[ch] || '').filter(Boolean).join(' '))
      .filter(Boolean)
      .join(' / ');
  }

  function fromMorse(code) {
    const cleaned = String(code || '').replace(/[·•]/g, '.').replace(/[–—−]/g, '-').trim();
    if (!cleaned) return '';
    return cleaned
      .split(/\s*\/\s*|\s{3,}/)
      .filter((part) => part.trim())
      .map((part) => part.trim().split(/\s+/).map((token) => MORSE_REVERSE[token] || '?').join(''))
      .join(' ');
  }

  function morseTimeline(code, wpm) {
    const unit = 1.2 / wpm;
    const words = code.replace(/[·•]/g, '.').replace(/[–—−]/g, '-').trim().split(/\s*\/\s*|\s{3,}/)
      .map((word) => word.split(/\s+/).map((token) => token.replace(/[^.-]/g, '')).filter(Boolean)).filter((word) => word.length);
    const tones = [];
    let cursor = 0.08;
    words.forEach((word, wi) => word.forEach((letter, li) => {
      if (li) cursor += 3 * unit;
      else if (wi) cursor += 7 * unit;
      Array.from(letter).forEach((signal, si) => {
        if (si) cursor += unit;
        const duration = (signal === '.' ? 1 : 3) * unit;
        tones.push({ start: cursor, duration });
        cursor += duration;
      });
    }));
    return { tones, duration: cursor + 0.12 };
  }

  function morseWave({ tones, duration }, frequency) {
    const rate = 24000;
    const frames = Math.ceil(duration * rate);
    const bytes = new ArrayBuffer(44 + frames * 2);
    const view = new DataView(bytes);
    const label = (offset, word) => Array.from(word, (ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)));
    label(0, 'RIFF'); view.setUint32(4, bytes.byteLength - 8, true); label(8, 'WAVE');
    label(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    label(36, 'data'); view.setUint32(40, frames * 2, true);
    for (const tone of tones) {
      const start = Math.round(tone.start * rate);
      const length = Math.round(tone.duration * rate);
      for (let i = 0; i < length; i++) {
        const fade = Math.min(1, i / (rate * 0.006), (length - 1 - i) / (rate * 0.006));
        const sample = Math.sin(2 * Math.PI * frequency * i / rate) * fade * 7209;
        view.setInt16(44 + (start + i) * 2, sample, true);
      }
    }
    return new Blob([bytes], { type: 'audio/wav' });
  }

  function renderMorse(root) {
    root.innerHTML =
      '<div class="surface">' +
        '<div class="morse-grid">' +
          '<div>' +
            '<div class="out-head"><div class="out-label">' + icon('text') + 'متن</div><span class="badge">فارسی / انگلیسی</span></div>' +
            '<textarea id="morseText" class="rtl" placeholder="مثلاً: سلام دنیا" style="min-height:150px">SOS</textarea>' +
          '</div>' +
          '<div class="morse-mid">' + icon('swap').replace('<svg', '<svg style="width:18px;height:18px;color:#54d7ff"') + '<span class="tiny muted-2">زنده</span></div>' +
          '<div>' +
            '<div class="out-head"><div class="out-label">' + icon('morse') + 'کد مورس</div><span class="badge" id="morseInfo">—</span></div>' +
            '<textarea id="morseCode" class="mono morse-out" placeholder="... --- ..." style="min-height:150px"></textarea>' +
          '</div>' +
        '</div>' +
        '<div class="divider"></div>' +
        '<div class="row between">' +
          '<div class="row">' +
            '<button type="button" class="btn btn-primary btn-sm" id="morsePlay">' + icon('play') + 'پخش صدا</button>' +
            '<button type="button" class="btn btn-soft btn-sm" id="morseDownload">' + icon('download') + 'دانلود WAV</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="morseStop" disabled>' + icon('stop') + 'توقف</button>' +
            '<label class="switch"><input type="checkbox" id="morseFa" checked /><span class="track"></span><span>آوانگاری فارسی</span></label>' +
          '</div>' +
          '<div class="row">' +
            '<button type="button" class="btn btn-ghost btn-sm" data-copy-target="#morseCode">' + icon('copy') + 'کپی مورس</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="morseClear">' + icon('trash') + 'پاک کردن</button>' +
          '</div>' +
        '</div>' +
        '<div class="row" style="margin-top:12px">' +
          '<div class="slider-row" style="max-width:250px"><span class="help">سرعت</span><input type="range" id="morseWpm" min="5" max="25" value="12" /><span class="slider-val" id="morseWpmVal">12 WPM</span></div>' +
          '<label class="slider-row" style="max-width:250px"><span class="help">فرکانس</span><input type="range" id="morsePitch" min="300" max="1000" step="10" value="640" /><span class="slider-val" id="morsePitchVal">640 Hz</span></label>' +
          '<div class="chip-list"><button type="button" class="chip-btn" data-morse-example="SOS">SOS</button><button type="button" class="chip-btn" data-morse-example="CLOBOX">CLOBOX</button><button type="button" class="chip-btn" data-morse-example="سلام">سلام</button></div>' +
        '</div>' +
        '<div class="note info" style="margin-top:13px">' + icon('morse') +
          '<div>مورس استاندارد فقط حروف لاتین و ارقام دارد؛ متن فارسی با گزینهٔ «آوانگاری فارسی» به نزدیک‌ترین صداهای لاتین تبدیل می‌شود. فاصلهٔ بین حروف با یک فاصله و بین کلمه‌ها با <span class="mono-inline">/</span> نمایش داده می‌شود.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    const textEl = $('#morseText');
    const codeEl = $('#morseCode');
    const info = $('#morseInfo');
    let audioCtx = null;
    let playTimer = null;

    function updateFromText() {
      codeEl.value = toMorse(textEl.value, $('#morseFa').checked);
      updateInfo();
    }

    function updateFromCode() {
      textEl.value = fromMorse(codeEl.value);
      updateInfo();
    }

    function updateInfo() {
      const code = codeEl.value.trim();
      const letters = code ? code.split('/').reduce((sum, part) => sum + part.trim().split(/\s+/).filter(Boolean).length, 0) : 0;
      const words = textEl.value.trim() ? textEl.value.trim().split(/\s+/).length : 0;
      info.textContent = letters ? letters + ' علامت · ' + words + ' کلمه' : 'آماده';
    }

    function stopPlayback() {
      if (playTimer) clearTimeout(playTimer);
      playTimer = null;
      if (audioCtx) {
        try { audioCtx.close(); } catch (e) { /* ignore */ }
        audioCtx = null;
      }
      const play = $('#morsePlay');
      const stop = $('#morseStop');
      if (play) play.disabled = false;
      if (stop) stop.disabled = true;
    }

    function currentTimeline() {
      const plan = morseTimeline(codeEl.value, Number($('#morseWpm').value));
      if (!plan.tones.length) { toast('اول متن یا کد مورس را وارد کن', 'err'); return null; }
      if (plan.duration > 300) { toast('طول صوت باید کمتر از پنج دقیقه باشد', 'err'); return null; }
      return plan;
    }

    async function play() {
      const plan = currentTimeline();
      if (!plan) return;
      stopPlayback();
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) { toast('مرورگر از پخش صدا پشتیبانی نمی‌کند', 'err'); return; }
      const context = new Ctx();
      audioCtx = context;
      try { await context.resume(); } catch (e) { /* ignore */ }
      if (context !== audioCtx) return;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.value = Number($('#morsePitch').value);
      gain.gain.value = 0.0001;
      osc.connect(gain).connect(audioCtx.destination);
      const base = context.currentTime;
      plan.tones.forEach(({ start, duration }) => {
          const t = base + start;
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(0.22, t + 0.006);
          gain.gain.setValueAtTime(0.22, t + duration - 0.006);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      });
      osc.start();
      osc.stop(base + plan.duration);
      $('#morsePlay').disabled = true;
      $('#morseStop').disabled = false;
      const totalMs = Math.max(300, (plan.duration + 0.1) * 1000);
      playTimer = setTimeout(() => stopPlayback(), totalMs);
    }

    textEl.addEventListener('input', updateFromText);
    codeEl.addEventListener('input', updateFromCode);
    $('#morseFa').addEventListener('change', updateFromText);
    $('#morseWpm').addEventListener('input', (e) => { $('#morseWpmVal').textContent = e.target.value + ' WPM'; });
    $('#morsePitch').addEventListener('input', (e) => { $('#morsePitchVal').textContent = e.target.value + ' Hz'; });
    $('#morseDownload').addEventListener('click', () => {
      const plan = currentTimeline();
      if (plan) download('clobox-morse.wav', morseWave(plan, Number($('#morsePitch').value)));
    });
    $('#morsePlay').addEventListener('click', play);
    $('#morseStop').addEventListener('click', stopPlayback);
    $('#morseClear').addEventListener('click', () => { textEl.value = ''; codeEl.value = ''; updateInfo(); textEl.focus(); });
    root.querySelectorAll('[data-morse-example]').forEach((btn) => {
      btn.addEventListener('click', () => {
        textEl.value = btn.dataset.morseExample;
        updateFromText();
      });
    });
    updateFromText();
    return stopPlayback;
  }

  /* ============================ letters & numbers ============================ */
  function textToA1Z26(text) {
    return String(text || '').trim().split(/\s+/).filter(Boolean).map((word) => {
      return Array.from(word.toUpperCase()).map((ch) => {
        const code = ch.charCodeAt(0);
        if (code >= 65 && code <= 90) return code - 64;
        if (/[0-9]/.test(ch)) return ch;
        return '';
      }).filter((x) => x !== '').join('-');
    }).join(' / ');
  }

  function a1z26ToText(code) {
    return String(code || '').trim().split(/\s*\/\s*|\s{2,}/).filter(Boolean).map((part) => {
      return part.split(/[\s,\-]+/).filter(Boolean).map((token) => {
        const n = parseInt(token, 10);
        return n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : '?';
      }).join('');
    }).join(' ');
  }

  function textToAscii(text) {
    return Array.from(String(text || '')).map((ch) => ch.codePointAt(0)).join(' ');
  }

  function asciiToText(code) {
    return String(code || '').trim().split(/[\s,]+/).filter(Boolean).map((token) => {
      const n = parseInt(token, 10);
      return n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\uFFFD';
    }).join('');
  }

  function renderLetters(root) {
    function output(label, id, rtl = false) {
      return '<div class="out-head"><span class="out-label">' + label + '</span>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-copy-target="#' + id + '">' + icon('copy') + 'کپی</button></div>' +
        '<div class="output' + (rtl ? ' rtl-out' : '') + '" id="' + id + '" style="min-height:58px"></div>';
    }

    root.innerHTML =
      '<div class="surface">' +
        '<div class="seg wide tool-tabs" id="lettersTabs">' +
          '<button type="button" class="active" data-letters-mode="fa">' + icon('letters') + 'عدد و حروف فارسی</button>' +
          '<button type="button" data-letters-mode="a1z26">' + icon('hash') + 'A1Z26</button>' +
          '<button type="button" data-letters-mode="ascii">' + icon('code') + 'ASCII / Unicode</button>' +
        '</div>' +

        '<div class="tab-pane" data-letters-pane="fa">' +
          '<div class="note info" style="margin-bottom:12px">' + icon('letters') +
            '<div>عدد را به حروف فارسی تبدیل کن یا عبارت عددی فارسی را به عدد برگردان. تا ۱۸ رقم و عدد اعشاری هم پشتیبانی می‌شود.</div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="base-card" style="padding:16px">' +
              '<div class="section-title">' + icon('letters') + 'عدد به حروف</div>' +
              '<div class="field"><label class="label" for="faNumInput">عدد</label><input id="faNumInput" class="ltr mono" value="1245600" placeholder="مثلاً 1245600" /></div>' +
              output('معادل حروفی', 'faNumOut', true) +
            '</div>' +
            '<div class="base-card" style="padding:16px">' +
              '<div class="section-title">' + icon('hash') + 'حروف به عدد</div>' +
              '<div class="field"><label class="label" for="faWordsInput">عبارت عددی</label><textarea id="faWordsInput" class="rtl" style="min-height:72px" placeholder="یک میلیون و دویست و چهل و پنج هزار و ششصد">یک میلیون و دویست و چهل و پنج هزار و ششصد</textarea></div>' +
              output('عدد', 'faNumResult') +
            '</div>' +
          '</div>' +
          '<div class="row" style="margin-top:12px">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="faExample">' + icon('refresh') + 'نمونه</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="faSwap">' + icon('swap') + 'جابه‌جایی نتیجه‌ها</button>' +
            '<span class="help">اعداد را می‌توانی با یا بدون جداکننده وارد کنی.</span>' +
          '</div>' +
        '</div>' +

        '<div class="tab-pane" data-letters-pane="a1z26" hidden>' +
          '<div class="note info" style="margin-bottom:12px">' + icon('hash') +
            '<div>هر حرف لاتین = جایگاهش در الفبا (A=1,… Z=26). حروف یک کلمه با خط تیره و کلمه‌ها با اسلش جدا می‌شوند.</div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="base-card" style="padding:16px">' +
              '<div class="section-title">' + icon('text') + 'حروف ← اعداد</div>' +
              '<div class="field"><label class="label" for="a1Text">متن لاتین</label><textarea id="a1Text" class="rtl" style="min-height:92px">HELLO WORLD</textarea></div>' +
              output('کد A1Z26', 'a1Nums') +
            '</div>' +
            '<div class="base-card" style="padding:16px">' +
              '<div class="section-title">' + icon('hash') + 'اعداد ← حروف</div>' +
              '<div class="field"><label class="label" for="a1NumsInput">کد A1Z26</label><textarea id="a1NumsInput" class="mono" style="min-height:92px">8-5-12-12-15 / 23-15-18-12-4</textarea></div>' +
              output('متن', 'a1TextOut') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="tab-pane" data-letters-pane="ascii" hidden>' +
          '<div class="note info" style="margin-bottom:12px">' + icon('code') +
            '<div>کدهای Decimal هر کاراکتر را می‌بینی (ASCII برای لاتین و Unicode برای فارسی). جداکننده می‌تواند فاصله یا کاما باشد.</div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="base-card" style="padding:16px">' +
              '<div class="section-title">' + icon('text') + 'متن ← کد</div>' +
              '<div class="field"><label class="label" for="asciiText">متن</label><textarea id="asciiText" class="rtl" style="min-height:92px">CloBox</textarea></div>' +
              output('کدهای اعشاری', 'asciiCodes') +
            '</div>' +
            '<div class="base-card" style="padding:16px">' +
              '<div class="section-title">' + icon('hash') + 'کد ← متن</div>' +
              '<div class="field"><label class="label" for="asciiInput">کدهای اعشاری</label><textarea id="asciiInput" class="mono" style="min-height:92px">67 108 111 66 111 120</textarea></div>' +
              output('متن', 'asciiTextOut') +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function updateFa() {
      const numOut = $('#faNumOut');
      const wordsOut = $('#faNumResult');
      try {
        numOut.textContent = numberToPersianWords($('#faNumInput').value);
        numOut.classList.remove('err');
      } catch (err) {
        numOut.textContent = err.message;
        numOut.classList.add('err');
      }
      try {
        wordsOut.textContent = wordsToNumber($('#faWordsInput').value);
        wordsOut.classList.remove('err');
      } catch (err) {
        wordsOut.textContent = err.message;
        wordsOut.classList.add('err');
      }
    }

    $('#faNumInput').addEventListener('input', updateFa);
    $('#faWordsInput').addEventListener('input', updateFa);
    $('#faExample').addEventListener('click', () => {
      $('#faNumInput').value = '987654321';
      $('#faWordsInput').value = 'نهصد و هشتاد و هفت میلیون و ششصد و پنجاه و چهار هزار و سیصد و بیست و یک';
      updateFa();
    });
    $('#faSwap').addEventListener('click', () => {
      const words = $('#faNumOut').textContent;
      const num = $('#faNumResult').textContent;
      if (/^\d[\d.]*$/.test(num)) $('#faNumInput').value = num;
      if (!/^خطا/.test(words)) $('#faWordsInput').value = words;
      updateFa();
    });

    function updateA1() {
      $('#a1Nums').textContent = textToA1Z26($('#a1Text').value);
      $('#a1TextOut').textContent = a1z26ToText($('#a1NumsInput').value);
    }
    $('#a1Text').addEventListener('input', updateA1);
    $('#a1NumsInput').addEventListener('input', updateA1);

    function updateAscii() {
      $('#asciiCodes').textContent = textToAscii($('#asciiText').value);
      $('#asciiTextOut').textContent = asciiToText($('#asciiInput').value);
    }
    $('#asciiText').addEventListener('input', updateAscii);
    $('#asciiInput').addEventListener('input', updateAscii);

    root.querySelectorAll('[data-letters-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.lettersMode;
        root.querySelectorAll('[data-letters-mode]').forEach((b) => b.classList.toggle('active', b === btn));
        root.querySelectorAll('[data-letters-pane]').forEach((pane) => { pane.hidden = pane.dataset.lettersPane !== mode; });
      });
    });

    updateFa();
    updateA1();
    updateAscii();
  }

  /* ============================ base converter ============================ */
  const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';

  function parseBaseValue(raw, base) {
    let s = faToEnDigits(raw).trim().replace(/[\s_]/g, '').toLowerCase();
    if (!s) throw new Error('مقدار را وارد کن');
    let negative = false;
    if (s.startsWith('-')) { negative = true; s = s.slice(1); }
    if (base === 16 && s.startsWith('0x')) s = s.slice(2);
    if (base === 2 && s.startsWith('0b')) s = s.slice(2);
    if (base === 8 && s.startsWith('0o')) s = s.slice(2);
    if (!s) throw new Error('مقدار معتبر وارد کن');
    let value = 0n;
    const bigBase = BigInt(base);
    for (const ch of s) {
      const digit = DIGITS.indexOf(ch);
      if (digit < 0 || digit >= base) throw new Error('رقم «' + ch + '» در مبنای ' + base + ' معتبر نیست');
      value = value * bigBase + BigInt(digit);
    }
    return negative ? -value : value;
  }

  function toBaseString(value, base) {
    const negative = value < 0n;
    let n = negative ? -value : value;
    if (n === 0n) return '0';
    const bigBase = BigInt(base);
    let out = '';
    while (n > 0n) {
      out = DIGITS[Number(n % bigBase)] + out;
      n /= bigBase;
    }
    return (negative ? '-' : '') + out;
  }

  function toBaseUppercase(value, base) {
    const s = toBaseString(value, base);
    return base > 10 ? s.toUpperCase() : s;
  }

  function parseAnyInteger(raw) {
    const s = faToEnDigits(raw).trim().replace(/_/g, '');
    if (!s) return 0n;
    try {
      if (/^[-+]?0x[0-9a-f]+$/i.test(s) || /^[-+]?0b[01]+$/i.test(s) || /^[-+]?0o[0-7]+$/i.test(s)) return BigInt(s);
      if (/^[-+]?\d+$/.test(s)) return BigInt(s);
    } catch (e) { /* ignore */ }
    throw new Error('عدد باید دهدهی یا با پیشوند 0x / 0b / 0o باشد');
  }

  function renderBase(root) {
    const options = [];
    for (let i = 2; i <= 36; i++) options.push('<option value="' + i + '"' + (i === 10 ? ' selected' : '') + '>مبنای ' + i + (i === 2 ? ' (باینری)' : i === 8 ? ' (اکتال)' : i === 10 ? ' (اعشاری)' : i === 16 ? ' (هگز)' : '') + '</option>');
    root.innerHTML =
      '<div class="surface">' +
        '<div class="grid-2">' +
          '<div class="field"><label class="label" for="baseInput">مقدار</label><input id="baseInput" class="mono" value="255" placeholder="مثلاً 255 یا 0xFF" /></div>' +
          '<div class="field"><label class="label" for="baseSelect">مبنای ورودی</label><select id="baseSelect">' + options.join('') + '</select></div>' +
        '</div>' +
        '<div id="baseError" class="note" style="margin-bottom:12px" hidden></div>' +
        '<div class="base-grid" id="baseResults"></div>' +
        '<div class="divider"></div>' +
        '<div class="section-title">' + icon('code') + 'ماشین‌حساب بیتی<span class="sub">۶۴ بیتی · بدون علامت</span></div>' +
        '<div class="bitwise-grid">' +
          '<div class="field"><label class="label" for="bwA">عدد A</label><input id="bwA" class="mono" value="12" /></div>' +
          '<div class="field op-select"><label class="label" for="bwOp">عملیات</label><select id="bwOp"><option value="and">AND (&amp;)</option><option value="or">OR (|)</option><option value="xor">XOR (^)</option><option value="not">NOT (~)</option><option value="lshift">شیفت چپ (&lt;&lt;)</option><option value="rshift">شیفت راست (&gt;&gt;)</option></select></div>' +
          '<div class="field" id="bwBField"><label class="label" for="bwB">عدد B</label><input id="bwB" class="mono" value="10" /></div>' +
          '<div class="field"><label class="label">نتیجه</label><div class="output-wrap"><div class="output" id="bwOut" style="min-height:42px;padding:9px 12px"></div>' + copyTargetChip('#bwOut') + '</div></div>' +
        '</div>' +
        '<div class="help" style="margin-top:8px">ورودی‌ها را می‌توانی دهدهی، هگز (<span class="mono-inline">0xFF</span>)، باینری (<span class="mono-inline">0b1010</span>) یا اکتال (<span class="mono-inline">0o17</span>) بنویسی.</div>' +
        '<div class="note info" style="margin-top:12px">' + icon('hash') +
          '<div>پیشوند <span class="mono-inline">0x</span> برای هگز، <span class="mono-inline">0b</span> برای باینری و <span class="mono-inline">0o</span> برای اکتال پذیرفته می‌شود. حروف هگز به بزرگی و کوچکی حساس نیستند.</div>' +
        '</div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);

    function updateBase() {
      const base = Number($('#baseSelect').value);
      const error = $('#baseError');
      const results = $('#baseResults');
      try {
        const value = parseBaseValue($('#baseInput').value, base);
        error.hidden = true;
        const cards = [
          ['باینری', 2], ['اکتال', 8], ['اعشاری', 10], ['هگزادسیمال', 16],
        ];
        let html = cards.map(([label, b]) => {
          const val = toBaseUppercase(value, b);
          return '<div class="base-card"><div class="bc-label"><span>' + label + ' · ' + b + '</span><button type="button" class="inline-copy" data-copy="' + esc(val) + '" aria-label="کپی">' + icon('copy') + '</button></div><div class="bc-val">' + esc(val) + '</div></div>';
        }).join('');
        if (![2, 8, 10, 16].includes(base)) {
          const val = toBaseUppercase(value, base);
          html += '<div class="base-card"><div class="bc-label"><span>مبنای ' + base + '</span><button type="button" class="inline-copy" data-copy="' + esc(val) + '" aria-label="کپی">' + icon('copy') + '</button></div><div class="bc-val">' + esc(val) + '</div></div>';
        }
        const bitLength = value === 0n ? 1 : (value < 0n ? -value : value).toString(2).length;
        html += '<div class="base-card"><div class="bc-label"><span>اطلاعات</span></div><div class="bc-val" style="font-size:10px;color:#8b9bb8;direction:rtl;text-align:right">' + bitLength + ' بیت · ' + Math.ceil(bitLength / 8) + ' بایت</div></div>';
        results.innerHTML = html;
      } catch (err) {
        error.hidden = false;
        error.innerHTML = icon('close') + '<div>' + esc(err.message) + '</div>';
        results.innerHTML = '';
      }
    }

    function updateBitwise() {
      const op = $('#bwOp').value;
      const out = $('#bwOut');
      $('#bwBField').style.opacity = op === 'not' ? '0.4' : '1';
      $('#bwB').disabled = op === 'not';
      try {
        const a = parseAnyInteger($('#bwA').value);
        const b = parseAnyInteger($('#bwB').value);
        let result;
        if (op === 'and') result = a & b;
        else if (op === 'or') result = a | b;
        else if (op === 'xor') result = a ^ b;
        else if (op === 'not') result = ~a;
        else if (op === 'lshift') result = a << b;
        else result = a >> b;
        const unsigned = BigInt.asUintN(64, result);
        out.classList.remove('err');
        out.innerHTML = '<div style="font-size:14px;color:#e9f3ff">' + unsigned.toString() + '</div>' +
          '<div style="font-size:9px;color:#7f97ba;margin-top:2px">0x' + unsigned.toString(16) + ' · 0b' + unsigned.toString(2) + '</div>';
      } catch (err) {
        out.classList.add('err');
        out.textContent = err.message;
      }
    }

    $('#baseInput').addEventListener('input', updateBase);
    $('#baseSelect').addEventListener('change', updateBase);
    $('#bwA').addEventListener('input', updateBitwise);
    $('#bwB').addEventListener('input', updateBitwise);
    $('#bwOp').addEventListener('change', updateBitwise);
    updateBase();
    updateBitwise();
  }

  /* ============================ encodings ============================ */
  const ENCODINGS = {
    base64: { label: 'Base64', input: 'متن یا Base64…', rtl: true, note: 'Base64 برای انتقال امن‌تر داده‌های متنی است؛ رمزنگاری نیست.' },
    url: { label: 'URL', input: 'متن یا آدرس…', rtl: true, note: 'فاصله، اسلش و کاراکترهای خاص را برای استفاده در آدرس‌ها کد می‌کند.' },
    html: { label: 'HTML', input: 'متن یا کد HTML…', rtl: true, note: 'کاراکترهای خطرناک HTML را به موجودیت امن تبدیل می‌کند.' },
    binary: { label: 'باینری', input: 'متن یا بیت‌ها…', rtl: false, note: 'هر کاراکتر به بایت‌های UTF-8 و سپس ۸ بیت تبدیل می‌شود.' },
    hex: { label: 'هگز', input: 'متن یا کد هگز…', rtl: false, note: 'بایت‌های UTF-8 به صورت هگز نمایش داده می‌شوند؛ فاصله و 0x مجاز است.' },
  };

  function base64Encode(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary);
  }

  function base64Decode(text) {
    const binary = atob(text.replace(/\s/g, ''));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function htmlEncode(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function htmlDecode(text) {
    const ta = document.createElement('textarea');
    ta.innerHTML = String(text);
    return ta.value;
  }

  function bytesToBinary(bytes) {
    return Array.from(bytes).map((b) => b.toString(2).padStart(8, '0')).join(' ');
  }

  function binaryToBytes(text) {
    const clean = String(text).replace(/[^01]/g, '');
    if (!clean) throw new Error('بیت معتبری پیدا نشد');
    if (clean.length % 8 !== 0) throw new Error('طول بیت‌ها باید مضرب ۸ باشد');
    const bytes = new Uint8Array(clean.length / 8);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 2);
    return bytes;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join(' ');
  }

  function hexToBytes(text) {
    const clean = String(text).replace(/0x/gi, '').replace(/[^0-9a-f]/gi, '');
    if (!clean) throw new Error('کد هگز معتبری پیدا نشد');
    if (clean.length % 2 !== 0) throw new Error('تعداد رقم‌های هگز باید زوج باشد');
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    return bytes;
  }

  function renderEncoding(root, urlOnly = false) {
    root.innerHTML =
      '<div class="surface">' +
        (urlOnly ? '' : '<div class="seg wide tool-tabs" id="encTabs">' +
          Object.keys(ENCODINGS).map((key, i) => '<button type="button" class="' + (i === 0 ? 'active' : '') + '" data-enc="' + key + '">' + esc(ENCODINGS[key].label) + '</button>').join('') +
        '</div>') +
        '<div class="encoding-switch">' +
          '<button type="button" class="dir-btn active" data-enc-dir="encode">' + icon('arrow') + 'رمزگذاری</button>' +
          '<button type="button" class="dir-btn" data-enc-dir="decode">' + icon('swap') + 'رمزگشایی</button>' +
          '<span class="badge" id="encInfo" style="margin-inline-start:auto">—</span>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field" style="margin-bottom:0"><label class="label" for="encInput">ورودی</label><textarea id="encInput" class="rtl" style="min-height:158px">' + (urlOnly ? '' : 'CloBox — جعبه‌ابزار برنامه‌نویس') + '</textarea></div>' +
          '<div><div class="out-head"><span class="out-label">خروجی</span></div>' +
            '<div class="output-wrap"><div class="output" id="encOutput" style="min-height:158px"></div>' + (urlOnly ? '<button type="button" class="copy-chip" id="encCopy" aria-label="کپی">' + icon('copy') + '</button>' : copyTargetChip('#encOutput')) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="row" style="margin-top:12px">' +
          '<button type="button" class="btn btn-ghost btn-sm" id="encSwap">' + icon('swap') + 'جابه‌جایی و تغییر جهت</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="encClear">' + icon('trash') + 'پاک کردن</button>' +
          '<a class="btn btn-ghost btn-sm" href="#/text">' + icon('text') + 'ویرایش و شیفت متن</a>' +
          '<span class="help" id="encHint"></span>' +
        '</div>' +
        '<div class="note info" style="margin-top:12px">' + icon('code') + '<div id="encNote"></div></div>' +
      '</div>';

    const $ = (s) => root.querySelector(s);
    let mode = urlOnly ? 'url' : 'base64';
    let direction = 'encode';

    function convert() {
      const input = $('#encInput').value;
      const output = $('#encOutput');
      let result = '';
      try {
        if (direction === 'encode') {
          if (mode === 'base64') result = base64Encode(input);
          else if (mode === 'url') {
            result = encodeURIComponent(input);
            if (urlOnly) result = result.replace(/[!'()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
          }
          else if (mode === 'html') result = htmlEncode(input);
          else if (mode === 'binary') result = bytesToBinary(new TextEncoder().encode(input));
          else result = bytesToHex(new TextEncoder().encode(input));
        } else {
          if (mode === 'base64') result = base64Decode(input);
          else if (mode === 'url') result = decodeURIComponent(input.replace(/\+/g, ' '));
          else if (mode === 'html') result = htmlDecode(input);
          else if (mode === 'binary') result = new TextDecoder().decode(binaryToBytes(input));
          else result = new TextDecoder().decode(hexToBytes(input));
        }
        output.classList.remove('err');
        output.textContent = result;
        const bytes = new TextEncoder().encode(result).length;
        $('#encInfo').textContent = bytes + ' بایت خروجی';
      } catch (err) {
        output.classList.add('err');
        output.textContent = 'خطا: ' + (err.message || 'ورودی قابل تبدیل نیست');
        $('#encInfo').textContent = 'نامعتبر';
      }
    }

    function updateUI() {
      const meta = ENCODINGS[mode];
      $('#encInput').className = meta.rtl && (!urlOnly || direction === 'encode') ? 'rtl' : 'mono';
      if (urlOnly) $('#encOutput').dir = direction === 'encode' ? 'ltr' : 'auto';
      $('#encInput').placeholder = meta.input;
      $('#encHint').textContent = direction === 'encode' ? 'خروجی به صورت زنده ساخته می‌شود.' : 'ورودی را در سمت راست بچسبان.';
      $('#encNote').textContent = meta.note;
      root.querySelectorAll('[data-enc]').forEach((b) => b.classList.toggle('active', b.dataset.enc === mode));
      root.querySelectorAll('[data-enc-dir]').forEach((b) => b.classList.toggle('active', b.dataset.encDir === direction));
      convert();
    }

    root.querySelectorAll('[data-enc]').forEach((btn) => {
      btn.addEventListener('click', () => { mode = btn.dataset.enc; updateUI(); });
    });
    root.querySelectorAll('[data-enc-dir]').forEach((btn) => {
      btn.addEventListener('click', () => { direction = btn.dataset.encDir; updateUI(); });
    });
    $('#encInput').addEventListener('input', convert);
    if (urlOnly) $('#encCopy').addEventListener('click', () => {
      if (!$('#encOutput').classList.contains('err')) copy($('#encOutput').textContent);
    });
    $('#encSwap').addEventListener('click', () => {
      const output = $('#encOutput').textContent;
      if (output.startsWith('خطا:')) return;
      $('#encInput').value = output;
      direction = direction === 'encode' ? 'decode' : 'encode';
      updateUI();
    });
    $('#encClear').addEventListener('click', () => {
      $('#encInput').value = '';
      $('#encOutput').textContent = '';
      $('#encInfo').textContent = '—';
      $('#encInput').focus();
    });

    updateUI();
  }

  CloBox.register({
    id: 'url', cat: 'convert', icon: 'link', title: 'تبدیل متن و URL',
    short: 'کدگذاری و رمزگشایی URL برای متن فارسی، ایموجی و پارامترهای لینک.',
    desc: 'متن را به کد URL تبدیل کن یا کد را به متن برگردان.',
    keywords: 'url encode decode percent encoding متن فارسی لینک',
    render: (root) => renderEncoding(root, true),
  });

  /* ============================ register tools ============================ */
  CloBox.register({
    id: 'morse',
    title: 'کد مورس',
    icon: 'morse',
    cat: 'convert',
    short: 'تبدیل زندهٔ متن فارسی و انگلیسی به کد مورس و برعکس، با پخش صدای واقعی و تنظیم سرعت.',
    desc: 'متن را به نقطه و خط تبدیل کن یا کد مورس را دوباره به متن برگردان. می‌توانی سرعت و صدای بیپ را تنظیم کنی و حروف فارسی را هم به صورت آوانگاری تبدیل کنی.',
    tags: ['مورس', 'صدا', 'تبدیل'],
    keywords: 'morse کد مورس تلگراف بیپ صدا',
    render: renderMorse,
  });

  CloBox.register({
    id: 'letters',
    title: 'اعداد و حروف',
    icon: 'letters',
    cat: 'convert',
    short: 'عدد به حروف فارسی و برعکس، تبدیل A1Z26 و کدهای ASCII / Unicode.',
    desc: 'عدد را به صورت حروف فارسی بخوان، عبارت عددی فارسی را به رقم برگردان، حروف لاتین را به شمارهٔ الفبا تبدیل کن و کدهای ASCII و Unicode را ببین.',
    tags: ['حروف', 'A1Z26', 'ASCII'],
    keywords: 'عدد به حروف حروف به عدد الفبا ascii یونیکد a1z26',
    render: renderLetters,
  });

  CloBox.register({
    id: 'base',
    title: 'تبدیل مبنا',
    icon: 'base',
    cat: 'convert',
    short: 'تبدیل هم‌زمان به باینری، اکتال، دهدهی، هگز و هر مبنای ۲ تا ۳۶، همراه با عملیات بیتی.',
    desc: 'عدد را در هر مبنایی بنویس و معادلش را در باینری، اکتال، دهدهی، هگز و ۳۴ مبنای دیگر ببین. ماشین‌حساب بیتی هم برای AND، OR، XOR و شیفت آماده است.',
    tags: ['باینری', 'هگز', 'Bitwise'],
    keywords: 'مبنا باینری هگزادسیمال اکتال binary hex base bitwise بیتی',
    render: renderBase,
  });

  CloBox.register({
    id: 'encoding',
    title: 'کدگذاری متن',
    icon: 'code',
    cat: 'convert',
    short: 'Base64، URL Encode، HTML Entities و تبدیل متن به باینری و هگز — دو طرفه.',
    desc: 'متن را به Base64، فرمت URL، موجودیت‌های HTML، باینری یا هگز تبدیل کن و هر کدام را دوباره رمزگشایی کن. همه‌چیز UTF-8 و کاملاً محلی است.',
    tags: ['Base64', 'URL', 'UTF-8'],
    keywords: 'base64 url encode decode html entity باینری هگز کدگذاری',
    render: renderEncoding,
  });
})();
