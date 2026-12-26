/* =========================================================
   GAME ACADEMY — app.js
   مسیریابی (Hash Router)، رابط کاربری، صفحات عمومی و اجزای مشترک
   ========================================================= */
(function () {
  'use strict';

  const GA = window.GA;
  if (!GA || !GA.store) {
    console.error('[GAME ACADEMY] data.js بارگذاری نشده است.');
    return;
  }

  const C = GA.constants;
  const U = GA.utils;
  const store = GA.store;
  const DIFF = C.DIFFICULTIES;

  const appEl = document.getElementById('app');
  let els = {};
  let currentRoute = null;
  let renderedOnce = false;
  let progressTimer = null;
  let modalContext = { onClose: null };
  let lastFocusedBeforeModal = null;

  // قفل ساده ورود مدیر: لینک پنل در رابط عمومی نمایش داده نمی‌شود و ورود با رمز انجام می‌شود.
  // هش رمز فقط برای جلوگیری از ورود اتفاقی/دانش‌آموزی است؛ امنیت واقعی در سایت استاتیک سمت سرور نیست.
  const ADMIN_UNLOCK_KEY = 'gameAcademy.adminUnlocked.v1';
  const ADMIN_PASSWORD_SHA256 = '4788293b3c36df5829a3a76b2ebc043a985c504ea03ecb9c3e551b6c75fd0801';
  const ADMIN_PASSWORD_CYRB53 = '3d553377e5406575';
  let adminUnlockedMemory = false;

  /* =========================================================
     ابزارهای کوچک
     ========================================================= */

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
  }

  const esc = U.escapeHtml;
  const fa = U.faDigits;

  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function hashString(value) {
    let hash = 0;
    const str = String(value || '');
    for (let i = 0; i < str.length; i += 1) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }

  /* =========================================================
     مسیریابی
     ========================================================= */

  function parseHash() {
    let raw = window.location.hash || '';
    if (!raw || raw === '#' || raw === '#/') return { name: 'home' };
    raw = raw.replace(/^#\/?/, '');
    const path = raw.split('?')[0];
    const parts = path.split('/').filter(Boolean).map(function (part) {
      try { return decodeURIComponent(part); } catch (err) { return part; }
    });

    if (parts.length === 0) return { name: 'home' };

    if (parts[0] === 'lesson') {
      if (parts.length === 2 && parts[1]) {
        return { name: 'lesson', lessonId: parts[1] };
      }
      if (parts.length === 4 && parts[1] && parts[2] === 'module') {
        const slot = Number(U.toEnglishDigits(parts[3]));
        if (Number.isInteger(slot) && slot >= 1 && slot <= C.SLOTS_PER_LESSON) {
          return { name: 'module', lessonId: parts[1], slot: slot };
        }
      }
      return { name: 'notFound' };
    }

    if (parts[0] === 'admin') {
      if (parts.length === 1) return { name: 'admin', tab: 'modules' };
      if (parts.length === 2 && (parts[1] === 'modules' || parts[1] === 'games')) {
        return { name: 'admin', tab: parts[1] };
      }
      return { name: 'notFound' };
    }

    return { name: 'notFound' };
  }

  function lessonHref(lessonId) {
    return '#/lesson/' + encodeURIComponent(lessonId);
  }

  function moduleHref(lessonId, slot) {
    return '#/lesson/' + encodeURIComponent(lessonId) + '/module/' + slot;
  }

  function documentTitle(route, data) {
    if (route.name === 'home') return 'GAME ACADEMY | آکادمی بازی‌های آموزشی هنرستان';
    if (route.name === 'lesson') {
      const lesson = store.getLesson(data, route.lessonId);
      return lesson ? lesson.title + ' | GAME ACADEMY' : 'درس پیدا نشد | GAME ACADEMY';
    }
    if (route.name === 'module') {
      const lesson = store.getLesson(data, route.lessonId);
      const mod = store.getModule(data, route.lessonId, route.slot);
      if (lesson && mod && !mod.empty) {
        return 'پودمان ' + fa(mod.slot) + ': ' + mod.title + ' | ' + lesson.shortTitle + ' | GAME ACADEMY';
      }
      return 'پودمان پیدا نشد | GAME ACADEMY';
    }
    if (route.name === 'admin') return 'پنل مدیریت محتوا | GAME ACADEMY';
    return 'صفحه پیدا نشد | GAME ACADEMY';
  }

  function syncLessonLinks(data) {
    const lessons = (data && data.lessons) || [];
    const mainNav = qs('.main-nav');
    if (mainNav) {
      mainNav.innerHTML = '<a href="#/" data-nav="home">خانه</a>' + lessons.map(function (lesson) {
        return '<a href="' + lessonHref(lesson.id) + '" data-nav="' + esc(lesson.id) + '">' + esc(lesson.shortTitle || lesson.title) + '</a>';
      }).join('');
    }

    const mobileNav = qs('#mobileNav .mobile-nav-inner');
    if (mobileNav) {
      const homeItem = '<a href="#/" data-nav="home"><span class="mn-icon">' + icon('home') + '</span><span><b>خانه</b><small>صفحه اصلی و درس‌ها</small></span></a>';
      mobileNav.innerHTML = homeItem + lessons.map(function (lesson) {
        const filled = lesson.modules.filter(function (m) { return !m.empty; }).length;
        const toneClass = lesson.theme === 'maintenance' ? ' mn-icon--cyan' : (lesson.theme === 'technical' ? ' mn-icon--violet' : '');
        return '<a href="' + lessonHref(lesson.id) + '" data-nav="' + esc(lesson.id) + '" class="theme-' + esc(lesson.theme) + '">' +
          '<span class="mn-icon' + toneClass + '" style="color:var(--theme-a)">' + icon(lesson.icon) + '</span>' +
          '<span><b>' + esc(lesson.title) + '</b><small>' + fa(filled) + ' پودمان فعال</small></span></a>';
      }).join('');
    }

    const footerLessons = qsa('.footer-col ul')[0];
    if (footerLessons) {
      footerLessons.innerHTML = lessons.map(function (lesson) {
        return '<li><a href="' + lessonHref(lesson.id) + '">' + esc(lesson.title) + '</a></li>';
      }).join('') + '<li><a href="#/">صفحه اصلی</a></li>';
    }
  }

  function updateNav(route) {
    let activeKey = '';
    if (route.name === 'home') activeKey = 'home';
    else if (route.name === 'lesson' || route.name === 'module') activeKey = route.lessonId;
    else if (route.name === 'admin') activeKey = 'admin';

    qsa('[data-nav]').forEach(function (link) {
      const active = link.getAttribute('data-nav') === activeKey;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  function breadcrumb(items) {
    const parts = ['<li><a class="crumb-link crumb-home" href="#/">' + icon('home') + '<span>خانه</span></a></li>'];
    items.forEach(function (item, index) {
      const isLast = index === items.length - 1;
      parts.push('<li class="crumb-sep" aria-hidden="true">' + icon('chevron-left') + '</li>');
      if (isLast) {
        parts.push('<li><span class="crumb-current" aria-current="page">' + esc(item.label) + '</span></li>');
      } else {
        parts.push('<li><a class="crumb-link" href="' + esc(item.href) + '">' + esc(item.label) + '</a></li>');
      }
    });
    return '<nav class="breadcrumb" aria-label="مسیر صفحه"><ol>' + parts.join('') + '</ol></nav>';
  }

  /* =========================================================
     کارت بازی و کاور خودکار
     ========================================================= */

  const COVER_PALETTES = {
    cyan: ['#0b5f7a', '#1e3a8a', '#22d3ee'],
    amber: ['#78350f', '#7f1d1d', '#fbbf24'],
    violet: ['#4c1d95', '#312e81', '#c084fc'],
    pink: ['#831843', '#4c1d95', '#f472b6'],
    emerald: ['#064e3b', '#115e59', '#34d399'],
    blue: ['#172554', '#312e81', '#60a5fa'],
    orange: ['#7c2d12', '#831843', '#fb923c'],
    slate: ['#1e293b', '#312e81', '#94a3b8']
  };
  const PALETTE_KEYS = Object.keys(COVER_PALETTES);

  function coverPalette(game) {
    const info = U.typeInfo(game.type);
    if (COVER_PALETTES[info.tone]) return COVER_PALETTES[info.tone];
    return COVER_PALETTES[PALETTE_KEYS[hashString(info.label + '|' + game.id) % PALETTE_KEYS.length]];
  }

  function gameCoverHtml(game, delayIndex) {
    const info = U.typeInfo(game.type);
    const diff = DIFF[game.difficulty] || DIFF.medium;
    const pal = coverPalette(game);
    const idx = Number.isFinite(delayIndex) ? delayIndex : 0;
    const img = game.cover
      ? '<img class="game-cover-img" src="' + esc(game.cover) + '" alt="کاور بازی ' + esc(game.name) + '" loading="lazy" decoding="async" data-cover-img>'
      : '';
    return (
      '<div class="game-cover ' + (game.cover ? 'has-image ' : '') + '" style="--cv-a:' + pal[0] + ';--cv-b:' + pal[1] + ';--cv-c:' + pal[2] + ';">' +
        '<div class="game-cover-auto" aria-hidden="true">' +
          '<span class="gca-grid"></span>' +
          '<span class="gca-ring gca-ring--1"></span>' +
          '<span class="gca-ring gca-ring--2"></span>' +
          '<span class="gca-orb gca-orb--1"></span>' +
          '<span class="gca-orb gca-orb--2"></span>' +
          '<span class="gca-floor"></span>' +
          '<span class="gca-icon">' + icon(info.icon) + '</span>' +
          '<span class="gca-brand" dir="ltr">GAME ACADEMY</span>' +
          '<span class="gca-code" dir="ltr">LEARN · PLAY · DISCOVER</span>' +
          '<span class="gca-corner" aria-hidden="true"></span>' +
        '</div>' +
        img +
        '<div class="game-cover-shade"></div>' +
        '<div class="game-cover-top">' +
          '<span class="badge badge-type">' + icon(info.icon) + '<span>' + esc(game.type) + '</span></span>' +
          '<span class="badge badge-diff diff-' + game.difficulty + '">' + icon(diff.icon) + '<span>' + esc(diff.label) + '</span></span>' +
        '</div>' +
        '<span class="badge badge-pages">' + icon('book') + '<span>' + esc(U.pageLabel(game.pageStart, game.pageEnd)) + '</span></span>' +
        '<span class="game-index" aria-hidden="true">' + fa(String(idx + 1).padStart(2, '0')) + '</span>' +
      '</div>'
    );
  }

  /**
   * ctx: { lesson, module, showModule, showLesson }
   */
  function renderGameCard(game, ctx, index) {
    const idx = Number.isFinite(index) ? index : 0;
    const info = U.typeInfo(game.type);
    let contextHtml = '';
    if (ctx && ctx.showModule && ctx.module) {
      contextHtml =
        '<div class="game-context">' +
          (ctx.showLesson && ctx.lesson ? '<span class="gc-lesson">' + esc(ctx.lesson.shortTitle) + '</span><span class="gc-dot" aria-hidden="true"></span>' : '') +
          '<span class="gc-module">پودمان ' + fa(ctx.module.slot) + ': ' + esc(ctx.module.title) + '</span>' +
        '</div>';
    }

    return (
      '<article class="game-card spotlight-card" data-game-id="' + esc(game.id) + '" data-game-type="' + esc(game.type) + '" style="--i:' + Math.min(idx, 9) + ';--cv-a:' + coverPalette(game)[0] + ';--cv-b:' + coverPalette(game)[1] + ';--cv-c:' + coverPalette(game)[2] + ';">' +
        gameCoverHtml(game, idx) +
        '<div class="game-body">' +
          contextHtml +
          '<div class="game-title-row">' +
            '<h3 class="game-title">' + esc(game.name) + '</h3>' +
            '<span class="game-type-pill" title="نوع بازی">' + icon(info.icon) + '<span class="sr-only">نوع بازی: </span>' + esc(game.type) + '</span>' +
          '</div>' +
          '<p class="game-desc">' + esc(game.description) + '</p>' +
          '<div class="game-topic">' +
            '<span class="game-topic-label">' + icon('target') + ' مبحث</span>' +
            '<span class="game-topic-text">' + esc(game.topic) + '</span>' +
          '</div>' +
          '<div class="game-foot">' +
            '<a class="btn btn-play" href="' + esc(game.url) + '" target="_blank" rel="noopener noreferrer" aria-label="شروع بازی ' + esc(game.name) + ' در پنجره جدید">' +
              icon('play') + '<span>شروع بازی</span>' + icon('arrow-left', 'play-arrow') +
            '</a>' +
            '<span class="game-newtab">' + icon('external') + ' پنجره جدید</span>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  /* =========================================================
     کاوشگر بازی‌ها (جست‌وجو + فیلتر) — مشترک بین صفحات
     ========================================================= */

  function explorerEmptyFilteredHtml() {
    return (
      '<div class="empty-state empty-state--compact empty-state--filtered">' +
        '<div class="empty-orb empty-orb--search">' + icon('search') + '</div>' +
        '<h3>بازی‌ای با این مشخصات پیدا نشد</h3>' +
        '<p>عبارت جست‌وجو یا فیلترها را تغییر بده تا بازی‌های بیشتری ببینی.</p>' +
        '<button type="button" class="btn btn-ghost" data-explorer-reset>' + icon('refresh') + ' پاک کردن جست‌وجو و فیلترها</button>' +
      '</div>'
    );
  }

  function createExplorer(config) {
    const allContexts = config.games || [];
    const allGames = allContexts.map(function (item) { return item.game; });
    const moduleLookup = config.moduleLookup || {};
    const contextByGame = new Map();
    allContexts.forEach(function (item) { contextByGame.set(item.game, item); });

    if (allGames.length === 0) {
      return {
        html: '<div class="explorer explorer--empty" data-explorer-root>' + config.emptyHtml + '</div>',
        mount: function () {}
      };
    }

    const state = {
      query: '',
      difficulty: 'all',
      type: 'all'
    };

    const typeLabels = U.collectTypes(allGames);

    const diffButtons = ['<button type="button" class="chip-filter is-active" data-difficulty="all" aria-pressed="true">همه سطوح</button>'];
    C.DIFFICULTY_ORDER.forEach(function (key) {
      diffButtons.push(
        '<button type="button" class="chip-filter" data-difficulty="' + key + '" aria-pressed="false">' +
          '<span class="chip-dot chip-dot--' + key + '"></span>' + esc(DIFF[key].label) +
        '</button>'
      );
    });

    const typeOptions = ['<option value="all">همه انواع</option>'].concat(typeLabels.map(function (label) {
      return '<option value="' + esc(label) + '">' + esc(label) + '</option>';
    })).join('');

    const html =
      '<div class="explorer" data-explorer-root>' +
        '<div class="explorer-toolbar glass-panel">' +
          '<div class="explorer-search-row">' +
            '<label class="search-box">' +
              '<span class="search-icon" aria-hidden="true">' + icon('search') + '</span>' +
              '<span class="sr-only">جست‌وجو در بازی‌ها</span>' +
              '<input type="search" class="search-input" data-explorer-search autocomplete="off" spellcheck="false" placeholder="جست‌وجوی نام بازی یا شماره صفحه (مثلاً ۲۴ یا ۲۴–۳۱)" aria-label="جست‌وجوی نام بازی یا شماره صفحه کتاب">' +
              '<button type="button" class="search-clear" data-search-clear aria-label="پاک کردن جست‌وجو" hidden>' + icon('x') + '</button>' +
            '</label>' +
            '<div class="explorer-tools">' +
              '<label class="select-field">' +
                '<span class="select-label">' + icon('filter') + ' نوع بازی</span>' +
                '<span class="select-control">' +
                  '<select data-filter-type aria-label="فیلتر بر اساس نوع بازی">' + typeOptions + '</select>' +
                  icon('chevron-down', 'select-caret') +
                '</span>' +
              '</label>' +
            '</div>' +
          '</div>' +
          '<div class="explorer-filter-row">' +
            '<div class="difficulty-chips" role="group" aria-label="فیلتر بر اساس سطح دشواری">' +
              '<span class="filter-caption">' + icon('sliders') + ' سطح دشواری</span>' +
              diffButtons.join('') +
            '</div>' +
            '<button type="button" class="btn btn-reset-filters" data-explorer-reset hidden>' + icon('refresh') + ' حذف فیلترها</button>' +
          '</div>' +
        '</div>' +
        '<div class="explorer-summary" data-explorer-summary aria-live="polite"></div>' +
        '<div class="games-grid" data-explorer-grid></div>' +
      '</div>';

    function mount(root) {
      const explorerEl = qs('[data-explorer-root]', root);
      if (!explorerEl) return;

      const searchInput = qs('[data-explorer-search]', explorerEl);
      const clearInputBtn = qs('[data-search-clear]', explorerEl);
      const typeSelect = qs('[data-filter-type]', explorerEl);
      const difficultyChips = qsa('[data-difficulty]', explorerEl);
      const resetBtns = qsa('[data-explorer-reset]', explorerEl);
      const summaryEl = qs('[data-explorer-summary]', explorerEl);
      const gridEl = qs('[data-explorer-grid]', explorerEl);

      function hasActiveFilters() {
        return Boolean(state.query.trim()) || state.difficulty !== 'all' || state.type !== 'all';
      }

      function update() {
        const filtered = U.filterGames(allGames, {
          query: state.query,
          difficulty: state.difficulty,
          type: state.type
        }, { modules: moduleLookup });

        difficultyChips.forEach(function (chip) {
          const active = chip.getAttribute('data-difficulty') === state.difficulty;
          chip.classList.toggle('is-active', active);
          chip.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        typeSelect.value = state.type;
        clearInputBtn.hidden = !state.query;
        resetBtns.forEach(function (btn) {
          if (btn.hasAttribute('data-explorer-reset')) btn.hidden = !hasActiveFilters();
        });

        if (filtered.length === 0) {
          gridEl.innerHTML = explorerEmptyFilteredHtml();
        } else {
          gridEl.innerHTML = filtered.map(function (game, index) {
            const item = contextByGame.get(game) || { game: game, lesson: null, module: null };
            return renderGameCard(item.game, {
              lesson: item.lesson,
              module: item.module,
              showModule: config.showModule === true,
              showLesson: config.showLesson === true
            }, index);
          }).join('');
        }

        if (filtered.length === allGames.length && !hasActiveFilters()) {
          summaryEl.innerHTML =
            '<div class="results-count"><span class="count-indicator"></span><b>' + fa(allGames.length) + '</b> بازی برای کاوش</div>' +
            '<div class="results-note">' + icon('info') + ' برای شروع، روی «شروع بازی» کلیک کن</div>';
        } else if (filtered.length === 0) {
          summaryEl.innerHTML =
            '<div class="results-count"><span class="count-indicator count-indicator--muted"></span><b>۰</b> بازی از ' + fa(allGames.length) + ' بازی</div>' +
            '<div class="results-note">' + icon('info') + ' نتیجه‌ای برای این جست‌وجو نیست</div>';
        } else {
          summaryEl.innerHTML =
            '<div class="results-count"><span class="count-indicator"></span><b>' + fa(filtered.length) + '</b> بازی از ' + fa(allGames.length) + ' بازی</div>' +
            '<div class="results-note">' + icon('check') + ' فیلترها اعمال شد</div>';
        }
      }

      function resetAll() {
        state.query = '';
        state.difficulty = 'all';
        state.type = 'all';
        searchInput.value = '';
        typeSelect.value = 'all';
        update();
        searchInput.focus({ preventScroll: true });
      }

      searchInput.addEventListener('input', function () {
        state.query = searchInput.value;
        update();
      });
      searchInput.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && searchInput.value) {
          event.preventDefault();
          state.query = '';
          searchInput.value = '';
          update();
        }
      });
      clearInputBtn.addEventListener('click', function () {
        state.query = '';
        searchInput.value = '';
        update();
        searchInput.focus({ preventScroll: true });
      });
      typeSelect.addEventListener('change', function () {
        state.type = typeSelect.value;
        update();
      });
      difficultyChips.forEach(function (chip) {
        chip.addEventListener('click', function () {
          state.difficulty = chip.getAttribute('data-difficulty') || 'all';
          update();
        });
      });
      explorerEl.addEventListener('click', function (event) {
        const reset = event.target.closest ? event.target.closest('[data-explorer-reset]') : null;
        if (reset) resetAll();
      });

      update();
    }

    return { html: html, mount: mount };
  }

  /* =========================================================
     صفحات عمومی
     ========================================================= */

  function notFoundView(message, options) {
    const opts = options || {};
    const title = opts.title || 'این صفحه در کتابخانه پیدا نشد';
    const text = message || 'ممکن است آدرس تغییر کرده باشد یا هنوز چنین محتوایی ثبت نشده باشد.';
    return {
      html:
        '<section class="container notfound-view">' +
          '<div class="notfound-panel glass-panel">' +
            '<div class="notfound-code" dir="ltr">۴۰۴</div>' +
            '<div class="notfound-orb" aria-hidden="true">' + icon(opts.icon || 'compass') + '</div>' +
            '<h1>' + esc(title) + '</h1>' +
            '<p>' + esc(text) + '</p>' +
            '<div class="notfound-actions">' +
              '<a class="btn btn-primary" href="#/">' + icon('home') + ' بازگشت به صفحه اصلی</a>' +
              (opts.backHref ? '<a class="btn btn-ghost" href="' + esc(opts.backHref) + '">' + icon('arrow-right') + ' ' + esc(opts.backLabel || 'بازگشت به مرحله قبل') + '</a>' : '') +
            '</div>' +
          '</div>' +
        '</section>'
    };
  }

  function renderLessonCard(lesson, index) {
    const activeCount = store.flattenGames(store.get(), { lessonId: lesson.id }).length;
    const filled = lesson.modules.filter(function (mod) { return !mod.empty; }).length;
    const num = 'درس ' + fa(index + 1);
    return (
      '<a class="lesson-card spotlight-card tilt theme-' + lesson.theme + '" href="' + lessonHref(lesson.id) + '" style="--i:' + index + ';" aria-label="ورود به درس ' + esc(lesson.title) + '">' +
        '<span class="lc-spot" aria-hidden="true"></span>' +
        '<div class="lc-top">' +
          '<span class="lc-index">' + icon('cap') + ' ' + num + '</span>' +
          '<span class="lc-pill">' + icon('layers') + ' ۵ پودمان</span>' +
        '</div>' +
        '<div class="lc-art">' +
          '<span class="lc-art-glow" aria-hidden="true"></span>' +
          '<img src="' + esc(lesson.image) + '" alt="تصویر سه‌بعدی درس ' + esc(lesson.title) + '" draggable="false" loading="lazy">' +
          '<div class="lc-art-fade" aria-hidden="true"></div>' +
          '<div class="lc-stat">' +
            '<span class="lc-stat-icon">' + icon('gamepad') + '</span>' +
            '<span class="lc-stat-text"><b>' + fa(activeCount) + '</b><small>بازی فعال</small></span>' +
          '</div>' +
        '</div>' +
        '<div class="lc-body">' +
          '<div class="lc-kicker">' + icon(lesson.icon) + ' ' + esc(lesson.tagline) + '</div>' +
          '<h3>' + esc(lesson.title) + '</h3>' +
          '<p>' + esc(lesson.description) + '</p>' +
          '<div class="lc-foot">' +
            '<span class="lc-meta">' + icon('grid') + ' ' + fa(filled) + ' پودمان فعال</span>' +
            '<span class="lc-btn"><span>ورود به درس</span>' + icon('arrow-left') + '</span>' +
          '</div>' +
        '</div>' +
      '</a>'
    );
  }

  function buildHomeView() {
    const data = store.get();
    const activeContexts = store.flattenGames(data);

    const template = document.getElementById('tpl-hero-art');
    const heroArt = template ? template.innerHTML : '';

    const lessonCards = data.lessons.map(function (lesson, index) {
      return renderLessonCard(lesson, index);
    }).join('');

    const latest = activeContexts.slice().sort(function (a, b) {
      return new Date(b.game.createdAt || 0).getTime() - new Date(a.game.createdAt || 0).getTime();
    }).slice(0, 3);

    const latestSection = latest.length > 0
      ? '<section class="section latest-section">' +
          '<div class="container">' +
            '<div class="section-heading">' +
              '<div class="sh-copy"><span class="section-kicker"><i></i> تازه‌ترین‌ها</span><h2>تازه‌ترین بازی‌های منتشرشده</h2></div>' +
              '<p class="section-desc">تازه‌ترین تجربه‌های یادگیری که به کتابخانه اضافه شده‌اند؛ برای دیدن همه بازی‌ها وارد درس مربوط شو.</p>' +
            '</div>' +
            '<div class="games-grid">' +
              latest.map(function (item, index) {
                return renderGameCard(item.game, { lesson: item.lesson, module: item.module, showModule: true, showLesson: true }, index);
              }).join('') +
            '</div>' +
          '</div>' +
        '</section>'
      : '';

    const steps = [
      { n: '۰۱', icon: 'book', title: 'درس را انتخاب کن', text: 'از دو درس تخصصی هنرستان، درس مورد نظرت را برگزین.' },
      { n: '۰۲', icon: 'grid', title: 'پودمان را پیدا کن', text: 'پنج پودمان هر درس را ببین و پودمان مناسب را باز کن.' },
      { n: '۰۳', icon: 'gamepad', title: 'بازی را شروع کن', text: 'با جست‌وجوی نام یا شماره صفحه، بازی مناسب را پیدا کن و شروع کن.' }
    ];

    const html =
      '<section class="home-hero">' +
        '<div class="container home-hero-grid">' +
          '<div class="hero-copy">' +
            '<div class="hero-eyebrow">' +
              '<span class="eyebrow-dot" aria-hidden="true"></span>' +
              '<span>پورتال بازی‌های آموزشی هنرستان</span>' +
            '</div>' +
            '<h1 class="hero-title">با <span class="title-grad">بازی</span> یاد بگیر،<br><span class="title-outline">با تجربه</span> کشف کن.</h1>' +
            '<div class="hero-en" dir="ltr"><span>LEARN</span><i>•</i><span>PLAY</span><i>•</i><span>DISCOVER</span></div>' +
            '<p class="hero-lead">درس و پودمان را انتخاب کن و بازیِ متناسب با صفحه کتاب را شروع کن.</p>' +
            '<div class="hero-cta">' +
              '<button type="button" class="btn btn-primary btn-lg" data-scroll-to="lessons"><span>مشاهده درس‌ها</span>' + icon('arrow-left') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="hero-visual">' +
            '<div class="hero-visual-art">' + heroArt + '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section home-lessons" id="lessons">' +
        '<div class="container">' +
          '<div class="section-heading">' +
            '<div class="sh-copy"><span class="section-kicker"><i></i> مسیرهای یادگیری</span><h2>از کدام درس شروع می‌کنی؟</h2></div>' +
            '<p class="section-desc">دو درس تخصصی، هر کدام با پنج پودمان مستقل. روی کارت درس کلیک کن تا پودمان‌ها و بازی‌های آن را ببینی.</p>' +
          '</div>' +
          '<div class="lesson-grid">' + lessonCards + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section how-section">' +
        '<div class="container">' +
          '<div class="how-panel">' +
            '<div class="how-head">' +
              '<span class="section-kicker"><i></i> مسیر یادگیری</span>' +
              '<h2>در سه گام، وارد بازی شو</h2>' +
              '<p>مسیر دسترسی روشن است: صفحه اصلی ← درس ← پودمان ← بازی</p>' +
            '</div>' +
            '<ol class="steps-grid">' +
              steps.map(function (step, index) {
                return (
                  '<li class="step-card" style="--i:' + index + ';">' +
                    '<span class="step-num" dir="ltr">' + step.n + '</span>' +
                    '<span class="step-icon">' + icon(step.icon) + '</span>' +
                    '<h3>' + step.title + '</h3>' +
                    '<p>' + step.text + '</p>' +
                  '</li>'
                );
              }).join('') +
            '</ol>' +
          '</div>' +
        '</div>' +
      '</section>' +
      latestSection;

    return { html: html };
  }

  function moduleCardHtml(mod, lesson, index) {
    const empty = mod.empty === true;
    if (empty) {
      return (
        '<article class="module-card module-card--empty" style="--i:' + index + ';" aria-label="جایگاه خالی پودمان ' + fa(mod.slot) + '">' +
          '<div class="module-card-head">' +
            '<span class="module-num">پودمان ' + fa(mod.slot) + '</span>' +
            '<span class="module-games is-zero">' + icon('clock') + ' در انتظار</span>' +
          '</div>' +
          '<div class="module-empty-visual" aria-hidden="true">' +
            '<span class="module-empty-ring"></span>' +
            '<span class="module-empty-plus">' + icon('plus') + '</span>' +
          '</div>' +
          '<div class="module-card-body">' +
            '<h3>جایگاه پودمان ' + fa(mod.slot) + '</h3>' +
            '<p>این جایگاه هنوز تکمیل نشده است.</p>' +
          '</div>' +
          '<div class="module-card-foot">' +
            '<span class="module-cta module-cta--muted">' + icon('clock') + ' <span>در انتظار افزودن</span></span>' +
          '</div>' +
        '</article>'
      );
    }

    const orb = store.orbGradient(lesson, mod.slot);
    const counts = store.moduleCounts(mod);
    const activeCount = counts.active;
    return (
      '<a class="module-card spotlight-card tilt theme-' + lesson.theme + '" href="' + moduleHref(lesson.id, mod.slot) + '" style="--i:' + index + ';--orb-a:' + orb.a + ';--orb-b:' + orb.b + ';" aria-label="ورود به پودمان ' + fa(mod.slot) + ': ' + esc(mod.title) + '">' +
        '<span class="module-spot" aria-hidden="true"></span>' +
        '<div class="module-card-head">' +
          '<span class="module-num">پودمان ' + fa(mod.slot) + '</span>' +
          '<span class="module-games' + (activeCount === 0 ? ' is-zero' : '') + '">' + icon('gamepad') + ' ' + (activeCount > 0 ? fa(activeCount) + ' بازی' : 'بدون بازی') + '</span>' +
        '</div>' +
        '<div class="module-visual" aria-hidden="true">' +
          '<span class="mv-grid"></span>' +
          '<span class="mv-ring mv-ring--1"></span>' +
          '<span class="mv-ring mv-ring--2"></span>' +
          '<span class="mv-glow"></span>' +
          '<span class="mv-cube mv-cube--1"></span>' +
          '<span class="mv-cube mv-cube--2"></span>' +
          '<span class="mv-dot mv-dot--1"></span>' +
          '<span class="mv-dot mv-dot--2"></span>' +
          '<span class="module-orb">' +
            '<span class="orb-shine"></span>' +
            '<span class="orb-edge"></span>' +
            icon(mod.icon) +
          '</span>' +
        '</div>' +
        '<div class="module-card-body">' +
          '<h3>' + esc(mod.title) + '</h3>' +
          '<p>' + esc(mod.description) + '</p>' +
        '</div>' +
        '<div class="module-card-foot">' +
          '<span class="module-cta"><span>ورود به بازی‌های پودمان</span>' + icon('arrow-left') + '</span>' +
        '</div>' +
      '</a>'
    );
  }

  function moduleLookupForLesson(lesson) {
    const lookup = {};
    lesson.modules.forEach(function (mod) {
      if (!mod.empty) lookup[mod.id] = mod.title;
    });
    return lookup;
  }

  function lessonEmptyHtml(lesson) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-orb">' + icon('gamepad') + '</div>' +
        '<span class="empty-kicker">کتابخانه در انتظار اولین بازی</span>' +
        '<h3>هنوز بازی فعالی برای این درس منتشر نشده است</h3>' +
        '<p>به‌محض ثبت و فعال‌سازی اولین بازی، در همین بخش نمایش داده می‌شود و دانش‌آموزان می‌توانند آن را از روی نام یا شماره صفحه کتاب پیدا کنند.</p>' +
        '<div class="empty-actions">' +
          '<button type="button" class="btn btn-primary" data-scroll-to="modules">' + icon('layers') + ' مرور پودمان‌ها</button>' +
        '</div>' +
        '<div class="empty-hint">' + icon('info') + ' بازی‌های این درس به‌زودی به کتابخانه اضافه می‌شوند.</div>' +
      '</div>'
    );
  }

  function moduleEmptyHtml(lesson, mod) {
    return (
      '<div class="empty-state">' +
        '<div class="empty-orb empty-orb--module">' + icon(mod.icon) + '</div>' +
        '<span class="empty-kicker">پودمان ' + fa(mod.slot) + ' • ' + esc(lesson.shortTitle) + '</span>' +
        '<h3>هنوز بازی‌ای برای این پودمان ثبت نشده است</h3>' +
        '<p>بازی‌های این پودمان هنوز منتشر نشده‌اند. پس از آماده‌سازی، در همین صفحه نمایش داده می‌شوند.</p>' +
        '<div class="empty-actions">' +
          '<a class="btn btn-primary" href="' + lessonHref(lesson.id) + '">' + icon('arrow-right') + ' بازگشت به پودمان‌های درس</a>' +
        '</div>' +
      '</div>'
    );
  }

  function buildLessonView(route) {
    const data = store.get();
    const lesson = store.getLesson(data, route.lessonId);
    if (!lesson) {
      return notFoundView('درسی با این شناسه پیدا نشد. ممکن است آدرس اشتباه باشد.', {
        title: 'درس مورد نظر پیدا نشد',
        icon: 'book',
        backHref: '#/',
        backLabel: 'بازگشت به صفحه اصلی'
      });
    }

    const contexts = store.flattenGames(data, { lessonId: lesson.id });
    const activeCount = contexts.length;
    const filled = lesson.modules.filter(function (mod) { return !mod.empty; }).length;
    const modulesHtml = lesson.modules.map(function (mod, index) {
      return moduleCardHtml(mod, lesson, index);
    }).join('');

    const explorer = createExplorer({
      games: contexts,
      moduleLookup: moduleLookupForLesson(lesson),
      showModule: true,
      showLesson: false,
      emptyHtml: lessonEmptyHtml(lesson)
    });

    const html =
      '<section class="page-hero theme-' + lesson.theme + '">' +
        '<div class="container">' +
          breadcrumb([{ label: lesson.title }]) +
          '<div class="hero-panel lesson-hero-panel">' +
            '<div class="lesson-hero-copy">' +
              '<div class="hero-topline">' +
                '<a class="back-link" href="#/">' + icon('arrow-right') + ' بازگشت به صفحه اصلی</a>' +
                '<span class="topline-sep" aria-hidden="true"></span>' +
                '<span class="hero-eyebrow">' + icon(lesson.icon) + ' ' + esc(lesson.tagline) + '</span>' +
              '</div>' +
              '<h1>' + esc(lesson.title) + '</h1>' +
              '<p class="lesson-hero-desc">' + esc(lesson.description) + '</p>' +
              '<div class="hero-meta">' +
                '<span class="meta-pill">' + icon('layers') + ' <b>۵</b> پودمان</span>' +
                '<span class="meta-pill">' + icon('gamepad') + ' <b>' + fa(activeCount) + '</b> بازی فعال</span>' +
                '<span class="meta-pill">' + icon('check') + ' <b>' + fa(filled) + '</b> پودمان فعال</span>' +
              '</div>' +
              '<div class="hero-cta hero-cta--compact">' +
                '<button type="button" class="btn btn-primary" data-scroll-to="modules"><span>مرور پودمان‌ها</span>' + icon('arrow-left') + '</button>' +
                '<button type="button" class="btn btn-ghost" data-scroll-to="games">' + icon('search') + '<span>کتابخانه بازی‌ها</span></button>' +
              '</div>' +
            '</div>' +
            '<div class="lesson-hero-art" aria-hidden="true">' +
              '<span class="lha-glow"></span>' +
              '<span class="lha-ring lha-ring--1"></span>' +
              '<span class="lha-ring lha-ring--2"></span>' +
              '<img src="' + esc(lesson.image) + '" alt="">' +
              '<span class="lha-chip lha-chip--top">' + icon('layers') + ' ۵ پودمان</span>' +
              '<span class="lha-chip lha-chip--bottom">' + icon('gamepad') + ' ' + fa(activeCount) + ' بازی فعال</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section" id="modules">' +
        '<div class="container">' +
          '<div class="section-heading">' +
            '<div class="sh-copy"><span class="section-kicker"><i></i> ساختار درس</span><h2>پنج پودمان درس</h2></div>' +
            '<p class="section-desc">هر پودمان یک ایستگاه یادگیری مستقل است. کارت پودمان را باز کن تا بازی‌های آن را بر اساس نام یا صفحه کتاب پیدا کنی.</p>' +
          '</div>' +
          '<div class="modules-grid">' + modulesHtml + '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section section--library" id="games">' +
        '<div class="container">' +
          '<div class="section-heading">' +
            '<div class="sh-copy"><span class="section-kicker"><i></i> جست‌وجو و فیلتر</span><h2>کتابخانه بازی‌های درس</h2></div>' +
            '<p class="section-desc">در میان بازی‌های فعال این درس جست‌وجو کن: نام بازی، شماره صفحه کتاب، سطح دشواری یا نوع بازی.</p>' +
          '</div>' +
          explorer.html +
        '</div>' +
      '</section>';

    return {
      html: html,
      mount: function (root) { explorer.mount(root); }
    };
  }

  function buildModuleView(route) {
    const data = store.get();
    const lesson = store.getLesson(data, route.lessonId);
    if (!lesson) {
      return notFoundView('درسی با این شناسه پیدا نشد.', {
        title: 'درس مورد نظر پیدا نشد', icon: 'book', backHref: '#/', backLabel: 'بازگشت به صفحه اصلی'
      });
    }
    const mod = store.getModule(data, lesson.id, route.slot);
    if (!mod) {
      return notFoundView('چنین پودمانی در این درس وجود ندارد.', {
        title: 'پودمان مورد نظر پیدا نشد', icon: 'layers', backHref: lessonHref(lesson.id), backLabel: 'بازگشت به درس'
      });
    }
    if (mod.empty) {
      return notFoundView('این جایگاه پودمان هنوز تکمیل نشده است.', {
        title: 'این پودمان هنوز محتوایی ندارد', icon: 'layers', backHref: lessonHref(lesson.id), backLabel: 'بازگشت به پودمان‌های درس'
      });
    }

    const contexts = store.flattenGames(data, { moduleId: mod.id });
    const activeCount = contexts.length;
    const orb = store.orbGradient(lesson, mod.slot);

    const pills = lesson.modules.map(function (m) {
      const isCurrent = m.id === mod.id;
      const label = 'پودمان ' + fa(m.slot);
      if (m.empty) {
        return '<span class="mod-pill is-disabled" aria-disabled="true" title="این پودمان هنوز تکمیل نشده است">' + fa(m.slot) + '</span>';
      }
      return '<a class="mod-pill' + (isCurrent ? ' is-active' : '') + '" href="' + moduleHref(lesson.id, m.slot) + '"' + (isCurrent ? ' aria-current="page"' : '') + ' title="' + esc(label + ': ' + m.title) + '">' + icon(m.icon) + '<span>' + fa(m.slot) + '</span></a>';
    }).join('');

    const moduleLookup = {};
    moduleLookup[mod.id] = mod.title;

    const explorer = createExplorer({
      games: contexts,
      moduleLookup: moduleLookup,
      showModule: false,
      emptyHtml: moduleEmptyHtml(lesson, mod)
    });

    const info = U.typeInfo;
    const activeTypes = U.collectTypes(mod.games.filter(function (g) { return g.status === 'active'; }).map(function (g) { return g; }));

    const html =
      '<section class="page-hero theme-' + lesson.theme + '">' +
        '<div class="container">' +
          breadcrumb([
            { label: lesson.title, href: lessonHref(lesson.id) },
            { label: 'پودمان ' + fa(mod.slot) + ': ' + mod.title }
          ]) +
          '<div class="hero-panel module-hero-panel" style="--orb-a:' + orb.a + ';--orb-b:' + orb.b + ';">' +
            '<div class="module-hero-copy">' +
              '<div class="hero-topline">' +
                '<a class="back-link" href="' + lessonHref(lesson.id) + '">' + icon('arrow-right') + ' بازگشت به درس</a>' +
                '<span class="topline-sep" aria-hidden="true"></span>' +
                '<span class="hero-eyebrow">' + icon(lesson.icon) + ' ' + esc(lesson.title) + '</span>' +
              '</div>' +
              '<div class="module-heading-row">' +
                '<span class="module-num module-num--lg">پودمان ' + fa(mod.slot) + '</span>' +
                '<h1>' + esc(mod.title) + '</h1>' +
              '</div>' +
              '<p class="lesson-hero-desc">' + esc(mod.description) + '</p>' +
              '<div class="hero-meta">' +
                '<span class="meta-pill meta-pill--accent">' + icon('gamepad') + ' <b>' + fa(activeCount) + '</b> بازی فعال</span>' +
                '<span class="meta-pill">' + icon('layers') + ' از ۵ پودمان درس</span>' +
              '</div>' +
              '<nav class="module-pills" aria-label="جابه‌جایی بین پودمان‌های درس">' +
                '<span class="pills-label">پودمان‌ها</span>' + pills +
              '</nav>' +
            '</div>' +
            '<div class="module-hero-art" aria-hidden="true">' +
              '<span class="mha-grid"></span>' +
              '<span class="mha-ring mha-ring--1"></span>' +
              '<span class="mha-ring mha-ring--2"></span>' +
              '<span class="mha-glow"></span>' +
              '<span class="mha-orb">' +
                '<span class="mha-orb-shine"></span>' +
                '<span class="mha-orb-edge"></span>' +
                icon(mod.icon) +
              '</span>' +
              '<span class="mha-float mha-float--1">' + icon('gamepad') + '</span>' +
              '<span class="mha-float mha-float--2">' + icon('sparkles') + '</span>' +
              '<span class="mha-cube mha-cube--1"></span>' +
              '<span class="mha-cube mha-cube--2"></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="section section--library" id="module-games">' +
        '<div class="container">' +
          '<div class="section-heading">' +
            '<div class="sh-copy"><span class="section-kicker"><i></i> بازی‌های پودمان</span><h2>بازی مناسب را پیدا کن</h2></div>' +
            '<p class="section-desc">بر اساس نام بازی یا شماره صفحه کتاب جست‌وجو کن و با فیلترهای سطح دشواری و نوع بازی، نتیجه را دقیق‌تر کن. دکمه «شروع بازی» تو را به آدرس واقعی بازی می‌برد.</p>' +
          '</div>' +
          explorer.html +
        '</div>' +
      '</section>';

    // متغیرهای کمکی برای توسعه‌های بعدی (نوع بازی‌های فعال در دسترس است)
    void info;
    void activeTypes;

    return {
      html: html,
      mount: function (root) { explorer.mount(root); }
    };
  }

  /* =========================================================
     پیام‌ها (Toast)
     ========================================================= */

  const TOAST_META = {
    success: { title: 'عملیات موفق', icon: 'check' },
    error: { title: 'خطا', icon: 'alert' },
    warning: { title: 'توجه', icon: 'alert' },
    info: { title: 'اطلاع', icon: 'info' }
  };

  function toast(message, type, title) {
    if (type && typeof type === 'object') {
      title = type.title;
      type = type.type;
    }
    const safeType = TOAST_META[type] ? type : 'success';
    const meta = TOAST_META[safeType];
    const region = els.toastRegion || document.getElementById('toastRegion');
    if (!region) return;

    while (region.children.length >= 4) {
      region.removeChild(region.firstElementChild);
    }

    const duration = safeType === 'error' ? 6500 : 4600;
    const heading = title === '' ? '' : (title || meta.title);
    const el = document.createElement('div');
    el.className = 'toast toast--' + safeType;
    el.setAttribute('role', safeType === 'error' ? 'alert' : 'status');
    el.style.setProperty('--toast-duration', duration + 'ms');
    el.innerHTML =
      '<span class="toast-icon">' + icon(meta.icon) + '</span>' +
      '<div class="toast-copy">' +
        (heading ? '<strong class="toast-title">' + esc(heading) + '</strong>' : '') +
        '<span class="toast-message">' + esc(message) + '</span>' +
      '</div>' +
      '<button type="button" class="toast-close" aria-label="بستن پیام">' + icon('x') + '</button>' +
      '<span class="toast-timer" aria-hidden="true"></span>';

    region.appendChild(el);
    let removed = false;
    let timer = null;

    function remove() {
      if (removed) return;
      removed = true;
      if (timer) clearTimeout(timer);
      el.classList.remove('is-in');
      el.classList.add('is-out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }

    timer = setTimeout(remove, duration);
    el.querySelector('.toast-close').addEventListener('click', remove);
    el.addEventListener('mouseenter', function () {
      if (timer) clearTimeout(timer);
      el.classList.add('is-paused');
    });
    el.addEventListener('mouseleave', function () {
      el.classList.remove('is-paused');
      if (!removed) timer = setTimeout(remove, 1800);
    });

    requestAnimationFrame(function () { el.classList.add('is-in'); });
  }

  /* =========================================================
     مودال (Dialog)
     ========================================================= */

  function openModal(options) {
    const dialog = els.modal;
    if (!dialog) return;
    if (dialog.open) {
      modalContext.onClose = null;
      dialog.close('replaced');
    }
    lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const size = options.size || 'md';
    const tone = options.iconTone || 'accent';
    const title = esc(options.title || '');
    const kicker = options.kicker ? '<span class="modal-kicker">' + esc(options.kicker) + '</span>' : '';
    dialog.className = 'modal modal--' + size;
    dialog.innerHTML =
      '<div class="modal-card">' +
        '<header class="modal-header">' +
          '<div class="modal-heading">' +
            '<span class="modal-icon modal-icon--' + tone + '">' + icon(options.icon || 'sparkles') + '</span>' +
            '<div class="modal-heading-text">' + kicker + '<h2 id="modalTitle">' + title + '</h2></div>' +
          '</div>' +
          '<button type="button" class="icon-btn modal-close" data-modal-close="" aria-label="بستن پنجره">' + icon('x') + '</button>' +
        '</header>' +
        '<div class="modal-content">' + (options.body || '') + '</div>' +
      '</div>';
    modalContext.onClose = typeof options.onClose === 'function' ? options.onClose : null;
    dialog.showModal();
    document.body.classList.add('modal-open');

    const autoFocusEl = dialog.querySelector('[data-autofocus]');
    if (autoFocusEl && typeof autoFocusEl.focus === 'function') {
      // focus پس از نمایش مودال تا اسکرول صفحه حفظ شود
      requestAnimationFrame(function () {
        if (!dialog.open) return;
        autoFocusEl.focus({ preventScroll: true });
        if (autoFocusEl.dataset && autoFocusEl.dataset.select === 'true' && typeof autoFocusEl.select === 'function') {
          autoFocusEl.select();
        }
      });
    }
  }

  function closeModal(result) {
    const dialog = els.modal;
    if (!dialog || !dialog.open) return;
    dialog.close(result == null ? '' : String(result));
  }

  function confirmDialog(options) {
    const opts = options || {};
    return new Promise(function (resolve) {
      const danger = opts.tone !== 'primary';
      const body =
        '<form class="confirm-form" data-confirm-form novalidate>' +
          '<p class="confirm-message">' + (opts.messageHtml || esc(opts.message || 'آیا از انجام این عملیات مطمئن هستی؟')) + '</p>' +
          (opts.detail ? '<div class="confirm-note">' + icon('info') + '<span>' + esc(opts.detail) + '</span></div>' : '') +
          '<div class="modal-actions">' +
            '<button type="button" class="btn btn-ghost" data-modal-close="cancel" data-autofocus>' + esc(opts.cancelLabel || 'انصراف') + '</button>' +
            '<button type="submit" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" data-confirm-submit>' +
              icon(opts.icon || (danger ? 'trash' : 'check')) + '<span>' + esc(opts.confirmLabel || 'تایید') + '</span>' +
            '</button>' +
          '</div>' +
        '</form>';
      openModal({
        title: opts.title || 'تایید عملیات',
        kicker: opts.kicker || 'نیاز به تایید',
        icon: opts.icon || (danger ? 'alert' : 'info'),
        iconTone: danger ? 'danger' : 'accent',
        size: 'sm',
        body: body,
        onClose: function (result) {
          resolve(result === 'confirm');
        }
      });
      const form = els.modal.querySelector('[data-confirm-form]');
      if (form) {
        form.addEventListener('submit', function (event) {
          event.preventDefault();
          closeModal('confirm');
        });
      }
    });
  }

  /* =========================================================
     تعامل‌های سراسری
     ========================================================= */

  function setMobileMenu(open) {
    if (!els.header || !els.menuToggle || !els.mobileNav) return;
    els.header.classList.toggle('nav-open', open);
    els.menuToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    els.menuToggle.setAttribute('aria-label', open ? 'بستن منو' : 'باز کردن منو');
    els.mobileNav.toggleAttribute('inert', !open);
    els.mobileNav.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (els.navBackdrop) els.navBackdrop.hidden = !open;
    document.body.classList.toggle('nav-open', open);
  }

  function closeMobileMenu() {
    if (els.header && els.header.classList.contains('nav-open')) setMobileMenu(false);
  }

  function updateScrollUi() {
    const y = window.scrollY || window.pageYOffset || 0;
    if (els.header) els.header.classList.toggle('is-scrolled', y > 16);
    if (els.backToTop) els.backToTop.classList.toggle('is-visible', y > 620);
  }

  function startRouteProgress() {
    if (!els.progress) return;
    clearTimeout(progressTimer);
    els.progress.classList.remove('is-active');
    // اجبار مرورگر به شروع مجدد انیمیشن
    void els.progress.offsetWidth;
    els.progress.classList.add('is-active');
    progressTimer = setTimeout(function () {
      els.progress.classList.remove('is-active');
    }, 700);
  }

  /* =========================================================
     قفل ورود مدیر
     ========================================================= */

  function adminFallbackHash(value) {
    const text = String(value || '');
    let h1 = 0xdeadbeef >>> 0;
    let h2 = 0x41c6ce57 >>> 0;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  async function sha256Hex(value) {
    if (!window.crypto || !window.crypto.subtle || typeof window.TextEncoder !== 'function') return null;
    try {
      const buffer = await window.crypto.subtle.digest('SHA-256', new window.TextEncoder().encode(String(value || '')));
      return Array.from(new Uint8Array(buffer)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    } catch (err) {
      return null;
    }
  }

  function isAdminUnlocked() {
    if (adminUnlockedMemory) return true;
    try { return window.sessionStorage.getItem(ADMIN_UNLOCK_KEY) === '1'; } catch (err) { return false; }
  }

  function setAdminUnlocked() {
    adminUnlockedMemory = true;
    try { window.sessionStorage.setItem(ADMIN_UNLOCK_KEY, '1'); } catch (err) { /* در نبود sessionStorage، حافظه داخلی کافی است */ }
  }

  async function checkAdminPassword(value) {
    const sha = await sha256Hex(value);
    if (sha) return sha === ADMIN_PASSWORD_SHA256;
    return adminFallbackHash(value) === ADMIN_PASSWORD_CYRB53;
  }

  function adminLockView() {
    const html =
      '<section class="admin-lock-page">' +
        '<div class="container">' +
          '<div class="glass-panel admin-lock-panel">' +
            '<span class="admin-lock-icon" aria-hidden="true">' + icon('lock') + '</span>' +
            '<span class="admin-kicker">ورود مدیر</span>' +
            '<h1>پنل مدیریت محتوا</h1>' +
            '<p>برای ورود به پنل مدیریت، رمز عبور را وارد کن.</p>' +
            '<form class="admin-lock-form" data-admin-lock-form novalidate>' +
              '<label class="field">' +
                '<span class="field-label">رمز عبور <em>*</em></span>' +
                '<input class="input" type="password" name="password" dir="ltr" autocomplete="current-password" required placeholder="رمز عبور مدیر" aria-label="رمز عبور مدیر">' +
              '</label>' +
              '<div class="admin-lock-error" data-admin-lock-error role="alert" hidden></div>' +
              '<button type="submit" class="btn btn-primary btn-block">' + icon('lock') + '<span>ورود به پنل مدیریت</span></button>' +
            '</form>' +
            '<a class="btn btn-ghost btn-sm" href="#/">' + icon('arrow-right') + ' بازگشت به صفحه اصلی</a>' +
          '</div>' +
        '</div>' +
      '</section>';

    return {
      html: html,
      mount: function (root) {
        const form = qs('[data-admin-lock-form]', root);
        if (!form) return;
        const input = qs('input[name="password"]', form);
        const error = qs('[data-admin-lock-error]', form);
        if (input) {
          try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
        }
        form.addEventListener('submit', function (event) {
          event.preventDefault();
          const value = input ? input.value : '';
          checkAdminPassword(value).then(function (ok) {
            if (ok) {
              setAdminUnlocked();
              refreshRoute({ restoreScroll: false, progress: true });
              return;
            }
            if (error) {
              error.hidden = false;
              error.textContent = 'رمز عبور درست نیست.';
            }
            if (input) {
              input.value = '';
              try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
            }
            toast('رمز عبور پنل مدیریت درست نیست.', 'error');
          });
        });
      }
    };
  }

  function onRouteChange(options) {
    const opts = options || {};
    const restoreScroll = opts.restoreScroll === true;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const previousRoute = currentRoute;
    const route = parseHash();
    const data = store.get();

    closeMobileMenu();

    let view;
    if (route.name === 'home') {
      view = buildHomeView();
    } else if (route.name === 'lesson') {
      view = buildLessonView(route);
    } else if (route.name === 'module') {
      view = buildModuleView(route);
    } else if (route.name === 'admin') {
      if (!isAdminUnlocked()) {
        view = adminLockView();
      } else if (GA.admin && typeof GA.admin.render === 'function') {
        view = GA.admin.render(route);
      } else {
        view = notFoundView('پنل مدیریت بارگذاری نشد. صفحه را دوباره بارگذاری کن.', { title: 'پنل مدیریت در دسترس نیست', icon: 'settings' });
      }
    } else {
      view = notFoundView('صفحه‌ای که دنبال آن هستی پیدا نشد. ممکن است آدرس اشتباه وارد شده باشد.', {
        title: 'این صفحه در کتابخانه پیدا نشد', icon: 'compass'
      });
    }

    if (!view || typeof view.html !== 'string') {
      view = notFoundView();
    }

    appEl.innerHTML = view.html;
    currentRoute = route;

    if (typeof view.mount === 'function') {
      try {
        view.mount(appEl);
      } catch (err) {
        console.error('[GAME ACADEMY] view mount error:', err);
      }
    }

    syncLessonLinks(data);
    updateNav(route);
    document.title = documentTitle(route, data);

    const changedRoute = !previousRoute || previousRoute.name !== route.name ||
      previousRoute.lessonId !== route.lessonId ||
      previousRoute.slot !== route.slot ||
      (route.name === 'admin' && previousRoute.tab !== route.tab);

    if (changedRoute && typeof options.onRouteNavigated === 'function') {
      options.onRouteNavigated(route, previousRoute);
    }

    if (restoreScroll) {
      window.scrollTo(0, scrollY);
    } else {
      window.scrollTo(0, 0);
    }

    if (renderedOnce && opts.progress !== false) startRouteProgress();
    if (!renderedOnce) {
      document.body.classList.add('app-ready');
      renderedOnce = true;
    }
    updateScrollUi();
  }

  function refreshRoute(options) {
    const opts = Object.assign({ restoreScroll: true, progress: false }, options || {});
    onRouteChange(opts);
  }

  function setupDialog() {
    const dialog = els.modal;
    if (!dialog) return;

    dialog.addEventListener('click', function (event) {
      if (event.target === dialog) {
        closeModal('');
        return;
      }
      const closer = event.target.closest ? event.target.closest('[data-modal-close]') : null;
      if (closer) {
        closeModal(closer.getAttribute('data-modal-close') || '');
      }
    });

    dialog.addEventListener('close', function () {
      document.body.classList.remove('modal-open');
      const callback = modalContext.onClose;
      modalContext.onClose = null;
      if (callback) {
        try { callback(dialog.returnValue || ''); } catch (err) { console.error('[GAME ACADEMY] modal close handler:', err); }
      }
      if (lastFocusedBeforeModal && document.contains(lastFocusedBeforeModal) && typeof lastFocusedBeforeModal.focus === 'function') {
        // اگر مسیر عوض شده باشد، فوکوس به عنصر قدیمی برنمی‌گردد.
        if (appEl.contains(lastFocusedBeforeModal) || els.header.contains(lastFocusedBeforeModal)) {
          lastFocusedBeforeModal.focus({ preventScroll: true });
        }
      }
      lastFocusedBeforeModal = null;
    });
  }

  function setupGlobalUi() {
    // منوی موبایل
    if (els.menuToggle) {
      els.menuToggle.addEventListener('click', function () {
        const isOpen = els.header.classList.contains('nav-open');
        setMobileMenu(!isOpen);
      });
    }
    if (els.navBackdrop) {
      els.navBackdrop.addEventListener('click', closeMobileMenu);
    }
    if (els.mobileNav) {
      setMobileMenu(false);
      els.mobileNav.addEventListener('click', function (event) {
        const link = event.target.closest ? event.target.closest('a') : null;
        if (link) closeMobileMenu();
      });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        if (els.header && els.header.classList.contains('nav-open')) {
          closeMobileMenu();
          if (els.menuToggle) els.menuToggle.focus();
        }
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 960) closeMobileMenu();
    }, { passive: true });

    // اسکرول هدر و دکمه بازگشت به بالا
    window.addEventListener('scroll', updateScrollUi, { passive: true });
    if (els.backToTop) {
      els.backToTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      });
    }

    // پرش به محتوای اصلی
    qsa('[data-skip-to-content]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        appEl.focus({ preventScroll: true });
        const firstHeading = appEl.querySelector('h1');
        if (firstHeading) {
          firstHeading.setAttribute('tabindex', '-1');
          firstHeading.focus({ preventScroll: true });
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      });
    });

    // اسکرول نرم به بخش‌های داخلی صفحه (بدون دست‌کاری هش مسیر)
    document.addEventListener('click', function (event) {
      const trigger = event.target.closest ? event.target.closest('[data-scroll-to]') : null;
      if (!trigger) return;
      event.preventDefault();
      const targetId = trigger.getAttribute('data-scroll-to');
      const target = targetId ? document.getElementById(targetId) : null;
      if (target) {
        target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
      }
    });

    // کاور خراب: نمایش کاور خودکار جایگزین
    document.addEventListener('error', function (event) {
      const target = event.target;
      if (target && target.matches && target.matches('img[data-cover-img]')) {
        const cover = target.closest('.game-cover');
        if (cover) cover.classList.add('cover-broken');
        target.remove();
      }
    }, true);

    // سال جاری در فوتر
    qsa('[data-current-year]').forEach(function (el) {
      try {
        const year = new Intl.DateTimeFormat('fa-IR', { year: 'numeric' }).format(new Date());
        const cleaned = year.replace(/[^۰-۹0-9]/g, '');
        if (cleaned) el.textContent = U.toPersianDigits(cleaned);
      } catch (err) { /* سال پیش‌فرض HTML باقی می‌ماند */ }
    });

    // افکت نور و تیلت سه‌بعدی کارت‌ها (فقط ماوس واقعی، نه لمس)
    const finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (finePointer && !prefersReducedMotion()) {
      document.addEventListener('pointermove', function (event) {
        const card = event.target.closest ? event.target.closest('.spotlight-card') : null;
        if (!card) return;
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = U.clamp((event.clientX - rect.left) / rect.width, 0, 1);
        const py = U.clamp((event.clientY - rect.top) / rect.height, 0, 1);
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        if (card.classList.contains('tilt')) {
          card.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
          card.style.setProperty('--rx', ((0.5 - py) * 6).toFixed(2) + 'deg');
        }
      }, { passive: true });

      document.addEventListener('pointerout', function (event) {
        const card = event.target.closest ? event.target.closest('.spotlight-card') : null;
        if (!card) return;
        if (event.relatedTarget && card.contains(event.relatedTarget)) return;
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
      }, { passive: true });
    }
  }

  function init() {
    els = {
      header: document.getElementById('siteHeader'),
      menuToggle: document.getElementById('menuToggle'),
      mobileNav: document.getElementById('mobileNav'),
      navBackdrop: document.getElementById('navBackdrop'),
      backToTop: document.getElementById('backToTop'),
      progress: document.getElementById('routeProgress'),
      toastRegion: document.getElementById('toastRegion'),
      modal: document.getElementById('modalDialog'),
      bootScreen: document.getElementById('bootScreen')
    };

    setupDialog();
    setupGlobalUi();

    // پنهان کردن صفحه بارگذاری اولیه بعد از آماده شدن داده‌ها
    const hideBoot = function () {
      document.body.classList.add('is-loaded');
      if (els.bootScreen) {
        els.bootScreen.classList.add('is-hidden');
        setTimeout(function () {
          if (els.bootScreen && els.bootScreen.parentNode) els.bootScreen.parentNode.removeChild(els.bootScreen);
          els.bootScreen = null;
        }, 650);
      }
    };

    const startApp = function () {
      renderedOnce = false;
      onRouteChange({ restoreScroll: false, progress: false });

      // اتصال به تغییرات داده (پنل مدیریت، بازیابی JSON یا همگام‌سازی بین تب‌ها)
      store.subscribe(function (meta) {
        if (!renderedOnce) return;
        if (meta && meta.source === 'external') {
          toast('اطلاعات از پنجره دیگری از مرورگر به‌روزرسانی شد.', 'info');
        }
        refreshRoute();
      });

      window.addEventListener('hashchange', function () {
        onRouteChange({ restoreScroll: false });
      });

      requestAnimationFrame(function () { requestAnimationFrame(hideBoot); });

      const bootNotice = store.bootNotice();
      if (bootNotice) {
        setTimeout(function () {
          toast(bootNotice, store.isStorageAvailable() ? 'info' : 'warning', store.isStorageAvailable() ? '' : 'ذخیره‌سازی محدود');
        }, 950);
        store.clearBootNotice();
      }
    };

    // بارگذاری اولیه: فایل منتشرشده data/seed.json (در صورت موجود بودن و تازه‌تر بودن)،
    // سپس LocalStorage همین مرورگر و در نهایت داده پیش‌فرض داخلی.
    Promise.resolve()
      .then(function () { return store.boot(); })
      .catch(function (err) {
        console.warn('[GAME ACADEMY] boot data loading failed; using local data', err);
        store.load();
      })
      .then(startApp);
  }

  /* =========================================================
     Export
     ========================================================= */

  GA.app = {
    refresh: refreshRoute,
    render: onRouteChange,
    getRoute: function () { return currentRoute; },
    parseHash: parseHash,
    navigate: function (hash) { window.location.hash = hash; }
  };

  GA.ui = {
    icon: icon,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    confirm: confirmDialog,
    escapeHtml: esc,
    fa: fa,
    qs: qs,
    qsa: qsa,
    breadcrumb: breadcrumb,
    coverPalette: coverPalette,
    renderGameCard: renderGameCard
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
