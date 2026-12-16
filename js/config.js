/* © Mahdi Ramazanian — AI Chat Exporter Pro v2.0.0 */
/* Shared defaults, themes, Jalali calendar, Persian normalizer, file naming & i18n */
(function (G) {
  'use strict';
  const MDW = (G.MDW = G.MDW || {});

  MDW.VERSION = '2.0.0';
  MDW.DEVELOPER = 'Mahdi Ramazanian';
  MDW.TELEGRAM = '@MAHDIRAMAZANIAN';
  MDW.TELEGRAM_URL = 'https://t.me/MAHDIRAMAZANIAN';

  MDW.DEFAULTS = {
    uiLang: 'fa',                 // 'fa' | 'en'
    faFont: 'B Nazanin',
    faSize: 14,
    latinFont: 'Times New Roman',
    latinSize: 12,
    codeFont: 'Consolas',
    direction: 'auto',            // 'auto' | 'rtl' | 'ltr'
    theme: 'academic',            // 'academic' | 'emerald' | 'minimal' | 'tech'
    pageSize: 'A4',               // 'A4' | 'A5' | 'Letter'
    orientation: 'portrait',      // 'portrait' | 'landscape'
    margins: 'normal',            // 'normal' | 'narrow' | 'wide'
    lineSpacing: 1.25,            // 1.15 | 1.25 | 1.5 | 1.75
    syntaxHighlight: true,
    zebraTables: true,
    includeHeaderFooter: true,
    headerText: '',
    includePageNumbers: true,
    includeCoverPage: false,
    includeMetadataCard: true,
    includeUserPrompts: true,
    thinkingMode: 'hide',         // 'hide' | 'box' | 'plain'
    normalizePersian: true,
    persianDigits: false,
    fixHalfSpace: true,
    includeImages: true,
    imageMaxWidth: 1800,
    imageFormat: 'auto',          // 'auto' | 'png' | 'jpeg'
    imageQuality: 0.88,
    obsidianMode: true,
    tableButtons: true,
    dateCalendar: 'jalali',       // 'jalali' | 'gregorian'
    filenamePattern: '{date}_{site}_{title}',
    compressZip: true,
    showPreviewBeforeExport: false,
    customSelectorChatgpt: '',
    customSelectorGemini: '',
    customSelectorClaude: '',
  };

  MDW.THEMES = {
    academic: {
      id: 'academic',
      nameFa: 'آکادمیک (سرمه‌ای کلاسیک)',
      nameEn: 'Academic Navy',
      primary: '1F3864',
      accent: '2F5597',
      headerFill: 'D9E2F3',
      headerText: '1F3864',
      zebraFill: 'F7F9FC',
      quoteBg: 'F2F5FA',
      quoteBorder: '2F5597',
      codeBg: 'F4F6F9',
      codeHeaderBg: 'E2E8F0',
      userBg: 'EEF2FF',
      userBorder: '4F46E5',
      thinkBg: 'FFFBEB',
      thinkBorder: 'D97706',
      border: 'BFBFBF',
    },
    emerald: {
      id: 'emerald',
      nameFa: 'مدیریتی مدرن (زمردی)',
      nameEn: 'Modern Emerald',
      primary: '065F46',
      accent: '059669',
      headerFill: 'D1FAE5',
      headerText: '064E3B',
      zebraFill: 'F0FDF4',
      quoteBg: 'ECFDF5',
      quoteBorder: '10B981',
      codeBg: 'F3F4F6',
      codeHeaderBg: 'D1FAE5',
      userBg: 'ECFDF5',
      userBorder: '059669',
      thinkBg: 'FEF3C7',
      thinkBorder: 'D97706',
      border: 'A7F3D0',
    },
    minimal: {
      id: 'minimal',
      nameFa: 'مینیمال (خاکستری تمیز)',
      nameEn: 'Clean Minimal',
      primary: '18181B',
      accent: '52525B',
      headerFill: 'F4F4F5',
      headerText: '18181B',
      zebraFill: 'FAFAFA',
      quoteBg: 'F9FAFB',
      quoteBorder: '71717A',
      codeBg: 'F4F4F5',
      codeHeaderBg: 'E4E4E7',
      userBg: 'F4F4F5',
      userBorder: '3F3F46',
      thinkBg: 'F5F5F4',
      thinkBorder: 'A8A29E',
      border: 'D4D4D8',
    },
    tech: {
      id: 'tech',
      nameFa: 'فنی و مهندسی (آبی سربی)',
      nameEn: 'Tech Slate',
      primary: '0F172A',
      accent: '0284C7',
      headerFill: 'E0F2FE',
      headerText: '0C4A6E',
      zebraFill: 'F8FAFC',
      quoteBg: 'F0F9FF',
      quoteBorder: '0284C7',
      codeBg: 'F1F5F9',
      codeHeaderBg: 'CBD5E1',
      userBg: 'E0F2FE',
      userBorder: '0369A1',
      thinkBg: 'FEFCE8',
      thinkBorder: 'CA8A04',
      border: '94A3B8',
    },
  };

  /* Exact Gregorian → Jalali (Shamsi) conversion (Borkowski algorithm) */
  MDW.toJalali = function (gy, gm, gd) {
    const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    let jy = gy <= 1600 ? 0 : 979;
    gy -= gy <= 1600 ? 621 : 1600;
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 365 * gy + Math.floor((gy2 + 3) / 4) - Math.floor((gy2 + 99) / 100) + Math.floor((gy2 + 399) / 400) - 80 + gd + g_d_m[gm - 1];
    jy += 33 * Math.floor(days / 12053);
    days %= 12053;
    jy += 4 * Math.floor(days / 1461);
    days %= 1461;
    if (days > 365) {
      jy += Math.floor((days - 1) / 365);
      days = (days - 1) % 365;
    }
    const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    return { jy, jm, jd };
  };

  MDW.formatDate = function (d, cal, pretty) {
    d = d || new Date();
    const pad = (n) => String(n).padStart(2, '0');
    if (cal === 'gregorian') {
      const ds = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      return pretty ? `${ds} ${pad(d.getHours())}:${pad(d.getMinutes())}` : ds;
    }
    const j = MDW.toJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const sep = pretty ? '/' : '-';
    const ds = `${j.jy}${sep}${pad(j.jm)}${sep}${pad(j.jd)}`;
    return pretty ? `${ds} - ${pad(d.getHours())}:${pad(d.getMinutes())}` : ds;
  };

  MDW.buildFilename = function (siteId, rawTitle, opts) {
    opts = Object.assign({}, MDW.DEFAULTS, opts || {});
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = MDW.formatDate(now, opts.dateCalendar, false);
    const timeStr = `${pad(now.getHours())}${pad(now.getMinutes())}`;
    const cleanTitle = String(rawTitle || 'chat')
      .replace(/[\\/:*?"<>|\u200c\u200f\u200e\r\n]+/g, ' ')
      .replace(/\s+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'chat';
    let pat = (opts.filenamePattern || '{date}_{site}_{title}').trim();
    const out = pat
      .replace(/\{date\}/gi, dateStr)
      .replace(/\{time\}/gi, timeStr)
      .replace(/\{site\}/gi, siteId || 'ai')
      .replace(/\{title\}/gi, cleanTitle)
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/_{2,}/g, '_')
      .slice(0, 110);
    return out || `${siteId || 'ai'}_${dateStr}`;
  };

  /* Smart Persian Text Normalizer (never touches code or math!) */
  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const AR_DIGITS = /[\u0660-\u0669]/g;
  const HAS_FA = /[\u0600-\u06FF]/;

  MDW.normalizePersianText = function (s, opts) {
    if (!s || !opts || !opts.normalizePersian) return s;
    // Unify Arabic Yeh / Kaf / Heh-Hamza
    s = s.replace(/\u064A/g, '\u06CC')  // ي -> ی
         .replace(/\u0643/g, '\u06A9')  // ك -> ک
         .replace(/\u06C0/g, '\u0647\u200C\u06CC')
         .replace(AR_DIGITS, (d) => FA_DIGITS[d.charCodeAt(0) - 0x0660]);
    if (opts.fixHalfSpace) {
      // Common ZWNJ fixes: می / نمی + Persian verb, plural ها / های / تر / ترین
      s = s.replace(/(^|[\s(«\[])(ن?می)\s+([\u0621-\u06CC]{2,})/g, '$1$2\u200C$3');
      s = s.replace(/([\u0621-\u06CC])\s+(ها(?:ی|یی|یم|یت|یش|یشان)?)(?=[\s.,،؛:!؟)\]»]|$)/g, '$1\u200C$2');
      s = s.replace(/([\u0621-\u06CC])\s+(تر(?:ین)?)(?=[\s.,،؛:!؟)\]»]|$)/g, '$1\u200C$2');
    }
    if (opts.persianDigits && HAS_FA.test(s)) {
      // Convert standalone digits not glued to Latin identifiers (e.g. keep Python3, H2O, v2.0)
      s = s.replace(/(?<![A-Za-z_])([0-9]+)(?![A-Za-z_])/g, (m) =>
        m.replace(/[0-9]/g, (d) => FA_DIGITS[+d])
      );
    }
    return s;
  };

  MDW.normalizeAst = function (blocks, opts) {
    if (!opts || !opts.normalizePersian) return blocks;
    const normInl = (inl) => (inl || []).map((n) => {
      if (n.t === 'text' && !n.code && !n.href) {
        return Object.assign({}, n, { s: MDW.normalizePersianText(n.s, opts) });
      }
      return n;
    });
    const walk = (bl) => (bl || []).map((b) => {
      if (b.t === 'code' || b.t === 'math' || b.t === 'img' || b.t === 'hr') return b;
      if (b.t === 'table') {
        return Object.assign({}, b, {
          head: b.head ? b.head.map((c) => Object.assign({}, c, { inl: normInl(c.inl) })) : null,
          rows: b.rows.map((r) => r.map((c) => Object.assign({}, c, { inl: normInl(c.inl) }))),
        });
      }
      if (b.inl) return Object.assign({}, b, { inl: normInl(b.inl) });
      if (b.items) return Object.assign({}, b, { items: b.items.map(walk) });
      if (b.blocks) return Object.assign({}, b, { blocks: walk(b.blocks) });
      return b;
    });
    return walk(blocks);
  };

  MDW.getSettings = function () {
    return new Promise((res) => {
      try {
        if (G.chrome && chrome.storage && chrome.storage.sync) {
          chrome.storage.sync.get(MDW.DEFAULTS, (v) => {
            if (chrome.runtime && chrome.runtime.lastError) res(Object.assign({}, MDW.DEFAULTS));
            else res(Object.assign({}, MDW.DEFAULTS, v));
          });
        } else {
          res(Object.assign({}, MDW.DEFAULTS));
        }
      } catch (e) {
        res(Object.assign({}, MDW.DEFAULTS));
      }
    });
  };

  MDW.I18N = {
    fa: {
      word: 'Word',
      md: 'Markdown',
      pdf: 'PDF / چاپ',
      html: 'HTML',
      tex: 'LaTeX',
      copyRich: 'کپی برای Word',
      copyMd: 'کپی MD',
      preview: 'پیش‌نمایش',
      more: 'بیشتر',
      selectMsg: 'انتخاب برای خروجی گروهی',
      selectedCount: 'پیام انتخاب شده',
      exportSelected: 'خروجی Word انتخاب‌شده‌ها',
      exportSelectedMd: 'خروجی MD',
      clearSel: 'لغو',
      emptyErr: 'محتوایی برای خروجی یافت نشد.',
      saved: 'ذخیره شد',
      copied: 'در کلیپ‌بورد کپی شد',
      exporting: 'در حال پردازش...',
      modalTitle: 'پیش‌نمایش و ویرایش قبل از خروجی — Mahdi Ramazanian',
      docTitle: 'عنوان سند',
      blocksLabel: 'بخش‌های قابل خروجی (تیک بخش‌های اضافی را بردارید)',
      selectAll: 'انتخاب همه',
      deselectAll: 'لغو همه',
      cancel: 'انصراف',
      userLabel: 'پرسش کاربر',
      assistantLabel: 'پاسخ هوش مصنوعی',
      thinkingLabel: 'فرآیند استدلال مدل (Thinking)',
      excelBtn: 'Excel',
      csvBtn: 'CSV',
      tableExported: 'جدول ذخیره شد',
      formulas: 'فرمول',
      tables: 'جدول',
      images: 'تصویر',
      codes: 'کد',
      words: 'کلمه',
      imgWarn: 'تصویر دانلود نشد',
      mathWarn: 'دستور فرمول پشتیبانی نشد',
      contextErr: 'افزونه به‌روزرسانی شده؛ لطفاً صفحه را یک‌بار Refresh کنید.',
    },
    en: {
      word: 'Word',
      md: 'Markdown',
      pdf: 'Print / PDF',
      html: 'HTML',
      tex: 'LaTeX',
      copyRich: 'Copy for Word',
      copyMd: 'Copy MD',
      preview: 'Preview',
      more: 'More',
      selectMsg: 'Select for batch export',
      selectedCount: 'selected',
      exportSelected: 'Export Selected Word',
      exportSelectedMd: 'Export MD',
      clearSel: 'Clear',
      emptyErr: 'No content found to export.',
      saved: 'Saved',
      copied: 'Copied to clipboard',
      exporting: 'Processing...',
      modalTitle: 'Export Preview & Block Editor — Mahdi Ramazanian',
      docTitle: 'Document Title',
      blocksLabel: 'Content Blocks (uncheck unwanted intros/outros)',
      selectAll: 'Select All',
      deselectAll: 'Deselect All',
      cancel: 'Cancel',
      userLabel: 'User Prompt',
      assistantLabel: 'AI Response',
      thinkingLabel: 'Model Reasoning (Thinking)',
      excelBtn: 'Excel',
      csvBtn: 'CSV',
      tableExported: 'Table exported',
      formulas: 'formulas',
      tables: 'tables',
      images: 'images',
      codes: 'code blocks',
      words: 'words',
      imgWarn: 'image(s) failed',
      mathWarn: 'unsupported math cmd(s)',
      contextErr: 'Extension reloaded; please refresh this tab.',
    },
  };

  MDW.t = function (key, lang) {
    const d = MDW.I18N[lang === 'en' ? 'en' : 'fa'];
    return d[key] || MDW.I18N.fa[key] || key;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
