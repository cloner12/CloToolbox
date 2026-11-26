(function () {
  'use strict';

  const { register, esc, icon, copy } = window.CloBox;
  const storageKey = 'clobox.telegram.v1';
  const kinds = { channel: 'کانال‌ها', private: 'چت خصوصی', group: 'گروه‌ها' };
  const media = {
    text: { label: 'متن', method: 'sendMessage' },
    photo: { label: 'عکس', method: 'sendPhoto', accept: 'image/jpeg,image/png', caption: true, url: true },
    voice: { label: 'ویس', method: 'sendVoice', accept: '.ogg,.opus,.mp3,.m4a', caption: true, url: true },
    video_note: { label: 'ویدئومسیج', method: 'sendVideoNote', accept: '.mp4' },
    video: { label: 'فیلم', method: 'sendVideo', accept: '.mp4', caption: true, url: true },
    sticker: { label: 'استیکر', method: 'sendSticker', accept: '.webp,.tgs,.webm', url: true },
    animation: { label: 'گیف', method: 'sendAnimation', accept: '.gif,.mp4', caption: true, url: true },
    document: { label: 'فایل', method: 'sendDocument', accept: '', caption: true, url: true },
  };
  const emoji = '😀 😄 😂 🤣 😊 😍 😎 🤔 😅 🙃 😭 😡 🥳 😴 🤯 🙏 👋 👍 👎 👏 🙌 💪 👀 ❤️ 💙 💚 💔 🔥 ✨ 🎉 🎈 🚀 ✅ ❌ ⚠️ 📌 📣 💬 🎵 🤍'.split(' ');
  const tokens = new Map();
  let data;
  try { data = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Storage may be unavailable. */ }
  if (!data || !Array.isArray(data.bots) || !Array.isArray(data.chats)) data = { bots: [], chats: [] };
  for (const bot of data.bots) if (bot.token) tokens.set(bot.id, bot.token);

  async function telegram(token, method, body) {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', body, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store',
    }).catch(() => {
      throw new Error('ارتباط مستقیم با تلگرام برقرار نشد یا پاسخ نرسید. اگر ارسال را زدی، پیش از تلاش دوباره مقصد را بررسی کن.');
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      const detail = payload?.description?.split(token).join('•••');
      throw new Error(detail || `پاسخ نامعتبر از تلگرام (${response.status})`);
    }
    return payload.result;
  }

  function render(root) {
    root.innerHTML = `
      <div class="tg-layout">
        <aside class="surface tg-sidebar">
          <label class="label" for="tgBot">بات فرستنده</label>
          <div class="tg-line"><select id="tgBot"></select><button type="button" class="btn btn-ghost btn-sm" id="tgEditBot">مدیریت</button></div>
          <form id="tgBotForm" class="tg-editor" hidden>
            <label class="label" for="tgToken">توکن BotFather</label>
            <input id="tgToken" type="password" dir="ltr" autocomplete="off" spellcheck="false" required>
            <label class="tg-check"><input type="checkbox" id="tgRemember"> ذخیره توکن بدون رمزنگاری در این مرورگر</label>
            <div class="row"><button class="btn btn-soft btn-sm" id="tgSaveBot">بررسی و ذخیره بات</button><button type="button" class="btn btn-ghost btn-sm" id="tgRemoveBot">حذف بات انتخاب‌شده</button></div>
          </form>
          <div class="tg-dest-header"><strong>مقصدها</strong><button type="button" class="btn btn-ghost btn-sm" id="tgAddChat">+ مقصد</button></div>
          <div class="seg tg-tabs" aria-label="نوع مقصد">${Object.entries(kinds).map(([kind, title]) => `<button type="button" data-kind="${kind}">${title}</button>`).join('')}</div>
          <div id="tgChats" class="tg-chats"></div>
          <form id="tgChatForm" class="tg-editor" hidden>
            <label class="label" for="tgChatName">نام نمایشی</label><input id="tgChatName" type="text" maxlength="80" required>
            <label class="label" for="tgChatId">شناسه مقصد</label><input id="tgChatId" type="text" dir="ltr" autocomplete="off" required>
            <p id="tgChatHint" class="help"></p>
            <div class="row"><button class="btn btn-soft btn-sm">ذخیره مقصد</button><button type="button" class="btn btn-ghost btn-sm" id="tgCancelChat">بستن</button></div>
          </form>
        </aside>
        <section class="tg-conversation surface" aria-label="نوشتن پیام تلگرام">
          <header class="tg-header"><span class="tg-avatar">${icon('mail')}</span><div><strong id="tgTitle"></strong><div class="help" id="tgSubtitle"></div></div></header>
          <div class="tg-thread"><div class="tg-bubble" id="tgPreview" dir="auto">پیش‌نمایش پیام</div></div>
          <form id="tgSendForm" class="tg-composer">
            <div class="tg-options">
              <label>نوع ارسال<select id="tgType">${Object.entries(media).map(([type, item]) => `<option value="${type}">${item.label}</option>`).join('')}</select></label>
              <label id="tgFormatLabel">قالب متن<select id="tgFormat"><option value="">متن ساده</option><option>Markdown</option><option>MarkdownV2</option><option>HTML</option></select></label>
              <label class="tg-check"><input type="checkbox" id="tgSilent"> ارسال بی‌صدا</label>
            </div>
            <div id="tgAttachment" class="tg-attachment" hidden>
              <label>منبع پیوست<select id="tgSource"><option value="file">فایل دستگاه</option><option value="id">شناسه فایل تلگرام</option><option value="url">لینک فایل</option></select></label>
              <label id="tgFileLabel">انتخاب فایل<input id="tgFile" type="file"></label>
              <label id="tgRemoteLabel" hidden><span id="tgRemoteTitle"></span><input id="tgRemote" type="text" dir="ltr" autocomplete="off"></label>
              <small class="help" id="tgMediaHint" hidden>فایل MP4 مربعی تا یک دقیقه</small>
            </div>
            <label class="label" id="tgMessageLabel" for="tgMessage">متن پیام</label>
            <div class="tg-compose-line">
              <button type="button" class="btn btn-ghost tg-emoji-toggle" id="tgEmojiToggle" aria-label="انتخاب ایموجی" aria-expanded="false" aria-controls="tgEmoji">☺</button>
              <textarea id="tgMessage" rows="3" dir="auto" placeholder="پیامت را بنویس…"></textarea>
              <button class="btn btn-primary tg-send" id="tgSend" aria-describedby="tgSendHint">${icon('arrow')} ارسال</button>
            </div>
            <div class="help" id="tgSendHint" aria-live="polite"></div>
            <div id="tgLinkActions" style="margin-top:10px">
              <button type="button" class="btn btn-soft btn-sm" id="tgCopyLink">${icon('copy')} کپی لینک ارسال متن</button>
              <div class="help">لینک شامل توکن بات است. باز کردن لینک در مرورگر پیام را ارسال می‌کند.</div>
              <label id="tgLinkLabel" class="label" for="tgLink" hidden>لینک ساخته‌شده</label>
              <input id="tgLink" type="text" dir="ltr" readonly spellcheck="false" hidden>
            </div>
            <div class="tg-emoji" id="tgEmoji" hidden>${emoji.map((item) => `<button type="button" aria-label="افزودن ${item}">${item}</button>`).join('')}</div>
          </form>
        </section>
        <div class="tg-status help" id="tgStatus" role="status"></div>
      </div>`;

    const $ = (id) => root.querySelector('#tg' + id);
    let kind = 'channel';
    const selected = {};
    let sendBusy = false;
    let botBusy = false;

    function status(message, error = false) {
      $('Status').textContent = message;
      $('Status').classList.toggle('tg-error', error);
    }

    function save() {
      try { localStorage.setItem(storageKey, JSON.stringify(data)); return true; }
      catch { status('ذخیره در مرورگر ممکن نیست. تغییرات تا بستن صفحه در دسترس‌اند.', true); return false; }
    }

    function refreshBots(id = $('Bot').value) {
      $('Bot').innerHTML = '<option value="">انتخاب بات</option>' + data.bots.map((bot) =>
        `<option value="${esc(bot.id)}">${esc(bot.name)}${tokens.has(bot.id) ? '' : ' · نیاز به توکن'}</option>`).join('');
      $('Bot').value = data.bots.some((bot) => bot.id === id) ? id : '';
      $('RemoveBot').disabled = !$('Bot').value;
      refreshHeader();
    }

    function chat() { return data.chats.find((entry) => entry.kind === kind && entry.id === selected[kind]); }

    function sendHint() {
      if (!$('Bot').value) return 'از «مدیریت» توکن یک بات را ثبت کن و بات را انتخاب کن.';
      if (!tokens.has($('Bot').value)) return 'توکن بات انتخاب‌شده را دوباره در «مدیریت» ثبت کن.';
      if (!chat()) return 'از فهرست یک مقصد انتخاب کن یا با «+ مقصد» اضافه‌اش کن.';
      return '';
    }

    function refreshHeader() {
      const destination = chat();
      const bot = data.bots.find((entry) => entry.id === $('Bot').value);
      $('Title').toggleAttribute('data-user-content', Boolean(destination));
      $('Title').textContent = destination?.name || 'مقصد را انتخاب کن';
      $('Subtitle').textContent = [destination?.id, bot?.name].filter(Boolean).join(' · ');
      $('Send').disabled = sendBusy;
      $('SendHint').textContent = sendHint();
      clearLink();
      $('Send').lastChild.textContent = sendBusy ? ' در حال ارسال…' : ' ارسال';
    }

    function refreshChats() {
      root.querySelectorAll('[data-kind]').forEach((button) => {
        const active = button.dataset.kind === kind;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', active);
      });
      const entries = data.chats.filter((entry) => entry.kind === kind);
      $('Chats').innerHTML = entries.map((entry, index) => `<div class="tg-chat">
        <button type="button" class="tg-chat-select ${entry.id === selected[kind] ? 'active' : ''}" data-chat="${index}" aria-pressed="${entry.id === selected[kind]}"><strong data-user-content>${esc(entry.name)}</strong><small dir="ltr">${esc(entry.id)}</small></button>
        <button type="button" class="btn btn-ghost btn-sm" data-remove="${index}" aria-label="حذف ${esc(entry.name)}">${icon('trash')}</button></div>`).join('') || '<p class="help">هنوز مقصدی اضافه نشده.</p>';
      $('Chats').querySelectorAll('[data-chat]').forEach((button) => button.onclick = () => {
        selected[kind] = entries[Number(button.dataset.chat)].id;
        refreshChats();
      });
      $('Chats').querySelectorAll('[data-remove]').forEach((button) => button.onclick = () => {
        data.chats = data.chats.filter((entry) => entry !== entries[Number(button.dataset.remove)]);
        save();
        refreshChats();
      });
      $('ChatHint').textContent = {
        channel: 'شناسه کامل ‎-100… یا نام کاربری کانال. بات باید اجازه انتشار داشته باشد.',
        private: 'شناسه عددی مثبت کاربر. کاربر معمولاً باید اول بات را Start کند.',
        group: 'شناسه عددی منفی یا ‎@username گروه عمومی. بات باید اجازه ارسال داشته باشد.',
      }[kind];
      refreshHeader();
    }

    function refreshComposer() {
      const type = $('Type').value;
      const item = media[type];
      const hasText = type === 'text' || item.caption;
      $('Attachment').hidden = type === 'text';
      $('LinkActions').hidden = type !== 'text';
      clearLink();
      $('Source').options[2].hidden = !item.url;
      if (!item.url && $('Source').value === 'url') $('Source').value = 'file';
      const source = $('Source').value;
      $('FileLabel').hidden = source !== 'file';
      $('RemoteLabel').hidden = source === 'file';
      $('RemoteTitle').textContent = source === 'url' ? 'لینک HTTPS' : 'file_id همین بات';
      $('MediaHint').hidden = type !== 'video_note';
      $('File').accept = item.accept || '';
      $('FormatLabel').hidden = !hasText;
      $('MessageLabel').hidden = !hasText;
      $('MessageLabel').textContent = type === 'text' ? 'متن پیام' : 'کپشن';
      $('Message').hidden = !hasText;
      $('EmojiToggle').hidden = !hasText;
      if (!hasText) closeEmoji();
      const file = source === 'file' ? $('File').files[0]?.name : $('Remote').value.trim() && item.label;
      $('Preview').textContent = [type !== 'text' && file, hasText && $('Message').value].filter(Boolean).join('\n') || 'پیش‌نمایش پیام';
    }

    function closeEmoji() {
      $('Emoji').hidden = true;
      $('EmojiToggle').setAttribute('aria-expanded', 'false');
    }

    function clearLink() {
      $('Link').value = '';
      $('Link').hidden = $('LinkLabel').hidden = true;
    }

    $('CopyLink').onclick = () => {
      const hint = sendHint();
      if (hint) return status(hint, true);
      const message = $('Message').value;
      if (!message.trim()) return status('متن پیام را وارد کن.', true);
      const token = tokens.get($('Bot').value);
      const url = new URL(`https://api.telegram.org/bot${token}/sendMessage`);
      url.searchParams.set('chat_id', chat().id);
      url.searchParams.set('text', message);
      if ($('Format').value) url.searchParams.set('parse_mode', $('Format').value);
      if ($('Silent').checked) url.searchParams.set('disable_notification', 'true');
      $('Link').value = url.href.replace(/\+/g, '%20');
      $('Link').hidden = $('LinkLabel').hidden = false;
      $('Link').focus();
      $('Link').select();
      copy($('Link').value);
      status('لینک ارسال متن آماده است.');
    };
    $('Format').onchange = $('Silent').onchange = clearLink;

    $('EditBot').onclick = () => {
      $('BotForm').hidden = !$('BotForm').hidden;
      if (!$('BotForm').hidden) $('Token').focus();
    };
    $('Bot').onchange = () => refreshBots();
    $('BotForm').onsubmit = async (event) => {
      event.preventDefault();
      if (botBusy) return;
      const token = $('Token').value.trim();
      if (!/^\d+:[\w-]+$/.test(token)) return status('فرمت توکن بات معتبر نیست.', true);
      const remember = $('Remember').checked;
      const button = $('SaveBot');
      botBusy = button.disabled = true;
      status('در حال بررسی توکن…');
      try {
        const bot = await telegram(token, 'getMe');
        const id = String(bot.id);
        const record = { id, name: bot.username ? '@' + bot.username : bot.first_name };
        if (remember) record.token = token;
        tokens.set(id, token);
        const index = data.bots.findIndex((entry) => entry.id === id);
        if (index < 0) data.bots.push(record);
        else data.bots[index] = record;
        if (save()) status('بات آماده ارسال است.');
        $('BotForm').reset();
        $('BotForm').hidden = true;
        refreshBots(id);
      } catch (error) { status(error.message, true); }
      finally { botBusy = button.disabled = false; }
    };

    $('RemoveBot').onclick = () => {
      const id = $('Bot').value;
      data.bots = data.bots.filter((entry) => entry.id !== id);
      tokens.delete(id);
      save();
      refreshBots('');
    };
    root.querySelectorAll('[data-kind]').forEach((button) => button.onclick = () => {
      kind = button.dataset.kind;
      $('ChatForm').reset();
      refreshChats();
    });
    $('AddChat').onclick = () => { $('ChatForm').hidden = false; $('ChatName').focus(); };
    $('CancelChat').onclick = () => { $('ChatForm').reset(); $('ChatForm').hidden = true; };
    $('ChatForm').onsubmit = (event) => {
      event.preventDefault();
      const name = $('ChatName').value.trim();
      const id = $('ChatId').value.trim().toLowerCase().replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15));
      const valid = kind === 'private' ? /^[1-9]\d*$/.test(id) :
        /^@[a-z0-9_]+$/.test(id) || (kind === 'channel' ? /^-100\d+$/.test(id) : /^-[1-9]\d*$/.test(id));
      if (!valid || !name) return status('نام و شناسه معتبر برای مقصد وارد کن.', true);
      const existing = data.chats.find((entry) => entry.kind === kind && entry.id === id);
      if (existing) existing.name = name;
      else data.chats.push({ kind, id, name });
      selected[kind] = id;
      if (save()) status('مقصد ذخیره شد.');
      $('CancelChat').click();
      refreshChats();
    };
    $('Type').onchange = () => { $('File').value = ''; $('Remote').value = ''; refreshComposer(); };
    $('Source').onchange = () => { $('Remote').value = ''; refreshComposer(); };
    $('File').onchange = $('Remote').oninput = $('Message').oninput = refreshComposer;
    $('EmojiToggle').onclick = () => {
      $('Emoji').hidden = !$('Emoji').hidden;
      $('EmojiToggle').setAttribute('aria-expanded', String(!$('Emoji').hidden));
    };
    $('Emoji').onclick = (event) => {
      const button = event.target.closest('button');
      if (!button) return;
      const input = $('Message');
      input.setRangeText(button.textContent, input.selectionStart, input.selectionEnd, 'end');
      input.focus();
      refreshComposer();
    };

    $('SendForm').onsubmit = async (event) => {
      event.preventDefault();
      const destination = chat();
      const token = tokens.get($('Bot').value);
      if (sendBusy) return;
      const hint = sendHint();
      if (hint) return status(hint, true);
      const type = $('Type').value;
      const item = media[type];
      const source = $('Source').value;
      const message = $('Message').value;
      const format = $('Format').value;
      const body = new FormData();
      body.set('chat_id', destination.id);
      if ($('Silent').checked) body.set('disable_notification', 'true');
      if (type === 'text') {
        if (!message.trim()) return status('متن پیام را وارد کن.', true);
        body.set('text', message);
      } else {
        const value = source === 'file' ? $('File').files[0] : $('Remote').value.trim();
        if (!value) return status('پیوست را انتخاب کن.', true);
        if (source === 'url' && !/^https:\/\/[^\s]+$/i.test(value)) return status('لینک HTTPS معتبر وارد کن.', true);
        body.set(type, value);
        if (item.caption && message) body.set('caption', message);
      }
      if (format && (body.has('text') || body.has('caption'))) body.set('parse_mode', format);
      sendBusy = true;
      const controls = Array.from($('SendForm').elements);
      controls.forEach((control) => { control.disabled = true; });
      refreshHeader();
      status(`در حال ارسال به ${destination.name}…`);
      try {
        const sent = await telegram(token, item.method, body);
        status(`به ${destination.name} ارسال شد · شناسه پیام ${sent.message_id}`);
        if (type === 'text' || item.caption) $('Message').value = '';
        if (type !== 'text') { $('File').value = ''; $('Remote').value = ''; }
        closeEmoji();
        refreshComposer();
      } catch (error) { status(error.message, true); }
      finally {
        sendBusy = false;
        controls.forEach((control) => { control.disabled = false; });
        refreshHeader();
      }
    };

    refreshBots();
    refreshChats();
    refreshComposer();
  }

  register({
    id: 'telegram', cat: 'net', icon: 'mail', title: 'ارسال با بات تلگرام',
    short: 'بات‌ها و مقصدها را ذخیره کن و پیام یا پیوست بفرست.',
    desc: 'پیام، عکس، ویس، ویدئومسیج، فیلم، استیکر و گیف را به کانال، گروه یا چت خصوصی بفرست.',
    keywords: 'telegram bot api send message sendMessage توکن تلگرام چنل پی وی', render,
  });
})();
