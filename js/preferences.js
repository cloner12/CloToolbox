(function () {
  'use strict';
  const dictionary = { ...window.CloBoxEnglish,
    'جعبه‌ابزار برنامه‌نویس': 'Developer toolbox',
    'جعبه‌ابزار': 'Toolbox', 'ابزار متن': 'Text tools', 'تبدیل متن و URL': 'URL encoder and decoder',
    'ارسال با بات تلگرام': 'Telegram bot sender', 'تشخیص خودکار': 'Auto-detect',
    'فرکانس': 'Pitch', 'کد مورس': 'Morse code', 'دانلود WAV': 'Download WAV',
    'بررسی سایت و DNS': 'Website and DNS diagnostics', 'ظاهر': 'Appearance', 'رنگ رابط': 'Interface color',
    'آبی': 'Blue', 'بنفش': 'Violet', 'سبز': 'Green', 'خاکستری': 'Gray', 'روشن': 'Light', 'غروب': 'Sunset',
    'شخصی‌سازی ظاهر': 'Customize appearance', 'تم‌های آماده': 'Preset themes', 'رنگ‌های دلخواه': 'Custom colors',
    'پس‌زمینه': 'Background', 'سطح کارت‌ها': 'Card surface', 'رنگ اصلی': 'Primary color',
    'رنگ تأکید': 'Accent color', 'رنگ متن': 'Text color',
    'درخشش و شبکه پس‌زمینه': 'Background glow and grid',
    'تغییرها خودکار ذخیره می‌شوند.': 'Changes are saved automatically.',
    'بازگشت به پیش‌فرض': 'Restore defaults', 'بستن': 'Close',
    'مرکز فرمان': 'Command center', 'جستجوی ابزار و فرمان': 'Search tools and commands',
    'جستجوی ابزار یا نوشتن / برای فرمان‌ها…': 'Search tools or type / for commands…',
    'نتایج جستجو': 'Search results', 'برای فرمان‌ها یک / بنویس': 'Type / for commands',
    'انتخاب': 'Select',
    'ویرایش سفارشی': 'Custom edits', 'ترکیب عملیات': 'Text workflows', 'اجرای زنجیره': 'Run workflow',
    'ویرایش پارامترهای لینک': 'URL parameter editor',
    'مترجم فارسی و انگلیسی': 'Persian–English translator', 'تعمیر زیرنویس فارسی': 'Persian subtitle repair',
    'اصلاح حروف و ارقام فایل': 'File letter and digit cleanup', 'شبکه و امنیت': 'Network and security',
    'متن و زبان': 'Text and language', 'فایل و رسانه': 'Files and media', 'لینک و تلگرام': 'Links and Telegram',
    'عدد و محاسبه': 'Numbers and calculations', 'برنامه‌نویسی': 'Development',
    'تبدیل و دانلود فایل': 'Convert and download file',
    'تم اقیانوس': 'Ocean palette', 'تم بنفش': 'Violet palette', 'تم جنگل': 'Forest palette',
    'تم غروب': 'Sunset palette', 'تم شب': 'Night palette', 'تم طلایی': 'Gold palette',
    'مثلاً 255 یا 0xFF': 'For example, 255 or 0xFF',
    'بایت‌های UTF-8 به صورت هگز نمایش داده می‌شوند؛ فاصله و 0x مجاز است.': 'Display UTF-8 bytes in hexadecimal. Spaces and the 0x prefix are allowed.',
    'تایم‌استمپ ← تاریخ': 'Timestamp to date', 'تاریخ ← تایم‌استمپ': 'Date to timestamp', 'تاریخ و ساعت (محلی)': 'Local date and time',
    'تاریخ محلی': 'Local date', 'منقضی نمی‌شود تا': 'Expires on',
    'بی‌توجه به بزرگی حروف،': 'ignores case,', 'بیت شبکه / میزبان': 'Network / host bits',
    'هنوز مقصدی اضافه نشده.': 'No destinations yet.', 'مقصد را انتخاب کن': 'Choose a destination',
    'تقسیم فایل بین چند فایل': 'Split a file across multiple files',
    'یک فایل را بین عکس‌ها یا موسیقی‌ها تقسیم کن و بعد فایل اصلی را از همهٔ خروجی‌ها برگردان.': 'Split a file across images or audio tracks, then restore it from the complete output set.',
    'تقسیم بین عکس‌ها': 'Split across images', 'بازسازی فایل': 'Restore file', 'فایل اصلی': 'Original file',
    'عکس‌های PNG یا JPEG': 'PNG or JPEG images', 'همهٔ عکس‌های خروجی': 'All generated images',
    'فایل تقریباً مساوی بین همهٔ عکس‌های انتخاب‌شده تقسیم می‌شود. خروجی یک ZIP شامل عکس‌هاست.': 'The file is split evenly across the selected images. Download the images together as a ZIP.',
    'ZIP خروجی را باز کن و همهٔ عکس‌های داخلش را انتخاب کن. ترتیب انتخاب مهم نیست.': 'Open the downloaded ZIP and select all its images. You can select them in any order.',
    'عکس‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. اگر رمزگذاری را فعال کنی، برای بازیابی به رمز یا کلید بازیابی نیاز داری.': 'Keep the generated images as-is. If you enable encryption, restoration requires the password or recovery key.',
    'ساخت و دانلود ZIP عکس‌ها': 'Create and download image ZIP', 'بازسازی و دانلود فایل اصلی': 'Restore and download original file',
    'یک فایل و دست‌کم دو عکس انتخاب کن.': 'Choose a file and at least two images.',
    'اندازهٔ فایل برای این تعداد عکس مناسب نیست.': 'The file size is incompatible with this number of images.',
    'در حال ساخت ZIP عکس‌ها…': 'Building the image ZIP…', 'ZIP عکس‌ها آماده شد.': 'The image ZIP is ready.',
    'عکس‌های خروجی را انتخاب کن.': 'Select the generated images.', 'عکس‌ها به یک فایل مشترک تعلق ندارند.': 'These images do not belong to the same file.',
    'یکی از عکس‌ها دوبار انتخاب شده است.': 'One of the generated images was selected twice.',
    'دادهٔ داخل یکی از عکس‌ها آسیب دیده است.': 'Data in one of the images is damaged.',
    'تعداد عکس‌های جاافتاده': 'Missing images', 'فایل اصلی بازسازی شد.': 'The original file has been restored.',
    'یکی از عکس‌ها تکهٔ CloBox ندارد.': 'One of the images does not contain a CloBox file part.',
    'مشخصات یکی از تکه‌ها آسیب دیده است.': 'The metadata for one of the file parts is damaged.',
    'یکی از تکه‌ها ناقص است.': 'One of the file parts is incomplete.',
    'حجم عکس‌ها و فایل برای یک ZIP معمولی بیش از حد است.': 'The combined files exceed the size limit for a standard ZIP.',
    'افزودن عکس‌ها': 'Add images', 'عکس انتخاب‌شده': 'images selected', 'پاک کردن فهرست': 'Clear selection',
    'عکس‌های اضافه‌شده': 'Selected images', 'برداشتن عکس از فهرست': 'Remove image from selection',
    'عکس‌ها را یکجا یا در چند نوبت اضافه کن.': 'Add images all at once or in several batches.',
    'یک عکس خروجی به‌ازای هر عکس ورودی ساخته می‌شود. اگر فقط یک عکس بدهی، کل فایل داخل همان عکس قرار می‌گیرد.': 'Each input image produces one output image. If you select one image, it carries the entire file.',
    'عکس‌های خروجی را انتخاب کن تا یک فایل اصلی برگردد. اگر عکس‌ها را یکجا در ZIP گرفتی، اول آن را باز کن. ترتیب عکس‌ها مهم نیست.': 'Select the generated images to restore one original file. If you downloaded the ZIP, extract it first. Image order does not matter.',
    'ساخت عکس‌های خروجی': 'Create output images', 'عکس‌های آمادهٔ دانلود': 'Images ready to download',
    'دانلود همه در یک ZIP': 'Download all as one ZIP', 'دانلود عکس': 'Download image',
    'یک فایل اصلی و دست‌کم یک عکس انتخاب کن.': 'Choose one original file and at least one image.',
    'در حال ساخت عکس‌ها…': 'Creating images…', 'عکس آماده شد.': 'The image is ready.', 'عکس‌ها آماده شدند.': 'The images are ready.',
    'تقسیم فایل': 'Split file', 'افزودن فایل‌ها': 'Add files', 'فایل انتخاب‌شده': 'files selected',
    'فایل‌های اضافه‌شده': 'Selected files', 'برداشتن فایل از فهرست': 'Remove file from selection',
    'فایل‌ها را یکجا یا در چند نوبت اضافه کن.': 'Add files all at once or in several batches.',
    'ساخت فایل‌های خروجی': 'Create output files', 'فایل‌های آمادهٔ دانلود': 'Files ready to download',
    'دانلود خروجی': 'Download output', 'در حال پردازش…': 'Processing…',
    'فایل انتخاب‌شده خوانده نشد. یک کپی محلی از فایل را دوباره انتخاب کن و تلاش کن.': 'The selected file could not be read. Select an available local copy and try again.',
    'یک فایل اصلی و دست‌کم یک فایل نگهدارنده انتخاب کن.': 'Choose one original file and at least one carrier file.',
    'اندازهٔ فایل برای این تعداد فایل نگهدارنده مناسب نیست.': 'The file size is incompatible with this number of carrier files.',
    'در حال ساخت خروجی‌ها…': 'Creating output files…', 'خروجی آماده شد.': 'The output file is ready.',
    'خروجی‌ها آماده شدند.': 'The output files are ready.', 'در حال ساخت ZIP…': 'Building ZIP…', 'ZIP آماده شد.': 'The ZIP is ready.',
    'فایل‌های خروجی را انتخاب کن.': 'Select the generated files.',
    'فایل‌ها به یک فایل مشترک تعلق ندارند.': 'These files do not belong to the same original file.',
    'یکی از فایل‌ها دوبار انتخاب شده است.': 'One of the generated files was selected twice.',
    'دادهٔ داخل یکی از فایل‌ها آسیب دیده است.': 'Data in one of the files is damaged.',
    'تعداد فایل‌های جاافتاده': 'Missing files', 'یکی از فایل‌ها تکهٔ CloBox ندارد.': 'One of the files does not contain a CloBox file part.',
    'حجم فایل‌ها و خروجی‌ها برای یک ZIP معمولی بیش از حد است.': 'The combined files exceed the size limit for a standard ZIP.',
    'همهٔ موسیقی‌های خروجی': 'All generated audio files',
    'همهٔ عکس‌ها یا موسیقی‌های خروجی': 'All generated images or audio files',
    'همهٔ عکس‌ها، موسیقی‌ها یا آرشیوهای خروجی': 'All generated images, audio files or output archives',
    'عکس‌ها یا موسیقی‌های نگهدارنده': 'Carrier images or audio files',
    'عکس‌ها یا موسیقی‌ها را با هم انتخاب کن. برای هر فایل ورودی یک خروجی با همان فرمت ساخته می‌شود. فرمت‌های رایج شامل PNG، JPEG، WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR و WMA هستند.': 'Select images and audio files together. Each input file produces one output in the same format. Common formats include PNG, JPEG, WAV, MP3, M4A, OGG, OPUS, FLAC, WebM, AAC, AIFF, AMR and WMA.',
    'فایل‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. بعضی پخش‌کننده‌های موسیقی ممکن است به دادهٔ اضافه حساس باشند؛ نسخهٔ اصلی موسیقی را نگه دار. اگر رمزگذاری را فعال کنی، برای بازیابی به رمز یا کلید بازیابی نیاز داری.': 'Keep the generated files as-is. Some audio players may be sensitive to appended data; keep the original audio files. If you enable encryption, restoration requires the password or recovery key.',
    'عکس‌ها یا موسیقی‌های خروجی را مستقیم یا در یک فایل ZIP یا RAR انتخاب کن تا یک فایل اصلی برگردد. ترتیب فایل‌ها مهم نیست. اگر خود آرشیو رمز دارد، نسخهٔ بدون رمز آن را انتخاب کن.': 'Select generated images or audio files directly, or choose one ZIP or RAR archive, to restore the original file. File order does not matter. If the archive itself is password-protected, choose an unencrypted copy of the archive.',
    'فایل باید عکس PNG یا JPEG، یا موسیقی WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR یا WMA باشد.': 'The file must be a PNG or JPEG image, or WAV, MP3, M4A, OGG, OPUS, FLAC, WebM, AAC, AIFF, AMR or WMA audio.',
    'یک موسیقی خروجی به‌ازای هر موسیقی ورودی ساخته می‌شود. اگر فقط یک موسیقی بدهی، کل فایل داخل همان موسیقی قرار می‌گیرد. فرمت‌های رایج شامل WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR و WMA هستند.': 'Each input audio file produces one output audio file. If you select one audio file, it carries the entire original file. Common formats include WAV, MP3, M4A, OGG, OPUS, FLAC, WebM, AAC, AIFF, AMR and WMA.',
    'در حال باز کردن آرشیو…': 'Opening the archive…',
    'حجم فایل آرشیو باید حداکثر ۲۵۶ مگابایت باشد.': 'The archive file must be no larger than 256 MiB.',
    'باز کردن آرشیو در این نسخهٔ مرورگر در دسترس نیست.': 'Archive extraction is unavailable in this browser version.',
    'زمان باز کردن آرشیو به پایان رسید. آرشیو کوچک‌تری یا با فرمت رایج‌تری را امتحان کن.': 'The archive took too long to open. Try a smaller archive or a more common format.',
    'این آرشیو خودش رمز دارد. نسخهٔ بدون رمز آرشیو را انتخاب کن؛ رمز فایل‌های CloBox را در فیلد بازیابی وارد کن.': 'The archive itself is password-protected. Choose an unencrypted copy of the archive; enter the CloBox file password in the restoration field.',
    'این آرشیو خودش رمز دارد یا قابل خواندن نیست. نسخهٔ بدون رمز و سالم آرشیو را انتخاب کن.': 'The archive is password-protected or unreadable. Choose an unencrypted, intact copy of the archive.',
    'در این آرشیو هیچ عکس یا موسیقی خروجی پیدا نشد.': 'No generated image or audio files were found in this archive.',
    'تعداد فایل‌های داخل آرشیو بیش از حد است.': 'The archive contains too many files.',
    'حجم بازشدهٔ آرشیوها باید حداکثر ۵۱۲ مگابایت باشد.': 'The combined extracted size of the archives must not exceed 512 MiB.',
    'فایل ZIP یا RAR معتبر نیست یا آسیب دیده است.': 'The ZIP or RAR file is invalid or damaged.',
    'فایل ZIP یا RAR خوانده نشد؛ آرشیو ممکن است آسیب دیده یا فرمتش پشتیبانی نشده باشد.': 'The ZIP or RAR file could not be read. It may be damaged or use an unsupported format.',
    'موسیقی‌های خروجی را بدون تغییر یا فشرده‌سازی نگه دار. بعضی پخش‌کننده‌ها ممکن است به دادهٔ اضافه حساس باشند؛ نسخهٔ اصلی موسیقی را نگه دار. اگر رمزگذاری را فعال کنی، برای بازیابی به رمز یا کلید بازیابی نیاز داری.': 'Keep the generated audio files as-is. Some players may be sensitive to appended data; keep the original audio files. If you enable encryption, restoration requires the password or recovery key.',
    'فایل موسیقی باید WAV، MP3، M4A، OGG، OPUS، FLAC، WebM، AAC، AIFF، AMR یا WMA باشد.': 'The audio file must be WAV, MP3, M4A, OGG, OPUS, FLAC, WebM, AAC, AIFF, AMR or WMA.',
    'رمزگذاری فایل': 'Encrypt file', 'رمز': 'Password', 'تکرار رمز': 'Confirm password',
    'رمز باید حداقل ۸ نویسه باشد. یک کلید بازیابی هم دریافت می‌کنی؛ اگر رمز را فراموش کردی، با همان کلید می‌توانی فایل را برگردانی.': 'Use at least 8 characters. You will also receive a recovery key that can restore the file if you forget the password.',
    'کلید بازیابی': 'Recovery key', 'کپی کلید': 'Copy key', 'دریافت کلید': 'Download key',
    'این کلید را جدا از فایل‌های خروجی و در جای امنی نگه دار. فقط رمز اصلی یا این کلید می‌تواند فایل را باز کند؛ اگر هر دو را از دست بدهی، بازیابی ممکن نیست.': 'Keep this key separate from the output files in a safe place. Only the password or this key can unlock the file; if you lose both, restoration is impossible.',
    'رمز یا کلید بازیابی': 'Password or recovery key',
    'اگر فایل‌های خروجی رمزگذاری شده باشند، رمز یا کلید بازیابی را وارد کن. برای خروجی‌های بدون رمز این فیلد را خالی بگذار.': 'If the output files are encrypted, enter the password or recovery key. Leave this field empty for unencrypted outputs.',
    'رمز باید حداقل ۸ نویسه باشد.': 'The password must contain at least 8 characters.',
    'رمز و تکرار آن یکسان نیستند.': 'The passwords do not match.',
    'در حال آماده‌سازی رمزنگاری…': 'Preparing encryption…', 'در حال رمزگشایی…': 'Decrypting…',
    'رمز یا کلید بازیابی را وارد کن.': 'Enter the password or recovery key.',
    'رمز یا کلید بازیابی نادرست است.': 'The password or recovery key is incorrect.',
    'دادهٔ رمزگذاری‌شده آسیب دیده است.': 'The encrypted data is damaged.',
    'رمزنگاری در این مرورگر در دسترس نیست. از یک مرورگر جدید روی HTTPS یا localhost استفاده کن.': 'Encryption is unavailable in this browser. Use a current browser on HTTPS or localhost.',
    'برای رمزگذاری، اندازهٔ فایل باید حداکثر ۵۱۲ مگابایت باشد.': 'Encrypted files must be no larger than 512 MiB.',
    'کلید بازیابی CloBox': 'CloBox recovery key',
    'این کلید را جدا از فایل‌های خروجی و در جای امنی نگه دار.': 'Keep this key separate from the output files in a safe place.',
  };
  const arabic = /[\u0621-\u064a\u067e\u0686\u0698\u06a9\u06af\u06cc]/;
  const lookup = new Map(Object.entries(dictionary));
  const translateable = '[placeholder],[title],[aria-label],meta[name="description"]';
  const skip = 'script,style,textarea,[contenteditable],svg,[data-user-content],.output,#tgSubtitle,#tgPreview,#tgBot,#textSteps,#textRecipes';
  const PRESETS = {
    midnight: { bg: '#04060d', panel: '#0c1323', accent: '#4f8dff', accent2: '#22d3ee', text: '#eef3ff' },
    violet: { bg: '#100c20', panel: '#1c1733', accent: '#ad91ff', accent2: '#f0a9ed', text: '#f5f0ff' },
    forest: { bg: '#061410', panel: '#102b23', accent: '#65df9b', accent2: '#62e6d0', text: '#edfff7' },
    graphite: { bg: '#101114', panel: '#1b1e23', accent: '#a9bfdd', accent2: '#e2e9f2', text: '#f1f5f9' },
    daylight: { bg: '#f3f6fb', panel: '#ffffff', accent: '#2563eb', accent2: '#0891b2', text: '#172033' },
    sunset: { bg: '#1c1016', panel: '#2a1820', accent: '#fb7185', accent2: '#fbbf24', text: '#fff1f2' },
  };
  const COLOR_KEYS = ['bg', 'panel', 'accent', 'accent2', 'text'];
  const DEFAULT_CUSTOM = { ...PRESETS.midnight, effects: true, autoText: true, autoPanel: true };
  let language = 'fa';
  let theme = 'midnight';
  let custom = { ...DEFAULT_CUSTOM };
  try {
    if (localStorage.getItem('clobox.language') === 'en') language = 'en';
    const saved = localStorage.getItem('clobox.theme');
    if (Object.prototype.hasOwnProperty.call(PRESETS, saved)) theme = saved;
    if (saved === 'custom') theme = 'custom';
    const stored = JSON.parse(localStorage.getItem('clobox.custom-theme') || 'null');
    if (stored && typeof stored === 'object') {
      for (const key of COLOR_KEYS) custom[key] = normalizeHex(stored[key]) || PRESETS.midnight[key];
      custom.effects = stored.effects !== false;
      custom.autoText = stored.autoText !== false;
      custom.autoPanel = stored.autoPanel !== false;
    }
  } catch { /* Settings work without storage. */ }
  const doc = document.documentElement;
  const textState = new WeakMap();
  const attrState = new WeakMap();
  const fragments = [...lookup.keys()].filter((key) => key.length > 2).sort((a, b) => b.length - a.length);
  const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const phrasePattern = new RegExp(`(?<![\\u0600-\\u06ff])(?:${fragments.map(escapeRegex).join('|')})(?![\\u0600-\\u06ff])`, 'g');

  function text(value) {
    if (language !== 'en' || !value || !arabic.test(value)) return value;
    const core = value.trim();
    const translated = lookup.get(core);
    if (translated && !arabic.test(translated)) return value.replace(core, () => translated);
    const result = value.replace(phrasePattern, (phrase) => lookup.get(phrase));
    if (arabic.test(result)) return value;
    return result.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15));
  }

  function translateNode(node) {
    if (node.parentElement?.closest(skip)) return;
    const known = textState.get(node);
    const current = node.nodeValue;
    const original = known && current === known.current ? known.original : current;
    if (!arabic.test(original || '')) return;
    const next = text(original);
    textState.set(node, { original, current: next });
    if (current !== next) node.nodeValue = next;
  }

  function translateAttrs(element) {
    if (element.closest('script,style,svg,[data-user-content]')) return;
    let state = attrState.get(element);
    for (const attr of ['placeholder', 'title', 'aria-label', 'content']) {
      const value = element.getAttribute(attr);
      if (!value || (attr === 'content' && !element.matches('meta[name="description"]'))) continue;
      const known = state?.[attr];
      const original = known && value === known.current ? known.original : value;
      if (!arabic.test(original)) continue;
      const next = text(original);
      state ||= {};
      state[attr] = { original, current: next };
      if (value !== next) element.setAttribute(attr, next);
    }
    if (state) attrState.set(element, state);
  }

  function localize(root) {
    if (root.nodeType === Node.TEXT_NODE) { translateNode(root); return; }
    if (!root.querySelectorAll) return;
    if (root.matches?.(translateable)) translateAttrs(root);
    root.querySelectorAll(translateable).forEach(translateAttrs);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) translateNode(walker.currentNode);
  }

  function setLanguage() {
    doc.lang = language;
    doc.dir = language === 'en' ? 'ltr' : 'rtl';
    document.querySelectorAll('#languageToggle, #mobileLanguageToggle').forEach((button) => {
      button.textContent = language === 'en' ? 'FA' : 'EN';
      button.lang = language === 'en' ? 'fa' : 'en';
      button.setAttribute('aria-label', language === 'en' ? 'Switch to Persian' : 'Switch to English');
    });
    localize(document);
  }

  function normalizeHex(value) {
    const raw = String(value || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(raw)) return '#' + raw.split('').map((char) => char + char).join('').toLowerCase();
    return /^[0-9a-f]{6}$/i.test(raw) ? '#' + raw.toLowerCase() : null;
  }

  function hexToRgb(hex) {
    const value = normalizeHex(hex) || '#000000';
    return [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16));
  }

  function rgbToHex(rgb) {
    return '#' + rgb.map((channel) => Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0')).join('');
  }

  function mix(first, second, amount) {
    const a = hexToRgb(first);
    const b = hexToRgb(second);
    return rgbToHex(a.map((channel, index) => channel + (b[index] - channel) * amount));
  }

  function rgba(hex, alpha) {
    return 'rgba(' + hexToRgb(hex).join(',') + ',' + alpha + ')';
  }

  function luminance(hex) {
    const channels = hexToRgb(hex).map((channel) => {
      const value = channel / 255;
      return value <= .04045 ? value / 12.92 : Math.pow((value + .055) / 1.055, 2.4);
    });
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  }

  function contrast(first, second) {
    const a = luminance(first);
    const b = luminance(second);
    return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  }

  function bestText(background) {
    return contrast('#f8fafc', background) >= contrast('#111827', background) ? '#f8fafc' : '#111827';
  }

  function buttonText(first, second) {
    const light = Math.min(contrast('#ffffff', first), contrast('#ffffff', second));
    const dark = Math.min(contrast('#08101d', first), contrast('#08101d', second));
    return light >= dark ? '#ffffff' : '#08101d';
  }

  function readableAccent(accent, background, textColor, dark) {
    return contrast(accent, background) >= 4.5 ? accent : mix(accent, textColor, dark ? .38 : .18);
  }

  function currentColors() {
    return theme === 'custom' ? { ...custom } : { ...PRESETS[theme], effects: custom.effects, autoText: custom.autoText, autoPanel: custom.autoPanel };
  }

  function derivedPalette(colors) {
    const dark = luminance(colors.bg) < .42;
    const panel2 = mix(colors.panel, colors.text, dark ? .035 : .025);
    const inputBg = mix(colors.bg, colors.panel, dark ? .72 : .35);
    const outputBg = mix(colors.bg, colors.panel, dark ? .38 : .2);
    const muted = mix(colors.text, colors.panel, dark ? .28 : .24);
    const muted2 = mix(colors.text, colors.panel, dark ? .48 : .42);
    const accentInk = readableAccent(colors.accent, colors.panel, colors.text, dark);
    const accent2Ink = readableAccent(colors.accent2, colors.panel, colors.text, dark);
    const accent3 = mix(colors.accent, colors.accent2, .72);
    const softBg = rgba(colors.accent, dark ? .11 : .09);
    const softHover = rgba(colors.accent, dark ? .18 : .15);
    const softBorder = rgba(colors.accent, dark ? .28 : .3);
    const shadowColor = rgba('#000000', dark ? .42 : .18);
    const bgBottom = mix(colors.bg, '#000000', dark ? .025 : .012);
    const bgTop = mix(colors.bg, '#000000', dark ? .035 : .018);
    return {
      dark, panel2, inputBg, outputBg, muted, muted2, accentInk, accent2Ink, accent3, softBg, softHover, softBorder, shadowColor,
      vars: {
        '--bg': colors.bg,
        '--panel': colors.panel,
        '--panel-2': panel2,
        '--text': colors.text,
        '--heading': colors.text,
        '--muted': muted,
        '--muted-2': muted2,
        '--accent': colors.accent,
        '--accent-2': colors.accent2,
        '--accent-3': accent3,
        '--accent-ink': accentInk,
        '--accent-2-ink': accent2Ink,
        '--code-text': mix(colors.text, colors.accent2, dark ? .12 : .04),
        '--text-grad': 'linear-gradient(95deg,' + accentInk + ',' + accent2Ink + ',' + accent3 + ')',
        '--grad': 'linear-gradient(135deg,' + colors.accent + ',' + colors.accent2 + ')',
        '--on-accent': buttonText(colors.accent, colors.accent2),
        '--line': rgba(colors.accent, dark ? .16 : .2),
        '--line-strong': rgba(colors.accent, dark ? .3 : .36),
        '--input-bg': inputBg,
        '--output-bg': outputBg,
        '--surface-bg': 'linear-gradient(170deg,' + rgba(colors.panel, .96) + ',' + rgba(outputBg, .94) + ')',
        '--card-bg': 'linear-gradient(165deg,' + rgba(panel2, .96) + ',' + rgba(outputBg, .94) + ')',
        '--sidebar-bg': 'linear-gradient(180deg,' + rgba(colors.panel, .98) + ',' + rgba(mix(colors.panel, colors.bg, .35), .99) + ')',
        '--mobile-bg': rgba(colors.panel, .92),
        '--hover-bg': rgba(colors.text, dark ? .035 : .045),
        '--soft-bg': softBg,
        '--soft-hover': softHover,
        '--soft-border': softBorder,
        '--active-bg': 'linear-gradient(90deg,' + rgba(colors.accent, .18) + ',' + rgba(colors.accent2, .06) + ')',
        '--selection': rgba(colors.accent2, dark ? .28 : .24),
        '--scrollbar': rgba(colors.accent, dark ? .2 : .24),
        '--grid-line': rgba(colors.accent, dark ? .055 : .075),
        '--bg-fx': 'radial-gradient(1200px 800px at 88% -12%,' + rgba(colors.accent, dark ? .17 : .1) + ',transparent 62%),radial-gradient(900px 620px at -8% 22%,' + rgba(colors.accent2, dark ? .07 : .055) + ',transparent 62%),linear-gradient(180deg,' + bgTop + ',' + colors.bg + ' 58%,' + bgBottom + ')',
        '--glow-1': 'radial-gradient(circle,' + colors.accent + ',transparent 66%)',
        '--glow-2': 'radial-gradient(circle,' + colors.accent2 + ',transparent 66%)',
        '--glow-3': 'radial-gradient(circle,' + accent3 + ',transparent 66%)',
        '--glow-opacity': dark ? '.55' : '.24',
        '--accent-shadow': rgba(colors.accent, dark ? .3 : .2),
        '--shadow-color': shadowColor,
        '--shadow': '0 24px 60px ' + shadowColor,
        '--scrim': rgba('#000000', dark ? .62 : .36),
        '--good': dark ? '#34d399' : '#15803d',
        '--warn': dark ? '#fbbf24' : '#b45309',
        '--bad': dark ? '#f87171' : '#b91c1c',
        '--meter': 'linear-gradient(90deg,' + (dark ? '#f87171' : '#b91c1c') + ',' + (dark ? '#fbbf24' : '#b45309') + ',' + (dark ? '#34d399' : '#15803d') + ')',
        '--qr-paper': dark ? '#f4f8ff' : '#ffffff',
        '--qr-board-a': mix(colors.panel, colors.text, dark ? .025 : .06),
        '--qr-board-b': mix(colors.panel, colors.text, dark ? .06 : .12),
        '--color-scheme': dark ? 'dark' : 'light',
      },
    };
  }

  function updateThemeControls() {
    const picker = document.getElementById('themePicker');
    if (!picker) return;
    const colors = currentColors();
    picker.querySelectorAll('[data-theme-choice]').forEach((swatch) => {
      swatch.setAttribute('aria-pressed', String(swatch.dataset.themeChoice === theme));
    });
    picker.querySelectorAll('[data-theme-color]').forEach((input) => {
      input.value = colors[input.dataset.themeColor];
    });
    picker.querySelectorAll('[data-theme-hex]').forEach((input) => {
      input.value = colors[input.dataset.themeHex].toUpperCase();
      input.removeAttribute('aria-invalid');
    });
    const effects = document.getElementById('themeEffects');
    if (effects) effects.checked = colors.effects;
  }

  function saveTheme() {
    try {
      localStorage.setItem('clobox.theme', theme);
      localStorage.setItem('clobox.custom-theme', JSON.stringify(custom));
    } catch { /* optional */ }
  }

  function applyTheme() {
    const colors = currentColors();
    const palette = derivedPalette(colors);
    Object.entries(palette.vars).forEach(([name, value]) => doc.style.setProperty(name, value));
    doc.dataset.theme = theme;
    doc.dataset.effects = colors.effects ? 'on' : 'off';
    doc.style.colorScheme = palette.dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = colors.bg;
    updateThemeControls();
    document.dispatchEvent(new CustomEvent('clobox-theme-change', { detail: { theme } }));
  }

  function selectTheme(id) {
    if (!Object.prototype.hasOwnProperty.call(PRESETS, id)) return;
    theme = id;
    custom = { ...PRESETS[id], effects: custom.effects, autoText: true, autoPanel: true };
    applyTheme();
    saveTheme();
  }

  function setCustomColor(key, value) {
    const normalized = normalizeHex(value);
    if (!COLOR_KEYS.includes(key) || !normalized) return;
    custom[key] = normalized;
    if (key === 'bg') {
      const dark = luminance(custom.bg) < .42;
      if (custom.autoText) custom.text = bestText(custom.bg);
      if (custom.autoPanel) custom.panel = dark ? mix(custom.bg, '#ffffff', .04) : '#ffffff';
    }
    if (key === 'text') custom.autoText = false;
    if (key === 'panel') custom.autoPanel = false;
    theme = 'custom';
    applyTheme();
    saveTheme();
  }

  function resetTheme() {
    theme = 'midnight';
    custom = { ...DEFAULT_CUSTOM };
    applyTheme();
    saveTheme();
  }

  window.CloBoxLocale = { text, get lang() { return language; } };
  window.CloBoxTheme = {
    get state() { return { theme, ...currentColors() }; },
    setColor: setCustomColor,
    select: selectTheme,
    reset: resetTheme,
  };
  applyTheme();
  setLanguage();

  document.addEventListener('DOMContentLoaded', () => {
    const toggleLanguage = () => {
      language = language === 'fa' ? 'en' : 'fa';
      try { localStorage.setItem('clobox.language', language); } catch { /* optional */ }
      setLanguage();
      document.dispatchEvent(new Event('clobox-language-change'));
    };
    document.getElementById('languageToggle').onclick = toggleLanguage;
    document.getElementById('mobileLanguageToggle').onclick = toggleLanguage;
    const picker = document.getElementById('themePicker');
    const sideFoot = document.querySelector('.side-foot');
    if (sideFoot && !sideFoot.contains(picker)) sideFoot.appendChild(picker);
    const summary = picker.querySelector('summary');
    const close = document.getElementById('themeClose');
    picker.querySelectorAll('[data-theme-choice]').forEach((swatch) => {
      swatch.onclick = () => selectTheme(swatch.dataset.themeChoice);
    });
    picker.querySelectorAll('[data-theme-color]').forEach((input) => {
      input.addEventListener('input', () => setCustomColor(input.dataset.themeColor, input.value));
    });
    picker.querySelectorAll('[data-theme-hex]').forEach((input) => {
      input.addEventListener('input', () => {
        const valid = normalizeHex(input.value);
        input.setAttribute('aria-invalid', String(!valid));
        if (valid) setCustomColor(input.dataset.themeHex, valid);
      });
      input.addEventListener('blur', () => {
        if (input.hasAttribute('aria-invalid') && input.getAttribute('aria-invalid') === 'true') updateThemeControls();
      });
    });
    const effects = document.getElementById('themeEffects');
    effects.addEventListener('change', () => {
      custom.effects = effects.checked;
      applyTheme();
      saveTheme();
    });
    document.getElementById('themeReset').onclick = resetTheme;
    close.onclick = () => { picker.open = false; summary.focus(); };
    document.addEventListener('click', (event) => { if (!picker.contains(event.target)) picker.open = false; });
    picker.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !picker.open) return;
      event.stopPropagation();
      picker.open = false;
      summary.focus();
    });
    new MutationObserver((records) => {
      if (language !== 'en') return;
      for (const record of records) {
        if (record.type === 'characterData') translateNode(record.target);
        if (record.type === 'attributes') translateAttrs(record.target);
        for (const node of record.addedNodes) localize(node);
      }
    }).observe(doc, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label', 'content'] });
  });
})();
