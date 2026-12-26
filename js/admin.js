/* =========================================================
   GAME ACADEMY — admin.js
   پنل مدیریت محتوا: پودمان‌ها، بازی‌ها، خروجی/بازیابی JSON
   ========================================================= */
(function () {
  'use strict';

  const GA = window.GA;
  if (!GA || !GA.store || !GA.ui) {
    console.error('[GAME ACADEMY] وابستگی‌های پنل مدیریت بارگذاری نشده‌اند.');
    return;
  }

  const C = GA.constants;
  const U = GA.utils;
  const store = GA.store;
  const UI = GA.ui;
  const icon = UI.icon;
  const esc = UI.escapeHtml;
  const fa = UI.fa;
  const qs = UI.qs;
  const qsa = UI.qsa;
  const toast = UI.toast;
  const DIFF = C.DIFFICULTIES;

  const adminUI = {
    lessonId: null,
    games: {
      query: '',
      moduleId: 'all',
      status: 'all',
      difficulty: 'all'
    }
  };

  const COVER_TYPES = /^image\/(png|jpe?g|webp|gif)$/i;
  const COVER_MAX_BYTES = 8 * 1024 * 1024;

  /* =========================================================
     ابزارهای فرم و داده
     ========================================================= */

  function fieldErrorEl(form, key) {
    return form.querySelector('[data-error-for="' + key + '"]');
  }

  function clearFieldError(form, key) {
    const errorEl = fieldErrorEl(form, key);
    if (errorEl) {
      errorEl.textContent = '';
      const field = errorEl.closest('.field');
      if (field) field.classList.remove('has-error');
    }
    const marked = form.querySelector('[data-invalid-focus="true"]');
    if (marked && marked.getAttribute('data-error-key') === key) marked.removeAttribute('data-invalid-focus');
  }

  function setFieldError(form, key, message, focusEl) {
    const errorEl = fieldErrorEl(form, key);
    if (errorEl) {
      errorEl.textContent = message;
      const field = errorEl.closest('.field');
      if (field) field.classList.add('has-error');
    }
    if (focusEl) {
      focusEl.setAttribute('data-invalid-focus', 'true');
      focusEl.setAttribute('data-error-key', key);
      focusEl.setAttribute('aria-invalid', 'true');
    }
  }

  function clearFormFeedback(form) {
    qsa('[data-error-for]', form).forEach(function (el) { el.textContent = ''; });
    qsa('.field.has-error', form).forEach(function (el) { el.classList.remove('has-error'); });
    qsa('[data-invalid-focus]', form).forEach(function (el) {
      el.removeAttribute('data-invalid-focus');
      el.removeAttribute('data-error-key');
      el.removeAttribute('aria-invalid');
    });
    showFormAlert(form, '');
  }

  function showFormAlert(form, message) {
    const alertEl = form.querySelector('[data-form-alert]');
    if (!alertEl) return;
    if (!message) {
      alertEl.hidden = true;
      alertEl.innerHTML = '';
      return;
    }
    alertEl.hidden = false;
    alertEl.innerHTML = icon('alert') + '<span>' + esc(message) + '</span>';
  }

  function setSubmitting(form, submitting, idleText, busyText) {
    const btn = form.querySelector('[type="submit"]');
    if (!btn) return;
    btn.disabled = submitting;
    btn.classList.toggle('is-loading', submitting);
    const label = btn.querySelector('[data-submit-label]');
    if (label) label.textContent = submitting ? busyText : idleText;
    else btn.textContent = submitting ? busyText : idleText;
  }

  function normalizeAdminUI(data) {
    if (!adminUI.lessonId || !store.getLesson(data, adminUI.lessonId)) {
      adminUI.lessonId = data.lessons[0].id;
    }
    const lesson = store.getLesson(data, adminUI.lessonId);
    const g = adminUI.games;
    if (g.moduleId !== 'all') {
      const mod = lesson.modules.find(function (m) { return m.id === g.moduleId && !m.empty; });
      if (!mod) g.moduleId = 'all';
    }
    if (['all', 'active', 'inactive'].indexOf(g.status) === -1) g.status = 'all';
    if (['all'].concat(C.DIFFICULTY_ORDER).indexOf(g.difficulty) === -1) g.difficulty = 'all';
    if (typeof g.query !== 'string') g.query = '';
  }

  function locateGame(data, gameId, preferredModuleId) {
    const lessons = data.lessons;
    let lesson;
    let mod;
    let game;

    if (preferredModuleId) {
      for (let i = 0; i < lessons.length; i += 1) {
        const m = lessons[i].modules.find(function (item) { return item.id === preferredModuleId; });
        if (m) {
          const found = m.games.find(function (item) { return item.id === gameId; });
          if (found) return { lesson: lessons[i], module: m, game: found };
        }
      }
    }
    for (let i = 0; i < lessons.length; i += 1) {
      for (let j = 0; j < lessons[i].modules.length; j += 1) {
        game = lessons[i].modules[j].games.find(function (item) { return item.id === gameId; });
        if (game) {
          lesson = lessons[i];
          mod = lessons[i].modules[j];
          return { lesson: lesson, module: mod, game: game };
        }
      }
    }
    return null;
  }

  function resetAdminFilters() {
    adminUI.games = { query: '', moduleId: 'all', status: 'all', difficulty: 'all' };
  }

  function resetAdminAfterReplace(data) {
    adminUI.lessonId = data.lessons[0].id;
    resetAdminFilters();
  }

  /* =========================================================
     پردازش تصویر کاور
     ========================================================= */

  function compressCover(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('فایلی انتخاب نشده است.'));
        return;
      }
      if (!COVER_TYPES.test(file.type || '')) {
        reject(new Error('فقط تصویر با قالب JPG، PNG، WebP یا GIF مجاز است.'));
        return;
      }
      if (file.size > COVER_MAX_BYTES) {
        reject(new Error('حجم تصویر بیشتر از ۸ مگابایت است. تصویر کوچک‌تری انتخاب کن.'));
        return;
      }

      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('خواندن فایل تصویر ممکن نشد. دوباره تلاش کن.')); };
      reader.onload = function () {
        const img = new Image();
        img.onerror = function () { reject(new Error('فایل انتخاب‌شده تصویر معتبری نیست.')); };
        img.onload = function () {
          try {
            const nw = img.naturalWidth;
            const nh = img.naturalHeight;
            if (!nw || !nh) throw new Error('ابعاد تصویر قابل خواندن نیست.');

            const ratio = 16 / 9;
            let sx = 0;
            let sy = 0;
            let sw = nw;
            let sh = nh;
            if (nw / nh > ratio) {
              sw = Math.round(nh * ratio);
              sx = Math.round((nw - sw) / 2);
            } else if (nw / nh < ratio) {
              sh = Math.round(nw / ratio);
              sy = Math.round((nh - sh) / 2);
            }

            const maxWidth = 1000;
            const outW = Math.min(maxWidth, sw);
            const outH = Math.max(1, Math.round(outW / ratio));
            const canvas = document.createElement('canvas');
            canvas.width = outW;
            canvas.height = outH;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#0b1226';
            ctx.fillRect(0, 0, outW, outH);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

            let dataUrl = canvas.toDataURL('image/webp', 0.82);
            if (!/^data:image\/webp/i.test(dataUrl)) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.82);
            }
            if (!/^data:image\/(webp|jpeg|png);base64,/i.test(dataUrl) || dataUrl.length < 200) {
              throw new Error('پردازش تصویر ناموفق بود. تصویر دیگری انتخاب کن.');
            }
            resolve({ dataUrl: dataUrl, width: outW, height: outH });
          } catch (err) {
            reject(new Error(err.message || 'پردازش تصویر ممکن نشد.'));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* =========================================================
     اجزای مشترک پنل
     ========================================================= */

  function lessonSwitchHtml(data, activeLessonId) {
    return (
      '<div class="admin-lesson-switch" role="group" aria-label="انتخاب درس برای مدیریت">' +
        data.lessons.map(function (lesson) {
          const active = lesson.id === activeLessonId;
          const filled = lesson.modules.filter(function (m) { return !m.empty; }).length;
          const gamesCount = store.flattenGames(data, { lessonId: lesson.id, includeInactive: true }).length;
          return (
            '<button type="button" class="lesson-tab theme-' + lesson.theme + (active ? ' is-active' : '') + '" data-admin-lesson="' + esc(lesson.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
              '<span class="lt-orb" aria-hidden="true">' + icon(lesson.icon) + '</span>' +
              '<span class="lt-copy">' +
                '<b>' + esc(lesson.title) + '</b>' +
                '<small>' + fa(filled) + ' پودمان • ' + fa(gamesCount) + ' بازی</small>' +
              '</span>' +
              '<span class="lt-state" aria-hidden="true">' + icon(active ? 'check' : 'chevron-down') + '</span>' +
            '</button>'
          );
        }).join('') +
      '</div>'
    );
  }

  function adminFrameHtml(data, tab, bodyHtml) {
    const all = store.flattenGames(data, { includeInactive: true });
    const total = all.length;
    const active = all.filter(function (item) { return item.game.status === 'active'; }).length;
    const inactive = total - active;
    const filledModules = store.flattenModules(data).filter(function (item) { return !item.module.empty; }).length;
    const totalModules = data.lessons.length * C.SLOTS_PER_LESSON;
    const storageOk = store.isStorageAvailable();

    const stats = [
      { label: 'کل بازی‌ها', value: fa(total), sub: 'در ' + fa(data.lessons.length) + ' درس و ' + fa(totalModules) + ' جایگاه پودمان', icon: 'gamepad', tone: 'cyan' },
      { label: 'بازی‌های فعال', value: fa(active), sub: 'قابل مشاهده برای دانش‌آموزان', icon: 'eye', tone: 'emerald' },
      { label: 'پیش‌نویس / غیرفعال', value: fa(inactive), sub: 'فقط در پنل مدیریت دیده می‌شود', icon: 'eye-off', tone: 'amber' },
      { label: 'پودمان‌های فعال', value: fa(filledModules) + ' <small>از ' + fa(totalModules) + '</small>', sub: '۵ جایگاه در هر درس', icon: 'layers', tone: 'violet' }
    ];

    return (
      '<section class="admin-page">' +
        '<div class="container">' +
          UI.breadcrumb([{ label: 'پنل مدیریت محتوا' }]) +
          '<div class="admin-hero glass-panel">' +
            '<div class="admin-hero-copy">' +
              '<span class="admin-kicker" dir="ltr">CONTROL CENTER</span>' +
              '<h1>پنل مدیریت <span class="title-grad">محتوا</span></h1>' +
              '<p>پودمان‌ها و بازی‌ها را بدون یک خط کد مدیریت کن. هر تغییر بلافاصله ذخیره می‌شود و در صفحه دانش‌آموزان بازتاب پیدا می‌کند.</p>' +
              '<div class="admin-hero-actions">' +
                '<button type="button" class="btn btn-ghost" data-admin-export>' + icon('download') + '<span>خروجی JSON</span></button>' +
                '<button type="button" class="btn btn-ghost" data-admin-import>' + icon('upload') + '<span>بازیابی JSON</span></button>' +
                '<button type="button" class="btn btn-ghost btn-quiet" data-admin-reset>' + icon('refresh') + '<span>بازنشانی</span></button>' +
              '</div>' +
            '</div>' +
            '<div class="admin-hero-visual" aria-hidden="true">' +
              '<span class="ahv-ring ahv-ring--1"></span>' +
              '<span class="ahv-ring ahv-ring--2"></span>' +
              '<span class="ahv-orb">' + icon('sliders') + '</span>' +
              '<span class="ahv-chip ahv-chip--1">' + icon('layers') + '</span>' +
              '<span class="ahv-chip ahv-chip--2">' + icon('gamepad') + '</span>' +
              '<span class="ahv-chip ahv-chip--3">' + icon('save') + '</span>' +
            '</div>' +
          '</div>' +

          '<div class="admin-stats" aria-label="آمار محتوا">' +
            stats.map(function (stat, index) {
              return (
                '<div class="stat-card stat-card--' + stat.tone + '" style="--i:' + index + ';">' +
                  '<span class="stat-icon">' + icon(stat.icon) + '</span>' +
                  '<div class="stat-copy"><span class="stat-label">' + stat.label + '</span><div class="stat-value">' + stat.value + '</div><span class="stat-sub">' + stat.sub + '</span></div>' +
                '</div>'
              );
            }).join('') +
          '</div>' +

          '<div class="admin-storage-note ' + (storageOk ? '' : 'is-warning') + '">' +
            '<span class="asn-icon">' + icon(storageOk ? 'database' : 'alert') + '</span>' +
            '<p>' + (storageOk
              ? 'اطلاعات به‌صورت خودکار در <b>LocalStorage همین مرورگر</b> ذخیره می‌شود و پس از بستن مرورگر باقی می‌ماند. برای پشتیبان‌گیری یا انتقال به دستگاه دیگر، از «خروجی JSON» و «بازیابی JSON» استفاده کن.'
              : 'ذخیره‌سازی LocalStorage در این مرورگر در دسترس نیست یا مسدود شده است. تغییرات ممکن است ذخیره نشوند؛ حالت ناشناس یا تنظیمات حریم خصوصی مرورگر را بررسی کن.') +
            '</p>' +
            '<span class="asn-badge" dir="ltr">' + icon('database') + ' LocalStorage</span>' +
          '</div>' +

          '<nav class="admin-tabs" aria-label="بخش‌های مدیریت">' +
            '<a class="admin-tab' + (tab === 'modules' ? ' is-active' : '') + '" href="#/admin/modules"' + (tab === 'modules' ? ' aria-current="page"' : '') + '>' +
              icon('layers') + '<span>مدیریت پودمان‌ها</span><small>' + fa(filledModules) + ' / ' + fa(totalModules) + '</small>' +
            '</a>' +
            '<a class="admin-tab' + (tab === 'games' ? ' is-active' : '') + '" href="#/admin/games"' + (tab === 'games' ? ' aria-current="page"' : '') + '>' +
              icon('gamepad') + '<span>مدیریت بازی‌ها</span><small>' + fa(total) + ' بازی</small>' +
            '</a>' +
          '</nav>' +

          bodyHtml +

          '<input type="file" class="sr-only" data-admin-import-input accept=".json,application/json" tabindex="-1" aria-hidden="true">' +
        '</div>' +
      '</section>'
    );
  }

  /* =========================================================
     نمای مدیریت پودمان‌ها
     ========================================================= */

  function adminModuleCardHtml(mod, lesson, index) {
    const empty = mod.empty === true;
    if (empty) {
      return (
        '<article class="admin-module-card admin-module-card--empty" style="--i:' + index + ';">' +
          '<div class="amc-head">' +
            '<span class="module-num">پودمان ' + fa(mod.slot) + '</span>' +
            '<span class="admin-empty-label">جایگاه خالی</span>' +
          '</div>' +
          '<div class="amc-empty-body">' +
            '<span class="amc-empty-icon" aria-hidden="true">' + icon('plus') + '</span>' +
            '<h3>افزودن پودمان ' + fa(mod.slot) + '</h3>' +
            '<p>این جایگاه خالی است. با افزودن پودمان، عنوان، توضیح و آیکون آن را مشخص کن.</p>' +
          '</div>' +
          '<div class="amc-actions">' +
            '<button type="button" class="btn btn-primary btn-sm btn-block" data-add-module-slot="' + mod.slot + '">' + icon('plus') + ' افزودن پودمان</button>' +
          '</div>' +
        '</article>'
      );
    }

    const orb = store.orbGradient(lesson, mod.slot);
    const counts = store.moduleCounts(mod);
    return (
      '<article class="admin-module-card spotlight-card theme-' + lesson.theme + '" style="--i:' + index + ';--orb-a:' + orb.a + ';--orb-b:' + orb.b + ';">' +
        '<span class="amc-glow" aria-hidden="true"></span>' +
        '<div class="amc-head">' +
          '<span class="module-num">پودمان ' + fa(mod.slot) + '</span>' +
          '<div class="amc-quick-actions">' +
            '<button type="button" class="icon-btn" data-edit-module="' + esc(mod.id) + '" aria-label="تغییر نام و ویرایش پودمان ' + esc(mod.title) + '" title="تغییر نام پودمان">' + icon('edit') + '</button>' +
            '<button type="button" class="icon-btn icon-btn--danger" data-delete-module="' + esc(mod.id) + '" aria-label="حذف پودمان ' + esc(mod.title) + '" title="حذف پودمان">' + icon('trash') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="amc-top">' +
          '<span class="amc-orb" aria-hidden="true"><span class="amc-orb-shine"></span>' + icon(mod.icon) + '</span>' +
          '<div class="amc-title-wrap">' +
            '<h3>' + esc(mod.title) + '</h3>' +
            '<p>' + esc(mod.description) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="amc-stats">' +
          '<span class="amc-stat amc-stat--active"><b>' + fa(counts.active) + '</b><small>فعال</small></span>' +
          '<span class="amc-stat amc-stat--inactive"><b>' + fa(counts.inactive) + '</b><small>غیرفعال</small></span>' +
          '<span class="amc-stat amc-stat--total"><b>' + fa(counts.total) + '</b><small>کل بازی‌ها</small></span>' +
        '</div>' +
        '<div class="amc-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-add-game-to="' + esc(mod.id) + '">' + icon('plus') + ' افزودن بازی</button>' +
          '<button type="button" class="btn btn-soft btn-sm" data-manage-module-games="' + esc(mod.id) + '">' + icon('gamepad') + ' مدیریت بازی‌ها ' + icon('arrow-left') + '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function renderModules(data) {
    const lesson = store.getLesson(data, adminUI.lessonId);
    const filled = lesson.modules.filter(function (m) { return !m.empty; }).length;

    const body =
      lessonSwitchHtml(data, lesson.id) +
      '<div class="admin-section-head">' +
        '<div class="ash-copy">' +
          '<span class="admin-kicker">مدیریت پودمان‌ها</span>' +
          '<h2>پودمان‌های درس «' + esc(lesson.shortTitle) + '»</h2>' +
          '<p>هر درس دقیقاً پنج پودمان دارد. نام کتاب را با دکمه «تغییر نام کتاب»، درس تازه را با «افزودن درس جدید» و نام هر پودمان را با دکمه مداد روی کارت آن تغییر بده. هر درس را با «حذف این درس» می‌توانی حذف کنی.</p>' +
        '</div>' +
        '<div class="ash-actions">' +
          '<button type="button" class="btn btn-ghost" data-add-lesson>' + icon('book') + ' افزودن درس جدید</button>' +
          '<button type="button" class="btn btn-ghost" data-edit-lesson>' + icon('edit') + ' تغییر نام کتاب / معرفی درس</button>' +
          '<button type="button" class="btn btn-ghost btn-delete-lesson" data-delete-lesson="' + esc(lesson.id) + '">' + icon('trash') + ' حذف این درس</button>' +
          '<button type="button" class="btn btn-primary" data-add-module>' + icon('plus') + ' افزودن پودمان</button>' +
        '</div>' +
      '</div>' +

      '<div class="admin-lesson-banner theme-' + lesson.theme + '">' +
        '<div class="alb-art" aria-hidden="true"><img src="' + esc(lesson.image) + '" alt=""></div>' +
        '<div class="alb-copy">' +
          '<span class="alb-kicker">' + icon(lesson.icon) + ' ' + esc(lesson.tagline) + '</span>' +
          '<h3>' + esc(lesson.title) + '</h3>' +
          '<p>' + esc(lesson.description) + '</p>' +
        '</div>' +
        '<div class="alb-meta">' +
          '<span class="meta-pill">' + icon('layers') + ' <b>' + fa(filled) + '</b> از ۵ پودمان</span>' +
          '<span class="meta-pill">' + icon('gamepad') + ' <b>' + fa(store.flattenGames(data, { lessonId: lesson.id, includeInactive: true }).length) + '</b> بازی ثبت‌شده</span>' +
        '</div>' +
      '</div>' +

      '<div class="modules-grid modules-grid--admin">' +
        lesson.modules.map(function (mod, index) { return adminModuleCardHtml(mod, lesson, index); }).join('') +
      '</div>';

    return {
      html: adminFrameHtml(data, 'modules', body),
      mount: function (root) { bindAdminPage(root, 'modules'); }
    };
  }

  /* =========================================================
     نمای مدیریت بازی‌ها
     ========================================================= */

  function adminGamesFilteredEmptyHtml() {
    return (
      '<div class="admin-empty admin-empty--filtered">' +
        '<div class="empty-orb empty-orb--search">' + icon('search') + '</div>' +
        '<h3>بازی‌ای با این جست‌وجو یا فیلتر پیدا نشد</h3>' +
        '<p>عبارت جست‌وجو یا فیلترها را تغییر بده تا بازی‌های بیشتری ببینی.</p>' +
        '<button type="button" class="btn btn-ghost" data-admin-clear-filters>' + icon('refresh') + ' پاک کردن جست‌وجو و فیلترها</button>' +
      '</div>'
    );
  }

  function adminGameRowHtml(ctx) {
    const game = ctx.game;
    const module = ctx.module;
    const info = U.typeInfo(game.type);
    const diff = DIFF[game.difficulty] || DIFF.medium;
    const pal = UI.coverPalette(game);
    const active = game.status === 'active';
    const thumbImg = game.cover
      ? '<img class="agr-thumb-img" src="' + esc(game.cover) + '" alt="" loading="lazy" data-cover-img>'
      : '';

    return (
      '<article class="admin-game-row' + (active ? '' : ' is-inactive') + '" data-game-id="' + esc(game.id) + '" data-module-id="' + esc(module.id) + '">' +
        '<div class="agr-main">' +
          '<div class="agr-thumb' + (game.cover ? ' has-image' : '') + '" style="--cv-a:' + pal[0] + ';--cv-b:' + pal[1] + ';--cv-c:' + pal[2] + ';" aria-hidden="true">' +
            '<span class="agr-thumb-fallback">' + icon(info.icon) + '</span>' +
            thumbImg +
          '</div>' +
          '<div class="agr-title">' +
            '<h3>' + esc(game.name) + '</h3>' +
            '<p>' +
              '<span class="agr-type">' + icon(info.icon) + ' ' + esc(game.type) + '</span>' +
              '<span class="agr-dot" aria-hidden="true">•</span>' +
              '<span class="agr-topic" title="' + esc(game.topic) + '">' + esc(game.topic) + '</span>' +
            '</p>' +
          '</div>' +
        '</div>' +
        '<div class="agr-cell agr-cell--module" data-label="پودمان">' +
          '<span class="agr-module">پودمان ' + fa(module.slot) + '</span>' +
          '<span class="agr-muted">' + esc(module.title) + '</span>' +
        '</div>' +
        '<div class="agr-cell agr-cell--pages" data-label="صفحات کتاب">' +
          '<span class="agr-pages">' + icon('book') + ' ' + esc(U.pageLabel(game.pageStart, game.pageEnd)) + '</span>' +
        '</div>' +
        '<div class="agr-cell agr-cell--diff" data-label="سطح دشواری">' +
          '<span class="badge badge-diff diff-' + game.difficulty + '">' + icon(diff.icon) + ' ' + esc(diff.label) + '</span>' +
        '</div>' +
        '<div class="agr-cell agr-cell--status" data-label="وضعیت انتشار">' +
          '<button type="button" class="status-switch' + (active ? ' is-on' : '') + '" role="switch" aria-checked="' + (active ? 'true' : 'false') + '" data-toggle-game="' + esc(game.id) + '" data-module-id="' + esc(module.id) + '" aria-label="وضعیت انتشار بازی ' + esc(game.name) + ': ' + (active ? 'فعال' : 'غیرفعال') + '. برای تغییر کلیک کن">' +
            '<span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>' +
            '<span class="switch-label">' + (active ? 'فعال' : 'غیرفعال') + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="agr-actions">' +
          '<a class="icon-btn" href="' + esc(game.url) + '" target="_blank" rel="noopener noreferrer" title="باز کردن لینک بازی در پنجره جدید" aria-label="باز کردن لینک بازی ' + esc(game.name) + '">' + icon('external') + '</a>' +
          '<button type="button" class="icon-btn" data-edit-game="' + esc(game.id) + '" data-module-id="' + esc(module.id) + '" title="ویرایش بازی" aria-label="ویرایش بازی ' + esc(game.name) + '">' + icon('edit') + '</button>' +
          '<button type="button" class="icon-btn icon-btn--danger" data-delete-game="' + esc(game.id) + '" data-module-id="' + esc(module.id) + '" title="حذف بازی" aria-label="حذف بازی ' + esc(game.name) + '">' + icon('trash') + '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function computeAdminGameResults(data) {
    const lesson = store.getLesson(data, adminUI.lessonId);
    const contexts = store.flattenGames(data, { lessonId: lesson.id, includeInactive: true }).sort(function (a, b) {
      return new Date(b.game.createdAt || 0).getTime() - new Date(a.game.createdAt || 0).getTime();
    });
    const moduleLookup = {};
    const moduleByGame = {};
    lesson.modules.forEach(function (mod) {
      if (!mod.empty) moduleLookup[mod.id] = mod.title;
    });
    const contextByGame = new Map();
    contexts.forEach(function (ctx) {
      contextByGame.set(ctx.game, ctx);
      moduleByGame[ctx.game.id] = ctx.module.id;
    });

    const filteredGames = U.filterGames(contexts.map(function (ctx) { return ctx.game; }), {
      query: adminUI.games.query,
      moduleId: adminUI.games.moduleId,
      status: adminUI.games.status,
      difficulty: adminUI.games.difficulty
    }, { modules: moduleLookup, moduleOfGame: moduleByGame });

    const filtered = filteredGames.map(function (game) { return contextByGame.get(game); }).filter(Boolean);
    const hasFilters = Boolean(adminUI.games.query.trim()) ||
      adminUI.games.moduleId !== 'all' ||
      adminUI.games.status !== 'all' ||
      adminUI.games.difficulty !== 'all';

    return {
      lesson: lesson,
      contexts: contexts,
      filtered: filtered,
      hasFilters: hasFilters
    };
  }

  function adminResultsHtml(comp) {
    if (comp.filtered.length === 0) return adminGamesFilteredEmptyHtml();
    return (
      '<div class="admin-games-list" role="list" aria-label="فهرست بازی‌های ثبت‌شده">' +
        '<div class="admin-games-headrow" aria-hidden="true">' +
          '<span>بازی</span><span>پودمان</span><span>صفحات کتاب</span><span>سطح</span><span>وضعیت</span><span>عملیات</span>' +
        '</div>' +
        comp.filtered.map(adminGameRowHtml).join('') +
      '</div>'
    );
  }

  function adminResultsMetaHtml(comp) {
    return (
      '<div class="admin-results-count">' +
        icon('list') + '<span>نمایش <b>' + fa(comp.filtered.length) + '</b> از <b>' + fa(comp.contexts.length) + '</b> بازی این درس</span>' +
      '</div>' +
      '<div class="admin-results-hint' + (comp.hasFilters ? ' is-filtered' : '') + '">' +
        (comp.hasFilters ? icon('filter') + '<span>فیلتر فعال است</span>' : icon('check') + '<span>همه بازی‌ها نمایش داده می‌شوند</span>') +
      '</div>'
    );
  }

  function updateAdminGameResults(root) {
    const resultsEl = qs('[data-admin-results]', root);
    const metaEl = qs('[data-admin-results-meta]', root);
    if (!resultsEl) return;

    normalizeAdminUI(store.get());
    const comp = computeAdminGameResults(store.get());
    resultsEl.innerHTML = adminResultsHtml(comp);
    if (metaEl) metaEl.innerHTML = adminResultsMetaHtml(comp);

    qsa('[data-admin-clearing]', root).forEach(function () { /* placeholder */ });
    qsa('.admin-games-toolbar [data-admin-clear-filters]', root).forEach(function (btn) {
      btn.disabled = !comp.hasFilters;
    });
    const searchEl = qs('[data-admin-search]', root);
    if (searchEl && searchEl.value !== adminUI.games.query) searchEl.value = adminUI.games.query;
    qsa('[data-admin-filter]', root).forEach(function (sel) {
      const key = sel.getAttribute('data-admin-filter');
      if (adminUI.games[key] !== undefined) sel.value = adminUI.games[key];
    });
  }

  function resetAdminGameFilters(root) {
    resetAdminFilters();
    if (root) updateAdminGameResults(root);
  }

  function gameFilterToolbarHtml(lesson, hasFilters) {
    const moduleOptions = lesson.modules.map(function (mod) {
      if (mod.empty) {
        return '<option value="' + esc(mod.id) + '" disabled>پودمان ' + fa(mod.slot) + ' — خالی</option>';
      }
      return '<option value="' + esc(mod.id) + '"' + (adminUI.games.moduleId === mod.id ? ' selected' : '') + '>پودمان ' + fa(mod.slot) + ' • ' + esc(mod.title) + '</option>';
    }).join('');

    const statusOptions = [
      ['all', 'همه وضعیت‌ها'],
      ['active', 'فعال'],
      ['inactive', 'غیرفعال / پیش‌نویس']
    ].map(function (pair) {
      return '<option value="' + pair[0] + '"' + (adminUI.games.status === pair[0] ? ' selected' : '') + '>' + pair[1] + '</option>';
    }).join('');

    const difficultyOptions = ['<option value="all"' + (adminUI.games.difficulty === 'all' ? ' selected' : '') + '>همه سطوح</option>'].concat(
      C.DIFFICULTY_ORDER.map(function (key) {
        return '<option value="' + key + '"' + (adminUI.games.difficulty === key ? ' selected' : '') + '>' + DIFF[key].label + '</option>';
      })
    ).join('');

    return (
      '<div class="admin-games-toolbar glass-panel">' +
        '<div class="agt-search-row">' +
          '<label class="search-box search-box--admin">' +
            '<span class="search-icon" aria-hidden="true">' + icon('search') + '</span>' +
            '<span class="sr-only">جست‌وجو در بازی‌ها</span>' +
            '<input type="search" class="search-input" data-admin-search value="' + esc(adminUI.games.query) + '" placeholder="جست‌وجوی نام بازی یا شماره صفحه کتاب (مثلاً ۲۴ یا ۲۴–۳۱)…" autocomplete="off" spellcheck="false" aria-label="جست‌وجوی بازی‌ها بر اساس نام یا شماره صفحه">' +
          '</label>' +
        '</div>' +
        '<div class="agt-filter-row">' +
          '<label class="select-field select-field--admin">' +
            '<span class="select-label">' + icon('layers') + ' پودمان</span>' +
            '<span class="select-control">' +
              '<select data-admin-filter="moduleId" aria-label="فیلتر بر اساس پودمان">' +
                '<option value="all"' + (adminUI.games.moduleId === 'all' ? ' selected' : '') + '>همه پودمان‌ها</option>' + moduleOptions +
              '</select>' + icon('chevron-down', 'select-caret') +
            '</span>' +
          '</label>' +
          '<label class="select-field select-field--admin">' +
            '<span class="select-label">' + icon('eye') + ' وضعیت انتشار</span>' +
            '<span class="select-control">' +
              '<select data-admin-filter="status" aria-label="فیلتر بر اساس وضعیت انتشار">' + statusOptions + '</select>' + icon('chevron-down', 'select-caret') +
            '</span>' +
          '</label>' +
          '<label class="select-field select-field--admin">' +
            '<span class="select-label">' + icon('sliders') + ' سطح دشواری</span>' +
            '<span class="select-control">' +
              '<select data-admin-filter="difficulty" aria-label="فیلتر بر اساس سطح دشواری">' + difficultyOptions + '</select>' + icon('chevron-down', 'select-caret') +
            '</span>' +
          '</label>' +
          '<button type="button" class="btn btn-ghost btn-sm admin-clear-btn" data-admin-clear-filters' + (hasFilters ? '' : ' disabled') + '>' + icon('refresh') + ' پاک کردن فیلترها</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderGames(data) {
    const lesson = store.getLesson(data, adminUI.lessonId);
    const comp = computeAdminGameResults(data);

    let body =
      lessonSwitchHtml(data, lesson.id) +
      '<div class="admin-section-head">' +
        '<div class="ash-copy">' +
          '<span class="admin-kicker">مدیریت بازی‌ها</span>' +
          '<h2>بازی‌های درس «' + esc(lesson.shortTitle) + '»</h2>' +
          '<p>بازی جدید ثبت کن، اطلاعات بازی‌ها را ویرایش کن، صفحه‌های کتاب را دقیق کن و با کلید وضعیت، انتشار هر بازی را برای دانش‌آموزان کنترل کن.</p>' +
        '</div>' +
        '<div class="ash-actions">' +
          '<button type="button" class="btn btn-primary" data-add-game>' + icon('plus') + ' ثبت بازی جدید</button>' +
        '</div>' +
      '</div>';

    if (comp.contexts.length === 0) {
      body +=
        '<div class="admin-empty glass-panel admin-empty--games">' +
          '<div class="empty-orb empty-orb--admin">' + icon('gamepad') + '</div>' +
          '<span class="empty-kicker">شروع کتابخانه این درس</span>' +
          '<h3>هنوز بازی‌ای برای درس «' + esc(lesson.shortTitle) + '» ثبت نشده است</h3>' +
          '<p>اولین بازی آموزشی را با مشخصات کامل ثبت کن: نام، توضیح، مبحث، صفحه‌های کتاب، سطح دشواری، نوع بازی، لینک اجرا و کاور. بازی فعال بلافاصله در صفحه درس و پودمان نمایش داده می‌شود.</p>' +
          '<div class="empty-actions">' +
            '<button type="button" class="btn btn-primary" data-add-game>' + icon('plus') + ' ثبت اولین بازی</button>' +
            '<a class="btn btn-ghost" href="#/admin/modules">' + icon('layers') + ' مدیریت پودمان‌ها</a>' +
          '</div>' +
        '</div>';
    } else {
      body +=
        gameFilterToolbarHtml(lesson, comp.hasFilters) +
        '<div class="admin-results-bar">' +
          '<div class="admin-results-meta" data-admin-results-meta aria-live="polite">' + adminResultsMetaHtml(comp) + '</div>' +
        '</div>' +
        '<div data-admin-results>' + adminResultsHtml(comp) + '</div>';
    }

    return {
      html: adminFrameHtml(data, 'games', body),
      mount: function (root) { bindAdminPage(root, 'games'); }
    };
  }

  /* =========================================================
     اتصال رویدادهای پنل
     ========================================================= */

  function switchAdminLesson(lessonId) {
    if (adminUI.lessonId === lessonId) return;
    if (!store.getLesson(store.get(), lessonId)) return;
    adminUI.lessonId = lessonId;
    resetAdminFilters();
    GA.app.refresh({ restoreScroll: true, progress: false });
  }

  function startAddModule() {
    const data = store.get();
    const lesson = store.getLesson(data, adminUI.lessonId);
    const emptyMod = lesson.modules.find(function (mod) { return mod.empty; });
    if (!emptyMod) {
      toast('هر درس دقیقاً ۵ پودمان دارد. برای افزودن پودمان جدید، ابتدا یکی از پودمان‌های موجود را حذف کن تا جایگاه آن خالی شود.', 'warning', 'جایگاه خالی وجود ندارد');
      return;
    }
    openModuleModal({ mode: 'add', lessonId: lesson.id, slot: emptyMod.slot });
  }

  function openNewGameForCurrent() {
    openGameModal({
      mode: 'add',
      lessonId: adminUI.lessonId,
      moduleId: adminUI.games.moduleId !== 'all' ? adminUI.games.moduleId : null
    });
  }

  function bindAdminPage(root, tab) {
    const adminRoot = qs('.admin-page', root) || root;
    const importInput = qs('[data-admin-import-input]', adminRoot);

    if (importInput) {
      importInput.addEventListener('change', function () {
        const file = importInput.files && importInput.files[0];
        handleImportFile(file, importInput, adminRoot);
      });
    }

    if (tab === 'games') {
      const searchEl = qs('[data-admin-search]', adminRoot);
      if (searchEl) {
        searchEl.addEventListener('input', function () {
          adminUI.games.query = searchEl.value;
          updateAdminGameResults(adminRoot);
        });
      }
      qsa('[data-admin-filter]', adminRoot).forEach(function (selectEl) {
        selectEl.addEventListener('change', function () {
          const key = selectEl.getAttribute('data-admin-filter');
          adminUI.games[key] = selectEl.value;
          updateAdminGameResults(adminRoot);
        });
      });
    }

    adminRoot.addEventListener('click', function (event) {
      const selector = '[data-admin-export],[data-admin-import],[data-admin-reset],[data-admin-lesson],' +
        '[data-add-game],[data-add-game-to],[data-manage-module-games],[data-add-lesson],[data-edit-lesson],[data-delete-lesson],' +
        '[data-add-module],[data-add-module-slot],[data-edit-module],[data-delete-module],' +
        '[data-toggle-game],[data-edit-game],[data-delete-game],[data-admin-clear-filters]';
      const trigger = event.target.closest ? event.target.closest(selector) : null;
      if (!trigger || trigger.disabled) return;

      if (trigger.hasAttribute('data-admin-export')) {
        event.preventDefault();
        exportJson();
        return;
      }
      if (trigger.hasAttribute('data-admin-import')) {
        event.preventDefault();
        if (importInput) importInput.click();
        return;
      }
      if (trigger.hasAttribute('data-admin-reset')) {
        event.preventDefault();
        resetAllData();
        return;
      }
      if (trigger.hasAttribute('data-admin-clear-filters')) {
        event.preventDefault();
        resetAdminGameFilters(adminRoot);
        return;
      }
      if (trigger.hasAttribute('data-admin-lesson')) {
        switchAdminLesson(trigger.getAttribute('data-admin-lesson'));
        return;
      }
      if (trigger.hasAttribute('data-add-game')) {
        openNewGameForCurrent();
        return;
      }
      if (trigger.hasAttribute('data-add-game-to')) {
        openGameModal({ mode: 'add', lessonId: adminUI.lessonId, moduleId: trigger.getAttribute('data-add-game-to') });
        return;
      }
      if (trigger.hasAttribute('data-manage-module-games')) {
        const moduleId = trigger.getAttribute('data-manage-module-games');
        adminUI.games = { query: '', moduleId: moduleId, status: 'all', difficulty: 'all' };
        if (window.location.hash === '#/admin/games') {
          GA.app.refresh({ restoreScroll: true, progress: false });
        } else {
          window.location.hash = '#/admin/games';
        }
        return;
      }
      if (trigger.hasAttribute('data-add-lesson')) {
        openAddLessonModal();
        return;
      }
      if (trigger.hasAttribute('data-edit-lesson')) {
        openLessonModal(adminUI.lessonId);
        return;
      }
      if (trigger.hasAttribute('data-delete-lesson')) {
        deleteLesson(trigger.getAttribute('data-delete-lesson'));
        return;
      }
      if (trigger.hasAttribute('data-add-module')) {
        startAddModule();
        return;
      }
      if (trigger.hasAttribute('data-add-module-slot')) {
        openModuleModal({ mode: 'add', lessonId: adminUI.lessonId, slot: Number(trigger.getAttribute('data-add-module-slot')) });
        return;
      }
      if (trigger.hasAttribute('data-edit-module')) {
        openModuleModal({ mode: 'edit', lessonId: adminUI.lessonId, moduleId: trigger.getAttribute('data-edit-module') });
        return;
      }
      if (trigger.hasAttribute('data-delete-module')) {
        deleteModule(adminUI.lessonId, trigger.getAttribute('data-delete-module'));
        return;
      }
      if (trigger.hasAttribute('data-toggle-game')) {
        toggleGameStatus(trigger.getAttribute('data-toggle-game'), trigger.getAttribute('data-module-id') || '');
        return;
      }
      if (trigger.hasAttribute('data-edit-game')) {
        openGameModal({ mode: 'edit', gameId: trigger.getAttribute('data-edit-game'), moduleId: trigger.getAttribute('data-module-id') || null });
        return;
      }
      if (trigger.hasAttribute('data-delete-game')) {
        deleteGame(trigger.getAttribute('data-delete-game'), trigger.getAttribute('data-module-id') || '');
      }
    });
  }

  /* =========================================================
     ویرایش معرفی درس
     ========================================================= */

  function openLessonModal(lessonId) {
    const data = store.get();
    const lesson = store.getLesson(data, lessonId);
    if (!lesson) {
      toast('درس مورد نظر پیدا نشد.', 'error');
      return;
    }

    const body =
      '<form class="admin-form" data-lesson-form novalidate>' +
        '<div class="form-alert" data-form-alert role="alert" hidden></div>' +
        '<div class="form-context">' + icon('cap') + '<span>نام کتاب/درس، عنوان کوتاه، شعار و توضیح آن در صفحه اصلی و صفحه درس نمایش داده می‌شود. شناسه و رنگ درس ثابت است.</span></div>' +
        '<div class="form-grid">' +
          '<label class="field field--full">' +
            '<span class="field-label">نام کامل کتاب / درس <em>*</em></span>' +
            '<input class="input" type="text" name="title" maxlength="90" required value="' + esc(lesson.title) + '" data-autofocus data-select="true" autocomplete="off">' +
            '<span class="field-error" data-error-for="title"></span>' +
          '</label>' +
          '<label class="field">' +
            '<span class="field-label">عنوان کوتاه <em>*</em></span>' +
            '<input class="input" type="text" name="shortTitle" maxlength="50" required value="' + esc(lesson.shortTitle) + '" autocomplete="off">' +
            '<small class="field-hint">در مسیر راهنما و برچسب‌ها استفاده می‌شود.</small>' +
            '<span class="field-error" data-error-for="shortTitle"></span>' +
          '</label>' +
          '<label class="field">' +
            '<span class="field-label">زیرعنوان / شعار درس <em>*</em></span>' +
            '<input class="input" type="text" name="tagline" maxlength="110" required value="' + esc(lesson.tagline) + '" autocomplete="off">' +
            '<span class="field-error" data-error-for="tagline"></span>' +
          '</label>' +
          '<label class="field field--full">' +
            '<span class="field-label">توضیح درس <em>*</em></span>' +
            '<textarea class="input textarea" name="description" rows="3" maxlength="420" required>' + esc(lesson.description) + '</textarea>' +
            '<small class="field-hint">در کارت درس صفحه اصلی و سربرگ صفحه درس نمایش داده می‌شود.</small>' +
            '<span class="field-error" data-error-for="description"></span>' +
          '</label>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" data-modal-close="cancel">انصراف</button>' +
          '<button type="submit" class="btn btn-primary">' + icon('save') + '<span data-submit-label>ذخیره تغییرات</span></button>' +
        '</div>' +
      '</form>';

    UI.openModal({
      title: 'تغییر نام کتاب و معرفی درس',
      kicker: 'نام کتاب و اطلاعات درس',
      icon: 'cap',
      size: 'md',
      body: body
    });

    const form = qs('[data-lesson-form]', document.getElementById('modalDialog'));
    if (!form) return;

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFormFeedback(form);

      const values = {
        title: String(form.elements.title.value || '').trim(),
        shortTitle: String(form.elements.shortTitle.value || '').trim(),
        tagline: String(form.elements.tagline.value || '').trim(),
        description: String(form.elements.description.value || '').trim()
      };
      let firstInvalid = null;
      const errors = [];
      if (!values.title) errors.push(['title', 'عنوان درس را وارد کن.', form.elements.title]);
      if (!values.shortTitle) errors.push(['shortTitle', 'عنوان کوتاه درس را وارد کن.', form.elements.shortTitle]);
      else if (values.shortTitle.length > 50) errors.push(['shortTitle', 'عنوان کوتاه حداکثر ۵۰ نویسه باشد.', form.elements.shortTitle]);
      if (!values.tagline) errors.push(['tagline', 'زیرعنوان درس را وارد کن.', form.elements.tagline]);
      if (!values.description) errors.push(['description', 'توضیح درس را وارد کن.', form.elements.description]);

      errors.forEach(function (item) {
        setFieldError(form, item[0], item[1], item[2]);
        if (!firstInvalid) firstInvalid = item[2];
      });
      if (firstInvalid) {
        showFormAlert(form, 'لطفاً موارد مشخص‌شده را کامل کن.');
        firstInvalid.focus();
        return;
      }

      setSubmitting(form, true, 'ذخیره تغییرات', 'در حال ذخیره…');
      try {
        store.commit(function (draft) {
          const target = store.getLesson(draft, lessonId);
          if (!target) throw new Error('درس مورد نظر پیدا نشد.');
          target.title = values.title;
          target.shortTitle = values.shortTitle;
          target.tagline = values.tagline;
          target.description = values.description;
        });
        UI.closeModal('saved');
        toast('معرفی درس «' + values.shortTitle + '» با موفقیت به‌روزرسانی شد.', 'success');
      } catch (err) {
        setSubmitting(form, false, 'ذخیره تغییرات', 'در حال ذخیره…');
        showFormAlert(form, err.message || 'ذخیره تغییرات ممکن نشد.');
      }
    });
  }

  /* =========================================================
     افزودن درس جدید
     ========================================================= */

  function openAddLessonModal() {
    const iconOptions = C.MODULE_ICONS.map(function (item) {
      return '<option value="' + esc(item.key) + '"' + (item.key === 'cpu' ? ' selected' : '') + '>' + esc(item.label) + '</option>';
    }).join('');

    const THEME_LABELS = {
      maintenance: 'آبی فیروزه‌ای',
      technical: 'بنفش صورتی',
      emerald: 'سبز زمردی',
      amber: 'کهربایی نارنجی',
      rose: 'رز قرمز',
      indigo: 'نیلی'
    };
    const themeOptions = Object.keys(C.THEME_TONES).map(function (key) {
      const tone = C.THEME_TONES[key];
      const label = THEME_LABELS[key] || key;
      return '<label class="theme-option">' +
        '<input type="radio" name="theme" value="' + esc(key) + '"' + (key === 'maintenance' ? ' checked' : '') + '>' +
        '<span class="theme-option-box"><span class="theme-swatch" style="background:linear-gradient(135deg,' + esc(tone.accent) + ' 0%,' + esc(tone.accent2) + ' 100%)" aria-hidden="true"></span><span>' + esc(label) + '</span></span>' +
      '</label>';
    }).join('');

    const imageOptions = (C.LESSON_IMAGE_OPTIONS || []).map(function (item) {
      return '<option value="' + esc(item.value) + '" data-icon="' + esc(item.icon) + '">' + esc(item.label) + '</option>';
    }).join('');

    const body =
      '<form class="admin-form" data-add-lesson-form novalidate>' +
        '<div class="form-alert" data-form-alert role="alert" hidden></div>' +
        '<div class="form-context">' + icon('book') + '<span>درس جدید با ۵ جایگاه پودمان خالی ساخته می‌شود. بعد از ذخیره، نام پودمان‌ها را از کارت‌های همان درس اضافه کن و برای انتشار عمومی، خروجی JSON را در data/seed.json بگذار.</span></div>' +
        '<div class="form-grid">' +
          '<label class="field field--full">' +
            '<span class="field-label">نام کامل کتاب / درس <em>*</em></span>' +
            '<input class="input" type="text" name="title" maxlength="90" required placeholder="مثلاً مبانی رایانه" data-autofocus autocomplete="off">' +
            '<span class="field-error" data-error-for="title"></span>' +
          '</label>' +
          '<label class="field">' +
            '<span class="field-label">عنوان کوتاه <em>*</em></span>' +
            '<input class="input" type="text" name="shortTitle" maxlength="50" required placeholder="عنوان کوتاه در برچسب‌ها" autocomplete="off">' +
            '<span class="field-error" data-error-for="shortTitle"></span>' +
          '</label>' +
          '<label class="field">' +
            '<span class="field-label">زیرعنوان / شعار درس <em>*</em></span>' +
            '<input class="input" type="text" name="tagline" maxlength="110" required placeholder="یک جمله کوتاه درباره درس" autocomplete="off">' +
            '<span class="field-error" data-error-for="tagline"></span>' +
          '</label>' +
          '<label class="field field--full">' +
            '<span class="field-label">توضیح درس <em>*</em></span>' +
            '<textarea class="input textarea" name="description" rows="3" maxlength="420" required placeholder="این درس درباره چیست؟"></textarea>' +
            '<span class="field-error" data-error-for="description"></span>' +
          '</label>' +
          '<label class="field">' +
            '<span class="field-label">شناسه انگلیسی درس</span>' +
            '<input class="input" type="text" name="slug" dir="ltr" maxlength="40" placeholder="computer-basics" autocomplete="off">' +
            '<small class="field-hint">اختیاری است؛ اگر خالی بماند خودکار ساخته می‌شود. فقط حروف کوچک انگلیسی، عدد و خط تیره.</small>' +
            '<span class="field-error" data-error-for="slug"></span>' +
          '</label>' +
          '<div class="field field--full">' +
            '<span class="field-label">رنگ درس</span>' +
            '<div class="theme-options">' + themeOptions + '</div>' +
            '<span class="field-error" data-error-for="theme"></span>' +
          '</div>' +
          '<label class="field">' +
            '<span class="field-label">آیکن درس</span>' +
            '<select class="input" name="icon">' + iconOptions + '</select>' +
            '<span class="field-error" data-error-for="icon"></span>' +
          '</label>' +
          '<div class="field field--full">' +
            '<span class="field-label">تصویر درس</span>' +
            '<select class="input" name="image">' + imageOptions + '</select>' +
            '<small class="field-hint">با تغییر آیکن، تصویر متناسب خودکار انتخاب می‌شود؛ می‌توانی دستی هم عوض کنی.</small>' +
            '<div class="lesson-image-preview"><img data-lesson-image-preview src="assets/images/cpu-hero.svg" alt="پیش‌نمایش تصویر درس"></div>' +
            '<span class="field-error" data-error-for="image"></span>' +
          '</div>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" data-modal-close="cancel">انصراف</button>' +
          '<button type="submit" class="btn btn-primary">' + icon('plus') + '<span data-submit-label>افزودن درس</span></button>' +
        '</div>' +
      '</form>';

    UI.openModal({
      title: 'افزودن درس جدید',
      kicker: 'کتاب / درس تازه',
      icon: 'book',
      size: 'md',
      body: body
    });

    const form = qs('[data-add-lesson-form]', document.getElementById('modalDialog'));
    if (!form) return;

    const iconSelect = form.elements.icon;
    const imageSelect = form.elements.image;
    const imagePreview = qs('[data-lesson-image-preview]', form);
    const syncLessonImage = function (fromIcon) {
      if (fromIcon && iconSelect && imageSelect) {
        for (let i = 0; i < imageSelect.options.length; i += 1) {
          const opt = imageSelect.options[i];
          if (opt.getAttribute('data-icon') === iconSelect.value) {
            imageSelect.value = opt.value;
            break;
          }
        }
      }
      if (imagePreview && imageSelect) imagePreview.src = imageSelect.value;
    };
    if (iconSelect) iconSelect.addEventListener('change', function () { syncLessonImage(true); });
    if (imageSelect) imageSelect.addEventListener('change', function () { syncLessonImage(false); });
    syncLessonImage(true);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFormFeedback(form);
      const currentData = store.get();
      const slug = String(form.elements.slug.value || '').trim().toLowerCase();
      const values = {
        title: String(form.elements.title.value || '').trim(),
        shortTitle: String(form.elements.shortTitle.value || '').trim(),
        tagline: String(form.elements.tagline.value || '').trim(),
        description: String(form.elements.description.value || '').trim(),
        theme: String(form.elements.theme.value || 'maintenance'),
        icon: String(form.elements.icon.value || 'cpu'),
        image: String(form.elements.image.value || '')
      };

      let firstInvalid = null;
      const errors = [];
      if (!values.title) errors.push(['title', 'نام کامل کتاب/درس را وارد کن.', form.elements.title]);
      if (!values.shortTitle) errors.push(['shortTitle', 'عنوان کوتاه درس را وارد کن.', form.elements.shortTitle]);
      if (!values.tagline) errors.push(['tagline', 'زیرعنوان درس را وارد کن.', form.elements.tagline]);
      if (!values.description) errors.push(['description', 'توضیح درس را وارد کن.', form.elements.description]);

      const slugValid = !slug || (U.isValidLessonId ? U.isValidLessonId(slug) : (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 2 && slug.length <= 40));
      if (!slugValid) {
        errors.push(['slug', 'شناسه انگلیسی فقط با حروف کوچک، عدد و خط تیره باشد (مثلاً computer-basics).', form.elements.slug]);
      } else if (slug && store.getLesson(currentData, slug)) {
        errors.push(['slug', 'این شناسه قبلاً برای یک درس دیگر استفاده شده است.', form.elements.slug]);
      }

      errors.forEach(function (item) {
        setFieldError(form, item[0], item[1], item[2]);
        if (!firstInvalid) firstInvalid = item[2];
      });
      if (firstInvalid) {
        showFormAlert(form, 'لطفاً موارد مشخص‌شده را کامل کن.');
        firstInvalid.focus();
        return;
      }

      let lessonId = slug;
      if (!lessonId) {
        lessonId = 'lesson-' + Date.now().toString(36);
        let suffix = 1;
        while (store.getLesson(currentData, lessonId)) {
          suffix += 1;
          lessonId = 'lesson-' + Date.now().toString(36) + '-' + suffix;
        }
      }

      if (!C.THEME_TONES[values.theme]) values.theme = 'maintenance';
      const technicalImageThemes = ['technical', 'rose', 'indigo'];
      if (C.MODULE_ICON_KEYS.indexOf(values.icon) === -1) {
        values.icon = technicalImageThemes.indexOf(values.theme) !== -1 ? 'lightbulb' : 'cpu';
      }
      if (C.LESSON_IMAGES && C.LESSON_IMAGES.indexOf(values.image) === -1) {
        const byIcon = (C.LESSON_IMAGE_OPTIONS || []).find(function (item) { return item.icon === values.icon; });
        values.image = byIcon ? byIcon.value : (technicalImageThemes.indexOf(values.theme) !== -1 ? 'assets/images/technical-hero.svg' : 'assets/images/maintenance-hero.svg');
      }

      setSubmitting(form, true, 'افزودن درس', 'در حال افزودن…');
      try {
        store.commit(function (draft) {
          const modules = [];
          for (let slot = 1; slot <= C.SLOTS_PER_LESSON; slot += 1) {
            modules.push({
              id: lessonId + '-m' + slot,
              slot: slot,
              empty: true,
              title: '',
              description: '',
              icon: 'book',
              games: []
            });
          }
          draft.lessons.push({
            id: lessonId,
            title: values.title,
            shortTitle: values.shortTitle,
            tagline: values.tagline,
            description: values.description,
            image: values.image,
            icon: values.icon,
            theme: values.theme,
            modules: modules
          });
        });
        adminUI.lessonId = lessonId;
        UI.closeModal('saved');
        toast('درس «' + values.title + '» اضافه شد. حالا نام پودمان‌هایش را از کارت‌های همان درس اضافه کن.', 'success', 'درس جدید ساخته شد');
        if (GA.app && typeof GA.app.refresh === 'function') {
          GA.app.refresh({ restoreScroll: false, progress: false });
        }
      } catch (err) {
        setSubmitting(form, false, 'افزودن درس', 'در حال افزودن…');
        showFormAlert(form, err.message || 'افزودن درس ممکن نشد.');
      }
    });
  }

  /* =========================================================
     افزودن / ویرایش پودمان
     ========================================================= */

  function openModuleModal(options) {
    const opts = options || {};
    const data = store.get();
    const lesson = store.getLesson(data, opts.lessonId);
    if (!lesson) {
      toast('درس مورد نظر پیدا نشد.', 'error');
      return;
    }

    const mode = opts.mode === 'edit' ? 'edit' : 'add';
    let mod = null;
    let slot;

    if (mode === 'edit') {
      mod = store.getModule(data, lesson.id, opts.moduleId);
      if (!mod || mod.empty) {
        toast('پودمان مورد نظر پیدا نشد یا هنوز ایجاد نشده است.', 'error');
        return;
      }
      slot = mod.slot;
    } else {
      slot = Number(opts.slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > C.SLOTS_PER_LESSON) {
        toast('جایگاه پودمان معتبر نیست.', 'error');
        return;
      }
      const existing = lesson.modules.find(function (m) { return m.slot === slot; });
      if (existing && !existing.empty) {
        toast('این جایگاه قبلاً تکمیل شده است؛ برای تغییر آن از «ویرایش» استفاده کن.', 'warning');
        return;
      }
    }

    const suggestedIcons = lesson.theme === 'technical'
      ? ['globe', 'monitor', 'network', 'lock', 'code']
      : ['cpu', 'tools', 'monitor', 'wrench', 'shield'];
    const currentIcon = mode === 'edit' ? mod.icon : (suggestedIcons[slot - 1] || 'book');

    const iconOptions = C.MODULE_ICONS.map(function (item) {
      return (
        '<label class="icon-option">' +
          '<input type="radio" name="icon" value="' + esc(item.key) + '"' + (item.key === currentIcon ? ' checked' : '') + '>' +
          '<span class="icon-option-box">' +
            '<span class="iob-icon">' + icon(item.key) + '</span>' +
            '<span class="iob-label">' + esc(item.label) + '</span>' +
            '<span class="iob-check" aria-hidden="true">' + icon('check') + '</span>' +
          '</span>' +
        '</label>'
      );
    }).join('');

    const body =
      '<form class="admin-form" data-module-form novalidate>' +
        '<div class="form-alert" data-form-alert role="alert" hidden></div>' +
        '<div class="form-context">' +
          icon('layers') +
          '<span>جایگاه <b>پودمان ' + fa(slot) + ' از ۵</b> در درس «' + esc(lesson.title) + '» • ' + (mode === 'edit' ? 'ویرایش پودمان موجود' : 'ایجاد پودمان جدید در جایگاه خالی') + '</span>' +
        '</div>' +
        '<div class="form-grid">' +
          '<label class="field field--full">' +
            '<span class="field-label">عنوان پودمان <em>*</em></span>' +
            '<input class="input" type="text" name="title" maxlength="90" required value="' + esc(mode === 'edit' ? mod.title : '') + '" placeholder="عنوان دقیق پودمان را مطابق کتاب درسی وارد کن" autocomplete="off" data-autofocus data-select="true">' +
            '<small class="field-hint">این عنوان در کارت پودمان، صفحه پودمان و مسیر راهنما نمایش داده می‌شود.</small>' +
            '<span class="field-error" data-error-for="title"></span>' +
          '</label>' +
          '<label class="field field--full">' +
            '<span class="field-label">توضیح کوتاه <em>*</em></span>' +
            '<textarea class="input textarea" name="description" rows="3" maxlength="320" required placeholder="در یک یا دو جمله بگو دانش‌آموز در این پودمان چه چیزی یاد می‌گیرد.">' + esc(mode === 'edit' ? mod.description : '') + '</textarea>' +
            '<span class="field-hint">حداکثر ۳۲۰ نویسه؛ کوتاه و روشن بنویس.</span>' +
            '<span class="field-error" data-error-for="description"></span>' +
          '</label>' +
          '<fieldset class="field field--full icon-fieldset">' +
            '<legend class="field-label">آیکون سه‌بعدی پودمان <em>*</em></legend>' +
            '<div class="icon-options">' + iconOptions + '</div>' +
            '<span class="field-error" data-error-for="icon"></span>' +
          '</fieldset>' +
        '</div>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" data-modal-close="cancel">انصراف</button>' +
          '<button type="submit" class="btn btn-primary">' + icon(mode === 'edit' ? 'save' : 'plus') + '<span data-submit-label>' + (mode === 'edit' ? 'ذخیره تغییرات' : 'افزودن پودمان') + '</span></button>' +
        '</div>' +
      '</form>';

    UI.openModal({
      title: mode === 'edit' ? 'تغییر نام پودمان' : 'افزودن پودمان جدید',
      kicker: 'مدیریت پودمان',
      icon: mode === 'edit' ? 'edit' : 'plus',
      iconTone: 'violet',
      size: 'lg',
      body: body
    });

    const form = qs('[data-module-form]', document.getElementById('modalDialog'));
    if (!form) return;

    qsa('input[name="icon"]', form).forEach(function (radio) {
      radio.addEventListener('change', function () { clearFieldError(form, 'icon'); });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      clearFormFeedback(form);

      const title = String(form.elements.title.value || '').trim();
      const description = String(form.elements.description.value || '').trim();
      const iconInput = form.querySelector('input[name="icon"]:checked');
      const chosenIcon = iconInput ? iconInput.value : '';
      let firstInvalid = null;

      if (!title) { setFieldError(form, 'title', 'عنوان پودمان را وارد کن.', form.elements.title); firstInvalid = firstInvalid || form.elements.title; }
      if (!description) { setFieldError(form, 'description', 'توضیح کوتاه پودمان را وارد کن.', form.elements.description); firstInvalid = firstInvalid || form.elements.description; }
      if (!chosenIcon || C.MODULE_ICON_KEYS.indexOf(chosenIcon) === -1) { setFieldError(form, 'icon', 'یک آیکون برای پودمان انتخاب کن.'); firstInvalid = firstInvalid || form.querySelector('input[name="icon"]'); }

      if (firstInvalid) {
        showFormAlert(form, 'لطفاً موارد مشخص‌شده را کامل کن.');
        firstInvalid.focus();
        return;
      }

      setSubmitting(form, true, mode === 'edit' ? 'ذخیره تغییرات' : 'افزودن پودمان', 'در حال ذخیره…');
      try {
        store.commit(function (draft) {
          const targetLesson = store.getLesson(draft, lesson.id);
          if (!targetLesson) throw new Error('درس مورد نظر پیدا نشد.');
          const targetModule = targetLesson.modules.find(function (m) { return m.slot === slot; });
          if (!targetModule) throw new Error('جایگاه پودمان پیدا نشد.');
          if (mode === 'add' && !targetModule.empty) throw new Error('این جایگاه هم‌اکنون توسط پودمان دیگری پر شده است.');
          targetModule.empty = false;
          targetModule.title = title;
          targetModule.description = description;
          targetModule.icon = chosenIcon;
          if (!Array.isArray(targetModule.games)) targetModule.games = [];
        });
        UI.closeModal('saved');
        toast(mode === 'edit' ? 'پودمان «' + title + '» با موفقیت ویرایش شد.' : 'پودمان «' + title + '» به جایگاه ' + fa(slot) + ' اضافه شد.', 'success');
      } catch (err) {
        setSubmitting(form, false, mode === 'edit' ? 'ذخیره تغییرات' : 'افزودن پودمان', 'در حال ذخیره…');
        showFormAlert(form, err.message || 'ذخیره پودمان ممکن نشد.');
      }
    });
  }

  async function deleteLesson(lessonId) {
    const data = store.get();
    const lesson = store.getLesson(data, lessonId);
    if (!lesson) {
      toast('درس مورد نظر پیدا نشد.', 'error');
      return;
    }
    if (data.lessons.length <= 1) {
      toast('آخرین درس قابل حذف نیست.', 'error');
      return;
    }

    const filled = lesson.modules.filter(function (m) { return !m.empty; }).length;
    const gamesCount = store.flattenGames(data, { lessonId: lesson.id, includeInactive: true }).length;
    const confirmed = await UI.confirm({
      title: 'حذف درس «' + lesson.shortTitle + '»؟',
      kicker: 'حذف درس',
      icon: 'trash',
      tone: 'danger',
      messageHtml: 'با حذف این درس، <b>' + fa(filled) + ' پودمان و ' + fa(gamesCount) + ' بازی ثبت‌شده</b> در آن نیز حذف می‌شوند. این عملیات قابل بازگشت نیست.',
      detail: 'با حذف درس، همه پودمان‌ها و بازی‌های آن پاک می‌شوند و درس از صفحه اصلی و منوی سایت حذف می‌شود.',
      confirmLabel: 'حذف درس',
      cancelLabel: 'انصراف'
    });
    if (!confirmed) return;

    try {
      store.commit(function (draft) {
        draft.lessons = draft.lessons.filter(function (item) { return item.id !== lessonId; });
      });
      if (adminUI.lessonId === lessonId) {
        const remaining = store.get();
        adminUI.lessonId = remaining.lessons[0] ? remaining.lessons[0].id : null;
      }
      toast('درس «' + lesson.title + '» حذف شد.', 'success');
      if (GA.app && typeof GA.app.refresh === 'function') {
        GA.app.refresh({ restoreScroll: false, progress: false });
      }
    } catch (err) {
      toast(err.message || 'حذف درس ممکن نشد.', 'error');
    }
  }

  /* =========================================================
     حذف پودمان / بازی و تغییر وضعیت انتشار
     ========================================================= */

  async function deleteModule(lessonId, moduleId) {
    const data = store.get();
    const lesson = store.getLesson(data, lessonId);
    const mod = lesson ? store.getModule(data, lesson.id, moduleId) : null;
    if (!lesson || !mod || mod.empty) {
      toast('پودمان مورد نظر پیدا نشد.', 'error');
      return;
    }

    const counts = store.moduleCounts(mod);
    const hasGames = counts.total > 0;
    const confirmed = await UI.confirm({
      title: 'حذف پودمان «' + mod.title + '»؟',
      kicker: 'حذف پودمان',
      icon: 'trash',
      tone: 'danger',
      messageHtml: hasGames
        ? 'با حذف این پودمان، <b>' + fa(counts.total) + ' بازی ثبت‌شده</b> در آن (شامل ' + fa(counts.active) + ' بازی فعال) نیز حذف می‌شوند. این عملیات قابل بازگشت نیست.'
        : 'با حذف این پودمان، عنوان، توضیح و آیکون آن پاک می‌شود. این عملیات قابل بازگشت نیست.',
      detail: 'جایگاه پودمان ' + fa(mod.slot) + ' خالی می‌ماند تا بتوانی پودمان جدیدی در همان جایگاه اضافه کنی؛ بنابراین درس همچنان دقیقاً ۵ پودمان خواهد داشت.',
      confirmLabel: 'حذف پودمان',
      cancelLabel: 'انصراف'
    });
    if (!confirmed) return;

    try {
      store.commit(function (draft) {
        const targetLesson = store.getLesson(draft, lessonId);
        if (!targetLesson) throw new Error('درس مورد نظر پیدا نشد.');
        const target = targetLesson.modules.find(function (m) { return m.id === moduleId; });
        if (!target) throw new Error('پودمان مورد نظر پیدا نشد.');
        target.empty = true;
        target.title = '';
        target.description = '';
        target.icon = 'book';
        target.games = [];
      });
      toast(hasGames ? 'پودمان و ' + fa(counts.total) + ' بازی آن حذف شدند؛ جایگاه پودمان خالی شد.' : 'پودمان حذف شد و جایگاه آن خالی شد.', 'success');
    } catch (err) {
      toast(err.message || 'حذف پودمان ممکن نشد.', 'error');
    }
  }

  function toggleGameStatus(gameId, moduleId) {
    let message = '';
    try {
      store.commit(function (draft) {
        const loc = locateGame(draft, gameId, moduleId || '');
        if (!loc) throw new Error('بازی مورد نظر پیدا نشد؛ ممکن است قبلاً حذف شده باشد.');
        loc.game.status = loc.game.status === 'active' ? 'inactive' : 'active';
        loc.game.updatedAt = new Date().toISOString();
        if (loc.game.status === 'active') {
          message = 'بازی «' + loc.game.name + '» فعال شد و از این پس برای دانش‌آموزان نمایش داده می‌شود.';
        } else {
          message = 'بازی «' + loc.game.name + '» غیرفعال شد و از صفحه دانش‌آموزان پنهان شد.';
        }
      });
      toast(message, 'success');
    } catch (err) {
      toast(err.message || 'تغییر وضعیت بازی ممکن نشد.', 'error');
    }
  }

  async function deleteGame(gameId, moduleId) {
    const data = store.get();
    const loc = locateGame(data, gameId, moduleId || '');
    if (!loc) {
      toast('بازی مورد نظر پیدا نشد؛ ممکن است قبلاً حذف شده باشد.', 'error');
      return;
    }

    const confirmed = await UI.confirm({
      title: 'حذف بازی «' + loc.game.name + '»؟',
      kicker: 'حذف بازی',
      icon: 'trash',
      tone: 'danger',
      messageHtml: 'این بازی برای همیشه از پودمان «' + esc(loc.module.title) + '» حذف می‌شود و دیگر در کتابخانه دانش‌آموزان دیده نمی‌شود. این عملیات قابل بازگشت نیست.',
      detail: 'اگر فقط می‌خواهی بازی موقتاً از دید دانش‌آموزان پنهان شود، به‌جای حذف، کلید وضعیت انتشار را «غیرفعال» کن.',
      confirmLabel: 'حذف بازی',
      cancelLabel: 'انصراف'
    });
    if (!confirmed) return;

    try {
      store.commit(function (draft) {
        const targetLesson = store.getLesson(draft, loc.lesson.id);
        const targetModule = targetLesson ? targetLesson.modules.find(function (m) { return m.id === loc.module.id; }) : null;
        if (!targetModule) throw new Error('پودمان بازی پیدا نشد.');
        const before = targetModule.games.length;
        targetModule.games = targetModule.games.filter(function (g) { return g.id !== gameId; });
        if (targetModule.games.length === before) throw new Error('بازی مورد نظر پیدا نشد؛ ممکن است قبلاً حذف شده باشد.');
      });
      toast('بازی «' + loc.game.name + '» با موفقیت حذف شد.', 'success');
    } catch (err) {
      toast(err.message || 'حذف بازی ممکن نشد.', 'error');
    }
  }

  /* =========================================================
     ثبت / ویرایش بازی
     ========================================================= */

  function moduleOptionsFor(lesson, selectedModuleId) {
    const mods = lesson.modules.filter(function (m) { return !m.empty; });
    if (mods.length === 0) return '<option value="">هیچ پودمانی در این درس وجود ندارد</option>';
    return mods.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (m.id === selectedModuleId ? ' selected' : '') + '>پودمان ' + fa(m.slot) + ' • ' + esc(m.title) + '</option>';
    }).join('');
  }

  function gamePreviewHtml(cover, typeLabel, gameId) {
    if (cover) {
      return '<img class="cover-preview-img" src="' + esc(cover) + '" alt="پیش‌نمایش کاور بازی">';
    }
    const info = U.typeInfo(typeLabel || '');
    return (
      '<div class="cover-preview-auto">' +
        '<span class="cpa-grid"></span>' +
        '<span class="cpa-ring"></span>' +
        '<span class="cpa-icon">' + icon(info.icon) + '</span>' +
        '<span class="cpa-label">کاور گرافیکی خودکار</span>' +
      '</div>'
    );
  }

  function openGameModal(options) {
    const opts = options || {};
    const data = store.get();
    const mode = opts.mode === 'edit' ? 'edit' : 'add';
    let existing = null;
    let game = null;

    if (mode === 'edit') {
      existing = locateGame(data, opts.gameId, opts.moduleId || '');
      if (!existing) {
        toast('بازی مورد نظر پیدا نشد؛ ممکن است قبلاً حذف شده باشد.', 'error');
        return;
      }
      game = existing.game;
    }

    let lesson = mode === 'edit'
      ? existing.lesson
      : (store.getLesson(data, opts.lessonId || adminUI.lessonId) || data.lessons[0]);
    const lessonId = lesson.id;

    let targetModule = null;
    if (mode === 'edit') {
      targetModule = lesson.modules.find(function (m) { return m.id === existing.module.id; }) || null;
    } else {
      targetModule = lesson.modules.find(function (m) { return m.id === opts.moduleId && !m.empty; }) || lesson.modules.find(function (m) { return !m.empty; }) || null;
      if (!targetModule) {
        toast('در این درس هنوز پودمانی ایجاد نشده است؛ ابتدا از بخش «مدیریت پودمان‌ها» یک پودمان اضافه کن.', 'warning', 'پودمانی وجود ندارد');
        return;
      }
    }
    let moduleId = targetModule ? targetModule.id : '';

    const g = game || {
      id: '',
      name: '',
      description: '',
      topic: '',
      pageStart: '',
      pageEnd: '',
      url: '',
      cover: '',
      difficulty: 'medium',
      type: '',
      status: 'active'
    };

    const predefinedTypes = C.GAME_TYPES.map(function (t) { return t.label; });
    const isCustomType = Boolean(g.type) && predefinedTypes.indexOf(g.type) === -1;
    const typeSelectValue = isCustomType ? '__custom__' : (g.type || '');
    const typeOptions =
      '<option value="">انتخاب نوع بازی…</option>' +
      C.GAME_TYPES.map(function (t) {
        return '<option value="' + esc(t.label) + '"' + (typeSelectValue === t.label ? ' selected' : '') + '>' + esc(t.label) + '</option>';
      }).join('') +
      '<option value="__custom__"' + (isCustomType ? ' selected' : '') + '>نوع دلخواه…</option>';

    const difficultyKey = DIFF[g.difficulty] ? g.difficulty : 'medium';
    const statusValue = g.status === 'inactive' ? 'inactive' : 'active';
    const lessonOptions = data.lessons.map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === lessonId ? ' selected' : '') + '>' + esc(item.title) + '</option>';
    }).join('');

    const difficultyOptions = C.DIFFICULTY_ORDER.map(function (key) {
      return (
        '<label class="seg-option">' +
          '<input type="radio" name="difficulty" value="' + key + '"' + (difficultyKey === key ? ' checked' : '') + '>' +
          '<span class="seg-box">' + icon(DIFF[key].icon) + ' ' + DIFF[key].label + '</span>' +
        '</label>'
      );
    }).join('');

    const body =
      '<form class="admin-form game-form" data-game-form novalidate>' +
        '<div class="form-alert" data-form-alert role="alert" hidden></div>' +
        '<div class="form-context">' +
          icon(mode === 'edit' ? 'edit' : 'plus') +
          '<span>' + (mode === 'edit' ? 'در حال ویرایش بازی «<b>' + esc(g.name) + '</b>»' : 'ثبت بازی جدید در کتابخانه آموزشی') + ' • فیلدهای دارای <b>*</b> الزامی هستند.</span>' +
        '</div>' +
        '<div class="form-grid form-grid--2">' +

          '<div class="form-section-title field--full">' +
            '<span class="fst-num" dir="ltr">01</span>' +
            '<div><h3>اطلاعات اصلی بازی</h3><p>نام، توضیح کوتاه و مبحث آموزشی کتاب</p></div>' +
          '</div>' +

          '<label class="field field--full">' +
            '<span class="field-label">نام بازی <em>*</em></span>' +
            '<input class="input" type="text" name="name" maxlength="120" required value="' + esc(g.name) + '" placeholder="نام بازی را دقیق و جذاب بنویس" autocomplete="off" data-autofocus data-select="true">' +
            '<span class="field-error" data-error-for="name"></span>' +
          '</label>' +

          '<label class="field field--full">' +
            '<span class="field-label">توضیح کوتاه درباره بازی <em>*</em></span>' +
            '<textarea class="input textarea" name="description" rows="2" maxlength="600" required placeholder="در دو یا سه جمله بگو دانش‌آموز در این بازی چه Challenge یا مهارتی را تمرین می‌کند.">' + esc(g.description) + '</textarea>' +
            '<small class="field-hint">این متن روی کارت بازی نمایش داده می‌شود؛ حداکثر ۶۰۰ نویسه.</small>' +
            '<span class="field-error" data-error-for="description"></span>' +
          '</label>' +

          '<label class="field field--full">' +
            '<span class="field-label">عنوان مبحث / موضوع آموزشی <em>*</em></span>' +
            '<input class="input" type="text" name="topic" maxlength="160" required value="' + esc(g.topic) + '" placeholder="مثلاً: اجزای مادربرد و وظیفه هر قطعه" autocomplete="off">' +
            '<span class="field-error" data-error-for="topic"></span>' +
          '</label>' +

          '<div class="form-section-title field--full">' +
            '<span class="fst-num" dir="ltr">02</span>' +
            '<div><h3>جایگاه، نوع و صفحات کتاب</h3><p>بازی به کدام پودمان تعلق دارد و کدام صفحات کتاب را پوشش می‌دهد؟</p></div>' +
          '</div>' +

          '<label class="field">' +
            '<span class="field-label">درس <em>*</em></span>' +
            '<span class="select-control select-control--field">' +
              '<select class="input" name="lessonId" data-game-lesson aria-label="درس">' + lessonOptions + '</select>' + icon('chevron-down', 'select-caret') +
            '</span>' +
            '<span class="field-error" data-error-for="lessonId"></span>' +
          '</label>' +

          '<label class="field">' +
            '<span class="field-label">پودمان <em>*</em></span>' +
            '<span class="select-control select-control--field">' +
              '<select class="input" name="moduleId" data-game-module aria-label="پودمان">' + moduleOptionsFor(lesson, moduleId) + '</select>' + icon('chevron-down', 'select-caret') +
            '</span>' +
            '<span class="field-error" data-error-for="moduleId"></span>' +
          '</label>' +

          '<div class="field">' +
            '<span class="field-label" id="gameDifficultyLabel">سطح دشواری <em>*</em></span>' +
            '<div class="segmented segmented--3" role="radiogroup" aria-labelledby="gameDifficultyLabel">' + difficultyOptions + '</div>' +
            '<span class="field-error" data-error-for="difficulty"></span>' +
          '</div>' +

          '<div class="field">' +
            '<label class="field-label" for="gameTypeSelect">نوع بازی <em>*</em></label>' +
            '<span class="select-control select-control--field">' +
              '<select class="input" id="gameTypeSelect" name="type" required>' + typeOptions + '</select>' + icon('chevron-down', 'select-caret') +
            '</span>' +
            '<div class="custom-type-wrap" data-custom-type-wrap' + (isCustomType ? '' : ' hidden') + '>' +
              '<label class="field-label field-label--sub" for="gameCustomType">عنوان نوع بازی دلخواه <em>*</em></label>' +
              '<input class="input" id="gameCustomType" type="text" name="customType" maxlength="40" value="' + esc(isCustomType ? g.type : '') + '" placeholder="مثلاً: کاوش تصویری" autocomplete="off"' + (isCustomType ? '' : ' disabled') + '>' +
            '</div>' +
            '<span class="field-error" data-error-for="type"></span>' +
          '</div>' +

          '<label class="field">' +
            '<span class="field-label">از صفحه کتاب <em>*</em></span>' +
            '<span class="input-unit">' +
              '<span class="input-unit-icon" aria-hidden="true">' + icon('book') + '</span>' +
              '<input class="input" type="text" name="pageStart" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="مثلاً ۲۴" value="' + esc(g.pageStart) + '" required>' +
            '</span>' +
            '<small class="field-hint">اولین صفحه‌ای که مبحث بازی را پوشش می‌دهد.</small>' +
            '<span class="field-error" data-error-for="pageStart"></span>' +
          '</label>' +

          '<label class="field">' +
            '<span class="field-label">تا صفحه کتاب <em>*</em></span>' +
            '<span class="input-unit">' +
              '<span class="input-unit-icon" aria-hidden="true">' + icon('book') + '</span>' +
              '<input class="input" type="text" name="pageEnd" maxlength="4" inputmode="numeric" autocomplete="off" placeholder="مثلاً ۳۱" value="' + esc(g.pageEnd) + '" required>' +
            '</span>' +
            '<small class="field-hint">اگر بازی فقط یک صفحه است، همان عدد صفحه شروع را وارد کن.</small>' +
            '<span class="field-error" data-error-for="pageEnd"></span>' +
          '</label>' +

          '<div class="form-section-title field--full">' +
            '<span class="fst-num" dir="ltr">03</span>' +
            '<div><h3>انتشار، لینک اجرا و کاور</h3><p>مشخص کن بازی کی دیده شود و از کدام آدرس اجرا شود</p></div>' +
          '</div>' +

          '<div class="field field--full">' +
            '<span class="field-label" id="gameStatusLabel">وضعیت انتشار <em>*</em></span>' +
            '<div class="status-options" role="radiogroup" aria-labelledby="gameStatusLabel">' +
              '<label class="status-option status-option--active">' +
                '<input type="radio" name="status" value="active"' + (statusValue === 'active' ? ' checked' : '') + '>' +
                '<span class="so-box">' +
                  '<span class="so-icon">' + icon('eye') + '</span>' +
                  '<span class="so-copy"><b>فعال</b><small>دانش‌آموزان بازی را در صفحه درس و پودمان می‌بینند.</small></span>' +
                  '<span class="so-check" aria-hidden="true">' + icon('check') + '</span>' +
                '</span>' +
              '</label>' +
              '<label class="status-option status-option--inactive">' +
                '<input type="radio" name="status" value="inactive"' + (statusValue === 'inactive' ? ' checked' : '') + '>' +
                '<span class="so-box">' +
                  '<span class="so-icon">' + icon('eye-off') + '</span>' +
                  '<span class="so-copy"><b>غیرفعال (پیش‌نویس)</b><small>فقط در پنل مدیریت دیده می‌شود و بعداً فعال می‌شود.</small></span>' +
                  '<span class="so-check" aria-hidden="true">' + icon('check') + '</span>' +
                '</span>' +
              '</label>' +
            '</div>' +
            '<span class="field-error" data-error-for="status"></span>' +
          '</div>' +

          '<label class="field field--full">' +
            '<span class="field-label">لینک اجرای بازی <em>*</em></span>' +
            '<span class="input-unit input-unit--url">' +
              '<span class="input-unit-icon" aria-hidden="true">' + icon('external') + '</span>' +
              '<input class="input" type="text" name="url" dir="ltr" value="' + esc(g.url) + '" placeholder="games/maintenance/puzzle-1/index.html" spellcheck="false" autocomplete="off" inputmode="url" required>' +
            '</span>' +
            '<small class="field-hint">آدرس کامل <code dir="ltr">https://…</code> یا مسیر نسبی داخل همین سایت. دکمه «شروع بازی» دانش‌آموز را به همین آدرس می‌برد.</small>' +
            '<span class="field-error" data-error-for="url"></span>' +
          '</label>' +

          '<div class="field field--full cover-field">' +
            '<span class="field-label">تصویر کاور بازی <small>(اختیاری)</small></span>' +
            '<div class="cover-uploader" data-cover-uploader>' +
              '<div class="cover-preview" data-cover-preview aria-live="polite">' + gamePreviewHtml(g.cover, g.type, g.id) + '</div>' +
              '<div class="cover-side">' +
                '<div class="cover-drop" data-cover-drop role="button" tabindex="0" aria-label="بارگذاری تصویر کاور بازی؛ تصویر را اینجا رها کن یا برای انتخاب فایل کلیک کن" aria-busy="false">' +
                  '<span class="cover-drop-icon" aria-hidden="true">' + icon('image') + '</span>' +
                  '<span class="cover-drop-copy"><b>بارگذاری تصویر کاور</b><small>تصویر را اینجا رها کن یا کلیک کن • JPG، PNG، WebP یا GIF • حداکثر ۸ مگابایت</small></span>' +
                  icon('upload', 'cover-drop-arrow') +
                '</div>' +
                '<input type="file" data-cover-input accept="image/png,image/jpeg,image/webp,image/gif" hidden>' +
                '<div class="cover-info">' +
                  '<span class="cover-status" data-cover-status>بدون کاور؛ کاور گرافیکی خودکار ساخته می‌شود.</span>' +
                  '<button type="button" class="btn btn-ghost btn-xs" data-cover-remove hidden>' + icon('trash') + ' حذف کاور</button>' +
                '</div>' +
                '<small class="field-hint">نسبت پیشنهادی ۱۶:۹ است؛ تصویر به‌صورت خودکار برش، بهینه و ذخیره می‌شود. بدون کاور، کاور گرافیکی خودکار با رنگ و آیکون نوع بازی ساخته می‌شود.</small>' +
              '</div>' +
            '</div>' +
            '<span class="field-error" data-error-for="cover"></span>' +
          '</div>' +

        '</div>' +

        '<div class="modal-actions modal-actions--sticky">' +
          '<button type="button" class="btn btn-ghost" data-modal-close="cancel">انصراف</button>' +
          '<button type="submit" class="btn btn-primary">' + icon(mode === 'edit' ? 'save' : 'plus') + '<span data-submit-label>' + (mode === 'edit' ? 'ذخیره تغییرات' : 'ثبت بازی') + '</span></button>' +
        '</div>' +
      '</form>';

    UI.openModal({
      title: mode === 'edit' ? 'ویرایش بازی' : 'ثبت بازی جدید',
      kicker: mode === 'edit' ? 'مدیریت بازی' : 'افزودن به کتابخانه',
      icon: mode === 'edit' ? 'edit' : 'plus',
      iconTone: 'accent',
      size: 'xl',
      body: body
    });

    const dialog = document.getElementById('modalDialog');
    const form = qs('[data-game-form]', dialog);
    if (!form) return;

    const fieldEl = function (name) { return form.elements.namedItem(name); };
    const nameInput = fieldEl('name');
    const lessonSelect = fieldEl('lessonId');
    const moduleSelect = fieldEl('moduleId');
    const typeSelect = fieldEl('type');
    const customTypeInput = fieldEl('customType');
    const customTypeWrap = qs('[data-custom-type-wrap]', form);
    const pageStartInput = fieldEl('pageStart');
    const pageEndInput = fieldEl('pageEnd');
    const coverInput = qs('[data-cover-input]', form);
    const coverDrop = qs('[data-cover-drop]', form);
    const coverPreview = qs('[data-cover-preview]', form);
    const coverStatus = qs('[data-cover-status]', form);
    const coverRemove = qs('[data-cover-remove]', form);
    const coverUploader = qs('[data-cover-uploader]', form);

    let pendingCover = g.cover || '';
    let coverProcessing = false;
    let submitLock = false;
    const idleSubmitText = mode === 'edit' ? 'ذخیره تغییرات' : 'ثبت بازی';
    const busySubmitText = mode === 'edit' ? 'در حال ذخیره…' : 'در حال ثبت…';

    function currentTypeLabel() {
      const value = typeSelect.value;
      if (value === '__custom__') return String(customTypeInput.value || '').trim();
      return value || '';
    }

    function refreshCoverPreview(statusMessage) {
      const palette = UI.coverPalette({ type: currentTypeLabel(), id: pendingGame ? pendingGame.id : 'preview' });
      coverPreview.style.setProperty('--cv-a', palette[0]);
      coverPreview.style.setProperty('--cv-b', palette[1]);
      coverPreview.style.setProperty('--cv-c', palette[2]);
      coverPreview.classList.toggle('has-image', Boolean(pendingCover));
      coverPreview.innerHTML = gamePreviewHtml(pendingCover, currentTypeLabel(), pendingGame ? pendingGame.id : '');
      coverRemove.hidden = !pendingCover;
      if (statusMessage) {
        coverStatus.textContent = statusMessage;
      } else if (pendingCover) {
        coverStatus.textContent = (pendingGame && pendingCover === pendingGame.cover) ? 'کاور فعلی بازی' : 'تصویر جدید آماده ذخیره است.';
      } else {
        coverStatus.textContent = 'بدون کاور؛ کاور گرافیکی خودکار ساخته می‌شود.';
      }
    }

    const pendingGame = game;

    function refreshCustomType() {
      const isCustom = typeSelect.value === '__custom__';
      customTypeWrap.hidden = !isCustom;
      customTypeInput.disabled = !isCustom;
      customTypeInput.required = isCustom;
    }

    refreshCustomType();
    refreshCoverPreview();

    /* --- انتخاب درس و پودمان --- */
    lessonSelect.addEventListener('change', function () {
      const currentData = store.get();
      const selectedLesson = store.getLesson(currentData, lessonSelect.value) || currentData.lessons[0];
      const mods = selectedLesson.modules.filter(function (m) { return !m.empty; });
      if (mods.length === 0) {
        moduleSelect.innerHTML = '<option value="">هیچ پودمانی در این درس وجود ندارد</option>';
        moduleSelect.disabled = true;
      } else {
        moduleSelect.disabled = false;
        moduleSelect.innerHTML = moduleOptionsFor(selectedLesson, null);
      }
      clearFieldError(form, 'lessonId');
      clearFieldError(form, 'moduleId');
    });
    moduleSelect.addEventListener('change', function () { clearFieldError(form, 'moduleId'); });

    /* --- نوع بازی --- */
    typeSelect.addEventListener('change', function () {
      clearFieldError(form, 'type');
      refreshCustomType();
      refreshCoverPreview();
      if (typeSelect.value === '__custom__') customTypeInput.focus();
    });
    customTypeInput.addEventListener('input', function () {
      clearFieldError(form, 'type');
      if (!pendingCover) refreshCoverPreview();
    });

    /* --- دشواری --- */
    qsa('input[name="difficulty"]', form).forEach(function (radio) {
      radio.addEventListener('change', function () { clearFieldError(form, 'difficulty'); });
    });
    qsa('input[name="status"]', form).forEach(function (radio) {
      radio.addEventListener('change', function () { clearFieldError(form, 'status'); });
    });

    /* --- صفحات کتاب --- */
    let lastAutoEnd = (String(pageStartInput.value).trim() && String(pageStartInput.value).trim() === String(pageEndInput.value).trim())
      ? String(pageEndInput.value) : null;
    pageEndInput.addEventListener('input', function () {
      lastAutoEnd = null;
      clearFieldError(form, 'pageEnd');
    });
    pageStartInput.addEventListener('input', function () {
      clearFieldError(form, 'pageStart');
      if (!pageEndInput.value.trim() || pageEndInput.value === lastAutoEnd) {
        pageEndInput.value = pageStartInput.value;
        lastAutoEnd = pageStartInput.value;
      }
    });

    /* --- بارگذاری کاور --- */
    async function acceptCoverFile(file) {
      if (!file || coverProcessing) return;
      clearFieldError(form, 'cover');
      coverProcessing = true;
      coverUploader.classList.add('is-processing');
      coverDrop.setAttribute('aria-busy', 'true');
      coverStatus.textContent = 'در حال بهینه‌سازی تصویر…';
      try {
        const result = await compressCover(file);
        pendingCover = result.dataUrl;
        refreshCoverPreview('تصویر بهینه شد (' + fa(Math.max(1, Math.round((result.dataUrl.length * 0.75) / 1024))) + ' کیلوبایت) و آماده ذخیره است.');
      } catch (err) {
        setFieldError(form, 'cover', err.message || 'بارگذاری تصویر ممکن نشد.', coverDrop);
        refreshCoverPreview();
      } finally {
        coverProcessing = false;
        coverUploader.classList.remove('is-processing');
        coverDrop.setAttribute('aria-busy', 'false');
        coverInput.value = '';
      }
    }

    coverDrop.addEventListener('click', function () {
      if (!coverProcessing) coverInput.click();
    });
    coverDrop.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!coverProcessing) coverInput.click();
      }
    });
    coverInput.addEventListener('change', function () {
      const file = coverInput.files && coverInput.files[0];
      acceptCoverFile(file);
    });
    ['dragenter', 'dragover'].forEach(function (evtName) {
      coverDrop.addEventListener(evtName, function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (!coverProcessing) coverDrop.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend'].forEach(function (evtName) {
      coverDrop.addEventListener(evtName, function (event) {
        event.preventDefault();
        coverDrop.classList.remove('is-dragover');
      });
    });
    coverDrop.addEventListener('drop', function (event) {
      event.preventDefault();
      event.stopPropagation();
      coverDrop.classList.remove('is-dragover');
      const files = event.dataTransfer && event.dataTransfer.files;
      const file = files && files[0] ? files[0] : null;
      acceptCoverFile(file);
    });
    ['dragover', 'drop'].forEach(function (evtName) {
      form.addEventListener(evtName, function (event) {
        const insideDrop = event.target.closest && event.target.closest('[data-cover-drop]');
        if (!insideDrop) event.preventDefault();
      });
    });
    coverRemove.addEventListener('click', function () {
      if (coverProcessing) return;
      pendingCover = '';
      clearFieldError(form, 'cover');
      refreshCoverPreview();
    });

    /* --- اعتبارسنجی --- */
    function collectValues() {
      clearFormFeedback(form);
      let firstInvalid = null;
      function fail(key, message, element) {
        setFieldError(form, key, message, element || null);
        if (!firstInvalid) firstInvalid = element || null;
      }

      const name = String(nameInput.value || '').trim();
      if (!name) fail('name', 'نام بازی را وارد کن.', nameInput);

      const description = String(fieldEl('description').value || '').trim();
      if (!description) fail('description', 'توضیح کوتاه بازی را وارد کن.', fieldEl('description'));

      const topic = String(fieldEl('topic').value || '').trim();
      if (!topic) fail('topic', 'عنوان مبحث یا موضوع آموزشی را وارد کن.', fieldEl('topic'));

      const chosenLesson = store.getLesson(store.get(), lessonSelect.value);
      if (!chosenLesson) fail('lessonId', 'درس معتبر انتخاب کن.', lessonSelect);

      const chosenModule = chosenLesson ? chosenLesson.modules.find(function (m) { return m.id === moduleSelect.value; }) : null;
      if (!chosenModule || chosenModule.empty) {
        fail('moduleId', chosenLesson && chosenLesson.modules.some(function (m) { return !m.empty; })
          ? 'پودمان مقصد را انتخاب کن.'
          : 'در این درس هنوز پودمانی وجود ندارد؛ ابتدا یک پودمان اضافه کن.', moduleSelect);
      }

      const difficultyInput = form.querySelector('input[name="difficulty"]:checked');
      const difficulty = difficultyInput ? difficultyInput.value : '';
      if (!DIFF[difficulty]) {
        fail('difficulty', 'سطح دشواری بازی را انتخاب کن.', form.querySelector('input[name="difficulty"]'));
      }

      let type = String(typeSelect.value || '');
      if (!type) {
        fail('type', 'نوع بازی را انتخاب کن.', typeSelect);
      } else if (type === '__custom__') {
        type = String(customTypeInput.value || '').trim();
        if (!type) fail('type', 'عنوان نوع بازی دلخواه را وارد کن.', customTypeInput);
        else if (type.length > 40) fail('type', 'عنوان نوع دلخواه حداکثر ۴۰ نویسه باشد.', customTypeInput);
      }

      const startRaw = U.toEnglishDigits(String(pageStartInput.value || '').trim());
      const endRaw = U.toEnglishDigits(String(pageEndInput.value || '').trim());
      let pageStart = null;
      let pageEnd = null;
      if (!/^\d+$/.test(startRaw)) {
        fail('pageStart', 'شماره صفحه شروع را درست وارد کن؛ مثلاً ۲۴.', pageStartInput);
      } else {
        pageStart = parseInt(startRaw, 10);
        if (pageStart < 1 || pageStart > 9999) fail('pageStart', 'شماره صفحه شروع باید بین ۱ تا ۹۹۹۹ باشد.', pageStartInput);
      }
      if (!/^\d+$/.test(endRaw)) {
        fail('pageEnd', 'شماره صفحه پایان را درست وارد کن؛ مثلاً ۳۱.', pageEndInput);
      } else {
        pageEnd = parseInt(endRaw, 10);
        if (pageEnd < 1 || pageEnd > 9999) fail('pageEnd', 'شماره صفحه پایان باید بین ۱ تا ۹۹۹۹ باشد.', pageEndInput);
      }
      if (pageStart && pageEnd && pageEnd < pageStart) {
        fail('pageEnd', 'صفحه پایان نباید کمتر از صفحه شروع باشد.', pageEndInput);
      }

      const statusInput = form.querySelector('input[name="status"]:checked');
      const status = statusInput ? statusInput.value : '';
      if (status !== 'active' && status !== 'inactive') {
        fail('status', 'وضعیت انتشار را انتخاب کن.', form.querySelector('input[name="status"]'));
      }

      const urlRaw = String(fieldEl('url').value || '').trim();
      const urlCheck = U.validateGameUrl(urlRaw);
      if (!urlCheck.valid) fail('url', urlCheck.message, fieldEl('url'));

      if (coverProcessing) {
        fail('cover', 'تصویر کاور هنوز در حال پردازش است؛ چند لحظه صبر کن.', coverDrop);
      }

      if (firstInvalid) {
        showFormAlert(form, 'لطفاً موارد مشخص‌شده را کامل یا اصلاح کن.');
        if (firstInvalid.focus) firstInvalid.focus();
        return null;
      }

      return {
        name: name,
        description: description,
        topic: topic,
        lessonId: chosenLesson.id,
        moduleId: chosenModule.id,
        difficulty: difficulty,
        type: type,
        pageStart: pageStart,
        pageEnd: pageEnd,
        status: status,
        url: urlCheck.value,
        cover: pendingCover
      };
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitLock) return;
      if (coverProcessing) {
        setFieldError(form, 'cover', 'تصویر کاور هنوز در حال پردازش است؛ چند لحظه صبر کن.', coverDrop);
        showFormAlert(form, 'تصویر کاور هنوز آماده نشده است.');
        return;
      }
      const values = collectValues();
      if (!values) return;

      submitLock = true;
      setSubmitting(form, true, idleSubmitText, busySubmitText);

      try {
        store.commit(function (draft) {
          const targetLesson = store.getLesson(draft, values.lessonId);
          if (!targetLesson) throw new Error('درس انتخاب‌شده پیدا نشد.');
          const targetModule = targetLesson.modules.find(function (m) { return m.id === values.moduleId; });
          if (!targetModule || targetModule.empty) throw new Error('پودمان انتخاب‌شده پیدا نشد یا هنوز ایجاد نشده است.');

          if (mode === 'edit' && pendingGame) {
            draft.lessons.forEach(function (l) {
              l.modules.forEach(function (m) {
                m.games = m.games.filter(function (item) { return item.id !== pendingGame.id; });
              });
            });
          }

          const now = new Date().toISOString();
          targetModule.games.push({
            id: mode === 'edit' && pendingGame ? pendingGame.id : U.uid('g'),
            name: values.name,
            description: values.description,
            topic: values.topic,
            pageStart: values.pageStart,
            pageEnd: values.pageEnd,
            url: values.url,
            cover: values.cover,
            difficulty: values.difficulty,
            type: values.type,
            status: values.status,
            createdAt: mode === 'edit' && pendingGame ? pendingGame.createdAt : now,
            updatedAt: now
          });
        });

        UI.closeModal('saved');
        if (mode === 'edit') {
          toast('بازی «' + values.name + '» با موفقیت ویرایش شد.', 'success');
        } else if (values.status === 'active') {
          toast('بازی «' + values.name + '» ثبت و فعال شد و از این پس در کتابخانه دانش‌آموزان نمایش داده می‌شود.', 'success', 'بازی ثبت شد');
        } else {
          toast('بازی «' + values.name + '» به‌صورت غیرفعال (پیش‌نویس) ثبت شد و فعلاً برای دانش‌آموزان نمایش داده نمی‌شود.', 'success', 'بازی ثبت شد');
        }
      } catch (err) {
        submitLock = false;
        setSubmitting(form, false, idleSubmitText, busySubmitText);
        showFormAlert(form, err.message || 'ذخیره بازی ممکن نشد. دوباره تلاش کن.');
      }
    });
  }

  /* =========================================================
     خروجی، بازیابی و بازنشانی داده‌ها
     ========================================================= */

  function exportJson() {
    try {
      const data = store.exportData();
      const content = JSON.stringify(data, null, 2);
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const now = new Date();
      const pad = function (n) { return String(n).padStart(2, '0'); };
      const stamp = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'game-academy-backup-' + stamp + '.json';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);

      const all = store.flattenGames(data, { includeInactive: true });
      const active = all.filter(function (item) { return item.game.status === 'active'; }).length;
      const inactive = all.length - active;
      toast('فایل پشتیبان شامل ' + fa(data.lessons.length) + ' درس، ' + fa(data.lessons.length * C.SLOTS_PER_LESSON) + ' جایگاه پودمان و ' + fa(all.length) + ' بازی (' + fa(active) + ' فعال، ' + fa(inactive) + ' غیرفعال) ساخته و دانلود شد.', 'success', 'خروجی JSON آماده شد');
    } catch (err) {
      toast(err.message || 'ساخت خروجی JSON ممکن نشد.', 'error', 'خروجی ناموفق بود');
    }
  }

  async function handleImportFile(file, input, root) {
    if (!file) return;
    const importBtn = root ? qs('[data-admin-import]', root) : null;
    const setImportBusy = function (busy) {
      if (!importBtn || !importBtn.isConnected) return;
      importBtn.disabled = busy;
      importBtn.classList.toggle('is-loading', busy);
    };

    setImportBusy(true);
    try {
      if (file.size > 25 * 1024 * 1024) {
        throw new Error('حجم فایل بیشتر از ۲۵ مگابایت است. فایل پشتیبان باید حاوی اطلاعات سایت باشد، نه فایل‌های دیگر.');
      }

      let text;
      try {
        text = await file.text();
      } catch (err) {
        throw new Error('خواندن فایل ممکن نشد. دوباره تلاش کن یا فایل دیگری انتخاب کن.');
      }

      let parsed;
      try {
        parsed = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
      } catch (err) {
        throw new Error('فایل انتخاب‌شده یک فایل JSON معتبر نیست. مطمئن شو خروجی گرفته‌شده از همین پنل را انتخاب کرده‌ای.');
      }

      let clean;
      try {
        clean = store.sanitizeData(parsed, { strict: true });
      } catch (err) {
        throw new Error('فایل قابل بازیابی نیست:\n' + err.message);
      }

      const importedGames = store.flattenGames(clean, { includeInactive: true });
      const importedActive = importedGames.filter(function (item) { return item.game.status === 'active'; }).length;
      const importedInactive = importedGames.length - importedActive;
      const importedModules = store.flattenModules(clean).filter(function (item) { return !item.module.empty; }).length;

      const confirmed = await UI.confirm({
        title: 'بازیابی اطلاعات از فایل پشتیبان؟',
        kicker: 'بازیابی JSON',
        icon: 'upload',
        tone: 'primary',
        messageHtml: 'اطلاعات فعلی سایت (همه پودمان‌ها، بازی‌ها و کاورها) با محتوای این فایل جایگزین می‌شود. این عملیات قابل بازگشت نیست؛ اگر اطلاعات فعلی مهم است، ابتدا از آن خروجی بگیر.',
        detail: 'فایل «' + file.name + '» شامل ' + fa(clean.lessons.length) + ' درس، ' + fa(importedModules) + ' پودمان فعال و ' + fa(importedGames.length) + ' بازی (' + fa(importedActive) + ' فعال، ' + fa(importedInactive) + ' غیرفعال) است.',
        confirmLabel: 'بازیابی و جایگزینی',
        cancelLabel: 'انصراف'
      });

      if (!confirmed) {
        toast('بازیابی لغو شد؛ اطلاعات فعلی تغییری نکرد.', 'info', 'بازیابی لغو شد');
        return;
      }

      const prevLessonId = adminUI.lessonId;
      const prevGames = Object.assign({}, adminUI.games);
      adminUI.lessonId = clean.lessons[0].id;
      resetAdminFilters();
      try {
        store.importData(parsed);
      } catch (err) {
        adminUI.lessonId = prevLessonId;
        adminUI.games = prevGames;
        throw err;
      }

      toast('اطلاعات با موفقیت بازیابی شد: ' + fa(importedModules) + ' پودمان فعال و ' + fa(importedGames.length) + ' بازی جایگزین اطلاعات قبلی شد.', 'success', 'بازیابی کامل شد');
    } catch (err) {
      toast(err.message || 'بازیابی فایل ممکن نشد.', 'error', 'بازیابی ناموفق بود');
    } finally {
      setImportBusy(false);
      if (input) input.value = '';
    }
  }

  async function resetAllData() {
    const confirmed = await UI.confirm({
      title: 'بازنشانی کامل اطلاعات سایت؟',
      kicker: 'بازگشت به اطلاعات پیش‌فرض',
      icon: 'refresh',
      tone: 'danger',
      messageHtml: 'همه پودمان‌ها، بازی‌ها، کاورها و تغییرات ذخیره‌شده پاک می‌شوند و اطلاعات نمونه اولیه (۱۰ پودمان و بدون بازی) جایگزین می‌شود. این عملیات قابل بازگشت نیست.',
      detail: 'اگر می‌خواهی اطلاعات فعلی را نگه داری، پیش از بازنشانی از «خروجی JSON» فایل پشتیبان بگیر.',
      confirmLabel: 'بازنشانی به اطلاعات پیش‌فرض',
      cancelLabel: 'انصراف'
    });
    if (!confirmed) return;

    const prevLessonId = adminUI.lessonId;
    const prevGames = Object.assign({}, adminUI.games);
    const seed = store.buildSeed();
    try {
      adminUI.lessonId = seed.lessons[0].id;
      resetAdminFilters();
      try {
        store.reset();
      } catch (err) {
        adminUI.lessonId = prevLessonId;
        adminUI.games = prevGames;
        throw err;
      }
      toast('اطلاعات سایت به حالت پیش‌فرض بازگشت: ۱۰ پودمان نمونه و بدون بازی. حالا می‌توانی عنوان پودمان‌ها را مطابق کتاب وارد کنی.', 'success', 'بازنشانی انجام شد');
    } catch (err) {
      toast(err.message || 'بازنشانی اطلاعات ممکن نشد.', 'error');
    }
  }

  /* =========================================================
     Export
     ========================================================= */

  function render(route) {
    const data = store.get();
    normalizeAdminUI(data);
    if (route && route.tab === 'games') return renderGames(data);
    return renderModules(data);
  }

  GA.admin = {
    render: render,
    resetFilters: resetAdminFilters
  };
})();
