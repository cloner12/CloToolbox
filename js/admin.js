(function () {
  'use strict';

  const AUTH_KEY = 'clobox.admin.auth.v1';
  const SESSION_KEY = 'clobox.admin.session.v1';
  const content = window.CloBoxContent;
  const app = window.CloBox;
  let active = false;
  let unlocked = false;
  let previousHash = '#/';
  let currentTab = 'edit';
  let selected = null;
  let selectedRoot = '';
  let selectedPath = null;
  let uploadAction = '';
  let undoStack = [];
  let redoStack = [];
  let statusTimer;
  let panelHidden = false;

  const shell = document.createElement('div');
  shell.className = 'clobox-admin-shell';
  shell.hidden = true;
  shell.innerHTML = `
    <aside class="clobox-admin-panel" aria-label="CloBox admin">
      <div class="clobox-admin-head">
        <div class="clobox-admin-title">
          <svg aria-hidden="true"><use href="#i-shield"/></svg>
          <div><strong data-admin-i18n="title">مدیریت CloBox</strong><small data-admin-i18n="subtitle">ویرایش محلی و پیش‌نمایش زنده</small></div>
        </div>
        <div class="clobox-admin-head-actions">
          <button class="clobox-admin-btn" id="adminPanelHide" type="button" data-admin-i18n="hidePanel">پنهان‌کردن پنل</button>
          <button class="icon-btn clobox-admin-close" id="adminClose" type="button" aria-label="بستن"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
        </div>
      </div>
      <div class="clobox-admin-tabs" id="adminTabs" role="tablist" hidden>
        <button class="clobox-admin-tab" type="button" role="tab" data-admin-tab="edit" aria-selected="true" data-admin-i18n="tabEdit">ویرایش صفحه</button>
        <button class="clobox-admin-tab" type="button" role="tab" data-admin-tab="menu" aria-selected="false" data-admin-i18n="tabMenu">منو و ابزارها</button>
        <button class="clobox-admin-tab" type="button" role="tab" data-admin-tab="publish" aria-selected="false" data-admin-i18n="tabPublish">ذخیره و انتشار</button>
      </div>
      <div class="clobox-admin-body">
        <div id="adminAuthView"></div>
        <div id="adminWorkView" hidden>
          <section id="adminEditPane" role="tabpanel">
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="selectTitle">عنصر انتخابی</h3>
              <p class="clobox-admin-help" data-admin-i18n="selectHelp">روی هر متن، تصویر، دکمه یا بخش صفحه کلیک کنید. حالت ویرایش جلوی عملکرد معمولی ابزارها را می‌گیرد.</p>
              <div class="clobox-admin-selected" id="adminSelectedInfo" data-admin-i18n="nothingSelected">هنوز عنصری انتخاب نشده است.</div>
            </div>

            <div class="clobox-admin-section" id="adminTextSection" hidden>
              <h3 data-admin-i18n="textTitle">متن</h3>
              <div class="clobox-admin-field">
                <label for="adminText" data-admin-i18n="textLabel">متن عنصر</label>
                <textarea class="clobox-admin-textarea" id="adminText" maxlength="20000"></textarea>
              </div>
              <p class="clobox-admin-help" data-admin-i18n="textHelp">ویرایش متن، ساختار داخلی این عنصر را ساده می‌کند. برای تغییر بخش‌های جداگانه، روی همان بخش داخلی کلیک کنید.</p>
            </div>

            <div class="clobox-admin-section" id="adminAttrSection" hidden>
              <h3 data-admin-i18n="attrTitle">برچسب‌ها و راهنما</h3>
              <div class="clobox-admin-field" id="adminPlaceholderField" hidden>
                <label for="adminPlaceholder" data-admin-i18n="placeholder">Placeholder</label>
                <input class="clobox-admin-input" id="adminPlaceholder" maxlength="4000" dir="auto" />
              </div>
              <div class="clobox-admin-field">
                <label for="adminTitleAttr" data-admin-i18n="titleAttr">عنوان شناور</label>
                <input class="clobox-admin-input" id="adminTitleAttr" maxlength="4000" dir="auto" />
              </div>
              <div class="clobox-admin-field" id="adminAltField" hidden>
                <label for="adminAlt" data-admin-i18n="alt">متن جایگزین تصویر</label>
                <input class="clobox-admin-input" id="adminAlt" maxlength="4000" dir="auto" />
              </div>
              <div class="clobox-admin-field" id="adminAriaField" hidden>
                <label for="adminAria" data-admin-i18n="aria">برچسب دسترسی‌پذیری</label>
                <input class="clobox-admin-input" id="adminAria" maxlength="4000" dir="auto" />
              </div>
            </div>

            <div class="clobox-admin-section" id="adminImageSection" hidden>
              <h3 data-admin-i18n="imageTitle">تصویر</h3>
              <div class="clobox-admin-field">
                <label for="adminImageUrl" data-admin-i18n="imageUrl">نشانی HTTPS یا تصویر محلی</label>
                <input class="clobox-admin-input" id="adminImageUrl" maxlength="2200000" dir="ltr" />
              </div>
              <div class="clobox-admin-row">
                <button class="clobox-admin-btn" id="adminImageUpload" type="button" data-admin-i18n="uploadImage">بارگذاری تصویر</button>
              </div>
              <p class="clobox-admin-help" data-admin-i18n="imageHelp">PNG، JPEG، WebP و GIF تا حدود ۱٫۵ مگابایت. SVG برای جلوگیری از اسکریپت پنهان پذیرفته نمی‌شود.</p>
            </div>

            <div class="clobox-admin-section" id="adminStyleSection" hidden>
              <h3 data-admin-i18n="styleTitle">چیدمان و ظاهر</h3>
              <div class="clobox-admin-grid">
                <div class="clobox-admin-field">
                  <label for="adminWidth" data-admin-i18n="width">عرض</label>
                  <select class="clobox-admin-select" id="adminWidth">
                    <option value="">خودکار</option><option value="25%">۲۵٪</option><option value="50%">۵۰٪</option><option value="75%">۷۵٪</option><option value="100%">۱۰۰٪</option><option value="auto">خودکار</option>
                  </select>
                </div>
                <div class="clobox-admin-field">
                  <label for="adminAlign" data-admin-i18n="align">تراز متن</label>
                  <select class="clobox-admin-select" id="adminAlign">
                    <option value="">پیش‌فرض</option><option value="start">شروع</option><option value="center">وسط</option><option value="end">پایان</option>
                  </select>
                </div>
                <div class="clobox-admin-field">
                  <label for="adminBg" data-admin-i18n="bgColor">رنگ پس‌زمینه</label>
                  <input class="clobox-admin-input" id="adminBg" type="color" />
                </div>
                <div class="clobox-admin-field">
                  <label for="adminColor" data-admin-i18n="textColor">رنگ متن</label>
                  <input class="clobox-admin-input" id="adminColor" type="color" />
                </div>
                <div class="clobox-admin-field">
                  <label for="adminRadius" data-admin-i18n="radius">گردی گوشه</label>
                  <input class="clobox-admin-input" id="adminRadius" placeholder="12px" dir="ltr" />
                </div>
                <div class="clobox-admin-field">
                  <label for="adminPadding" data-admin-i18n="padding">فاصله داخلی</label>
                  <input class="clobox-admin-input" id="adminPadding" placeholder="12px" dir="ltr" />
                </div>
                <div class="clobox-admin-field">
                  <label for="adminOffsetX" data-admin-i18n="offsetX">جابه‌جایی افقی (پیکسل)</label>
                  <input class="clobox-admin-input" id="adminOffsetX" type="number" min="-5000" max="5000" step="1" placeholder="0" dir="ltr" />
                </div>
                <div class="clobox-admin-field">
                  <label for="adminOffsetY" data-admin-i18n="offsetY">جابه‌جایی عمودی (پیکسل)</label>
                  <input class="clobox-admin-input" id="adminOffsetY" type="number" min="-5000" max="5000" step="1" placeholder="0" dir="ltr" />
                </div>
              </div>
              <p class="clobox-admin-help" data-admin-i18n="offsetHelp">مقدار مثبت افقی به راست و عمودی به پایین حرکت می‌کند. برای بازنشانی جایگاه، هر دو مقدار را صفر بگذارید.</p>
            </div>

            <div class="clobox-admin-section" id="adminActionsSection" hidden>
              <h3 data-admin-i18n="actionsTitle">جابه‌جایی و ساختار</h3>
              <div class="clobox-admin-row">
                <button class="clobox-admin-btn" type="button" data-admin-action="previous" data-admin-i18n="previous">قبلی</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="next" data-admin-i18n="next">بعدی</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="first" data-admin-i18n="first">اول</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="last" data-admin-i18n="last">آخر</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="hide" id="adminHide" data-admin-i18n="hide">مخفی</button>
                <button class="clobox-admin-btn danger" type="button" data-admin-action="delete" data-admin-i18n="delete">حذف</button>
              </div>
              <div class="clobox-admin-row" style="margin-top:8px">
                <button class="clobox-admin-btn" type="button" data-admin-action="add-row" data-admin-i18n="addRow">افزودن ردیف</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="add-column" data-admin-i18n="addColumn">افزودن ستون</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="add-text" data-admin-i18n="addText">افزودن متن</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="add-image" data-admin-i18n="addImage">افزودن تصویر</button>
              </div>
              <div class="clobox-admin-row" style="margin-top:8px">
                <button class="clobox-admin-btn" type="button" data-admin-action="undo" id="adminUndo" data-admin-i18n="undo">واگرد</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="redo" id="adminRedo" data-admin-i18n="redo">ازنو</button>
                <button class="clobox-admin-btn" type="button" data-admin-action="clear" data-admin-i18n="clear">پاک‌کردن تغییرات این عنصر</button>
              </div>
            </div>
          </section>

          <section id="adminMenuPane" role="tabpanel" hidden>
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="metaTitle">عنوان و توضیح سایت</h3>
              <div class="clobox-admin-field">
                <label for="adminMetaTitle" data-admin-i18n="pageTitle">عنوان صفحهٔ خانه</label>
                <input class="clobox-admin-input" id="adminMetaTitle" maxlength="300" dir="auto" />
              </div>
              <div class="clobox-admin-field">
                <label for="adminMetaDesc" data-admin-i18n="pageDesc">توضیح موتور جست‌وجو</label>
                <textarea class="clobox-admin-textarea" id="adminMetaDesc" maxlength="1000" style="min-height:64px"></textarea>
              </div>
            </div>
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="menuTitle">گروه‌ها و ابزارها</h3>
              <p class="clobox-admin-help" data-admin-i18n="menuHelp">نام گروه، عنوان ابزار، برچسب منو، ترتیب و نمایش آن‌ها را تغییر دهید. ابزار مخفی از خانه، منو و نشانی مستقیم حذف می‌شود.</p>
              <div id="adminMenuList"></div>
            </div>
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="linksTitle">لینک‌های دلخواه منو</h3>
              <form id="adminLinkForm">
                <div class="clobox-admin-grid">
                  <div class="clobox-admin-field">
                    <label for="adminLinkGroup" data-admin-i18n="group">گروه</label>
                    <select class="clobox-admin-select" id="adminLinkGroup"></select>
                  </div>
                  <div class="clobox-admin-field">
                    <label for="adminLinkIcon" data-admin-i18n="icon">آیکون</label>
                    <input class="clobox-admin-input" id="adminLinkIcon" value="external" maxlength="30" dir="ltr" />
                  </div>
                </div>
                <div class="clobox-admin-field">
                  <label for="adminLinkLabel" data-admin-i18n="linkLabel">متن لینک</label>
                  <input class="clobox-admin-input" id="adminLinkLabel" maxlength="300" required dir="auto" />
                </div>
                <div class="clobox-admin-field">
                  <label for="adminLinkUrl" data-admin-i18n="linkUrl">نشانی لینک</label>
                  <input class="clobox-admin-input" id="adminLinkUrl" maxlength="2000" required dir="ltr" placeholder="https://…" />
                </div>
                <button class="clobox-admin-btn primary" type="submit" data-admin-i18n="addLink">افزودن به منو</button>
              </form>
              <div id="adminLinkList" style="margin-top:10px"></div>
            </div>
          </section>

          <section id="adminPublishPane" role="tabpanel" hidden>
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="localTitle">ذخیره‌سازی محلی</h3>
              <div class="clobox-admin-status"><i></i><span id="adminSaveStatus" data-admin-i18n="saved">پیش‌نویس در این مرورگر ذخیره می‌شود.</span></div>
              <p class="clobox-admin-warn" data-admin-i18n="localWarn">این پنل روی GitHub Pages سرور امنی برای ورود ادمین یا انتشار جهانی ندارد. قفل و پیش‌نمایش فقط محلی‌اند. برای انتشار، فایل JSON را در ریشهٔ سایت جایگزین کنید و دوباره منتشر کنید.</p>
              <div class="clobox-admin-row">
                <button class="clobox-admin-btn primary" id="adminExport" type="button" data-admin-i18n="export">دانلود JSON انتشار</button>
                <button class="clobox-admin-btn" id="adminImport" type="button" data-admin-i18n="import">ورود JSON</button>
              </div>
              <p class="clobox-admin-help" data-admin-i18n="publishHelp">فایل خروجی را با نام clobox-content.json در ریشهٔ سایت، کنار فایل HTML اصلی، جایگزین کنید و سایت را دوباره منتشر کنید. در نسخهٔ موبایل هم این فایل باید کنار CloBox-Mobile-1.1.0.html باشد. بازدیدکنندگان عادی هرگز پیش‌نویس مرورگر شما را نمی‌بینند.</p>
              <p class="clobox-admin-help" data-admin-i18n="scopeHelp">تغییرات منو، نوار کناری و هدر روی همهٔ صفحه‌ها اعمال می‌شوند. تغییر یک عنصر داخل ابزار فقط روی همان ابزار ذخیره می‌شود و پیش‌نویس محلی فقط در همین مرورگر دیده می‌شود.</p>
            </div>
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="entryTitle">ورود پنهان</h3>
              <p class="clobox-admin-help"><span data-admin-i18n="entryHelp">میان‌بر</span> <span class="clobox-admin-kbd">Ctrl + Shift + A</span> <span data-admin-i18n="entryOr">یا نشانی</span> <span class="clobox-admin-kbd">#/admin</span></p>
              <p class="clobox-admin-help" data-admin-i18n="authHelp">رمز فقط قفل نمایش این پنل در مرورگر شماست و جایگزین احراز هویت سروری نیست. در مرورگر مشترک استفاده نکنید.</p>
            </div>
            <div class="clobox-admin-section">
              <h3 data-admin-i18n="recoveryTitle">بازیابی</h3>
              <div class="clobox-admin-row">
                <button class="clobox-admin-btn" id="adminReloadDraft" type="button" data-admin-i18n="reloadDraft">بارگذاری دوبارهٔ پیش‌نویس</button>
                <button class="clobox-admin-btn danger" id="adminResetDraft" type="button" data-admin-i18n="resetDraft">پاک‌کردن همهٔ پیش‌نویس‌ها</button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </aside>
    <button class="clobox-admin-mode-badge" id="adminPanelToggle" type="button" aria-expanded="true"><i></i><span data-admin-i18n="hidePanelBadge">پنهان‌کردن پنل برای انتخاب</span></button>
  `;
  document.body.appendChild(shell);

  const byId = (id) => document.getElementById(id);
  const authView = byId('adminAuthView');
  const workView = byId('adminWorkView');
  const tabs = byId('adminTabs');

  function t(fa, en) {
    return document.documentElement.lang === 'en' ? en : fa;
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }

  function icon(name) {
    return app.icon(name);
  }

  function routeName() {
    return app.state.current ? 'tool:' + app.state.current : 'home';
  }

  function getDraft() {
    return content.draft || content.published;
  }

  function setStatus(message) {
    const status = byId('adminSaveStatus');
    if (!status) return;
    status.textContent = message || t('پیش‌نویس در این مرورگر ذخیره شد.', 'Draft saved in this browser.');
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      status.textContent = t('پیش‌نویس در این مرورگر ذخیره می‌شود.', 'Draft is saved in this browser.');
    }, 2600);
  }

  function sessionOpen() {
    try { return sessionStorage.getItem(SESSION_KEY) === '1'; }
    catch { return false; }
  }

  function setSession(value) {
    try {
      if (value) sessionStorage.setItem(SESSION_KEY, '1');
      else sessionStorage.removeItem(SESSION_KEY);
    } catch { /* optional */ }
  }

  function authRecord() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); }
    catch { return null; }
  }

  function randomHex(length = 16) {
    if (window.crypto?.getRandomValues) {
      const bytes = new Uint8Array(length);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    }
    if (window.CryptoJS?.lib?.WordArray?.random) return window.CryptoJS.lib.WordArray.random(length).toString();
    throw new Error(t('مرورگر از تولید salt امن پشتیبانی نمی‌کند.', 'This browser cannot generate a secure salt.'));
  }

  function bytesToHex(bytes) {
    return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function hexToBytes(value) {
    return Uint8Array.from(value.match(/.{2}/g) || [], (byte) => parseInt(byte, 16));
  }

  async function derivePassword(password, salt, iterations) {
    if (window.crypto?.subtle) {
      const key = await window.crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await window.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: hexToBytes(salt), iterations, hash: 'SHA-256' }, key, 256);
      return { algorithm: 'pbkdf2-sha256', iterations, salt, hash: bytesToHex(bits) };
    }
    if (window.CryptoJS?.PBKDF2) {
      const hash = window.CryptoJS.PBKDF2(password, window.CryptoJS.enc.Hex.parse(salt), { keySize: 8, iterations, hasher: window.CryptoJS.SHA256 }).toString();
      return { algorithm: 'pbkdf2-sha256-js', iterations, salt, hash };
    }
    throw new Error(t('امکان ساخت قفل امن در این مرورگر وجود ندارد.', 'A secure local lock is unavailable in this browser.'));
  }

  function sameSecret(left, right) {
    if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
    let diff = 0;
    for (let index = 0; index < left.length; index++) diff |= left.charCodeAt(index) ^ right.charCodeAt(index);
    return diff === 0;
  }

  function renderAuth() {
    const record = authRecord();
    const creating = !record;
    authView.innerHTML = `
      <div class="clobox-admin-auth">
        <div class="clobox-admin-auth-card">
          <div class="clobox-admin-auth-icon">${icon('lock')}</div>
          <h2>${creating ? t('ساخت قفل محلی', 'Create local lock') : t('ورود به مدیریت', 'Admin sign in')}</h2>
          <p>${creating ? t('رمز دست‌کم ۶ کاراکتری برای پنل همین مرورگر بسازید.', 'Create a password of at least 6 characters for this browser.') : t('رمز محلی پنل مدیریت را وارد کنید.', 'Enter the local admin password.')}</p>
          <form id="adminAuthForm">
            <div class="clobox-admin-field">
              <label for="adminPassword">${t('رمز', 'Password')}</label>
              <input class="clobox-admin-input" id="adminPassword" type="password" minlength="6" required autocomplete="current-password" dir="ltr" />
            </div>
            ${creating ? `<div class="clobox-admin-field"><label for="adminPasswordConfirm">${t('تکرار رمز', 'Confirm password')}</label><input class="clobox-admin-input" id="adminPasswordConfirm" type="password" minlength="6" required autocomplete="new-password" dir="ltr" /></div>` : ''}
            <div class="clobox-admin-help" id="adminAuthError" role="alert"></div>
            <button class="clobox-admin-btn primary" id="adminAuthSubmit" type="submit">${creating ? t('ساخت و ورود', 'Create and unlock') : t('ورود', 'Unlock')}</button>
          </form>
          ${creating ? '' : `<button class="clobox-admin-btn danger" id="adminResetLock" type="button" style="margin-top:8px">${t('بازنشانی قفل محلی', 'Reset local lock')}</button>`}
          <p class="clobox-admin-auth-foot">${t('این قفل امنیت سروری نیست؛ فقط دسترسی نمایشی به پنل را محدود می‌کند.', 'This is not server security; it only limits access to the panel display.')}</p>
        </div>
      </div>`;
    byId('adminAuthForm').addEventListener('submit', async (event) => {
      event.preventDefault();
      const password = byId('adminPassword').value;
      const error = byId('adminAuthError');
      const submit = byId('adminAuthSubmit');
      error.textContent = '';
      submit.disabled = true;
      try {
        if (creating) {
          if (password !== byId('adminPasswordConfirm').value) throw new Error(t('تکرار رمز یکسان نیست.', 'Passwords do not match.'));
          const salt = randomHex(16);
          const record = await derivePassword(password, salt, window.crypto?.subtle ? 120000 : 12000);
          localStorage.setItem(AUTH_KEY, JSON.stringify(record));
          unlock();
        } else {
          const record = authRecord();
          if (!record) { renderAuth(); return; }
          const check = await derivePassword(password, record.salt, Number(record.iterations) || 12000);
          if (!sameSecret(check.hash, record.hash)) throw new Error(t('رمز درست نیست.', 'Incorrect password.'));
          unlock();
        }
      } catch (err) {
        error.textContent = err.message || t('ورود انجام نشد.', 'Sign in failed.');
        submit.disabled = false;
      }
    });
    byId('adminResetLock')?.addEventListener('click', () => {
      if (!confirm(t('قفل محلی پاک شود؟ پیش‌نویس محتوا حفظ می‌شود.', 'Reset the local lock? Content drafts are kept.'))) return;
      try { localStorage.removeItem(AUTH_KEY); } catch { /* optional */ }
      setSession(false);
      renderAuth();
    });
  }

  function unlock() {
    unlocked = true;
    setSession(true);
    authView.hidden = true;
    workView.hidden = false;
    tabs.hidden = false;
    document.body.classList.add('clobox-admin-editing');
    content.setPreview(true);
    app.refreshContent();
    renderMenu();
    renderPublish();
    showTab(currentTab);
    setStatus();
  }

  function clearSelection() {
    selected?.classList.remove('clobox-admin-selection');
    selected = null;
    selectedRoot = '';
    selectedPath = null;
    renderInspector();
  }

  function setPanelHidden(value) {
    panelHidden = Boolean(value);
    shell.classList.toggle('clobox-admin-panel-hidden', panelHidden);
    byId('adminPanelToggle').setAttribute('aria-expanded', String(!panelHidden));
    byId('adminPanelToggle').querySelector('span').textContent = panelHidden
      ? t('نمایش پنل مدیریت', 'Show admin panel')
      : t('پنهان‌کردن پنل برای انتخاب', 'Hide panel to select elements');
  }

  function showPanel() {
    if (!active) { open(); return; }
    shell.hidden = false;
    setPanelHidden(false);
  }

  function open() {
    if (active) { showPanel(); return; }
    const hash = location.hash || '#/';
    const direct = hash === '#/admin';
    previousHash = direct ? '#/' : hash;
    active = true;
    shell.hidden = false;
    setPanelHidden(false);
    if (!direct) location.hash = '#/admin';
    if (direct || !byId('view')?.children?.length) {
      app.renderHome();
      content.applyPatches('home');
    }
    if (sessionOpen()) unlock();
    else {
      unlocked = false;
      workView.hidden = true;
      tabs.hidden = true;
      authView.hidden = false;
      renderAuth();
    }
  }

  function close() {
    if (!active) return;
    const back = previousHash || '#/';
    active = false;
    unlocked = false;
    setSession(false);
    content.setPreview(false);
    document.body.classList.remove('clobox-admin-editing');
    setPanelHidden(false);
    shell.hidden = true;
    clearSelection();
    try { history.replaceState(null, '', back); } catch { location.hash = back; }
    location.reload();
  }

  function showTab(tab) {
    currentTab = tab;
    for (const button of shell.querySelectorAll('[data-admin-tab]')) {
      const show = button.dataset.adminTab === tab;
      button.setAttribute('aria-selected', String(show));
    }
    byId('adminEditPane').hidden = tab !== 'edit';
    byId('adminMenuPane').hidden = tab !== 'menu';
    byId('adminPublishPane').hidden = tab !== 'publish';
    if (tab === 'menu') renderMenu();
    if (tab === 'publish') renderPublish();
  }

  function findRoot(element) {
    for (const [name, selector] of Object.entries(content.roots)) {
      const root = document.querySelector(selector);
      if (root && root.contains(element)) return name;
    }
    return '';
  }

  function pickElement(target) {
    const direct = target.closest?.('img,input,textarea,select,button,a,h1,h2,h3,h4,p,label');
    const element = direct || target.closest?.('section,div,header,aside,nav,main,span');
    if (!element || element.closest('.clobox-admin-shell')) return null;
    return findRoot(element) ? element : null;
  }

  function describe(element) {
    const tag = element.tagName.toLowerCase();
    const id = element.id ? '#' + element.id : '';
    const className = typeof element.className === 'string' && element.className.trim() ? '.' + element.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return tag + id + className;
  }

  function selectElement(element) {
    if (!findRoot(element)) return;
    selected?.classList.remove('clobox-admin-selection');
    selected = element;
    selectedRoot = findRoot(element);
    const root = document.querySelector(content.roots[selectedRoot]);
    selectedPath = content.elementPath(root, element);
    selected.classList.add('clobox-admin-selection');
    renderInspector();
  }

  function renderInspector() {
    const has = Boolean(selected && selected.isConnected);
    for (const id of ['adminTextSection', 'adminAttrSection', 'adminImageSection', 'adminStyleSection', 'adminActionsSection']) byId(id).hidden = !has;
    byId('adminUndo').disabled = !undoStack.length;
    byId('adminRedo').disabled = !redoStack.length;
    if (!has) {
      byId('adminSelectedInfo').textContent = t('هنوز عنصری انتخاب نشده است.', 'No element selected yet.');
      return;
    }
    const root = document.querySelector(content.roots[selectedRoot]);
    byId('adminSelectedInfo').textContent = describe(selected) + ' · ' + selectedRoot + ' · ' + (selectedPath || []).join('.');
    const form = selected.matches('input,textarea,select');
    byId('adminTextSection').hidden = form || selected.tagName === 'IMG';
    byId('adminText').value = selected.textContent || '';
    byId('adminPlaceholderField').hidden = !(form || selected.hasAttribute('placeholder'));
    byId('adminPlaceholder').value = selected.getAttribute('placeholder') || '';
    byId('adminTitleAttr').value = selected.getAttribute('title') || '';
    byId('adminAltField').hidden = selected.tagName !== 'IMG';
    byId('adminAlt').value = selected.getAttribute('alt') || '';
    byId('adminAriaField').hidden = !selected.hasAttribute('aria-label');
    byId('adminAria').value = selected.getAttribute('aria-label') || '';
    byId('adminImageSection').hidden = selected.tagName !== 'IMG';
    byId('adminImageUrl').value = selected.tagName === 'IMG' ? selected.getAttribute('src') || '' : '';
    byId('adminWidth').value = ['25%', '50%', '75%', '100%', 'auto'].includes(selected.style.width) ? selected.style.width : '';
    byId('adminAlign').value = ['start', 'center', 'end'].includes(selected.style.textAlign) ? selected.style.textAlign : '';
    byId('adminBg').value = /^#[0-9a-f]{6}$/i.test(selected.style.backgroundColor) ? selected.style.backgroundColor : '#000000';
    byId('adminColor').value = /^#[0-9a-f]{6}$/i.test(selected.style.color) ? selected.style.color : '#ffffff';
    byId('adminRadius').value = selected.style.borderRadius || '';
    byId('adminPadding').value = selected.style.padding || '';
    const offset = (selected.style.translate || '').match(/^(-?\d+(?:\.\d+)?)px(?:\s+(-?\d+(?:\.\d+)?)px)?$/);
    byId('adminOffsetX').value = offset ? offset[1] : '0';
    byId('adminOffsetY').value = offset ? offset[2] || '0' : '0';
    byId('adminHide').textContent = selected.hasAttribute('data-clobox-hidden') ? t('نمایش', 'Show') : t('مخفی', 'Hide');
    const draft = getDraft();
    const route = selectedRoot === 'view' ? routeName() : '*';
    const changed = draft.patches.some((patch) => patch.root === selectedRoot && patch.route === route && patch.path.join('.') === (selectedPath || []).join('.'));
    byId('adminHide').disabled = false;
    shell.querySelector('[data-admin-action="clear"]').disabled = !changed;
  }

  function mutate(label, fn) {
    const draft = getDraft();
    undoStack.push(JSON.stringify(draft));
    if (undoStack.length > 40) undoStack.shift();
    redoStack = [];
    fn(draft);
    content.setDraft(draft);
    setStatus(label);
    renderInspector();
  }

  function patchRoute() {
    return selectedRoot === 'view' ? routeName() : '*';
  }

  function writePatch(type, path, values = {}, fixedId = '') {
    const draft = getDraft();
    const route = patchRoute();
    const key = path.join('.');
    let index = draft.patches.findIndex((patch) => {
      if (fixedId || type === 'block') return patch.id === fixedId;
      return patch.root === selectedRoot && patch.route === route && patch.type === type && patch.path.join('.') === key && (type !== 'attr' || patch.name === values.name);
    });
    const patch = { id: fixedId || draft.patches[index]?.id || 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), root: selectedRoot, route, path: [...path], type, ...values };
    if (index < 0) index = draft.patches.length;
    draft.patches[index] = patch;
    return patch;
  }

  function applyAndReselect() {
    const rootName = selectedRoot;
    const path = selectedPath ? [...selectedPath] : null;
    content.applyPatches(routeName());
    if (rootName && path) {
      const root = document.querySelector(content.roots[rootName]);
      const element = root && content.resolvePath(root, path);
      if (element) selectElement(element);
      else clearSelection();
    }
  }

  function commitSelected(type, values, label) {
    if (!selectedPath) return;
    mutate(label || t('تغییر ذخیره شد.', 'Change saved.'), (draft) => {
      const route = patchRoute();
      const key = selectedPath.join('.');
      let index = draft.patches.findIndex((patch) => patch.root === selectedRoot && patch.route === route && patch.type === type && patch.path.join('.') === key && (type !== 'attr' || patch.name === values.name));
      const patch = { id: draft.patches[index]?.id || 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), root: selectedRoot, route, path: [...selectedPath], type, ...values };
      if (index < 0) draft.patches.push(patch);
      else draft.patches[index] = patch;
    });
    applyAndReselect();
  }

  function commitStyle(name, value) {
    if (!selected) return;
    if (value) selected.style.setProperty(name, value);
    else selected.style.removeProperty(name);
    mutate(t('ظاهر عنصر ذخیره شد.', 'Element style saved.'), (draft) => {
      const route = patchRoute();
      const key = selectedPath.join('.');
      let patch = draft.patches.find((item) => item.root === selectedRoot && item.route === route && item.type === 'style' && item.path.join('.') === key);
      if (!patch) {
        patch = { id: 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), root: selectedRoot, route, path: [...selectedPath], type: 'style', value: {} };
        draft.patches.push(patch);
      }
      if (value) patch.value[name] = value;
      else delete patch.value[name];
    });
    applyAndReselect();
  }

  function moveSelected(mode) {
    if (!selected?.parentElement) return;
    const parent = selected.parentElement;
    const root = document.querySelector(content.roots[selectedRoot]);
    const parentPath = content.elementPath(root, parent);
    if (!parentPath) return;
    const siblings = Array.from(parent.children);
    const index = siblings.indexOf(selected);
    let target = index;
    if (mode === 'previous') target = Math.max(0, index - 1);
    if (mode === 'next') target = Math.min(siblings.length - 1, index + 1);
    if (mode === 'first') target = 0;
    if (mode === 'last') target = siblings.length - 1;
    if (target === index) return;
    const element = selected;
    mutate(t('ترتیب عنصر ذخیره شد.', 'Element order saved.'), (draft) => {
      const route = patchRoute();
      const key = parentPath.join('.');
      let patch = draft.patches.find((item) => item.root === selectedRoot && item.route === route && item.type === 'order' && item.path.join('.') === key);
      if (!patch) {
        patch = { id: 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), root: selectedRoot, route, path: parentPath, type: 'order', value: [] };
        draft.patches.push(patch);
      }
      const ordered = [...siblings];
      ordered.splice(index, 1);
      ordered.splice(target, 0, element);
      patch.value = ordered.map((node) => content.elementPath(root, node)).filter(Boolean);
    });
    applyAndReselect();
    selectElement(element);
  }

  function addBlock(kind, image = '') {
    if (!selected) return;
    const parent = selected.matches('input,textarea,select,img,p,h1,h2,h3,h4,button,a,label') ? selected.parentElement : selected;
    if (!parent) return;
    const root = document.querySelector(content.roots[selectedRoot]);
    const parentPath = content.elementPath(root, parent);
    if (!parentPath) return;
    const id = 'block-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const index = parent === selected ? parent.children.length : Array.from(parent.children).indexOf(selected) + 1;
    mutate(t('بلوک جدید اضافه شد.', 'New block added.'), (draft) => {
      draft.patches.push({ id, root: selectedRoot, route: patchRoute(), path: parentPath, type: 'block', value: { kind, text: kind === 'image' ? 'تصویر جدید' : 'بلوک جدید', image, index } });
    });
    content.applyPatches(routeName());
    const block = document.querySelector('[data-clobox-insert="' + id + '"]');
    if (block) selectElement(block);
  }

  function clearSelectedChanges() {
    if (!selectedPath) return;
    const rootName = selectedRoot;
    const path = selectedPath.join('.');
    mutate(t('تغییرات عنصر پاک شد.', 'Element changes cleared.'), (draft) => {
      draft.patches = draft.patches.filter((patch) => !(patch.root === rootName && patch.route === patchRoute() && patch.path.join('.') === path));
    });
    location.reload();
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(getDraft()));
    const snapshot = undoStack.pop();
    content.setDraft(JSON.parse(snapshot));
    content.notifyToolsChanged();
    setStatus(t('واگرد انجام شد.', 'Undo applied.'));
    renderInspector();
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(getDraft()));
    const snapshot = redoStack.pop();
    content.setDraft(JSON.parse(snapshot));
    content.notifyToolsChanged();
    setStatus(t('ازنو انجام شد.', 'Redo applied.'));
    renderInspector();
  }

  function menuFor(draft, group) {
    return draft.menus[group.id] || { label: '', ids: [...group.ids] };
  }

  function toolOverride(draft, tool) {
    return draft.tools[tool.id] || { title: '', navTitle: '', desc: '', short: '', hidden: false, tags: null };
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderLinkGroups() {
    const select = byId('adminLinkGroup');
    select.innerHTML = '';
    for (const group of app.navGroups) {
      const option = document.createElement('option');
      option.value = group.id;
      option.textContent = group.label;
      select.appendChild(option);
    }
  }

  function renderMenu() {
    if (!unlocked) return;
    const draft = getDraft();
    byId('adminMetaTitle').value = draft.meta.title;
    byId('adminMetaDesc').value = draft.meta.description;
    const list = byId('adminMenuList');
    list.innerHTML = '';

    for (const group of app.navGroups) {
      const menu = menuFor(draft, group);
      const box = make('div', 'clobox-admin-menu-group');
      const head = make('div', 'clobox-admin-menu-group-head');
      const label = make('input', 'clobox-admin-input');
      label.value = menu.label || group.label;
      label.setAttribute('aria-label', t('نام گروه', 'Group name'));
      label.addEventListener('change', () => {
        mutate(t('نام گروه ذخیره شد.', 'Group name saved.'), (next) => {
          const item = menuFor(next, group);
          item.label = label.value;
          next.menus[group.id] = item;
        });
        content.notifyToolsChanged();
      });
      head.appendChild(label);
      box.appendChild(head);

      for (const id of menu.ids) {
        const tool = app.tools.find((item) => item.id === id);
        if (!tool) continue;
        const override = toolOverride(draft, tool);
        const row = make('div', 'clobox-admin-menu-item');
        const fields = make('div', 'clobox-admin-menu-item-fields');
        const title = make('input', 'clobox-admin-input');
        title.value = override.title || tool.title;
        title.placeholder = t('عنوان ابزار', 'Tool title');
        title.addEventListener('change', () => {
          mutate(t('عنوان ابزار ذخیره شد.', 'Tool title saved.'), (next) => {
            const item = toolOverride(next, tool);
            item.title = title.value;
            next.tools[tool.id] = item;
          });
          content.notifyToolsChanged();
        });
        const navTitle = make('input', 'clobox-admin-input');
        navTitle.value = override.navTitle || tool.navTitle || tool.title;
        navTitle.placeholder = t('برچسب منو', 'Menu label');
        navTitle.addEventListener('change', () => {
          mutate(t('برچسب منو ذخیره شد.', 'Menu label saved.'), (next) => {
            const item = toolOverride(next, tool);
            item.navTitle = navTitle.value;
            next.tools[tool.id] = item;
          });
          content.notifyToolsChanged();
        });
        const toggleLabel = make('label');
        toggleLabel.style.display = 'flex';
        toggleLabel.style.alignItems = 'center';
        toggleLabel.style.gap = '5px';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = Boolean(tool.hidden);
        checkbox.addEventListener('change', () => {
          mutate(t('نمایش ابزار ذخیره شد.', 'Tool visibility saved.'), (next) => {
            const item = toolOverride(next, tool);
            item.hidden = checkbox.checked;
            next.tools[tool.id] = item;
          });
          content.notifyToolsChanged();
        });
        toggleLabel.append(checkbox, document.createTextNode(t('مخفی', 'Hidden')));
        fields.append(title, navTitle, toggleLabel);

        const actions = make('div', 'clobox-admin-menu-actions');
        for (const [direction, name, text] of [['up', 'arrow', '↑'], ['down', 'arrow', '↓']]) {
          const button = make('button', 'clobox-admin-btn', text);
          button.type = 'button';
          button.title = direction === 'up' ? t('بالا', 'Up') : t('پایین', 'Down');
          button.setAttribute('aria-label', button.title);
          button.addEventListener('click', () => {
            mutate(t('ترتیب منو ذخیره شد.', 'Menu order saved.'), (next) => {
              const item = menuFor(next, group);
              const index = item.ids.indexOf(id);
              const target = direction === 'up' ? index - 1 : index + 1;
              if (index < 0 || target < 0 || target >= item.ids.length) return;
              [item.ids[index], item.ids[target]] = [item.ids[target], item.ids[index]];
              next.menus[group.id] = item;
            });
            content.notifyToolsChanged();
            renderMenu();
          });
          actions.appendChild(button);
        }
        row.append(fields, actions);
        box.appendChild(row);
      }
      list.appendChild(box);
    }

    const links = byId('adminLinkList');
    links.innerHTML = '';
    for (const link of draft.links) {
      const row = make('div', 'clobox-admin-link-item');
      const info = make('div');
      const group = app.navGroups.find((item) => item.id === link.group);
      info.append(make('b', '', link.label), make('small', '', (group?.label || link.group) + ' · ' + link.url));
      const remove = make('button', 'clobox-admin-btn danger', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', t('حذف لینک', 'Remove link'));
      remove.addEventListener('click', () => {
        mutate(t('لینک حذف شد.', 'Link removed.'), (next) => {
          next.links = next.links.filter((item) => item.id !== link.id);
        });
        content.notifyToolsChanged();
        renderMenu();
      });
      row.append(info, remove);
      links.appendChild(row);
    }
  }

  function renderPublish() {
    byId('adminSaveStatus').textContent = getDraft().patches.length || Object.keys(getDraft().tools).length || getDraft().links.length
      ? t('پیش‌نویس محلی موجود است.', 'A local draft is available.')
      : t('پیش‌نویس در این مرورگر ذخیره می‌شود.', 'Draft is saved in this browser.');
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\/(?:png|jpeg|webp|gif)$/i.test(file.type)) return reject(new Error(t('فرمت تصویر پذیرفته نمی‌شود.', 'Unsupported image format.')));
      if (file.size > 1572864) return reject(new Error(t('تصویر باید کوچک‌تر از ۱٫۵ مگابایت باشد.', 'Image must be under 1.5 MB.')));
      const reader = new FileReader();
      reader.onload = () => {
        const value = content.safeImage(String(reader.result));
        value ? resolve(value) : reject(new Error(t('تصویر معتبر نیست.', 'Invalid image.')));
      };
      reader.onerror = () => reject(new Error(t('خواندن تصویر انجام نشد.', 'Image could not be read.')));
      reader.readAsDataURL(file);
    });
  }

  function bindEvents() {
    const imageInput = document.createElement('input');
    imageInput.type = 'file';
    imageInput.accept = 'image/png,image/jpeg,image/webp,image/gif';
    imageInput.className = 'clobox-admin-file';
    imageInput.id = 'adminImageFile';
    shell.appendChild(imageInput);

    const importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.accept = 'application/json,.json';
    importInput.className = 'clobox-admin-file';
    importInput.id = 'adminImportFile';
    shell.appendChild(importInput);

    byId('adminClose').addEventListener('click', close);
    byId('adminPanelHide').addEventListener('click', () => setPanelHidden(true));
    byId('adminPanelToggle').addEventListener('click', () => setPanelHidden(!panelHidden));
    for (const button of shell.querySelectorAll('[data-admin-tab]')) button.addEventListener('click', () => showTab(button.dataset.adminTab));

    document.addEventListener('click', (event) => {
      if (!active || !unlocked || event.target.closest('.clobox-admin-shell, #commandCenter, #commandLauncher')) return;
      const element = pickElement(event.target);
      if (!element) return;
      event.preventDefault();
      event.stopPropagation();
      selectElement(element);
    }, true);

    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        open();
        showPanel();
        return;
      }
      if (active && event.key === 'Escape' && document.body.classList.contains('clobox-command-open')) return;
      if (active && event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (selected) clearSelection();
        else close();
      }
    }, true);

    byId('adminText').addEventListener('input', () => {
      if (selected && !selected.matches('input,textarea,select') && selected.tagName !== 'IMG') selected.textContent = byId('adminText').value;
    });
    byId('adminText').addEventListener('change', () => commitSelected('text', { value: byId('adminText').value }));

    for (const [id, name] of [['adminPlaceholder', 'placeholder'], ['adminTitleAttr', 'title'], ['adminAlt', 'alt'], ['adminAria', 'aria-label']]) {
      byId(id).addEventListener('input', () => selected?.setAttribute(name, byId(id).value));
      byId(id).addEventListener('change', () => commitSelected('attr', { name, value: byId(id).value }));
    }

    byId('adminImageUrl').addEventListener('change', () => {
      const value = content.safeImage(byId('adminImageUrl').value);
      if (!value) {
        app.toast(t('نشانی تصویر امن نیست.', 'Unsafe image URL.'), 'err');
        renderInspector();
        return;
      }
      commitSelected('image', { value });
    });
    byId('adminImageUpload').addEventListener('click', () => {
      uploadAction = 'selected-image';
      byId('adminImageFile').click();
    });

    for (const [id, name] of [['adminWidth', 'width'], ['adminAlign', 'text-align'], ['adminRadius', 'border-radius'], ['adminPadding', 'padding']]) {
      byId(id).addEventListener('change', () => commitStyle(name, byId(id).value));
    }
    for (const [id, name] of [['adminBg', 'background-color'], ['adminColor', 'color']]) {
      byId(id).addEventListener('input', () => selected?.style.setProperty(name, byId(id).value));
      byId(id).addEventListener('change', () => commitStyle(name, byId(id).value));
    }

    function previewOffset() {
      if (!selected) return;
      const x = Math.max(-5000, Math.min(5000, Number(byId('adminOffsetX').value) || 0));
      const y = Math.max(-5000, Math.min(5000, Number(byId('adminOffsetY').value) || 0));
      const value = x || y ? x + 'px ' + y + 'px' : '';
      if (value) selected.style.setProperty('translate', value);
      else selected.style.removeProperty('translate');
    }

    for (const id of ['adminOffsetX', 'adminOffsetY']) {
      byId(id).addEventListener('input', previewOffset);
      byId(id).addEventListener('change', () => {
        previewOffset();
        commitStyle('translate', selected?.style.translate || '');
      });
    }

    for (const button of shell.querySelectorAll('[data-admin-action]')) {
      button.addEventListener('click', async () => {
        const action = button.dataset.adminAction;
        if (['previous', 'next', 'first', 'last'].includes(action)) moveSelected(action);
        if (action === 'hide' && selected) commitSelected('hide', { value: !selected.hasAttribute('data-clobox-hidden') });
        if (action === 'delete' && selected) {
          if (!confirm(t('این عنصر حذف شود؟ با واگرد قابل بازگشت است.', 'Delete this element? Undo can restore it.'))) return;
          commitSelected('delete', {});
        }
        if (action === 'add-row') addBlock('row');
        if (action === 'add-column') addBlock('column');
        if (action === 'add-text') addBlock('text');
        if (action === 'add-image') {
          uploadAction = 'block-image';
          byId('adminImageFile').click();
        }
        if (action === 'undo') undo();
        if (action === 'redo') redo();
        if (action === 'clear') clearSelectedChanges();
      });
    }

    byId('adminMetaTitle').addEventListener('change', () => {
      mutate(t('عنوان سایت ذخیره شد.', 'Site title saved.'), (draft) => { draft.meta.title = byId('adminMetaTitle').value; });
      content.applyPatches(routeName());
    });
    byId('adminMetaDesc').addEventListener('change', () => {
      mutate(t('توضیح سایت ذخیره شد.', 'Site description saved.'), (draft) => { draft.meta.description = byId('adminMetaDesc').value; });
      content.applyPatches(routeName());
    });

    byId('adminLinkForm').addEventListener('submit', (event) => {
      event.preventDefault();
      const url = content.safeLink(byId('adminLinkUrl').value);
      const label = byId('adminLinkLabel').value.trim();
      if (!url || !label) {
        app.toast(t('متن و نشانی امن لینک لازم است.', 'A label and safe URL are required.'), 'err');
        return;
      }
      mutate(t('لینک به منو اضافه شد.', 'Menu link added.'), (draft) => {
        draft.links.push({ id: 'link-' + Date.now().toString(36), group: byId('adminLinkGroup').value, label, url, icon: byId('adminLinkIcon').value || 'external', hidden: false });
      });
      byId('adminLinkForm').reset();
      byId('adminLinkIcon').value = 'external';
      content.notifyToolsChanged();
      renderMenu();
    });

    byId('adminExport').addEventListener('click', () => {
      app.download('clobox-content.json', content.exportConfig(), 'application/json;charset=utf-8');
      setStatus(t('فایل JSON آماده شد.', 'JSON file downloaded.'));
    });
    byId('adminImport').addEventListener('click', () => byId('adminImportFile').click());
    byId('adminImportFile').addEventListener('change', async () => {
      const file = byId('adminImportFile').files[0];
      if (!file) return;
      try {
        if (file.size > 6291456) throw new Error(t('فایل محتوا بیش از حد بزرگ است.', 'Content file is too large.'));
        const next = content.validateConfig(JSON.parse(await file.text()));
        if (!confirm(t('پیش‌نویس فعلی با فایل ورودی جایگزین شود؟', 'Replace the current draft with this file?'))) return;
        undoStack.push(JSON.stringify(getDraft()));
        content.setDraft(next);
        content.notifyToolsChanged();
        renderMenu();
        renderPublish();
        setStatus(t('فایل محتوا وارد شد.', 'Content file imported.'));
      } catch (err) {
        app.toast(err.message || t('ورود فایل انجام نشد.', 'Import failed.'), 'err');
      } finally {
        byId('adminImportFile').value = '';
      }
    });

    byId('adminReloadDraft').addEventListener('click', () => location.reload());
    byId('adminResetDraft').addEventListener('click', () => {
      if (!confirm(t('همهٔ پیش‌نویس‌های این مرورگر پاک شوند؟', 'Clear all drafts in this browser?'))) return;
      content.clearDraft();
      location.reload();
    });

    imageInput.addEventListener('change', async () => {
      const file = imageInput.files[0];
      if (!file) return;
      try {
        const value = await readImage(file);
        if (uploadAction === 'selected-image' && selected?.tagName === 'IMG') commitSelected('image', { value });
        if (uploadAction === 'block-image') addBlock('image', value);
      } catch (err) {
        app.toast(err.message, 'err');
      } finally {
        imageInput.value = '';
        uploadAction = '';
      }
    });

    document.addEventListener('clobox-language-change', () => {
      if (!active) return;
      shell.querySelectorAll('[data-admin-i18n]').forEach((node) => {
        const key = node.dataset.adminI18n;
        const value = translations[key];
        if (value) node.textContent = t(value[0], value[1]);
      });
      setPanelHidden(panelHidden);
      if (!unlocked) renderAuth();
      else { renderMenu(); renderPublish(); renderInspector(); }
    });
  }

  const translations = {
    title: ['مدیریت CloBox', 'CloBox admin'],
    subtitle: ['ویرایش محلی و پیش‌نمایش زنده', 'Local editing and live preview'],
    tabEdit: ['ویرایش صفحه', 'Page editor'],
    tabMenu: ['منو و ابزارها', 'Menus & tools'],
    tabPublish: ['ذخیره و انتشار', 'Save & publish'],
    selectTitle: ['عنصر انتخابی', 'Selected element'],
    selectHelp: ['روی هر متن، تصویر، دکمه یا بخش صفحه کلیک کنید. حالت ویرایش جلوی عملکرد معمولی ابزارها را می‌گیرد.', 'Click any text, image, button, or page section. Edit mode prevents normal tool interactions.'],
    nothingSelected: ['هنوز عنصری انتخاب نشده است.', 'No element selected yet.'],
    textTitle: ['متن', 'Text'],
    textLabel: ['متن عنصر', 'Element text'],
    textHelp: ['ویرایش متن، ساختار داخلی این عنصر را ساده می‌کند. برای تغییر بخش‌های جداگانه، روی همان بخش داخلی کلیک کنید.', 'Editing text simplifies this element’s internal structure. Click an inner part to edit it separately.'],
    attrTitle: ['برچسب‌ها و راهنما', 'Labels and hints'],
    placeholder: ['Placeholder', 'Placeholder'],
    titleAttr: ['عنوان شناور', 'Hover title'],
    alt: ['متن جایگزین تصویر', 'Image alternative text'],
    aria: ['برچسب دسترسی‌پذیری', 'Accessibility label'],
    imageTitle: ['تصویر', 'Image'],
    imageUrl: ['نشانی HTTPS یا تصویر محلی', 'HTTPS or local image URL'],
    uploadImage: ['بارگذاری تصویر', 'Upload image'],
    imageHelp: ['PNG، JPEG، WebP و GIF تا حدود ۱٫۵ مگابایت. SVG برای جلوگیری از اسکریپت پنهان پذیرفته نمی‌شود.', 'PNG, JPEG, WebP, and GIF up to about 1.5 MB. SVG is rejected to prevent hidden scripts.'],
    styleTitle: ['چیدمان و ظاهر', 'Layout and appearance'],
    width: ['عرض', 'Width'],
    align: ['تراز متن', 'Text alignment'],
    bgColor: ['رنگ پس‌زمینه', 'Background color'],
    textColor: ['رنگ متن', 'Text color'],
    radius: ['گردی گوشه', 'Corner radius'],
    padding: ['فاصله داخلی', 'Padding'],
    offsetX: ['جابه‌جایی افقی (پیکسل)', 'Horizontal offset (px)'],
    offsetY: ['جابه‌جایی عمودی (پیکسل)', 'Vertical offset (px)'],
    offsetHelp: ['مقدار مثبت افقی به راست و عمودی به پایین حرکت می‌کند. برای بازنشانی جایگاه، هر دو مقدار را صفر بگذارید.', 'Positive horizontal values move right and positive vertical values move down. Set both to zero to reset the position.'],
    hidePanel: ['پنهان‌کردن پنل', 'Hide panel'],
    hidePanelBadge: ['پنهان‌کردن پنل برای انتخاب', 'Hide panel to select elements'],
    showPanel: ['نمایش پنل مدیریت', 'Show admin panel'],
    actionsTitle: ['جابه‌جایی و ساختار', 'Order and structure'],
    previous: ['قبلی', 'Previous'],
    next: ['بعدی', 'Next'],
    first: ['اول', 'First'],
    last: ['آخر', 'Last'],
    hide: ['مخفی', 'Hide'],
    delete: ['حذف', 'Delete'],
    addRow: ['افزودن ردیف', 'Add row'],
    addColumn: ['افزودن ستون', 'Add column'],
    addText: ['افزودن متن', 'Add text'],
    addImage: ['افزودن تصویر', 'Add image'],
    undo: ['واگرد', 'Undo'],
    redo: ['ازنو', 'Redo'],
    clear: ['پاک‌کردن تغییرات این عنصر', 'Clear element changes'],
    metaTitle: ['عنوان و توضیح سایت', 'Site title and description'],
    pageTitle: ['عنوان صفحهٔ خانه', 'Home page title'],
    pageDesc: ['توضیح موتور جست‌وجو', 'Search engine description'],
    menuTitle: ['گروه‌ها و ابزارها', 'Groups and tools'],
    menuHelp: ['نام گروه، عنوان ابزار، برچسب منو، ترتیب و نمایش آن‌ها را تغییر دهید. ابزار مخفی از خانه، منو و نشانی مستقیم حذف می‌شود.', 'Change group names, tool titles, menu labels, order, and visibility. Hidden tools disappear from home, menus, and direct routes.'],
    linksTitle: ['لینک‌های دلخواه منو', 'Custom menu links'],
    group: ['گروه', 'Group'],
    icon: ['آیکون', 'Icon'],
    linkLabel: ['متن لینک', 'Link label'],
    linkUrl: ['نشانی لینک', 'Link URL'],
    addLink: ['افزودن به منو', 'Add to menu'],
    localTitle: ['ذخیره‌سازی محلی', 'Local storage'],
    saved: ['پیش‌نویس در این مرورگر ذخیره می‌شود.', 'Draft is saved in this browser.'],
    localWarn: ['این پنل روی GitHub Pages سرور امنی برای ورود ادمین یا انتشار جهانی ندارد. قفل و پیش‌نمایش فقط محلی‌اند. برای انتشار، فایل JSON را در ریشهٔ سایت جایگزین کنید و دوباره منتشر کنید.', 'On GitHub Pages this panel has no secure server login or global publishing. The lock and preview are local. Replace the JSON file at the site root and republish to publish changes.'],
    export: ['دانلود JSON انتشار', 'Download publish JSON'],
    import: ['ورود JSON', 'Import JSON'],
    publishHelp: ['فایل خروجی را با نام clobox-content.json در ریشهٔ سایت، کنار فایل HTML اصلی، جایگزین کنید و سایت را دوباره منتشر کنید. در نسخهٔ موبایل هم این فایل باید کنار CloBox-Mobile-1.1.0.html باشد. بازدیدکنندگان عادی هرگز پیش‌نویس مرورگر شما را نمی‌بینند.', 'Replace clobox-content.json at the site root beside the main HTML file and republish. For mobile, keep the same file beside CloBox-Mobile-1.1.0.html. Ordinary visitors never see your browser draft.'],
    scopeHelp: ['تغییرات منو، نوار کناری و هدر روی همهٔ صفحه‌ها اعمال می‌شوند. تغییر یک عنصر داخل ابزار فقط روی همان ابزار ذخیره می‌شود و پیش‌نویس محلی فقط در همین مرورگر دیده می‌شود.', 'Menu, sidebar, and header changes apply everywhere. Changes to an element inside a tool apply only to that tool, and local drafts are visible only in this browser.'],
    entryTitle: ['ورود پنهان', 'Hidden entry'],
    entryHelp: ['میان‌بر', 'Shortcut'],
    entryOr: ['یا نشانی', 'or URL'],
    authHelp: ['رمز فقط قفل نمایش این پنل در مرورگر شماست و جایگزین احراز هویت سروری نیست. در مرورگر مشترک استفاده نکنید.', 'The password only locks this panel in your browser and is not server authentication. Do not use it in a shared browser.'],
    recoveryTitle: ['بازیابی', 'Recovery'],
    reloadDraft: ['بارگذاری دوبارهٔ پیش‌نویس', 'Reload draft'],
    resetDraft: ['پاک‌کردن همهٔ پیش‌نویس‌ها', 'Clear all drafts'],
    mode: ['حالت ویرایش ادمین', 'Admin edit mode'],
  };

  function init() {
    bindEvents();
    renderLinkGroups();
    renderAuth();
    window.CloBoxAdmin = { open, close, showPanel, isActive: () => active, isUnlocked: () => unlocked };
    if (location.hash === '#/admin' && !active) app.route();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
