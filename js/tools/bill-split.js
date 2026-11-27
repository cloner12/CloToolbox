(function () {
  'use strict';

  const { icon, esc, register } = window.CloBox;
  const t = (value) => window.CloBoxLocale && typeof window.CloBoxLocale.text === 'function'
    ? window.CloBoxLocale.text(value)
    : value;
  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const PERCENT_SCALE = 10000n;
  const MAX_PEOPLE = 1000;
  const ONES = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
  const TEENS = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
  const TENS = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
  const HUNDREDS = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
  const SCALES = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون', 'کوادریلیون', 'کوینتیلیون', 'سکستیلیون'];

  function normalizeDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, (digit) => String(FA_DIGITS.indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String(AR_DIGITS.indexOf(digit)));
  }

  function parseAmount(raw) {
    const text = normalizeDigits(raw).replace(/[,\s_٬،]/g, '');
    if (!text) return 0n;
    if (!/^\d+$/.test(text)) return null;
    const digits = text.replace(/^0+(?=\d)/, '');
    if (digits.length > 18) return null;
    return BigInt(digits);
  }

  function parsePercent(raw) {
    const text = normalizeDigits(raw).replace(/[,\s_٬،]/g, '').replace(/٫/g, '.');
    if (!text) return 0n;
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
    const [whole = '0', fraction = ''] = text.split('.');
    if (fraction.length > 4) return null;
    const value = BigInt(whole || '0') * PERCENT_SCALE + BigInt(fraction.padEnd(4, '0') || '0');
    return value <= 100n * PERCENT_SCALE ? value : null;
  }

  function groupDigits(value) {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
  }

  function faDigits(value) {
    return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
  }

  function formatInteger(value) {
    return faDigits(groupDigits(value));
  }

  function formatAmount(value, unit) {
    return formatInteger(value) + ' ' + (unit === 'rial' ? 'ریال' : 'تومان');
  }

  function threeDigitToWords(value) {
    const parts = [];
    const hundreds = Math.floor(value / 100);
    const rest = value % 100;
    if (hundreds) parts.push(HUNDREDS[hundreds]);
    if (rest >= 10 && rest < 20) {
      parts.push(TEENS[rest - 10]);
    } else {
      const tens = Math.floor(rest / 10);
      const ones = rest % 10;
      if (tens) parts.push(TENS[tens]);
      if (ones) parts.push(ONES[ones]);
    }
    return parts.join(' و ');
  }

  function integerToPersianWords(input) {
    let value = input;
    if (value === 0n) return 'صفر';
    const groups = [];
    while (value > 0n) {
      groups.push(Number(value % 1000n));
      value /= 1000n;
    }
    const words = [];
    for (let index = groups.length - 1; index >= 0; index--) {
      if (!groups[index]) continue;
      const scale = SCALES[index];
      words.push(threeDigitToWords(groups[index]) + (scale ? ' ' + scale : ''));
    }
    return words.join(' و ');
  }

  function formatAmountWords(value, unit) {
    if (unit !== 'rial') return integerToPersianWords(value) + ' تومان';
    const whole = value / 10n;
    const remainder = Number(value % 10n);
    const words = integerToPersianWords(whole);
    if (!remainder) return words + ' تومان';
    if (whole === 0n) return ONES[remainder] + ' دهم تومان';
    return words + ' تومان و ' + ONES[remainder] + ' دهم';
  }

  function formatPercent(value) {
    const whole = value / PERCENT_SCALE;
    const fraction = (value % PERCENT_SCALE).toString().padStart(4, '0').replace(/0+$/, '');
    return faDigits(whole.toString()) + (fraction ? '٫' + faDigits(fraction) : '');
  }

  function roundUpToStep(value, step) {
    return ((value + step - 1n) / step) * step;
  }

  function calculate(values) {
    const tax = values.taxMode === 'fixed'
      ? values.fixedTax
      : (values.base * values.percent + 500000n) / 1000000n;
    const available = values.base + tax + values.extra;
    const total = available - values.discount;

    if (values.splitMode === 'orders') {
      const shared = tax + values.extra - values.discount;
      const count = BigInt(values.orders.length);
      const sign = shared < 0n ? -1n : 1n;
      const absolute = shared < 0n ? -shared : shared;
      const baseShare = absolute / count;
      const remainder = absolute % count;
      let personal = values.orders.map((order, index) => {
        const sharedShare = sign * (baseShare + (BigInt(index) < remainder ? 1n : 0n));
        return {
          name: order.name,
          order: order.amount,
          shared: sharedShare,
          total: order.amount + sharedShare,
        };
      });
      let collected = total;
      let roundingExtra = 0n;
      let rounded = false;
      if (values.roundUp) {
        const step = values.currency === 'rial' ? values.roundStep * 10n : values.roundStep;
        personal = personal.map((person) => ({
          ...person,
          total: person.total < 0n ? person.total : roundUpToStep(person.total, step),
        }));
        collected = personal.reduce((sum, person) => sum + person.total, 0n);
        roundingExtra = collected - total;
        rounded = true;
      }
      return {
        tax,
        total,
        shared,
        personal,
        lower: 0n,
        higher: 0n,
        higherCount: 0n,
        lowerCount: count,
        collected,
        roundingExtra,
        rounded,
      };
    }

    let lower = total / values.people;
    let higher = lower + 1n;
    let higherCount = total % values.people;
    let lowerCount = values.people - higherCount;
    let collected = total;
    let roundingExtra = 0n;
    let rounded = false;

    if (values.roundUp) {
      const step = values.currency === 'rial' ? values.roundStep * 10n : values.roundStep;
      lower = roundUpToStep(lower, step);
      higher = roundUpToStep(higher, step);
      if (lower === higher) {
        higherCount = 0n;
        lowerCount = values.people;
      }
      collected = higherCount * higher + lowerCount * lower;
      roundingExtra = collected - total;
      rounded = true;
    }

    return {
      tax,
      total,
      shared: 0n,
      personal: [],
      lower,
      higher,
      higherCount,
      lowerCount,
      collected,
      roundingExtra,
      rounded,
    };
  }

  function render(root) {
    root.innerHTML =
      '<div class="bill-layout">' +
        '<section class="surface bill-inputs">' +
          '<div class="out-head"><div class="out-label">' + icon('receipt') + 'صورت‌حساب</div><span class="badge good">زنده</span></div>' +
          '<div class="bill-grid">' +
            '<div class="field bill-field bill-wide">' +
              '<label class="label" for="billSplitMode">نوع تقسیم</label>' +
              '<select id="billSplitMode"><option value="equal">مساوی بین افراد</option><option value="orders">بر اساس سفارش هر نفر</option></select>' +
            '</div>' +
            '<div class="field bill-field bill-wide" id="billBaseField">' +
              '<label class="label" for="billBase">مبلغ پایهٔ صورت‌حساب</label>' +
              '<div class="bill-input-wrap"><input id="billBase" type="text" inputmode="numeric" autocomplete="off" placeholder="۰" aria-describedby="billBaseToman" /><span class="bill-input-unit bill-unit">تومان</span></div>' +
              '<small class="bill-hint" id="billBaseToman">—</small>' +
            '</div>' +
            '<div class="field bill-field" id="billPeopleField">' +
              '<label class="label" for="billPeople">تعداد افراد</label>' +
              '<input id="billPeople" type="text" inputmode="numeric" autocomplete="off" value="۲" aria-describedby="billPeopleHelp" />' +
              '<small class="bill-hint" id="billPeopleHelp">بین ۱ تا ۱٬۰۰۰ نفر</small>' +
            '</div>' +
            '<div class="field bill-field bill-wide" id="billOrdersField" hidden>' +
              '<div class="bill-orders-head">' +
                '<div><span class="label">سفارش‌های افراد</span><small class="bill-hint">مبلغ هر سفارش را بدون مالیات وارد کن؛ هزینه‌های مشترک بعداً تقسیم می‌شوند.</small></div>' +
                '<button class="btn btn-soft btn-sm" id="billAddPerson" type="button">' + icon('plus') + '<span>افزودن نفر</span></button>' +
              '</div>' +
              '<div class="bill-order-labels"><span>نام</span><span>مبلغ سفارش</span><span></span></div>' +
              '<div id="billPeopleList"></div>' +
              '<div class="bill-orders-total"><span>مجموع سفارش‌ها</span><div><b id="billOrdersTotal">—</b><span class="bill-unit">تومان</span></div></div>' +
            '</div>' +
            '<div class="field bill-field">' +
              '<label class="label" for="billUnit">واحد مبلغ</label>' +
              '<select id="billUnit"><option value="toman">تومان</option><option value="rial">ریال</option></select>' +
            '</div>' +
            '<div class="field bill-field bill-wide">' +
              '<label class="label" for="billTaxMode">نوع مالیات</label>' +
              '<select id="billTaxMode"><option value="percent">مالیات درصدی</option><option value="fixed">مالیات ثابت</option></select>' +
            '</div>' +
            '<div class="field bill-field bill-wide" id="billPercentField">' +
              '<label class="label" for="billTaxPercent">مالیات بر ارزش افزوده</label>' +
              '<div class="bill-input-wrap"><input id="billTaxPercent" type="text" inputmode="decimal" autocomplete="off" placeholder="۰" /><span class="bill-input-unit">٪</span></div>' +
              '<small class="bill-hint">درصد روی مبلغ پایه محاسبه می‌شود</small>' +
            '</div>' +
            '<div class="field bill-field bill-wide" id="billFixedField" hidden>' +
              '<label class="label" for="billTaxFixed">مالیات ثابت</label>' +
              '<div class="bill-input-wrap"><input id="billTaxFixed" type="text" inputmode="numeric" autocomplete="off" placeholder="۰" aria-describedby="billTaxFixedToman" /><span class="bill-input-unit bill-unit">تومان</span></div>' +
              '<small class="bill-hint" id="billTaxFixedToman">—</small>' +
            '</div>' +
            '<div class="field bill-field">' +
              '<label class="label" for="billDiscount">تخفیف</label>' +
              '<div class="bill-input-wrap"><input id="billDiscount" type="text" inputmode="numeric" autocomplete="off" placeholder="۰" aria-describedby="billDiscountToman" /><span class="bill-input-unit bill-unit">تومان</span></div>' +
              '<small class="bill-hint" id="billDiscountToman">—</small>' +
            '</div>' +
            '<div class="field bill-field">' +
              '<label class="label" for="billExtra">هزینهٔ اضافه یا انعام</label>' +
              '<div class="bill-input-wrap"><input id="billExtra" type="text" inputmode="numeric" autocomplete="off" placeholder="۰" aria-describedby="billExtraToman" /><span class="bill-input-unit bill-unit">تومان</span></div>' +
              '<small class="bill-hint" id="billExtraToman">—</small>' +
            '</div>' +
            '<div class="field bill-field bill-wide" id="billRoundField">' +
              '<div class="bill-round-row">' +
                '<label class="check bill-round-toggle"><input id="billRoundUp" type="checkbox" /><span>گرد کردن سهم‌ها رو به بالا</span></label>' +
                '<div class="bill-round-option"><label class="label" for="billRoundStep">گرد کردن تا</label><select id="billRoundStep"><option value="500">۵۰۰ تومان</option><option value="1000">۱٬۰۰۰ تومان</option></select></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="surface bill-results">' +
          '<div class="out-head"><div class="out-label">' + icon('check') + 'نتیجهٔ تقسیم</div><span class="badge">محاسبهٔ دقیق</span></div>' +
          '<div class="bill-error note" id="billError" role="alert" hidden></div>' +
          '<div class="bill-total-block">' +
            '<span class="bill-result-label">مبلغ نهایی</span>' +
            '<div class="bill-total"><strong id="billFinal">—</strong><span id="billFinalUnit"></span></div>' +
            '<small id="billFinalToman">—</small>' +
          '</div>' +
          '<div class="bill-person-total" id="billPerPersonBlock">' +
            '<span class="bill-result-label">سهم هر نفر</span>' +
            '<div><strong id="billPerPerson">—</strong><span id="billPerPersonUnit"></span></div>' +
            '<small id="billPerPersonToman">—</small>' +
          '</div>' +
          '<div class="bill-people-results" id="billPeopleResults" hidden></div>' +
          '<div class="bill-person-total bill-collected" id="billCollectedWrap" hidden>' +
            '<span class="bill-result-label">مبلغ جمع‌شده</span>' +
            '<div><strong id="billCollected">—</strong><span id="billCollectedUnit"></span></div>' +
            '<small id="billCollectedToman">—</small>' +
            '<small id="billRoundingExtra">—</small>' +
          '</div>' +
          '<div class="bill-breakdown" id="billBreakdown"></div>' +
          '<div class="bill-split-info" id="billSplitInfo" aria-live="polite" aria-atomic="true"></div>' +
          '<div class="note info bill-formula" id="billFormula">مالیات درصدی روی مبلغ پایه محاسبه می‌شود؛ تخفیف و هزینهٔ اضافه بعد از آن اعمال می‌شوند. مالیات درصدی به نزدیک‌ترین یک واحد مبلغ گرد می‌شود.</div>' +
        '</section>' +
      '</div>';

    const $ = (selector) => root.querySelector(selector);
    const base = $('#billBase');
    const people = $('#billPeople');
    const unit = $('#billUnit');
    const taxMode = $('#billTaxMode');
    const percent = $('#billTaxPercent');
    const fixedTax = $('#billTaxFixed');
    const discount = $('#billDiscount');
    const extra = $('#billExtra');
    const splitMode = $('#billSplitMode');
    const roundUpToggle = $('#billRoundUp');
    const roundStep = $('#billRoundStep');
    const peopleList = $('#billPeopleList');
    const addPersonButton = $('#billAddPerson');
    const inputs = [base, people, percent, fixedTax, discount, extra];
    let orderPeople = [{ name: '', amount: '' }, { name: '', amount: '' }];
    let ordersInitialized = false;

    function renderOrderRows() {
      peopleList.innerHTML = orderPeople.map((person, index) => {
        const number = formatInteger(BigInt(index + 1));
        return '<div class="bill-order-row" data-index="' + index + '">' +
          '<input class="bill-order-name" type="text" autocomplete="off" placeholder="' + t('نام فرد') + '" aria-label="' + t('نام فرد') + ' ' + number + '" value="' + esc(person.name) + '" />' +
          '<div class="bill-input-wrap"><input class="bill-order-amount" type="text" inputmode="numeric" autocomplete="off" placeholder="۰" aria-label="' + t('مبلغ سفارش فرد') + ' ' + number + '" value="' + esc(person.amount) + '" /><span class="bill-input-unit bill-unit">' + t('تومان') + '</span></div>' +
          '<button class="icon-btn bill-order-remove" type="button" aria-label="' + t('حذف فرد') + ' ' + number + '"' + (orderPeople.length === 1 ? ' hidden' : '') + '>' + icon('trash') + '</button>' +
        '</div>';
      }).join('');
      addPersonButton.disabled = orderPeople.length >= MAX_PEOPLE;
    }

    function initializeOrders() {
      const parsed = parseAmount(people.value);
      const count = parsed == null || parsed < 1n || parsed > BigInt(MAX_PEOPLE) ? 2 : Number(parsed);
      orderPeople = Array.from({ length: count }, () => ({ name: '', amount: '' }));
      ordersInitialized = true;
      renderOrderRows();
    }

    function setHint(id, value, currency) {
      $(id).textContent = value == null ? '—' : formatAmountWords(value, currency);
    }

    function setError(message, field) {
      $('#billError').textContent = t(message);
      $('#billError').hidden = !message;
      const allInputs = inputs.concat([...root.querySelectorAll('.bill-order-amount')]);
      allInputs.forEach((input) => input.setAttribute('aria-invalid', String(input === field)));
    }

    function clearResults() {
      ['#billFinal', '#billPerPerson'].forEach((id) => { $(id).textContent = '—'; });
      ['#billFinalUnit', '#billPerPersonUnit'].forEach((id) => { $(id).textContent = ''; });
      ['#billFinalToman', '#billPerPersonToman'].forEach((id) => { $(id).textContent = '—'; });
      $('#billCollectedWrap').hidden = true;
      ['#billCollected', '#billCollectedToman', '#billRoundingExtra'].forEach((id) => { $(id).textContent = '—'; });
      $('#billCollectedUnit').textContent = '';
      $('#billBreakdown').innerHTML = '';
      $('#billSplitInfo').innerHTML = '';
      $('#billPeopleResults').innerHTML = '';
    }

    function renderBreakdown(values, result, currency) {
      const taxLabel = values.taxMode === 'fixed' ? 'مالیات ثابت' : 'مالیات (' + formatPercent(values.percent) + '٪)';
      const rows = [
        [values.splitMode === 'orders' ? 'مجموع سفارش‌ها' : 'مبلغ پایه', values.base, ''],
        [taxLabel, result.tax, ''],
        ['تخفیف', values.discount, '−'],
        ['هزینهٔ اضافه یا انعام', values.extra, '+'],
        ['مبلغ نهایی', result.total, ''],
      ];
      $('#billBreakdown').innerHTML = rows.map(([label, value, sign], index) =>
        '<div class="bill-breakdown-row' + (index === rows.length - 1 ? ' bill-breakdown-total' : '') + '">' +
          '<span>' + esc(t(label)) + '</span>' +
          '<b>' + sign + formatAmount(value, currency) + '</b>' +
          '<small>' + (sign ? sign : '') + formatAmountWords(value, currency) + '</small>' +
        '</div>'
      ).join('');
    }

    function renderPersonalResults(result, currency) {
      $('#billPeopleResults').innerHTML = result.personal.map((person, index) => {
        const name = person.name.trim() || t('فرد') + ' ' + formatInteger(BigInt(index + 1));
        return '<div class="bill-person-result">' +
          '<div class="bill-person-result-main"><strong data-user-content>' + esc(name) + '</strong><b>' + t(formatAmount(person.total, currency)) + '</b></div>' +
          '<small>' + t('سفارش') + ': ' + t(formatAmount(person.order, currency)) + '؛ ' + t('سهم هزینه‌های مشترک') + ': ' + t(formatAmount(person.shared, currency)) + '</small>' +
          '<small>' + formatAmountWords(person.total, currency) + '</small>' +
        '</div>';
      }).join('');
    }

    function renderSplit(result, currency) {
      if (result.personal.length) {
        $('#billSplitInfo').innerHTML =
          '<span class="badge good">' + t('تقسیم بر اساس سفارش') + '</span>' +
          '<span>' + formatInteger(BigInt(result.personal.length)) + ' ' + t('نفر') + '</span>' +
          (result.rounded ? '' : '<small>' + t('مجموع سهم‌ها دقیقاً برابر مبلغ نهایی است.') + '</small>');
        return;
      }
      const collectionSummary = t('مبلغ جمع‌شده') + ': ' + t(formatAmount(result.collected, currency)) +
        '؛ ' + t('مازاد') + ': ' + t(formatAmount(result.roundingExtra, currency));
      if (result.higherCount === 0n) {
        $('#billSplitInfo').innerHTML =
          '<span class="badge good">' + t(result.rounded ? 'سهم‌ها مساوی و گرد شده' : 'تقسیم دقیق و مساوی') + '</span>' +
          '<span>' + t('هر فرد') + ' ' + t(formatAmount(result.lower, currency)) + ' ' + t('می‌پردازد.') + '</span>' +
          '<small>' + t(result.rounded ? collectionSummary : 'مجموع سهم‌ها دقیقاً برابر مبلغ نهایی است.') + '</small>';
      } else {
        $('#billSplitInfo').innerHTML =
          '<span class="badge warn">' + formatInteger(result.higherCount) + ' ' + t('سهم بیشتر') + '</span>' +
          '<span>' + t('هر کدام') + ' ' + t(formatAmount(result.higher, currency)) + '</span>' +
          '<span class="badge">' + formatInteger(result.lowerCount) + ' ' + t('سهم کمتر') + '</span>' +
          '<span>' + t('هر کدام') + ' ' + t(formatAmount(result.lower, currency)) + '</span>' +
          '<small>' + t(result.rounded ? collectionSummary : 'مجموع سهم‌ها دقیقاً برابر مبلغ نهایی است.') + '</small>';
      }
    }

    function update() {
      const currency = unit.value === 'rial' ? 'rial' : 'toman';
      const mode = taxMode.value === 'fixed' ? 'fixed' : 'percent';
      const currentSplitMode = splitMode.value === 'orders' ? 'orders' : 'equal';
      const orderInputs = [...root.querySelectorAll('.bill-order-amount')];
      const parsedOrders = orderPeople.map((person) => ({ name: person.name, amount: parseAmount(person.amount) }));
      const ordersTotal = parsedOrders.every((order) => order.amount !== null)
        ? parsedOrders.reduce((sum, order) => sum + order.amount, 0n)
        : null;
      const values = {
        base: currentSplitMode === 'orders' ? ordersTotal : parseAmount(base.value),
        people: currentSplitMode === 'orders' ? BigInt(orderPeople.length) : parseAmount(people.value),
        fixedTax: parseAmount(fixedTax.value),
        discount: parseAmount(discount.value),
        extra: parseAmount(extra.value),
        percent: mode === 'percent' ? parsePercent(percent.value) : 0n,
        taxMode: mode,
        currency,
        splitMode: currentSplitMode,
        orders: parsedOrders,
        roundUp: roundUpToggle.checked,
        roundStep: roundStep.value === '1000' ? 1000n : 500n,
      };

      root.querySelectorAll('.bill-unit').forEach((label) => {
        label.textContent = currency === 'rial' ? 'ریال' : 'تومان';
      });
      $('#billBaseField').hidden = currentSplitMode === 'orders';
      $('#billPeopleField').hidden = currentSplitMode === 'orders';
      $('#billOrdersField').hidden = currentSplitMode !== 'orders';
      $('#billPerPersonBlock').hidden = currentSplitMode === 'orders';
      $('#billPeopleResults').hidden = currentSplitMode !== 'orders';
      $('#billPercentField').hidden = mode !== 'percent';
      $('#billFixedField').hidden = mode !== 'fixed';
      $('#billFormula').textContent = t(currentSplitMode === 'orders'
        ? 'مالیات و هزینهٔ اضافه منهای تخفیف به‌صورت مساوی بین افراد تقسیم می‌شود؛ باقی‌ماندهٔ تقسیم هم دقیق به بعضی سهم‌ها اضافه می‌شود.'
        : 'مالیات درصدی روی مبلغ پایه محاسبه می‌شود؛ تخفیف و هزینهٔ اضافه بعد از آن اعمال می‌شوند. مالیات درصدی به نزدیک‌ترین یک واحد مبلغ گرد می‌شود.');
      setHint('#billBaseToman', values.base, currency);
      setHint('#billTaxFixedToman', values.fixedTax, currency);
      setHint('#billDiscountToman', values.discount, currency);
      setHint('#billExtraToman', values.extra, currency);
      $('#billOrdersTotal').textContent = ordersTotal == null ? '—' : formatInteger(ordersTotal);

      let message = '';
      let field = null;
      const sharedAmountInputs = mode === 'fixed' ? [fixedTax, discount, extra] : [discount, extra];
      const amountInputs = currentSplitMode === 'orders'
        ? orderInputs.concat(sharedAmountInputs)
        : (mode === 'fixed' ? [base, fixedTax, discount, extra] : [base, discount, extra]);
      if (amountInputs.some((input) => parseAmount(input.value) === null)) {
        message = currentSplitMode === 'orders'
          ? 'مبلغ سفارش‌ها و هزینه‌های مشترک را بدون اعشار و با حداکثر ۱۸ رقم وارد کن.'
          : 'مبالغ را بدون اعشار و با حداکثر ۱۸ رقم وارد کن.';
        field = amountInputs.find((input) => parseAmount(input.value) === null) || base;
      } else if (currentSplitMode === 'equal' && (values.people === null || values.people < 1n || values.people > BigInt(MAX_PEOPLE))) {
        message = 'تعداد افراد باید عددی بین ۱ تا ۱٬۰۰۰ باشد.';
        field = people;
      } else if (mode === 'percent' && values.percent === null) {
        message = 'درصد مالیات باید بین ۰ تا ۱۰۰ و حداکثر چهار رقم اعشار باشد.';
        field = percent;
      }

      if (!message && values.discount > values.base + (mode === 'fixed' ? values.fixedTax : (values.base * values.percent + 500000n) / 1000000n) + values.extra) {
        message = 'تخفیف نمی‌تواند بیشتر از مبلغ پایه به‌اضافهٔ مالیات و هزینهٔ اضافه باشد.';
        field = discount;
      }

      if (message) {
        setError(message, field);
        clearResults();
        return;
      }

      const result = calculate(values);
      if (result.personal.some((person) => person.total < 0n)) {
        setError('تخفیف مشترک باعث می‌شود سهم یکی از افراد منفی شود.', discount);
        clearResults();
        return;
      }

      setError('', null);
      const currencyName = t(currency === 'rial' ? 'ریال' : 'تومان');
      $('#billFinal').textContent = formatInteger(result.total);
      $('#billFinalUnit').textContent = currencyName;
      $('#billFinalToman').textContent = formatAmountWords(result.total, currency);
      $('#billPerPerson').textContent = formatInteger(result.higherCount === 0n ? result.lower : result.higher) + (result.higherCount === 0n ? '' : ' / ' + formatInteger(result.lower));
      $('#billPerPersonUnit').textContent = currencyName;
      $('#billPerPersonToman').textContent = result.higherCount === 0n
        ? formatAmountWords(result.lower, currency)
        : formatAmountWords(result.higher, currency) + ' / ' + formatAmountWords(result.lower, currency);
      $('#billCollectedWrap').hidden = !result.rounded;
      if (result.rounded) {
        $('#billCollected').textContent = formatInteger(result.collected);
        $('#billCollectedUnit').textContent = currencyName;
        $('#billCollectedToman').textContent = formatAmountWords(result.collected, currency);
        $('#billRoundingExtra').textContent = t('مازاد حاصل از گرد کردن') + ': ' + t(formatAmount(result.roundingExtra, currency)) +
          ' (' + formatAmountWords(result.roundingExtra, currency) + ')';
      }
      if (result.personal.length) renderPersonalResults(result, currency);
      renderBreakdown(values, result, currency);
      renderSplit(result, currency);
    }

    peopleList.addEventListener('input', (event) => {
      const row = event.target.closest('.bill-order-row');
      if (!row) return;
      const index = Number(row.dataset.index);
      if (event.target.classList.contains('bill-order-name')) {
        orderPeople[index].name = event.target.value;
      } else if (event.target.classList.contains('bill-order-amount')) {
        orderPeople[index].amount = event.target.value;
      }
      update();
    });

    peopleList.addEventListener('click', (event) => {
      const button = event.target.closest('.bill-order-remove');
      if (!button || orderPeople.length === 1) return;
      const row = button.closest('.bill-order-row');
      orderPeople.splice(Number(row.dataset.index), 1);
      renderOrderRows();
      update();
    });

    addPersonButton.addEventListener('click', () => {
      if (orderPeople.length >= MAX_PEOPLE) return;
      orderPeople.push({ name: '', amount: '' });
      renderOrderRows();
      update();
      const lastName = peopleList.querySelector('.bill-order-row:last-child .bill-order-name');
      if (lastName) lastName.focus();
    });

    splitMode.addEventListener('change', () => {
      if (splitMode.value === 'orders' && !ordersInitialized) initializeOrders();
      update();
    });
    inputs.forEach((input) => {
      input.addEventListener('input', update);
      input.addEventListener('change', update);
    });
    [unit, taxMode].forEach((input) => input.addEventListener('change', update));
    roundUpToggle.addEventListener('change', update);
    roundStep.addEventListener('change', update);
    document.addEventListener('clobox-language-change', update);
    renderOrderRows();
    update();
    return () => document.removeEventListener('clobox-language-change', update);
  }

  register({
    id: 'bill-split',
    cat: 'calc',
    icon: 'receipt',
    title: 'تقسیم دنگ',
    short: 'تقسیم زندهٔ صورت‌حساب رستوران به‌صورت مساوی یا بر اساس سفارش هر نفر.',
    desc: 'مبلغ صورت‌حساب را بین افراد تقسیم کن؛ مالیات درصدی یا ثابت، تخفیف، هزینهٔ اضافه، اختلاف سهم‌ها، گرد کردن اختیاری و تقسیم بر اساس سفارش هر نفر با محاسبهٔ دقیق هزینه‌های مشترک.',
    tags: ['رستوران', 'کافه', 'تقسیم مبلغ'],
    keywords: 'دنگ صورت حساب رستوران کافه مالیات ارزش افزوده تخفیف انعام تومان ریال تقسیم گرد کردن سفارش افراد bill split',
    render,
  });
})();
