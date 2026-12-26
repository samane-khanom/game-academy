/* =========================================================
   GAME ACADEMY — data.js
   داده‌های پیش‌فرض، ابزارهای کمکی و لایه ذخیره‌سازی LocalStorage
   ========================================================= */
(function () {
  'use strict';

  const GA = (window.GA = window.GA || {});

  const APP_ID = 'GAME ACADEMY';
  const SCHEMA_VERSION = 1;
  const STORAGE_KEY = 'gameAcademy.content.v1';
  const SLOTS_PER_LESSON = 5;

  /* ----------------------------- ثابت‌های محتوایی ----------------------------- */

  const DIFFICULTIES = {
    easy: { key: 'easy', label: 'آسان', icon: 'sparkles' },
    medium: { key: 'medium', label: 'متوسط', icon: 'sliders' },
    advanced: { key: 'advanced', label: 'پیشرفته', icon: 'cpu' }
  };

  const DIFFICULTY_ORDER = ['easy', 'medium', 'advanced'];

  const GAME_TYPES = [
    { label: 'پازل', icon: 'puzzle', tone: 'cyan' },
    { label: 'مسابقه', icon: 'trophy', tone: 'amber' },
    { label: 'معمایی', icon: 'key', tone: 'violet' },
    { label: 'سناریومحور', icon: 'clipboard', tone: 'pink' },
    { label: 'جورچین', icon: 'shapes', tone: 'emerald' },
    { label: 'شبیه‌سازی', icon: 'sliders', tone: 'blue' },
    { label: 'ماجراجویی', icon: 'compass', tone: 'orange' }
  ];

  const TYPE_LOOKUP = GAME_TYPES.reduce(function (acc, item) {
    acc[item.label] = item;
    return acc;
  }, {});

  const MODULE_ICONS = [
    { key: 'cpu', label: 'پردازنده و سخت‌افزار' },
    { key: 'tools', label: 'ابزار و مونتاژ' },
    { key: 'monitor', label: 'رایانه و سیستم‌عامل' },
    { key: 'wrench', label: 'تعمیر و عیب‌یابی' },
    { key: 'shield', label: 'امنیت و حفاظت' },
    { key: 'network', label: 'شبکه' },
    { key: 'lock', label: 'قفل و رمزنگاری' },
    { key: 'code', label: 'برنامه‌نویسی' },
    { key: 'database', label: 'پایگاه داده' },
    { key: 'cloud', label: 'فضای ابری' },
    { key: 'book', label: 'کتاب و یادگیری' },
    { key: 'gamepad', label: 'بازی و سرگرمی' },
    { key: 'lightbulb', label: 'ایده و نوآوری' },
    { key: 'globe', label: 'فناوری و ارتباطات' },
    { key: 'file', label: 'پرونده و مستندات' }
  ];

  const MODULE_ICON_KEYS = MODULE_ICONS.map(function (item) { return item.key; });

  const THEME_TONES = {
    maintenance: {
      accent: '#22d3ee',
      accent2: '#3b82f6',
      rgb: '34 211 238',
      rgb2: '59 130 246'
    },
    technical: {
      accent: '#c084fc',
      accent2: '#ec4899',
      rgb: '192 132 252',
      rgb2: '236 72 153'
    },
    emerald: {
      accent: '#34d399',
      accent2: '#0d9488',
      rgb: '52 211 153',
      rgb2: '13 148 136'
    },
    amber: {
      accent: '#fbbf24',
      accent2: '#f97316',
      rgb: '251 191 36',
      rgb2: '249 115 22'
    },
    rose: {
      accent: '#fb7185',
      accent2: '#e11d48',
      rgb: '251 113 133',
      rgb2: '225 29 72'
    },
    indigo: {
      accent: '#818cf8',
      accent2: '#6366f1',
      rgb: '129 140 248',
      rgb2: '99 102 241'
    }
  };

  const ORB_GRADIENTS = {
    maintenance: [
      ['#22d3ee', '#2563eb'],
      ['#38bdf8', '#4f46e5'],
      ['#60a5fa', '#8b5cf6'],
      ['#2dd4bf', '#0284c7'],
      ['#34d399', '#0f766e']
    ],
    technical: [
      ['#c084fc', '#6366f1'],
      ['#e879f9', '#8b5cf6'],
      ['#818cf8', '#38bdf8'],
      ['#fb7185', '#c084fc'],
      ['#fbbf24', '#f97316']
    ],
    emerald: [
      ['#34d399', '#059669'],
      ['#2dd4bf', '#047857'],
      ['#6ee7b7', '#0d9488'],
      ['#059669', '#065f46'],
      ['#a7f3d0', '#10b981']
    ],
    amber: [
      ['#fbbf24', '#f97316'],
      ['#f59e0b', '#ea580c'],
      ['#fcd34d', '#fb923c'],
      ['#facc15', '#d97706'],
      ['#fdba74', '#dc2626']
    ],
    rose: [
      ['#fb7185', '#e11d48'],
      ['#f472b6', '#db2777'],
      ['#fda4af', '#f43f5e'],
      ['#fb923c', '#e11d48'],
      ['#f9a8d4', '#9333ea']
    ],
    indigo: [
      ['#818cf8', '#6366f1'],
      ['#60a5fa', '#4f46e5'],
      ['#a78bfa', '#2563eb'],
      ['#38bdf8', '#6366f1'],
      ['#c084fc', '#4f46e5']
    ]
  };

  const LESSON_META = [
    {
      id: 'maintenance',
      title: 'نگهداری سیستم‌های رایانه‌ای',
      shortTitle: 'نگهداری سیستم‌ها',
      tagline: 'سخت‌افزار، سیستم‌عامل و پایداری',
      description: 'از قطعات و مونتاژ رایانه تا نصب سیستم‌عامل، عیب‌یابی، امنیت و پشتیبان‌گیری؛ مهارت‌های نگهداری را با بازی‌های تعاملی تمرین کن.',
      image: 'assets/images/maintenance-hero.svg',
      icon: 'cpu',
      theme: 'maintenance'
    },
    {
      id: 'technical-knowledge',
      title: 'دانش فنی پایه',
      shortTitle: 'دانش فنی پایه',
      tagline: 'مفاهیم پایه، شبکه و الگوریتم',
      description: 'مفاهیم بنیادین فناوری اطلاعات، سیستم‌های رایانه‌ای، شبکه، امنیت فضای تبادل اطلاعات و الگوریتم را با تجربه‌های بازی‌گونه یاد بگیر.',
      image: 'assets/images/technical-hero.svg',
      icon: 'lightbulb',
      theme: 'technical'
    }
  ];

  const LESSON_IDS = LESSON_META.map(function (item) { return item.id; });

  // درس‌های تازه‌ای که مدیر از پنل اضافه می‌کند با شناسه انگلیسی امن ساخته می‌شوند.
  const LESSON_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const RESERVED_LESSON_IDS = ['admin', 'home', 'lesson', 'module', 'games', 'modules'];
  const LESSON_IMAGE_BY_THEME = {
    maintenance: 'assets/images/maintenance-hero.svg',
    technical: 'assets/images/technical-hero.svg',
    emerald: 'assets/images/maintenance-hero.svg',
    amber: 'assets/images/maintenance-hero.svg',
    rose: 'assets/images/technical-hero.svg',
    indigo: 'assets/images/technical-hero.svg'
  };

  const LESSON_IMAGES = [
    'assets/images/maintenance-hero.svg',
    'assets/images/technical-hero.svg',
    'assets/images/cpu-hero.svg',
    'assets/images/tools-hero.svg',
    'assets/images/monitor-hero.svg',
    'assets/images/shield-hero.svg',
    'assets/images/network-hero.svg',
    'assets/images/code-hero.svg',
    'assets/images/database-hero.svg',
    'assets/images/globe-hero.svg'
  ];

  const LESSON_IMAGE_OPTIONS = [
    { value: 'assets/images/cpu-hero.svg', label: 'پردازنده و سخت‌افزار', icon: 'cpu' },
    { value: 'assets/images/tools-hero.svg', label: 'ابزار و تعمیرات', icon: 'tools' },
    { value: 'assets/images/monitor-hero.svg', label: 'رایانه و سیستم‌عامل', icon: 'monitor' },
    { value: 'assets/images/shield-hero.svg', label: 'امنیت و حفاظت', icon: 'shield' },
    { value: 'assets/images/network-hero.svg', label: 'شبکه و ارتباطات', icon: 'network' },
    { value: 'assets/images/code-hero.svg', label: 'برنامه‌نویسی و کد', icon: 'code' },
    { value: 'assets/images/database-hero.svg', label: 'پایگاه داده', icon: 'database' },
    { value: 'assets/images/globe-hero.svg', label: 'فناوری اطلاعات جهانی', icon: 'globe' },
    { value: 'assets/images/maintenance-hero.svg', label: 'مونتاژ و نگهداری سیستم', icon: 'wrench' },
    { value: 'assets/images/technical-hero.svg', label: 'ایده و مفاهیم فنی', icon: 'lightbulb' }
  ];

  function isValidLessonId(id) {
    return typeof id === 'string' && id.length >= 2 && id.length <= 40 &&
      LESSON_ID_PATTERN.test(id) && RESERVED_LESSON_IDS.indexOf(id) === -1;
  }

  /* ----------------------------- داده‌های نمونه ----------------------------- */

  const SEED_MODULES = {
    maintenance: [
      {
        title: 'سخت‌افزار و قطعات رایانه',
        description: 'با مادربرد، پردازنده، حافظه‌ها و اجزای اصلی سیستم آشنا شو و جایگاه هر قطعه را روی رایانه بشناس.',
        icon: 'cpu'
      },
      {
        title: 'مونتاژ و راه‌اندازی سیستم',
        description: 'گام‌های اسمبل قطعات، اتصال کابل‌ها و آماده‌سازی سیستم برای نخستین روشن شدن را تمرین کن.',
        icon: 'tools'
      },
      {
        title: 'نصب و پیکربندی سیستم‌عامل',
        description: 'از پارتیشن‌بندی و نصب سیستم‌عامل تا نصب درایورها و تنظیمات ضروری پس از نصب.',
        icon: 'monitor'
      },
      {
        title: 'عیب‌یابی و رفع مشکلات',
        description: 'خطاهای رایج سخت‌افزاری و نرم‌افزاری را تشخیص بده و مسیر رسیدن به راه‌حل را تمرین کن.',
        icon: 'wrench'
      },
      {
        title: 'امنیت و پشتیبان‌گیری داده‌ها',
        description: 'از سیستم در برابر بدافزارها محافظت کن و برای داده‌های مهم، نسخه پشتیبان مطمئن بساز.',
        icon: 'shield'
      }
    ],
    'technical-knowledge': [
      {
        title: 'سواد فناوری اطلاعات و ارتباطات',
        description: 'مفاهیم پایه داده و اطلاعات، کاربرد فناوری اطلاعات و نقش آن در زندگی و یادگیری را بشناس.',
        icon: 'globe'
      },
      {
        title: 'سیستم‌های رایانه‌ای',
        description: 'اجزای سخت‌افزاری و نرم‌افزاری، وظایف سیستم‌عامل و نحوه کارکرد یک سیستم رایانه‌ای را بررسی کن.',
        icon: 'monitor'
      },
      {
        title: 'شبکه‌های رایانه‌ای',
        description: 'مفاهیم شبکه، تجهیزات ارتباطی، اشتراک منابع و آشنایی با خدمات شبکه را یاد بگیر.',
        icon: 'network'
      },
      {
        title: 'امنیت فضای تبادل اطلاعات',
        description: 'حفاظت از اطلاعات، رفتار امن در فضای مجازی و راه‌های مقابله با تهدیدهای رایج را تمرین کن.',
        icon: 'lock'
      },
      {
        title: 'الگوریتم و برنامه‌نویسی',
        description: 'تفکر الگوریتمی، رسم فلوچارت و آشنایی با مفاهیم پایه برنامه‌نویسی را تجربه کن.',
        icon: 'code'
      }
    ]
  };

  function moduleId(lessonId, slot) {
    return lessonId + '-m' + slot;
  }

  function makeEmptyModule(lessonId, slot) {
    return {
      id: moduleId(lessonId, slot),
      slot: slot,
      empty: true,
      title: '',
      description: '',
      icon: 'book',
      games: []
    };
  }

  function buildSeed() {
    const now = new Date().toISOString();
    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: now,
      lessons: LESSON_META.map(function (meta) {
        const modules = [];
        for (let slot = 1; slot <= SLOTS_PER_LESSON; slot += 1) {
          const seed = SEED_MODULES[meta.id][slot - 1];
          modules.push({
            id: moduleId(meta.id, slot),
            slot: slot,
            empty: false,
            title: seed.title,
            description: seed.description,
            icon: seed.icon,
            games: []
          });
        }
        return {
          id: meta.id,
          title: meta.title,
          shortTitle: meta.shortTitle,
          tagline: meta.tagline,
          description: meta.description,
          image: meta.image,
          icon: meta.icon,
          theme: meta.theme,
          modules: modules
        };
      })
    };
  }

  /* ----------------------------- ابزارهای عمومی ----------------------------- */

  const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toPersianDigits(value) {
    return String(value == null ? '' : value).replace(/[0-9]/g, function (d) {
      return FA_DIGITS[Number(d)];
    });
  }

  function toEnglishDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
  }

  function normalizeText(value) {
    return toEnglishDigits(value)
      .toLowerCase()
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[ۀة]/g, 'ه')
      .replace(/[\u200c\u200f\u200e]/g, ' ')
      .replace(/[–—−]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function faNumber(value) {
    const num = Number(value) || 0;
    return toPersianDigits(num.toLocaleString('en-US'));
  }

  function faDigits(value) {
    return toPersianDigits(value);
  }

  function deepClone(value) {
    if (typeof structuredClone === 'function') {
      try { return structuredClone(value); } catch (err) { /* fall through */ }
    }
    return JSON.parse(JSON.stringify(value));
  }

  function uid(prefix) {
    let randomPart = '';
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      randomPart = window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    } else {
      randomPart = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    }
    return (prefix || 'id') + '-' + randomPart;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function pageLabel(start, end, short) {
    const s = Number(start) || 1;
    const e = Math.max(s, Number(end) || s);
    if (s === e) {
      return (short ? 'صفحه ' : 'صفحه ') + faDigits(s);
    }
    if (short) {
      return 'ص ' + faDigits(s) + '–' + faDigits(e);
    }
    return 'صفحات ' + faDigits(s) + ' تا ' + faDigits(e);
  }

  function isValidHttpUrl(value) {
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (err) {
      return false;
    }
  }

  /**
   * لینک بازی می‌تواند آدرس کامل http/https یا مسیر نسبی داخل همین سایت باشد.
   * الگوهای خطرناک مانند javascript: و data: پذیرفته نمی‌شوند.
   */
  function validateGameUrl(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) {
      return { valid: false, message: 'لینک اجرای بازی را وارد کنید.' };
    }
    if (/\s/.test(raw)) {
      return { valid: false, message: 'لینک بازی نباید فاصله یا خط جدید داشته باشد.' };
    }
    if (/^(javascript|data|vbscript|file|blob):/i.test(raw)) {
      return { valid: false, message: 'این نوع لینک برای اجرای بازی مجاز نیست.' };
    }
    if (/^https?:\/\//i.test(raw)) {
      if (!isValidHttpUrl(raw)) {
        return { valid: false, message: 'آدرس کامل وارد شده معتبر نیست.' };
      }
      return { valid: true, value: raw };
    }
    if (/^\/\//.test(raw) || /^[a-z][a-z0-9+.-]*:/i.test(raw)) {
      return { valid: false, message: 'لینک بازی باید با http یا https شروع شود یا یک مسیر نسبی مثل games/... باشد.' };
    }
    return { valid: true, value: raw };
  }

  function sanitizeCover(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return '';
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(raw)) return raw;
    if (/^https?:\/\//i.test(raw) && isValidHttpUrl(raw)) return raw;
    if (/^(javascript|data|vbscript|file):/i.test(raw)) return '';
    if (/^\/\//.test(raw)) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return '';
    return raw;
  }

  function isValidCoverSrc(value) {
    if (!value) return true;
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value)) return true;
    if (/^https?:\/\//i.test(value)) return isValidHttpUrl(value);
    if (/^(javascript|data|vbscript|file):/i.test(value) || /^\/\//.test(value) || /^[a-z][a-z0-9+.-]*:/i.test(value)) return false;
    return true;
  }

  /* ----------------------------- جست‌وجو و فیلتر ----------------------------- */

  function typeInfo(typeLabel) {
    return TYPE_LOOKUP[typeLabel] || { label: typeLabel || 'بازی', icon: 'gamepad', tone: 'slate' };
  }

  function collectTypes(games) {
    const labels = GAME_TYPES.map(function (t) { return t.label; });
    (games || []).forEach(function (game) {
      if (game && game.type && labels.indexOf(game.type) === -1) labels.push(game.type);
    });
    return labels;
  }

  /**
   * موتور جست‌وجوی مشترک صفحه درس، صفحه پودمان و پنل مدیریت.
   * query: بخشی از نام/توضیح/مبحث/نوع + شماره صفحه (مثلاً ۲۴ یا ۲۴-۳۱)
   */
  function filterGames(games, state, context) {
    const filters = state || {};
    const query = normalizeText(filters.query || '');
    const difficulty = filters.difficulty || 'all';
    const type = filters.type || 'all';
    const moduleIdFilter = filters.moduleId || 'all';
    const status = filters.status || 'all';
    const moduleLookup = (context && context.modules) || {};
    const moduleOfGame = (context && context.moduleOfGame) || {};

    let numericTerms = [];
    let textQuery = query;

    if (query) {
      const numbers = query.match(/\d+/g) || [];
      numericTerms = numbers.map(function (n) { return Number(n); }).filter(function (n) { return n > 0; });
      textQuery = query
        .replace(/\d+/g, ' ')
        .replace(/(صفحات|صفحه|صفح|ص|تا|الی|لغایت|و|از|بازی|بازی‌های|بازیهای)/g, ' ')
        .replace(/[-–—,،/]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    return (games || []).filter(function (game) {
      if (status !== 'all' && game.status !== status) return false;
      if (difficulty !== 'all' && game.difficulty !== difficulty) return false;
      if (type !== 'all' && game.type !== type) return false;
      const gameModuleId = game.moduleId || moduleOfGame[game.id] || '';
      if (moduleIdFilter && moduleIdFilter !== 'all' && gameModuleId !== moduleIdFilter) return false;

      if (!query) return true;

      const start = Number(game.pageStart) || 0;
      const end = Number(game.pageEnd) || start;
      const pageMatch = numericTerms.length === 0 || numericTerms.some(function (n) {
        return n >= start && n <= end;
      });
      if (!pageMatch) return false;

      if (!textQuery) return true;

      const moduleTitle = moduleLookup[gameModuleId] || '';
      const haystack = normalizeText([
        game.name,
        game.description,
        game.topic,
        game.type,
        typeInfo(game.type).label,
        DIFFICULTIES[game.difficulty] ? DIFFICULTIES[game.difficulty].label : '',
        moduleTitle
      ].join(' '));

      const tokens = textQuery.split(' ').filter(Boolean);
      return tokens.every(function (token) { return haystack.indexOf(token) !== -1; });
    });
  }

  /* ----------------------------- اعتبارسنجی و نرمال‌سازی داده ----------------------------- */

  function normalizeModule(lessonId, slot, rawModule, errors, strict, pathLabel) {
    const base = makeEmptyModule(lessonId, slot);
    if (!rawModule || typeof rawModule !== 'object') {
      if (strict && rawModule !== undefined) errors.push(pathLabel + ': ساختار پودمان معتبر نیست.');
      return base;
    }

    const isEmpty = rawModule.empty === true || !String(rawModule.title || '').trim();
    if (isEmpty) {
      // اگر پودمان خالی اعلام شده ولی بازی دارد، در حالت سخت‌گیرانه خطا می‌دهیم.
      if (strict && Array.isArray(rawModule.games) && rawModule.games.length > 0 && rawModule.empty === true) {
        errors.push(pathLabel + ': پودمان خالی نباید بازی داشته باشد.');
      }
      return base;
    }

    const icon = MODULE_ICON_KEYS.indexOf(rawModule.icon) !== -1 ? rawModule.icon : 'book';
    const mod = {
      id: base.id,
      slot: slot,
      empty: false,
      title: String(rawModule.title).trim().slice(0, 90),
      description: String(rawModule.description || '').trim().slice(0, 320),
      icon: icon,
      games: []
    };

    if (!Array.isArray(rawModule.games)) {
      if (strict) errors.push(pathLabel + ': فهرست بازی‌ها باید آرایه باشد.');
      rawModule.games = [];
    }

    const usedIds = {};
    rawModule.games.forEach(function (rawGame, index) {
      const gamePath = pathLabel + ' › بازی ' + faDigits(index + 1);
      if (!rawGame || typeof rawGame !== 'object') {
        if (strict) errors.push(gamePath + ': ساختار بازی معتبر نیست.');
        return;
      }

      const name = String(rawGame.name || '').trim().slice(0, 120);
      const description = String(rawGame.description || '').trim().slice(0, 600);
      const topic = String(rawGame.topic || '').trim().slice(0, 160);
      const type = String(rawGame.type || '').trim().slice(0, 40);
      const difficulty = DIFFICULTIES[rawGame.difficulty] ? rawGame.difficulty : '';
      const status = rawGame.status === 'inactive' ? 'inactive' : (rawGame.status === 'active' ? 'active' : '');
      let pageStart = parseInt(toEnglishDigits(rawGame.pageStart), 10);
      let pageEnd = parseInt(toEnglishDigits(rawGame.pageEnd), 10);
      const urlCheck = validateGameUrl(rawGame.url);
      const cover = sanitizeCover(rawGame.cover);

      if (strict) {
        if (!name) errors.push(gamePath + ': نام بازی خالی است.');
        if (!description) errors.push(gamePath + ': توضیح کوتاه بازی خالی است.');
        if (!topic) errors.push(gamePath + ': عنوان مبحث آموزشی خالی است.');
        if (!type) errors.push(gamePath + ': نوع بازی مشخص نشده است.');
        if (!difficulty) errors.push(gamePath + ': سطح دشواری معتبر نیست.');
        if (!status) errors.push(gamePath + ': وضعیت انتشار معتبر نیست.');
        if (!Number.isFinite(pageStart) || pageStart < 1) errors.push(gamePath + ': شماره صفحه شروع معتبر نیست.');
        if (!Number.isFinite(pageEnd) || pageEnd < 1) errors.push(gamePath + ': شماره صفحه پایان معتبر نیست.');
        if (Number.isFinite(pageStart) && Number.isFinite(pageEnd) && pageEnd < pageStart) {
          errors.push(gamePath + ': صفحه پایان نباید کمتر از صفحه شروع باشد.');
        }
        if (!urlCheck.valid) errors.push(gamePath + ': ' + urlCheck.message);
        if (rawGame.cover && !isValidCoverSrc(String(rawGame.cover).trim())) {
          errors.push(gamePath + ': آدرس تصویر کاور معتبر نیست.');
        }
      }

      if (!name) return;

      if (!Number.isFinite(pageStart) || pageStart < 1) pageStart = 1;
      if (!Number.isFinite(pageEnd) || pageEnd < 1) pageEnd = pageStart;
      if (pageEnd < pageStart) pageEnd = pageStart;
      pageStart = clamp(pageStart, 1, 9999);
      pageEnd = clamp(pageEnd, pageStart, 9999);

      let id = String(rawGame.id || '').trim();
      if (!id || usedIds[id]) id = uid('g');
      usedIds[id] = true;

      mod.games.push({
        id: id,
        name: name,
        description: description,
        topic: topic,
        pageStart: pageStart,
        pageEnd: pageEnd,
        url: urlCheck.valid ? urlCheck.value : '#',
        cover: cover,
        difficulty: difficulty || 'medium',
        type: type || 'بازی آموزشی',
        status: status || 'inactive',
        createdAt: String(rawGame.createdAt || new Date().toISOString()),
        updatedAt: String(rawGame.updatedAt || new Date().toISOString())
      });
    });

    return mod;
  }

  /**
   * داده خام را به ساختار استاندارد تبدیل می‌کند.
   * در حالت strict، خطاها جمع‌آوری و در قالب Error پرتاب می‌شوند (برای بازیابی JSON).
   */
  function sanitizeData(raw, options) {
    const opts = options || {};
    const strict = opts.strict === true;
    const errors = [];

    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('ساختار فایل معتبر نیست؛ فایل پشتیبان باید یک شیء JSON باشد.');
    }
    if (!Array.isArray(raw.lessons)) {
      throw new Error('فایل پشتیبان فاقد بخش «lessons» است.');
    }

    if (strict) {
      const seenLessonIds = {};
      raw.lessons.forEach(function (lesson, idx) {
        if (!lesson || !isValidLessonId(lesson.id)) {
          errors.push('درس شماره ' + faDigits(idx + 1) + ' شناسه معتبر ندارد.');
          return;
        }
        if (seenLessonIds[lesson.id]) {
          errors.push('شناسه درس «' + lesson.id + '» تکراری است.');
          return;
        }
        seenLessonIds[lesson.id] = true;
        if (!Array.isArray(lesson.modules) || lesson.modules.length !== SLOTS_PER_LESSON) {
          errors.push('درس «' + (lesson.title || lesson.id) + '» باید دقیقاً ۵ پودمان داشته باشد.');
        }
        if (!String(lesson.title || '').trim() || !String(lesson.shortTitle || '').trim()) {
          errors.push('درس «' + (lesson.title || lesson.id) + '» عنوان کامل و عنوان کوتاه معتبر ندارد.');
        }
      });
      if (raw.lessons.length === 0) {
        errors.push('فایل پشتیبان باید دست‌کم یک درس داشته باشد.');
      }
    }

    const now = new Date().toISOString();
    const lessons = [];
    LESSON_META.forEach(function (meta) {
      const rawLesson = raw.lessons.find(function (item) { return item && item.id === meta.id; });
      const theme = THEME_TONES[meta.theme];

      if (!rawLesson) return; // درس حذف شده است و دوباره ساخته نمی‌شود.

      const rawModules = Array.isArray(rawLesson.modules) ? rawLesson.modules : [];
      const modules = [];
      for (let slot = 1; slot <= SLOTS_PER_LESSON; slot += 1) {
        const bySlot = rawModules.find(function (m) { return m && Number(m.slot) === slot; });
        const byId = rawModules.find(function (m) { return m && m.id === moduleId(meta.id, slot); });
        const candidate = bySlot || byId || rawModules[slot - 1];
        modules.push(normalizeModule(
          meta.id,
          slot,
          candidate,
          errors,
          strict,
          'درس «' + (rawLesson.title || meta.shortTitle) + '» › پودمان ' + faDigits(slot)
        ));
      }

      lessons.push({
        id: meta.id,
        title: String(rawLesson.title || meta.title).trim().slice(0, 90) || meta.title,
        shortTitle: String(rawLesson.shortTitle || rawLesson.title || meta.shortTitle).trim().slice(0, 50) || meta.shortTitle,
        tagline: String(rawLesson.tagline || meta.tagline).trim().slice(0, 110) || meta.tagline,
        description: String(rawLesson.description || meta.description).trim().slice(0, 420) || meta.description,
        image: meta.image,
        icon: meta.icon,
        theme: meta.theme,
        modules: modules
      });
    });

    // درس‌های افزوده‌شده از پنل مدیریت (فراتر از دو درس اصلی) در خروجی/بازیابی حفظ می‌شوند.
    const seenLessonIds = {};
    lessons.forEach(function (lesson) { seenLessonIds[lesson.id] = true; });
    raw.lessons.forEach(function (rawLesson) {
      if (!rawLesson || typeof rawLesson !== 'object') return;
      const customId = String(rawLesson.id || '').trim();
      if (!isValidLessonId(customId) || seenLessonIds[customId]) return;

      const themeKey = THEME_TONES[rawLesson.theme] ? rawLesson.theme : 'maintenance';
      const allowedImages = LESSON_IMAGES;
      const image = allowedImages.indexOf(rawLesson.image) !== -1 ? rawLesson.image : LESSON_IMAGE_BY_THEME[themeKey];
      const icon = MODULE_ICON_KEYS.indexOf(rawLesson.icon) !== -1
        ? rawLesson.icon
        : (themeKey === 'technical' ? 'lightbulb' : 'cpu');
      const rawModules = Array.isArray(rawLesson.modules) ? rawLesson.modules : [];
      const modules = [];
      for (let slot = 1; slot <= SLOTS_PER_LESSON; slot += 1) {
        const bySlot = rawModules.find(function (m) { return m && Number(m.slot) === slot; });
        const byId = rawModules.find(function (m) { return m && m.id === moduleId(customId, slot); });
        const candidate = bySlot || byId || rawModules[slot - 1];
        modules.push(normalizeModule(
          customId,
          slot,
          candidate,
          errors,
          strict,
          'درس «' + (rawLesson.title || customId) + '» › پودمان ' + faDigits(slot)
        ));
      }

      lessons.push({
        id: customId,
        title: String(rawLesson.title || '').trim().slice(0, 90) || 'درس جدید',
        shortTitle: String(rawLesson.shortTitle || rawLesson.title || '').trim().slice(0, 50) || 'درس جدید',
        tagline: String(rawLesson.tagline || '').trim().slice(0, 110) || 'درس جدید',
        description: String(rawLesson.description || '').trim().slice(0, 420) || 'توضیح این درس به‌زودی تکمیل می‌شود.',
        image: image,
        icon: icon,
        theme: themeKey,
        modules: modules
      });
      seenLessonIds[customId] = true;
    });

    if (!strict && lessons.length === 0) {
      return buildSeed();
    }

    if (strict && errors.length > 0) {
      const error = new Error(errors.slice(0, 8).join('\n') + (errors.length > 8 ? '\n… و ' + faDigits(errors.length - 8) + ' خطای دیگر' : ''));
      error.name = 'ValidationError';
      error.details = errors;
      throw error;
    }

    return {
      app: APP_ID,
      schemaVersion: SCHEMA_VERSION,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
      lessons: lessons
    };
  }

  /* ----------------------------- LocalStorage Store ----------------------------- */

  let state = null;
  let storageAvailable = true;
  let bootNotice = '';
  let localCorrupt = false;
  const listeners = new Set();

  function persist(data) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      storageAvailable = true;
      return true;
    } catch (err) {
      storageAvailable = false;
      const isQuota = err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
      if (isQuota) {
        const quotaError = new Error('حافظه مرورگر پر شده است. چند بازی بدون کاور سنگین حذف کن یا از تصاویر کوچک‌تر استفاده کن.');
        quotaError.name = 'QuotaError';
        throw quotaError;
      }
      const storageError = new Error('ذخیره‌سازی در حافظه مرورگر ممکن نیست. حالت ناشناس یا مسدود بودن LocalStorage را بررسی کن.');
      storageError.name = 'StorageError';
      throw storageError;
    }
  }

  function emit(meta) {
    listeners.forEach(function (fn) {
      try { fn(meta || {}); } catch (err) { console.error('[GA store listener]', err); }
    });
  }

  const SEED_FILE_URL = 'data/seed.json';

  /**
   * خواندن داده ذخیره‌شده در LocalStorage همین مرورگر.
   * اگر داده‌ای نبود یا خراب بود، null برمی‌گرداند.
   */
  function readLocal() {
    let rawText = null;
    try {
      rawText = window.localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      storageAvailable = false;
    }

    if (!rawText) return null;

    try {
      return sanitizeData(JSON.parse(rawText), { strict: false });
    } catch (err) {
      console.warn('[GAME ACADEMY] داده ذخیره‌شده خراب بود و با داده سالم جایگزین شد.', err);
      localCorrupt = true;
      bootNotice = 'داده‌های ذخیره‌شده این مرورگر خوانا نبود و نسخه سالم بارگذاری شد.';
      return null;
    }
  }

  function timestampOf(value) {
    const time = Date.parse(String(value || ''));
    return Number.isFinite(time) ? time : 0;
  }

  function useFreshSeed(data) {
    if (!data) {
      data = buildSeed();
      try {
        persist(data);
      } catch (err) {
        console.warn('[GAME ACADEMY] persist failed on boot:', err.message);
        if (!bootNotice) bootNotice = err.message;
      }
    }
    state = data;
    return state;
  }

  /**
   * بارگذاری همگام (برای فراخوانی‌های داخلی وقتی state هنوز آماده نیست):
   * LocalStorage همین مرورگر، و در نبود آن داده نمونه.
   */
  function load() {
    return useFreshSeed(readLocal());
  }

  /**
   * راه‌اندازی اولیه سایت:
   * فایل ثابت data/seed.json نسخه «منتشرشده» محتواست. اگر این فایل موجود باشد و
   * از داده ذخیره‌شده همین مرورگر تازه‌تر باشد (یا مرورگر هنوز داده‌ای نداشته باشد)
   * جایگزین می‌شود؛ بنابراین با جای‌گذاری خروجی JSON در data/seed.json و انتشار
   * دوباره سایت، همه دانش‌آموزان محتوای به‌روز را دریافت می‌کنند.
   * ویرایش‌های محلی پنل مدیریت (با updatedAt جدیدتر) دست‌نخورده می‌مانند.
   */
  async function boot() {
    let remote = null;
    localCorrupt = false;
    const canFetch = typeof window.fetch === 'function' &&
      !(window.location && window.location.protocol === 'file:');
    if (canFetch) {
      const controller = typeof window.AbortController === 'function' ? new window.AbortController() : null;
      const timer = controller ? window.setTimeout(function () { controller.abort(); }, 3500) : null;
      try {
        const options = { cache: 'no-store' };
        if (controller) options.signal = controller.signal;
        const response = await window.fetch(SEED_FILE_URL, options);
        if (response && response.ok) {
          const raw = await response.json();
          // فایل منتشرشده باید شناسه برنامه، نسخه ساختار و زمان انتشار معتبر داشته باشد.
          if (raw && typeof raw === 'object' && raw.app === APP_ID && raw.schemaVersion === SCHEMA_VERSION &&
              timestampOf(raw.updatedAt || raw.exportedAt) > 0) {
            remote = sanitizeData(raw, { strict: false });
          }
        }
      } catch (err) {
        // نبود یا نامعتبر بودن فایل seed خطا نیست؛ داده محلی یا نمونه استفاده می‌شود.
        remote = null;
      } finally {
        if (timer) window.clearTimeout(timer);
      }
    }

    let local = readLocal();
    const remoteTime = remote ? timestampOf(remote.updatedAt || remote.exportedAt) : 0;
    const localTime = local ? timestampOf(local.updatedAt) : 0;

    if (remote && (!local || remoteTime > localTime)) {
      const hadLocal = Boolean(local);
      local = remote;
      try {
        persist(remote);
      } catch (err) {
        console.warn('[GAME ACADEMY] persist failed on boot:', err.message);
        if (!bootNotice) bootNotice = err.message;
      }
      if (hadLocal && !localCorrupt && !bootNotice) {
        bootNotice = 'نسخه تازه‌تری از محتوای سایت منتشر شده بود و به‌صورت خودکار بارگذاری شد.';
      }
    }

    return useFreshSeed(local);
  }

  function get() {
    if (!state) load();
    return state;
  }

  /**
   * تغییر اتمیک: ابتدا روی نسخهclone کار می‌کنیم؛ فقط در صورت ذخیره موفق، state عوض می‌شود.
   */
  function commit(mutator) {
    const draft = deepClone(get());
    const result = mutator(draft);
    draft.updatedAt = new Date().toISOString();
    const clean = sanitizeData(draft, { strict: false });
    persist(clean);
    state = clean;
    emit({ source: 'commit', result: result });
    return clean;
  }

  function importData(raw) {
    const clean = sanitizeData(raw, { strict: true });
    clean.updatedAt = new Date().toISOString();
    persist(clean);
    state = clean;
    emit({ source: 'import' });
    return clean;
  }

  function reset() {
    const seed = buildSeed();
    persist(seed);
    state = seed;
    emit({ source: 'reset' });
    return seed;
  }

  function exportData() {
    const data = deepClone(get());
    data.app = APP_ID;
    data.schemaVersion = SCHEMA_VERSION;
    data.exportedAt = new Date().toISOString();
    return data;
  }

  function replaceFromExternal(raw) {
    try {
      const clean = sanitizeData(raw, { strict: false });
      state = clean;
      storageAvailable = true;
      emit({ source: 'external' });
    } catch (err) {
      console.warn('[GAME ACADEMY] external storage sync failed', err);
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return function () { listeners.delete(fn); };
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      replaceFromExternal(JSON.parse(event.newValue));
    } catch (err) { /* ignore malformed external value */ }
  });

  /* ----------------------------- کوئری‌های داده ----------------------------- */

  function getLesson(data, lessonId) {
    return (data.lessons || []).find(function (lesson) { return lesson.id === lessonId; }) || null;
  }

  function getModule(data, lessonId, slotOrId) {
    const lesson = getLesson(data, lessonId);
    if (!lesson) return null;
    if (typeof slotOrId === 'number') {
      return lesson.modules.find(function (m) { return m.slot === slotOrId; }) || null;
    }
    const asNumber = Number(toEnglishDigits(slotOrId));
    if (Number.isFinite(asNumber) && String(asNumber) === String(toEnglishDigits(slotOrId))) {
      const bySlot = lesson.modules.find(function (m) { return m.slot === asNumber; });
      if (bySlot) return bySlot;
    }
    return lesson.modules.find(function (m) { return m.id === slotOrId; }) || null;
  }

  function countGames(games, status) {
    if (!Array.isArray(games)) return 0;
    if (!status) return games.length;
    return games.filter(function (g) { return g.status === status; }).length;
  }

  function moduleCounts(module) {
    const games = (module && module.games) || [];
    const active = countGames(games, 'active');
    return { total: games.length, active: active, inactive: games.length - active };
  }

  function flattenGames(data, options) {
    const opts = options || {};
    const includeInactive = opts.includeInactive === true;
    const result = [];
    (data.lessons || []).forEach(function (lesson) {
      if (opts.lessonId && lesson.id !== opts.lessonId) return;
      lesson.modules.forEach(function (mod) {
        if (mod.empty) return;
        if (opts.moduleId && mod.id !== opts.moduleId) return;
        mod.games.forEach(function (game) {
          if (!includeInactive && game.status !== 'active') return;
          result.push({ game: game, module: mod, lesson: lesson });
        });
      });
    });
    return result;
  }

  function flattenModules(data) {
    const result = [];
    (data.lessons || []).forEach(function (lesson) {
      lesson.modules.forEach(function (mod) { result.push({ module: mod, lesson: lesson }); });
    });
    return result;
  }

  function moduleIconInfo(iconKey) {
    const found = MODULE_ICONS.find(function (item) { return item.key === iconKey; });
    return found || { key: 'book', label: 'یادگیری' };
  }

  function orbGradient(lesson, slot) {
    const palettes = ORB_GRADIENTS[lesson.theme] || ORB_GRADIENTS.maintenance;
    const pair = palettes[(Number(slot) - 1) % palettes.length];
    return { a: pair[0], b: pair[1] };
  }

  function themeInfo(lesson) {
    return THEME_TONES[lesson.theme] || THEME_TONES.maintenance;
  }

  /* ----------------------------- Export ----------------------------- */

  GA.constants = {
    APP_ID: APP_ID,
    SCHEMA_VERSION: SCHEMA_VERSION,
    STORAGE_KEY: STORAGE_KEY,
    SLOTS_PER_LESSON: SLOTS_PER_LESSON,
    DIFFICULTIES: DIFFICULTIES,
    DIFFICULTY_ORDER: DIFFICULTY_ORDER,
    GAME_TYPES: GAME_TYPES,
    TYPE_LOOKUP: TYPE_LOOKUP,
    MODULE_ICONS: MODULE_ICONS,
    MODULE_ICON_KEYS: MODULE_ICON_KEYS,
    THEME_TONES: THEME_TONES,
    LESSON_META: LESSON_META,
    LESSON_IDS: LESSON_IDS,
    LESSON_IMAGES: LESSON_IMAGES,
    LESSON_IMAGE_OPTIONS: LESSON_IMAGE_OPTIONS
  };

  GA.utils = {
    escapeHtml: escapeHtml,
    toPersianDigits: toPersianDigits,
    toEnglishDigits: toEnglishDigits,
    normalizeText: normalizeText,
    faNumber: faNumber,
    faDigits: faDigits,
    deepClone: deepClone,
    uid: uid,
    clamp: clamp,
    pageLabel: pageLabel,
    validateGameUrl: validateGameUrl,
    isValidCoverSrc: isValidCoverSrc,
    sanitizeCover: sanitizeCover,
    isValidHttpUrl: isValidHttpUrl,
    typeInfo: typeInfo,
    collectTypes: collectTypes,
    filterGames: filterGames,
    isValidLessonId: isValidLessonId
  };

  GA.store = {
    load: load,
    boot: boot,
    get: get,
    commit: commit,
    importData: importData,
    reset: reset,
    exportData: exportData,
    subscribe: subscribe,
    sanitizeData: sanitizeData,
    bootNotice: function () { return bootNotice; },
    clearBootNotice: function () { bootNotice = ''; },
    isStorageAvailable: function () { return storageAvailable; },
    getLesson: getLesson,
    getModule: getModule,
    countGames: countGames,
    moduleCounts: moduleCounts,
    flattenGames: flattenGames,
    flattenModules: flattenModules,
    moduleIconInfo: moduleIconInfo,
    orbGradient: orbGradient,
    themeInfo: themeInfo,
    buildSeed: buildSeed
  };
})();
