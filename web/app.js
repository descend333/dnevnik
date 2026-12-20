/* Школьный дневник — клиентское PWA без сборщиков и внешних библиотек. */
(() => {
  'use strict';

  const STORAGE_KEYS = {
    data: 'schoolDiary.data.v1',
    origin: 'schoolDiary.origin.v1',
    local: 'schoolDiary.local.v1',
    settings: 'schoolDiary.settings.v1'
  };
  const TAB_IDS = ['schedule', 'homework', 'events', 'settings'];
  const MAX_LENGTH = { room: 40, theme: 160, note: 600 };
  const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
  const MAX_WALLPAPER_BYTES = 15 * 1024 * 1024;
  const THEME_IDS = ['light', 'dark', 'glass'];
  const THEME_COLORS = { light: '#F2F3F7', dark: '#0b1119', glass: '#0b1324' };
  const WALLPAPER_DIM_DEFAULT = 35;
  const WALLPAPER_DIM_MAX = 70;
  const WALLPAPER_DB_NAME = 'schoolDiaryAppearance';
  const WALLPAPER_DB_VERSION = 1;
  const WALLPAPER_STORE = 'wallpapers';
  const WALLPAPER_RECORD_ID = 'current';

  const MONTHS_NOM = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
  ];
  const WEEKDAY_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  const MONTHS_GEN = [
    'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
    'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
  ];
  const MONTHS_SHORT = [
    'янв.', 'февр.', 'мар.', 'апр.', 'мая', 'июн.',
    'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'
  ];
  const MONTHS_BADGE = [
    'янв', 'фев', 'мар', 'апр', 'май', 'июн',
    'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'
  ];
  const WEEKDAYS = [
    'воскресенье', 'понедельник', 'вторник', 'среда',
    'четверг', 'пятница', 'суббота'
  ];
  const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const HW_FILTERS = [
    { id: 'todo', label: 'К выполнению' },
    { id: 'done', label: 'Выполненные' },
    { id: 'all', label: 'Все' }
  ];

  const ICONS = {
    calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M8 2.5v4M16 2.5v4M3 9.5h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/></svg>',
    clipboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17.5" rx="2.5"/><path d="M9 4.5V3.5h6v1"/><path d="m8.8 11.2 2.1 2.1 4.2-4.2"/><path d="M9 17.5h6"/></svg>',
    pencil: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    chevronLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M5 21h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10.5 18h3"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-4.5-4.5L7 20"/></svg>',
    sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/><path d="M19 16l.7 2.1L22 19l-2.3.9L19 22l-.7-2.1L16 19l2.3-.9Z"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5.5h4V20"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.8 7.2-4.4M8.4 13.2l7.2 4.4"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    runner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="1.9"/><path d="m13.2 8.2-3.4 2.1 1.4 3.2-3.1 2.4"/><path d="m12.8 9.6 2.7 2.2 2.9-.4"/><path d="m11.2 13.5 2.9 2.4-.9 3.8"/><path d="m9.6 15.7-2.9 3.4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>'
  };

  const els = {};
  let toastTimer = null;
  let installPrompt = null;
  let lastFocused = null;
  let activeLessonId = null;
  let wallpaperObjectUrl = null;

  const state = {
    data: null,
    dataOrigin: null,
    loading: true,
    refreshing: false,
    remoteFailed: false,
    lastError: '',
    online: typeof navigator.onLine === 'boolean' ? navigator.onLine : true,
    local: { homeworkDone: {}, lessonEdits: {} },
    settings: { theme: 'light', wallpaperDim: WALLPAPER_DIM_DEFAULT, newYear: false },
    wallpaper: { supported: true, loaded: false, busy: false, url: '', name: '', size: 0, error: '' },
    tab: 'schedule',
    weekStart: null,
    selectedDate: null,
    hwWeekStart: null,
    hwFilter: 'todo',
    menu: null,
    monthPicker: null,
    renderedDay: null
  };

  // ------------------------------------------------------------------ DOM и общие помощники

  function icon(name, className) {
    const template = document.createElement('template');
    template.innerHTML = ICONS[name] || '';
    const node = template.content.firstElementChild;
    if (node && className) node.setAttribute('class', className);
    return node;
  }

  function appendChildren(el, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      el.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  }

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === false) continue;
        if (key === 'class') el.className = value;
        else if (key === 'dataset') {
          for (const [dataKey, dataValue] of Object.entries(value)) {
            if (dataValue !== null && dataValue !== undefined) el.dataset[dataKey] = String(dataValue);
          }
        } else if (key.startsWith('on') && typeof value === 'function') {
          el.addEventListener(key.slice(2).toLowerCase(), value);
        } else if (key === 'value') {
          el.value = value;
        } else if (key === 'checked' || key === 'disabled' || key === 'selected') {
          el[key] = Boolean(value);
        } else if (value === true) {
          el.setAttribute(key, '');
        } else {
          el.setAttribute(key, String(value));
        }
      }
    }
    appendChildren(el, children);
    return el;
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_error) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_error) {
      return false;
    }
  }

  function warnStorageOnce() {
    showToast('Не удалось сохранить данные в браузере: локальное хранилище недоступно или переполнено.', {
      tone: 'error',
      duration: 5000
    });
  }

  // ------------------------------------------------------------------ Дата и время

  function pad2(value) {
    return String(value).padStart(2, '0');
  }

  function ymd(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function todayISO() {
    return ymd(new Date());
  }

  function parseISO(value) {
    if (typeof value !== 'string') return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
  }

  function addDaysISO(iso, days) {
    const date = parseISO(iso);
    if (!date) return iso;
    date.setDate(date.getDate() + days);
    return ymd(date);
  }

  function diffDays(fromISO, toISO) {
    const from = parseISO(fromISO);
    const to = parseISO(toISO);
    if (!from || !to) return null;
    const fromUTC = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
    const toUTC = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
    return Math.round((toUTC - fromUTC) / 86400000);
  }

  function mondayOf(iso) {
    const date = parseISO(iso) || new Date();
    const base = ymd(date);
    const weekday = date.getDay();
    return addDaysISO(base, weekday === 0 ? -6 : 1 - weekday);
  }

  function weekdayName(iso, short = false) {
    const date = parseISO(iso);
    if (!date) return '';
    return (short ? WEEKDAYS_SHORT : WEEKDAYS)[date.getDay()];
  }

  function formatDayLong(iso, options = {}) {
    const date = parseISO(iso);
    if (!date) return '';
    const { year = false, weekday = true, capitalize = false } = options;
    const dayPart = `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}${year ? ` ${date.getFullYear()}` : ''}`;
    const text = weekday ? `${weekdayName(iso)}, ${dayPart}` : dayPart;
    return capitalize ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  function formatDateShort(iso, options = {}) {
    const date = parseISO(iso);
    if (!date) return '';
    return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}${options.year ? ` ${date.getFullYear()}` : ''}`;
  }

  function formatRangeShort(startISO, endISO) {
    const start = parseISO(startISO);
    const end = parseISO(endISO);
    if (!start) return '';
    if (!end || endISO === startISO) return formatDateShort(startISO);
    const startShort = `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]}`;
    const endShort = `${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`;
    if (start.getFullYear() !== end.getFullYear()) {
      return `${startShort} ${start.getFullYear()} — ${endShort} ${end.getFullYear()}`;
    }
    return `${startShort} — ${endShort}`;
  }

  function weekRangeLabel(weekStart) {
    const start = parseISO(weekStart);
    const end = parseISO(addDaysISO(weekStart, 6));
    if (!start || !end) return '';
    if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
      return `${start.getDate()}–${end.getDate()} ${MONTHS_GEN[end.getMonth()]} ${end.getFullYear()}`;
    }
    if (start.getFullYear() === end.getFullYear()) {
      return `${start.getDate()} ${MONTHS_GEN[start.getMonth()]} — ${end.getDate()} ${MONTHS_GEN[end.getMonth()]} ${end.getFullYear()}`;
    }
    return `${formatDateShort(weekStart, { year: true })} — ${formatDateShort(addDaysISO(weekStart, 6), { year: true })}`;
  }

  function plural(count, one, few, many) {
    const abs = Math.abs(count) % 100;
    const last = abs % 10;
    if (abs > 10 && abs < 20) return many;
    if (last > 1 && last < 5) return few;
    if (last === 1) return one;
    return many;
  }

  function lessonsWord(count) {
    return `${count} ${plural(count, 'урок', 'урока', 'уроков')}`;
  }

  function tasksWord(count) {
    return `${count} ${plural(count, 'задание', 'задания', 'заданий')}`;
  }

  function eventsWord(count) {
    return `${count} ${plural(count, 'событие', 'события', 'событий')}`;
  }

  function formatUpdated(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const datePart = `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}${date.getFullYear() !== now.getFullYear() ? ` ${date.getFullYear()}` : ''}, ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
    const diffMinutes = Math.floor((now.getTime() - date.getTime()) / 60000);
    let relative = '';
    if (diffMinutes >= 0 && diffMinutes < 1) relative = 'только что';
    else if (diffMinutes >= 1 && diffMinutes < 60) {
      relative = `${diffMinutes} ${plural(diffMinutes, 'минуту', 'минуты', 'минут')} назад`;
    } else if (diffMinutes >= 60 && diffMinutes < 1440) {
      const hours = Math.floor(diffMinutes / 60);
      relative = `${hours} ${plural(hours, 'час', 'часа', 'часов')} назад`;
    } else if (diffMinutes >= 1440 && diffMinutes < 7 * 1440) {
      const days = Math.floor(diffMinutes / 1440);
      relative = `${days} ${plural(days, 'день', 'дня', 'дней')} назад`;
    }
    return relative ? `${datePart} (${relative})` : datePart;
  }

  // ------------------------------------------------------------------ Подготовка и проверка данных

  function pick(obj, ...keys) {
    for (const key of keys) {
      const value = obj[key];
      if (value !== undefined && value !== null && value !== '') return value;
    }
    return undefined;
  }

  function oneLine(value, maxLength) {
    if (typeof value === 'number') value = String(value);
    if (typeof value !== 'string') return '';
    return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
  }

  function multiLine(value, maxLength) {
    if (typeof value !== 'string') return '';
    return value.replace(/\r\n?/g, '\n').trim().slice(0, maxLength);
  }

  function normDate(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      const millis = value > 1e12 ? value : value * 1000;
      const date = new Date(millis);
      return Number.isNaN(date.getTime()) ? '' : ymd(date);
    }
    if (typeof value !== 'string') return '';
    const text = value.trim();
    if (!text) return '';
    let match = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(text);
    if (match) {
      const year = Number(match[1]);
      if (year < 2000 || year > 2100) return '';
      const iso = `${match[1]}-${pad2(Number(match[2]))}-${pad2(Number(match[3]))}`;
      return parseISO(iso) ? iso : '';
    }
    match = /(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(text);
    if (match) {
      const year = Number(match[3]);
      if (year < 2000 || year > 2100) return '';
      const iso = `${match[3]}-${pad2(Number(match[2]))}-${pad2(Number(match[1]))}`;
      return parseISO(iso) ? iso : '';
    }
    return '';
  }

  function normTime(value) {
    if (typeof value !== 'string') return '';
    const match = /(?:^|\D)(\d{1,2}):(\d{2})(?::\d{2})?(?!\d)/.exec(value.trim());
    if (!match) return '';
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
    return `${pad2(hours)}:${pad2(minutes)}`;
  }

  function safeUrl(value) {
    if (typeof value !== 'string') return '';
    const raw = value.trim();
    if (!raw) return '';
    try {
      const url = new URL(raw, window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (_error) {
      return '';
    }
    return '';
  }

  function hashString(text) {
    let hash = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function uniqueId(used, rawId, prefix, fallbackSeed) {
    let id = typeof rawId === 'string' || typeof rawId === 'number' ? String(rawId).trim() : '';
    if (!id) id = `${prefix}-${hashString(fallbackSeed)}`;
    if (!used.has(id)) {
      used.add(id);
      return id;
    }
    let suffix = 2;
    while (used.has(`${id}-${suffix}`)) suffix += 1;
    const unique = `${id}-${suffix}`;
    used.add(unique);
    return unique;
  }

  function prepareData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('ожидается JSON-объект дневника');
    }
    if (!Array.isArray(raw.lessons) || !Array.isArray(raw.homework) || !Array.isArray(raw.events)) {
      throw new Error('в файле нет массивов lessons, homework и events');
    }

    const lessonIds = new Set();
    const lessons = [];
    raw.lessons.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const date = normDate(pick(item, 'date', 'lesson_date', 'start_date', 'start_datetime'));
      if (!date) return;
      const start = normTime(pick(item, 'start', 'start_time', 'start_datetime', 'begin_datetime'));
      const end = normTime(pick(item, 'end', 'end_time', 'end_datetime', 'finish_datetime'));
      const subject = oneLine(pick(item, 'subject', 'subject_name', 'title'), 80) || 'Урок';
      const room = oneLine(pick(item, 'room', 'cabinet', 'classroom'), MAX_LENGTH.room);
      let teacher = pick(item, 'teacher', 'teacher_fio', 'teacher_name');
      if (teacher && typeof teacher === 'object') {
        teacher = [
          teacher.lastname || teacher.last_name,
          teacher.firstname || teacher.first_name,
          teacher.patronymic || teacher.middle_name
        ].filter((part) => typeof part === 'string' && part.trim()).join(' ');
      }
      const theme = oneLine(pick(item, 'theme', 'topic', 'lesson_theme'), MAX_LENGTH.theme);
      const baseNote = multiLine(pick(item, 'note', 'customNote'), MAX_LENGTH.note);
      const rawId = pick(item, 'id', 'lesson_id');
      const id = uniqueId(
        lessonIds,
        rawId,
        'l',
        `${date}|${start}|${subject}|${room}|${index}`
      );
      lessons.push({
        id,
        date,
        start,
        end,
        subject,
        room,
        teacher: oneLine(teacher, 90),
        theme,
        note: baseNote
      });
    });
    lessons.sort((a, b) =>
      a.date.localeCompare(b.date) ||
      (a.start || '99:99').localeCompare(b.start || '99:99') ||
      a.subject.localeCompare(b.subject, 'ru')
    );

    const hwIds = new Set();
    const homework = [];
    raw.homework.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const subjectRaw = oneLine(pick(item, 'subject', 'subject_name'), 80);
      const text = multiLine(pick(item, 'text', 'description', 'task'), 4000);
      const dueDate = normDate(pick(item, 'dueDate', 'due_date', 'plan_ready_date', 'deadline'));
      const issueDate = normDate(pick(item, 'issueDate', 'issue_date'));
      const lessonId = oneLine(pick(item, 'lessonId', 'lesson_id'), 80);
      const materials = [];
      if (Array.isArray(item.materials)) {
        for (const material of item.materials) {
          if (materials.length >= 20) break;
          let name = '';
          let urlRaw = '';
          if (typeof material === 'string') name = material;
          else if (material && typeof material === 'object') {
            name = pick(material, 'name', 'title', 'filename');
            urlRaw = pick(material, 'url', 'link', 'href');
          }
          const cleanName = oneLine(name, 140);
          const url = safeUrl(urlRaw);
          if (!cleanName && !url) continue;
          materials.push({ name: cleanName || 'Материал', url });
        }
      }
      if (!subjectRaw && !text && !materials.length) return;
      const rawId = pick(item, 'id', 'homework_id', 'homeworks_id');
      const id = uniqueId(
        hwIds,
        rawId,
        'h',
        `${subjectRaw}|${dueDate}|${text}|${index}`
      );
      homework.push({
        id,
        subject: subjectRaw || 'Без предмета',
        text,
        dueDate,
        issueDate,
        lessonId,
        materials
      });
    });
    homework.sort((a, b) =>
      (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99') ||
      a.subject.localeCompare(b.subject, 'ru') ||
      a.text.localeCompare(b.text, 'ru')
    );

    const eventIds = new Set();
    const events = [];
    raw.events.forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const title = oneLine(pick(item, 'title', 'event_name', 'name'), 140) || 'Событие';
      const description = multiLine(pick(item, 'description', 'event_description'), 2000);
      const startDate = normDate(pick(item, 'startDate', 'start_date', 'event_date', 'date'));
      let endDate = normDate(pick(item, 'endDate', 'end_date'));
      if (!endDate) endDate = startDate;
      if (startDate && endDate && endDate < startDate) endDate = startDate;
      const startTime = normTime(pick(item, 'startTime', 'start_time'));
      const endTime = normTime(pick(item, 'endTime', 'end_time'));
      const type = oneLine(pick(item, 'type', 'event_type', 'event_type_name'), 60);
      const location = oneLine(pick(item, 'location', 'place', 'address', 'room'), 100);
      if (!startDate && !description) return;
      const rawId = pick(item, 'id', 'event_id');
      const id = uniqueId(
        eventIds,
        rawId,
        'e',
        `${title}|${startDate}|${startTime}|${location}|${index}`
      );
      events.push({
        id,
        title,
        description,
        startDate,
        endDate,
        startTime,
        endTime,
        type,
        location
      });
    });
    events.sort((a, b) =>
      (a.startDate || '9999-99-99').localeCompare(b.startDate || '9999-99-99') ||
      (a.startTime || '99:99').localeCompare(b.startTime || '99:99') ||
      a.title.localeCompare(b.title, 'ru')
    );

    let updatedAt = null;
    if (typeof raw.updatedAt === 'string' && !Number.isNaN(new Date(raw.updatedAt).getTime())) {
      updatedAt = raw.updatedAt;
    }
    return {
      updatedAt,
      demo: raw.demo === true,
      lessons,
      homework,
      events
    };
  }

  function sanitizeLocal(raw) {
    const clean = { homeworkDone: {}, lessonEdits: {} };
    if (!raw || typeof raw !== 'object') return clean;
    if (raw.homeworkDone && typeof raw.homeworkDone === 'object' && !Array.isArray(raw.homeworkDone)) {
      for (const [id, done] of Object.entries(raw.homeworkDone)) {
        if (done === true && typeof id === 'string' && id) clean.homeworkDone[id] = true;
      }
    }
    if (raw.lessonEdits && typeof raw.lessonEdits === 'object' && !Array.isArray(raw.lessonEdits)) {
      for (const [id, edit] of Object.entries(raw.lessonEdits)) {
        if (!id || !edit || typeof edit !== 'object' || Array.isArray(edit)) continue;
        const overlay = {};
        if (typeof edit.room === 'string' && edit.room.trim()) overlay.room = oneLine(edit.room, MAX_LENGTH.room);
        if (typeof edit.theme === 'string' && edit.theme.trim()) overlay.theme = oneLine(edit.theme, MAX_LENGTH.theme);
        if (typeof edit.note === 'string' && edit.note.trim()) overlay.note = multiLine(edit.note, MAX_LENGTH.note);
        if (Object.keys(overlay).length) clean.lessonEdits[id] = overlay;
      }
    }
    return clean;
  }

  function persistLocal() {
    const saved = writeJSON(STORAGE_KEYS.local, state.local);
    if (!saved) warnStorageOnce();
    return saved;
  }

  function persistSettings() {
    writeJSON(STORAGE_KEYS.settings, state.settings);
  }

  // ------------------------------------------------------------------ Локальные отметки и правки

  function isHomeworkDone(id) {
    return state.local.homeworkDone[id] === true;
  }

  function effectiveLesson(lesson) {
    const edit = state.local.lessonEdits[lesson.id];
    if (!edit) return lesson;
    return {
      ...lesson,
      room: edit.room !== undefined ? edit.room : lesson.room,
      theme: edit.theme !== undefined ? edit.theme : lesson.theme,
      note: edit.note !== undefined ? edit.note : lesson.note,
      edited: true
    };
  }

  function allEffectiveLessons() {
    if (!state.data) return [];
    return state.data.lessons.map(effectiveLesson);
  }

  function localCounts() {
    return {
      done: Object.keys(state.local.homeworkDone).length,
      edits: Object.keys(state.local.lessonEdits).length
    };
  }

  function capitalize(text) {
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
  }

  // ------------------------------------------------------------------ Отрисовка: общие элементы

  function pageHead(eyebrow, title, sub) {
    return h(
      'header',
      { class: 'page-head' },
      h('p', { class: 'eyebrow' }, eyebrow),
      h('h1', { class: 'page-title' }, title),
      sub ? h('p', { class: 'page-sub' }, sub) : null
    );
  }

  function renderNoData() {
    const isLoading = state.loading;
    const content = h(
      'section',
      { class: 'empty-state', 'aria-live': 'polite' },
      h('div', { class: 'empty-icon' }, icon('calendar')),
      h('h1', { class: 'empty-title' }, isLoading ? 'Загружаем дневник…' : 'Данных пока нет'),
      h(
        'p',
        { class: 'empty-text' },
        isLoading
          ? 'Проверяем data.json рядом с приложением.'
          : 'Запустите sync/sync.py, чтобы обновить data.json, или импортируйте готовый файл в настройках. После первой загрузки дневник будет открываться офлайн.'
      ),
      !isLoading && state.lastError
        ? h('p', { class: 'empty-error' }, `Не удалось загрузить data.json: ${state.lastError}`)
        : null,
      !isLoading
        ? h(
            'div',
            { class: 'btn-row' },
            h(
              'button',
              { class: 'btn btn-primary', type: 'button', onclick: () => switchTab('settings') },
              'Открыть настройки'
            ),
            h(
              'button',
              { class: 'btn btn-ghost', type: 'button', onclick: () => loadRemoteData(true) },
              icon('refresh'),
              'Повторить загрузку'
            )
          )
        : null
    );
    return h('div', { class: 'empty-view' }, content);
  }

  function renderEventCard(event) {
    const start = parseISO(event.startDate) || parseISO(event.endDate);
    const day = start ? String(start.getDate()) : '—';
    const month = start ? MONTHS_BADGE[start.getMonth()] : '';
    const meta = [];
    if (event.startTime || event.endTime) {
      meta.push(
        h(
          'span',
          { class: 'event-meta-item' },
          icon('clock'),
          [event.startTime, event.endTime].filter(Boolean).join('–')
        )
      );
    }
    if (event.startDate && event.endDate && event.endDate !== event.startDate) {
      meta.push(
        h(
          'span',
          { class: 'event-meta-item' },
          icon('calendar'),
          formatRangeShort(event.startDate, event.endDate)
        )
      );
    }
    if (event.location) {
      meta.push(h('span', { class: 'event-meta-item' }, icon('pin'), event.location));
    }

    return h(
      'article',
      { class: 'event-card' },
      h(
        'div',
        { class: 'event-date' },
        h('span', { class: 'event-day' }, day),
        month ? h('span', { class: 'event-month' }, month) : null
      ),
      h(
        'div',
        { class: 'event-body' },
        h(
          'div',
          { class: 'event-head' },
          h('h3', { class: 'event-title' }, event.title),
          event.type ? h('span', { class: 'event-type' }, event.type) : null
        ),
        event.description ? h('p', { class: 'event-desc' }, event.description) : null,
        meta.length ? h('p', { class: 'event-meta' }, meta) : null
      )
    );
  }

  // ------------------------------------------------------------------ Домашние задания

  function toggleHomework(id, done) {
    if (!state.data) return;
    const homework = state.data.homework.find((item) => item.id === id);
    if (!homework) return;
    if (done) state.local.homeworkDone[id] = true;
    else delete state.local.homeworkDone[id];
    persistLocal();
    render();

    if (done) {
      showToast(`Выполнено: ${homework.subject}`, {
        actionLabel: 'Отменить',
        duration: 5000,
        onAction: () => {
          if (isHomeworkDone(id)) toggleHomework(id, false);
        }
      });
    } else {
      showToast('Отметка «выполнено» снята');
    }
  }

  function formatWeekRangeShort(weekStart) {
    const start = parseISO(weekStart);
    const end = parseISO(addDaysISO(weekStart, 6));
    if (!start || !end) return '';
    const startMonth = MONTHS_SHORT[start.getMonth()].replace('.', '');
    const endMonth = MONTHS_SHORT[end.getMonth()].replace('.', '');
    const sameYear = start.getFullYear() === end.getFullYear();
    const left = `${start.getDate()} ${startMonth}${sameYear ? '' : ` ${start.getFullYear()}`}`;
    const right = `${end.getDate()} ${endMonth}${sameYear ? '' : ` ${end.getFullYear()}`}`;
    return `${left} – ${right}`;
  }

  function shiftHomeworkWeek(days) {
    const base = state.hwWeekStart || mondayOf(todayISO());
    state.hwWeekStart = addDaysISO(base, days);
    render();
  }

  function goCurrentHomeworkWeek() {
    state.hwWeekStart = mondayOf(todayISO());
    render();
  }

  function formatHomeworkDayTitle(iso) {
    const date = parseISO(iso);
    if (!date) return '';
    return `${date.getDate()} ${MONTHS_GEN[date.getMonth()].toUpperCase()}`;
  }

  function renderHomeworkRow(homework) {
    const done = isHomeworkDone(homework.id);
    const checkboxLabel = done
      ? `Снять отметку «выполнено»: ${homework.subject}`
      : `Отметить «выполнено»: ${homework.subject}`;
    return h(
      'article',
      { class: `hw-row${done ? ' is-done' : ''}`, dataset: { hwId: homework.id } },
      h(
        'label',
        { class: 'hw-check', title: done ? 'Снять отметку «выполнено»' : 'Отметить «выполнено»' },
        h('input', {
          type: 'checkbox',
          checked: done,
          'aria-label': checkboxLabel,
          onchange: (event) => toggleHomework(homework.id, event.target.checked)
        }),
        h('span', { class: 'hw-check-box', 'aria-hidden': 'true' }, icon('check'))
      ),
      h(
        'div',
        { class: 'hw-row-body' },
        h('p', { class: 'hw-row-subject' }, homework.subject || 'Без предмета'),
        homework.text
          ? h('p', { class: 'hw-row-text' }, homework.text)
          : !homework.materials.length
            ? h('p', { class: 'hw-row-text hw-row-text-empty' }, 'Описание задания не указано')
            : null,
        homework.materials.length
          ? h(
              'div',
              { class: 'hw-row-materials' },
              homework.materials.map((material, index) => {
                const url = safeUrl(material.url);
                const label = material.name || 'Материал';
                const chip = url
                  ? h(
                      'a',
                      {
                        class: 'material-chip material-link',
                        href: url,
                        target: '_blank',
                        rel: 'noopener noreferrer'
                      },
                      icon('file'),
                      label
                    )
                  : h('span', { class: 'material-chip' }, icon('file'), label);
                return index === 0 ? chip : [' ', chip];
              })
            )
          : null
      )
    );
  }

  function renderHomework() {
    if (!state.data) return renderNoData();
    const today = todayISO();
    const currentMonday = mondayOf(today);
    if (!state.hwWeekStart) state.hwWeekStart = currentMonday;
    const weekStart = state.hwWeekStart;
    const weekEnd = addDaysISO(weekStart, 6);
    const isCurrent = weekStart === currentMonday;

    const all = state.data.homework;
    const todo = all.filter((homework) => !isHomeworkDone(homework.id));
    const done = all.filter((homework) => isHomeworkDone(homework.id));
    const counts = { todo: todo.length, done: done.length, all: all.length };
    const filtered = state.hwFilter === 'todo' ? todo : state.hwFilter === 'done' ? done : all;
    const inWeek = filtered.filter(
      (homework) => homework.dueDate && homework.dueDate >= weekStart && homework.dueDate <= weekEnd
    );

    const byDate = new Map();
    for (const homework of inWeek) {
      if (!byDate.has(homework.dueDate)) byDate.set(homework.dueDate, []);
      byDate.get(homework.dueDate).push(homework);
    }
    const dates = Array.from(byDate.keys()).sort();
    for (const iso of dates) {
      byDate.get(iso).sort((a, b) => (a.subject || '').localeCompare(b.subject || '', 'ru'));
    }

    // Просроченные задания, выпадающие из выбранной недели
    const overdue = state.hwFilter === 'done' ? [] : todo.filter((homework) => homework.dueDate && homework.dueDate < today);
    const overdueOutside = overdue.filter(
      (homework) => homework.dueDate < weekStart || homework.dueDate > weekEnd
    );

    const root = h('div', { class: 'homework-view ml-homework' });

    root.append(
      h(
        'div',
        { class: 'hw-topbar' },
        h(
          'div',
          { class: 'hw-week-pill' },
          h(
            'button',
            {
              class: 'hw-week-arrow',
              type: 'button',
              'aria-label': 'Предыдущая неделя',
              title: 'Предыдущая неделя',
              onclick: () => shiftHomeworkWeek(-7)
            },
            icon('chevronLeft')
          ),
          h('span', { class: 'hw-week-range', id: 'hw-week-range' }, formatWeekRangeShort(weekStart)),
          h(
            'button',
            {
              class: 'hw-week-arrow',
              type: 'button',
              'aria-label': 'Следующая неделя',
              title: 'Следующая неделя',
              onclick: () => shiftHomeworkWeek(7)
            },
            icon('chevronRight')
          )
        ),
        h(
          'button',
          {
            class: `ml-pill ml-pill-today${isCurrent ? ' is-current' : ''}`,
            type: 'button',
            id: 'hw-today-btn',
            onclick: goCurrentHomeworkWeek
          },
          'Сегодня'
        )
      )
    );

    root.append(
      h(
        'div',
        { class: 'segmented hw-filter', role: 'group', 'aria-label': 'Фильтр домашних заданий' },
        HW_FILTERS.map((filter) =>
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': state.hwFilter === filter.id ? 'true' : 'false',
              dataset: { hwFilter: filter.id },
              onclick: () => {
                if (state.hwFilter === filter.id) return;
                state.hwFilter = filter.id;
                render();
              }
            },
            h('span', { class: 'hw-filter-label' }, filter.label),
            h('span', { class: 'seg-count' }, String(counts[filter.id]))
          )
        )
      )
    );

    if (!dates.length) {
      let title = 'На этой неделе заданий нет';
      let text = 'Выберите другую неделю стрелками или нажмите «Сегодня».';
      if (!all.length) {
        title = 'В data.json нет домашних заданий';
        text = 'Когда sync/sync.py загрузит задания или вы импортируете другой файл, они появятся здесь.';
      } else if (state.hwFilter === 'done' && !done.length) {
        title = 'Выполненных заданий пока нет';
        text = 'Отметьте задание галочкой слева — оно переедет сюда.';
      } else if (state.hwFilter === 'todo' && !todo.length) {
        title = 'Все задания выполнены';
        text = 'Можно отдохнуть или открыть выполненные задания.';
      }
      root.append(
        h(
          'div',
          { class: 'ml-empty-card' },
          h('span', { class: 'ml-empty-icon', 'aria-hidden': 'true' }, icon('clipboard')),
          h('p', { class: 'ml-empty-title' }, title),
          h('p', { class: 'ml-empty-text' }, text)
        )
      );
    } else {
      const list = h('div', { class: 'hw-day-list' });
      for (const iso of dates) {
        list.append(
          h(
            'section',
            { class: 'hw-day-card', 'aria-label': formatDayLong(iso) },
            h(
              'header',
              { class: 'hw-day-head' },
              h('h2', { class: 'hw-day-title' }, formatHomeworkDayTitle(iso)),
              h('span', { class: 'hw-day-weekday' }, weekdayName(iso))
            ),
            h(
              'div',
              { class: 'hw-day-rows' },
              byDate.get(iso).map((homework) => renderHomeworkRow(homework))
            )
          )
        );
      }
      root.append(list);
    }

    if (overdueOutside.length) {
      const earliest = overdueOutside.map((homework) => homework.dueDate).sort()[0];
      root.append(
        h(
          'button',
          {
            class: 'hw-overdue-link',
            type: 'button',
            onclick: () => {
              state.hwWeekStart = mondayOf(earliest);
              render();
            }
          },
          `Просрочено: ${overdue.length} ${plural(overdue.length, 'задание', 'задания', 'заданий')} · показать`
        )
      );
    }

    return root;
  }

  // ------------------------------------------------------------------ События

  function renderEvents() {
    if (!state.data) return renderNoData();
    const today = todayISO();
    const events = state.data.events;
    const endOf = (event) => event.endDate || event.startDate || '';
    const upcoming = events.filter((event) => endOf(event) && endOf(event) >= today);
    const past = events.filter((event) => !endOf(event) || endOf(event) < today);

    const root = h('div', { class: 'events-view ml-events' });
    root.append(
      h(
        'header',
        { class: 'ml-page-head' },
        h('h1', { class: 'ml-page-title' }, 'События'),
        h(
          'p',
          { class: 'ml-page-sub' },
          events.length
            ? `${eventsWord(events.length)}${upcoming.length ? ` · ${upcoming.length} впереди` : ''}`
            : 'Школьные события и напоминания'
        )
      )
    );

    if (!events.length) {
      root.append(
        h(
          'div',
          { class: 'ml-empty-card' },
          h('span', { class: 'ml-empty-icon', 'aria-hidden': 'true' }, icon('bell')),
          h('p', { class: 'ml-empty-title' }, 'Событий пока нет'),
          h(
            'p',
            { class: 'ml-empty-text' },
            'Когда в data.json появятся школьные события и праздники, они отобразятся здесь по датам.'
          )
        )
      );
      return root;
    }

    if (upcoming.length) {
      root.append(
        h(
          'section',
          { class: 'ml-events-section', 'aria-label': 'Ближайшие события' },
          h('h2', { class: 'ml-events-title' }, 'Ближайшие'),
          h('div', { class: 'event-list' }, upcoming.map(renderEventCard))
        )
      );
    }
    if (past.length) {
      root.append(
        h(
          'section',
          { class: 'ml-events-section', 'aria-label': 'Прошедшие события' },
          h('h2', { class: 'ml-events-title' }, 'Прошедшие'),
          h('div', { class: 'event-list' }, past.map(renderEventCard))
        )
      );
    }
    return root;
  }

  // ------------------------------------------------------------------ Расписание

  function shiftWeek(days) {
    const base = state.weekStart || mondayOf(todayISO());
    state.weekStart = addDaysISO(base, days);
    const anchor = state.selectedDate || todayISO();
    state.selectedDate = addDaysISO(anchor, days);
    state.menu = null;
    state.monthPicker = null;
    render();
  }

  function goToday() {
    const today = todayISO();
    state.weekStart = mondayOf(today);
    state.selectedDate = today;
    state.menu = null;
    state.monthPicker = null;
    render();
  }

  function selectDay(iso) {
    if (!parseISO(iso)) return;
    state.selectedDate = iso;
    state.weekStart = mondayOf(iso);
    state.menu = null;
    state.monthPicker = null;
    render();
  }

  function toggleScheduleMenu() {
    state.menu = state.menu ? null : 'schedule';
    state.monthPicker = null;
    render();
  }

  function toggleMonthPicker() {
    if (state.monthPicker) {
      state.monthPicker = null;
    } else {
      const anchor = state.selectedDate && parseISO(state.selectedDate) ? state.selectedDate : todayISO();
      state.monthPicker = `${anchor.slice(0, 8)}01`;
    }
    state.menu = null;
    render();
  }

  function shiftMonthPicker(delta) {
    const base = parseISO(state.monthPicker) || parseISO(todayISO());
    const next = new Date(base.getFullYear(), base.getMonth() + delta, 1, 12, 0, 0, 0);
    state.monthPicker = `${next.getFullYear()}-${pad2(next.getMonth() + 1)}-01`;
    render();
  }

  function renderScheduleMenu() {
    const item = (label, action) =>
      h(
        'button',
        {
          class: 'ml-menu-item',
          type: 'button',
          role: 'menuitem',
          onclick: action
        },
        label
      );
    return h(
      'div',
      { class: 'ml-popover ml-menu', role: 'menu', 'aria-label': 'Действия расписания' },
      item('Предыдущая неделя', () => shiftWeek(-7)),
      item('Следующая неделя', () => shiftWeek(7)),
      item('Текущая неделя', goToday),
      h('div', { class: 'ml-menu-sep', role: 'separator' }),
      item('Домашние задания', () => {
        state.hwFilter = 'todo';
        switchTab('homework');
      }),
      item('Экспортировать data.json', () => {
        state.menu = null;
        render();
        exportData();
      }),
      item('Настройки', () => switchTab('settings'))
    );
  }

  function renderMonthPopover() {
    const first = parseISO(state.monthPicker) || parseISO(todayISO());
    const year = first.getFullYear();
    const month = first.getMonth();
    const daysInMonth = new Date(year, month + 1, 0, 12).getDate();
    const offset = (new Date(year, month, 1, 12).getDay() + 6) % 7;
    const today = todayISO();
    const grid = h('div', { class: 'ml-cal-grid' });
    for (let blank = 0; blank < offset; blank += 1) {
      grid.append(h('span', { class: 'ml-cal-empty', 'aria-hidden': 'true' }));
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${year}-${pad2(month + 1)}-${pad2(day)}`;
      const classes = ['ml-cal-day'];
      if (iso === today) classes.push('is-today');
      if (iso === state.selectedDate) classes.push('is-active');
      grid.append(
        h(
          'button',
          {
            class: classes.join(' '),
            type: 'button',
            dataset: { date: iso },
            'aria-label': capitalize(formatDayLong(iso)),
            'aria-pressed': iso === state.selectedDate ? 'true' : 'false',
            onclick: () => selectDay(iso)
          },
          String(day)
        )
      );
    }
    return h(
      'div',
      { class: 'ml-popover ml-month-pop', role: 'dialog', 'aria-label': 'Выбор месяца и даты' },
      h(
        'div',
        { class: 'ml-cal-head' },
        h(
          'button',
          {
            class: 'hw-week-arrow',
            type: 'button',
            'aria-label': 'Предыдущий месяц',
            title: 'Предыдущий месяц',
            onclick: () => shiftMonthPicker(-1)
          },
          icon('chevronLeft')
        ),
        h('span', { class: 'ml-cal-title' }, `${MONTHS_NOM[month]} ${year}`),
        h(
          'button',
          {
            class: 'hw-week-arrow',
            type: 'button',
            'aria-label': 'Следующий месяц',
            title: 'Следующий месяц',
            onclick: () => shiftMonthPicker(1)
          },
          icon('chevronRight')
        )
      ),
      h('div', { class: 'ml-cal-weekdays', 'aria-hidden': 'true' }, WEEKDAY_SHORT.map((day) => h('span', null, day))),
      grid
    );
  }

  function linkedHomeworkForLesson(lesson) {
    if (!state.data) return [];
    const all = state.data.homework;
    const byLesson = all.filter((homework) => homework.lessonId && homework.lessonId === lesson.id);
    if (byLesson.length) return byLesson;
    const subject = (lesson.subject || '').trim().toLowerCase();
    if (!subject) return [];
    const lessonIds = new Set(state.data.lessons.map((item) => item.id));
    return all.filter((homework) => {
      if (homework.lessonId && lessonIds.has(homework.lessonId)) return false;
      if ((homework.subject || '').trim().toLowerCase() !== subject) return false;
      return (
        (homework.dueDate && homework.dueDate === lesson.date) ||
        (homework.issueDate && homework.issueDate === lesson.date)
      );
    });
  }

  function renderLessonHomework(homework) {
    const done = isHomeworkDone(homework.id);
    const checkboxLabel = done
      ? `Снять отметку «выполнено»: ${homework.subject}`
      : `Отметить «выполнено»: ${homework.subject}`;
    const materialsCount = homework.materials.length;
    return h(
      'div',
      { class: `ml-hw${done ? ' is-done' : ''}`, dataset: { hwId: homework.id } },
      h(
        'div',
        { class: 'ml-hw-head' },
        h(
          'span',
          { class: 'ml-hw-title' },
          icon('home'),
          h('span', null, 'Домашнее задание')
        ),
        h(
          'label',
          { class: 'ml-hw-check', title: done ? 'Снять отметку «выполнено»' : 'Отметить «выполнено»' },
          h('input', {
            type: 'checkbox',
            checked: done,
            'aria-label': checkboxLabel,
            onchange: (event) => toggleHomework(homework.id, event.target.checked)
          }),
          h('span', { class: 'ml-hw-check-box', 'aria-hidden': 'true' }, icon('check'))
        )
      ),
      homework.text
        ? h('p', { class: 'ml-hw-text' }, homework.text)
        : !materialsCount
          ? h('p', { class: 'ml-hw-text ml-hw-text-empty' }, 'Описание задания не указано')
          : null,
      materialsCount
        ? h(
            'div',
            { class: 'ml-hw-materials' },
            h(
              'span',
              { class: 'ml-hw-mat-label' },
              icon('file'),
              `${materialsCount} ${plural(materialsCount, 'материал', 'материала', 'материалов')} к ДЗ`
            ),
            homework.materials.map((material, index) => {
              const url = safeUrl(material.url);
              const label = material.name || 'Материал';
              const chip = url
                ? h(
                    'a',
                    {
                      class: 'material-chip material-link',
                      href: url,
                      target: '_blank',
                      rel: 'noopener noreferrer'
                    },
                    icon('file'),
                    label
                  )
                : h('span', { class: 'material-chip' }, icon('file'), label);
              return index === 0 ? chip : [' ', chip];
            })
          )
        : null
    );
  }

  function renderScheduleLesson(lesson, number) {
    const edited = lesson.edited === true;
    const meta = [`${number} урок`];
    const time = [lesson.start, lesson.end].filter(Boolean).join(' – ');
    if (time) meta.push(time);
    if (lesson.room) meta.push(`каб. ${lesson.room}`);
    const linked = linkedHomeworkForLesson(lesson);
    const editLabel = `Редактировать урок: ${lesson.subject}${lesson.start ? `, ${lesson.start}` : ''}`;

    return h(
      'article',
      {
        class: `ml-lesson-card${edited ? ' is-edited' : ''}`,
        dataset: { lessonId: lesson.id }
      },
      h(
        'div',
        { class: 'ml-lesson-body' },
        h('p', { class: 'ml-lesson-meta' }, meta.join(' · ')),
        h(
          'div',
          { class: 'ml-lesson-title-row' },
          h('h3', { class: 'ml-lesson-subject' }, lesson.subject),
          edited ? h('span', { class: 'badge-edited' }, 'изменено') : null
        ),
        lesson.theme ? h('p', { class: 'ml-lesson-theme' }, lesson.theme) : null,
        lesson.teacher ? h('p', { class: 'ml-lesson-teacher' }, lesson.teacher) : null,
        lesson.note
          ? h(
              'p',
              { class: 'lesson-note' },
              h('span', { class: 'lesson-note-label' }, 'Заметка'),
              lesson.note
            )
          : null,
        linked.length ? h('div', { class: 'ml-hw-stack' }, linked.map(renderLessonHomework)) : null
      ),
      h(
        'button',
        {
          class: 'icon-btn ml-lesson-edit',
          type: 'button',
          title: 'Редактировать урок',
          'aria-label': editLabel,
          onclick: () => openLessonSheet(lesson.id)
        },
        icon('pencil')
      )
    );
  }

  function renderBreak(previousLesson, nextLesson) {
    if (!previousLesson.end || !nextLesson.start) return null;
    const prev = previousLesson.end.split(':').map(Number);
    const next = nextLesson.start.split(':').map(Number);
    if (prev.length !== 2 || next.length !== 2 || prev.some(Number.isNaN) || next.some(Number.isNaN)) return null;
    const minutes = next[0] * 60 + next[1] - (prev[0] * 60 + prev[1]);
    if (!(minutes > 0)) return null;
    return h(
      'div',
      { class: 'ml-break' },
      h(
        'span',
        { class: 'ml-break-label' },
        icon('runner'),
        `Перемена ${minutes} ${plural(minutes, 'минута', 'минуты', 'минут')}`
      ),
      h('span', { class: 'ml-break-time' }, `${previousLesson.end}–${nextLesson.start}`)
    );
  }

  function renderSchedule() {
    if (!state.data) return renderNoData();
    const today = todayISO();
    const currentMonday = mondayOf(today);
    if (!state.weekStart) state.weekStart = currentMonday;
    if (!state.selectedDate) state.selectedDate = today;
    const weekStart = state.weekStart;
    const weekEnd = addDaysISO(weekStart, 6);
    const selectedDate = state.selectedDate;
    const selectedInWeek = selectedDate >= weekStart && selectedDate <= weekEnd;
    const anchorISO = selectedInWeek ? selectedDate : addDaysISO(weekStart, 3);
    const anchorDate = parseISO(anchorISO) || new Date();
    const isCurrent = selectedDate === today;
    const lessons = allEffectiveLessons();
    const dayLessons = lessons.filter((lesson) => lesson.date === selectedDate);

    const root = h('div', { class: 'schedule-view ml-schedule' });

    // Полоса дней недели: Пн–Вс с датами, выбранный день — в синем круге.
    const dayButtons = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const iso = addDaysISO(weekStart, offset);
      const date = parseISO(iso);
      if (!date) continue;
      const isSelected = iso === selectedDate;
      const isToday = iso === today;
      dayButtons.push(
        h(
          'button',
          {
            class: `ml-day${isSelected ? ' is-active' : ''}${isToday ? ' is-today' : ''}`,
            type: 'button',
            dataset: { date: iso },
            'aria-pressed': isSelected ? 'true' : 'false',
            'aria-current': isToday ? 'date' : null,
            'aria-label': capitalize(formatDayLong(iso)),
            onclick: () => selectDay(iso)
          },
          h('span', { class: 'ml-day-name' }, WEEKDAY_SHORT[offset]),
          h('span', { class: 'ml-day-num' }, String(date.getDate()))
        )
      );
    }
    root.append(
      h(
        'div',
        { class: 'ml-week-strip' },
        h(
          'button',
          {
            class: 'ml-week-arrow',
            type: 'button',
            title: 'Предыдущая неделя',
            'aria-label': 'Предыдущая неделя',
            onclick: () => shiftWeek(-7)
          },
          icon('chevronLeft')
        ),
        h('div', { class: 'ml-week-days', role: 'group', 'aria-label': 'Дни недели' }, dayButtons),
        h(
          'button',
          {
            class: 'ml-week-arrow',
            type: 'button',
            title: 'Следующая неделя',
            'aria-label': 'Следующая неделя',
            onclick: () => shiftWeek(7)
          },
          icon('chevronRight')
        )
      )
    );

    // Ряд компактных пилюль: месяц, «Сегодня», поделиться/экспорт и «...».
    const pills = h(
      'div',
      { class: 'ml-pills' },
      h(
        'button',
        {
          class: 'ml-pill ml-pill-month',
          type: 'button',
          dataset: { popoverTrigger: 'month' },
          'aria-haspopup': 'dialog',
          'aria-expanded': state.monthPicker ? 'true' : 'false',
          'aria-label': `Месяц: ${MONTHS_NOM[anchorDate.getMonth()]}. Открыть календарь`,
          onclick: toggleMonthPicker
        },
        MONTHS_NOM[anchorDate.getMonth()],
        icon('chevronDown')
      ),
      h(
        'button',
        { class: `ml-pill ml-pill-today${isCurrent ? ' is-current' : ''}`, type: 'button', onclick: goToday },
        'Сегодня'
      ),
      h('span', { class: 'ml-pills-gap', 'aria-hidden': 'true' }),
      h(
        'button',
        {
          class: 'ml-pill ml-pill-icon',
          type: 'button',
          title: 'Экспортировать данные',
          'aria-label': 'Экспортировать данные',
          onclick: exportData
        },
        icon('share')
      ),
      h(
        'button',
        {
          class: `ml-pill ml-pill-icon${state.menu ? ' is-open' : ''}`,
          type: 'button',
          dataset: { popoverTrigger: 'menu' },
          title: 'Ещё',
          'aria-label': 'Ещё действия',
          'aria-haspopup': 'menu',
          'aria-expanded': state.menu ? 'true' : 'false',
          onclick: toggleScheduleMenu
        },
        icon('more')
      )
    );
    if (state.monthPicker) pills.append(renderMonthPopover());
    if (state.menu) pills.append(renderScheduleMenu());
    root.append(pills);

    if (!dayLessons.length) {
      const nextLesson = lessons.find((lesson) => lesson.date > selectedDate);
      const prevLesson = lessons.slice().reverse().find((lesson) => lesson.date < selectedDate);
      const jump = nextLesson || prevLesson;
      const selectedDateObj = parseISO(selectedDate);
      const isWeekend = selectedDateObj ? selectedDateObj.getDay() === 0 || selectedDateObj.getDay() === 6 : false;
      root.append(
        h(
          'div',
          { class: 'ml-empty-card' },
          h('span', { class: 'ml-empty-icon', 'aria-hidden': 'true' }, icon('calendar')),
          h('p', { class: 'ml-empty-title' }, isWeekend ? 'Выходной' : 'Уроков нет'),
          h(
            'p',
            { class: 'ml-empty-text' },
            `${capitalize(formatDayLong(selectedDate))}: уроков в расписании нет.`
          ),
          jump
            ? h(
                'button',
                {
                  class: 'ml-empty-action',
                  type: 'button',
                  onclick: () => selectDay(jump.date)
                },
                `${nextLesson ? 'Ближайшие уроки' : 'Последние уроки'}: ${formatDateShort(jump.date)}`
              )
            : null
        )
      );
    } else {
      const list = h('div', { class: 'ml-lesson-list' });
      dayLessons.forEach((lesson, index) => {
        if (index > 0) {
          const breakNode = renderBreak(dayLessons[index - 1], lesson);
          if (breakNode) list.append(breakNode);
        }
        list.append(renderScheduleLesson(lesson, index + 1));
      });
      root.append(list);
    }

    return root;
  }

  // ------------------------------------------------------------------ Оформление: тема, обои, Новый год

  function sanitizeSettings(raw) {
    const clean = { theme: 'light', wallpaperDim: WALLPAPER_DIM_DEFAULT, newYear: false };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    if (THEME_IDS.includes(raw.theme)) clean.theme = raw.theme;
    const dim = Number(raw.wallpaperDim);
    if (Number.isFinite(dim)) clean.wallpaperDim = Math.max(0, Math.min(WALLPAPER_DIM_MAX, Math.round(dim)));
    clean.newYear = raw.newYear === true;
    return clean;
  }

  function applyTheme() {
    const theme = THEME_IDS.includes(state.settings.theme) ? state.settings.theme : 'light';
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  }

  function setTheme(theme) {
    if (!THEME_IDS.includes(theme) || state.settings.theme === theme) return;
    state.settings.theme = theme;
    persistSettings();
    applyTheme();
    if (state.tab === 'settings') render();
  }

  function renderThemeSwitch() {
    const options = [
      ['light', 'Моя школа (Светлая)', 'Моя школа (Светлая) — светлая тема'],
      ['dark', 'Тёмная', 'Тёмная тема'],
      ['glass', 'Жидкое стекло', 'Жидкое стекло']
    ];
    return h(
      'div',
      { class: 'segmented theme-switch', role: 'group', 'aria-label': 'Тема оформления' },
      options.map(([id, label, title]) =>
        h(
          'button',
          {
            type: 'button',
            title,
            'aria-label': title,
            dataset: { themeId: id },
            'aria-pressed': state.settings.theme === id ? 'true' : 'false',
            onclick: () => setTheme(id)
          },
          label
        )
      )
    );
  }

  // --- Затемнение обоев (0–70%)

  function applyWallpaperDim() {
    document.documentElement.style.setProperty('--wallpaper-dim', String(state.settings.wallpaperDim));
  }

  function setWallpaperDim(value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    const dim = Math.max(0, Math.min(WALLPAPER_DIM_MAX, Math.round(parsed)));
    state.settings.wallpaperDim = dim;
    applyWallpaperDim();
    persistSettings();
    const text = `${dim}%`;
    const label = document.getElementById('wallpaper-dim-value');
    if (label) label.textContent = text;
    const tag = document.getElementById('wallpaper-preview-tag');
    if (tag) tag.textContent = text;
    const range = document.getElementById('wallpaper-dim');
    if (range) {
      if (Number(range.value) !== dim) range.value = String(dim);
      range.setAttribute('aria-valuetext', text);
    }
  }

  // --- Обои в IndexedDB

  function openWallpaperDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB недоступен'));
        return;
      }
      let request;
      try {
        request = window.indexedDB.open(WALLPAPER_DB_NAME, WALLPAPER_DB_VERSION);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(WALLPAPER_STORE)) {
          db.createObjectStore(WALLPAPER_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Не удалось открыть IndexedDB'));
      request.onblocked = () => reject(new Error('IndexedDB заблокирован'));
    });
  }

  async function wallpaperDBRequest(mode, action) {
    const db = await openWallpaperDB();
    try {
      return await new Promise((resolve, reject) => {
        let request;
        try {
          const tx = db.transaction(WALLPAPER_STORE, mode);
          request = action(tx.objectStore(WALLPAPER_STORE));
          tx.oncomplete = () => resolve(request ? request.result : undefined);
          tx.onerror = () => reject(tx.error || (request && request.error) || new Error('Ошибка IndexedDB'));
          tx.onabort = () => reject(tx.error || new Error('Операция IndexedDB прервана'));
        } catch (error) {
          reject(error);
        }
      });
    } finally {
      db.close();
    }
  }

  function readWallpaperRecord() {
    return wallpaperDBRequest('readonly', (store) => store.get(WALLPAPER_RECORD_ID));
  }

  function writeWallpaperRecord(record) {
    return wallpaperDBRequest('readwrite', (store) => store.put(record));
  }

  function deleteWallpaperRecord() {
    return wallpaperDBRequest('readwrite', (store) => store.delete(WALLPAPER_RECORD_ID));
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes < 1024) return `${Math.round(bytes)} Б`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} МБ`;
  }

  function applyWallpaperRecord(record) {
    const blob = record && record.blob instanceof Blob ? record.blob : null;
    if (wallpaperObjectUrl) {
      URL.revokeObjectURL(wallpaperObjectUrl);
      wallpaperObjectUrl = null;
    }
    if (!blob || !els.wallpaperImage) {
      state.wallpaper.url = '';
      state.wallpaper.name = '';
      state.wallpaper.size = 0;
      if (els.wallpaperImage) els.wallpaperImage.removeAttribute('src');
      document.documentElement.classList.remove('has-wallpaper');
      return;
    }
    wallpaperObjectUrl = URL.createObjectURL(blob);
    state.wallpaper.url = wallpaperObjectUrl;
    state.wallpaper.name = typeof record.name === 'string' && record.name ? record.name : 'Изображение';
    state.wallpaper.size = Number(record.size) > 0 ? Number(record.size) : blob.size;
    els.wallpaperImage.src = wallpaperObjectUrl;
    document.documentElement.classList.add('has-wallpaper');
  }

  function canDecodeImage(blob) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const probe = new Image();
      probe.onload = () => {
        URL.revokeObjectURL(url);
        resolve(probe.naturalWidth > 0 && probe.naturalHeight > 0);
      };
      probe.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(false);
      };
      probe.src = url;
    });
  }

  async function initWallpaper() {
    if (!('indexedDB' in window)) {
      state.wallpaper.supported = false;
      state.wallpaper.loaded = true;
      state.wallpaper.error = 'IndexedDB недоступен в этом браузере — обои сохранить не получится.';
      if (state.tab === 'settings') render();
      return;
    }
    try {
      const record = await readWallpaperRecord();
      if (record && record.blob instanceof Blob) applyWallpaperRecord(record);
    } catch (error) {
      state.wallpaper.error = 'Не удалось прочитать обои из хранилища браузера.';
      console.warn('Обои не загружены:', error);
    } finally {
      state.wallpaper.loaded = true;
      if (state.tab === 'settings') render();
    }
  }

  async function setWallpaperFromFile(file) {
    if (!file || state.wallpaper.busy) return;
    if (!state.wallpaper.supported) {
      showToast('Обои нельзя сохранить: IndexedDB недоступен в этом браузере', { tone: 'error', duration: 4500 });
      return;
    }
    if (typeof file.type !== 'string' || !file.type.startsWith('image/')) {
      showToast('Выберите файл изображения (JPG, PNG, WebP или GIF)', { tone: 'error', duration: 4500 });
      return;
    }
    if (file.size > MAX_WALLPAPER_BYTES) {
      showToast('Изображение больше 15 МБ — выберите файл поменьше', { tone: 'error', duration: 4500 });
      return;
    }
    state.wallpaper.busy = true;
    state.wallpaper.error = '';
    if (state.tab === 'settings') render();
    try {
      const decodable = await canDecodeImage(file);
      if (!decodable) {
        state.wallpaper.error = 'Браузер не смог открыть это изображение. Выберите JPG, PNG или WebP.';
        showToast('Не удалось распознать изображение', { tone: 'error', duration: 4500 });
        return;
      }
      const record = {
        id: WALLPAPER_RECORD_ID,
        blob: file,
        name: typeof file.name === 'string' && file.name ? file.name.slice(0, 120) : 'Изображение',
        type: file.type,
        size: file.size,
        updatedAt: Date.now()
      };
      await writeWallpaperRecord(record);
      applyWallpaperRecord(record);
      showToast('Обои установлены');
    } catch (error) {
      state.wallpaper.error = 'Не удалось сохранить обои: хранилище браузера недоступно или переполнено.';
      console.warn('Обои не сохранены:', error);
      showToast('Не удалось сохранить обои в браузере', { tone: 'error', duration: 4500 });
    } finally {
      state.wallpaper.busy = false;
      if (state.tab === 'settings') render();
    }
  }

  async function resetWallpaper() {
    if (state.wallpaper.busy) return;
    if (!state.wallpaper.url) return;
    state.wallpaper.busy = true;
    state.wallpaper.error = '';
    if (state.tab === 'settings') render();
    try {
      await deleteWallpaperRecord();
      applyWallpaperRecord(null);
      showToast('Обои сброшены');
    } catch (error) {
      state.wallpaper.error = 'Не удалось удалить обои из хранилища браузера.';
      console.warn('Обои не удалены:', error);
      showToast('Не удалось удалить обои из хранилища', { tone: 'error', duration: 4500 });
    } finally {
      state.wallpaper.busy = false;
      if (state.tab === 'settings') render();
    }
  }

  // --- Новогодний режим: гирлянда (CSS/SVG) и снег на canvas

  const SNOW_TIERS = [
    { rMin: 0.9, rMax: 1.6, speedMin: 16, speedMax: 30, drift: 6, swayMin: 6, swayMax: 14, swaySpeedMin: 0.35, swaySpeedMax: 0.75, alphaMin: 0.3, alphaMax: 0.52 },
    { rMin: 1.7, rMax: 2.6, speedMin: 34, speedMax: 58, drift: 11, swayMin: 12, swayMax: 24, swaySpeedMin: 0.3, swaySpeedMax: 0.65, alphaMin: 0.48, alphaMax: 0.72 },
    { rMin: 2.7, rMax: 4.0, speedMin: 64, speedMax: 100, drift: 16, swayMin: 20, swayMax: 38, swaySpeedMin: 0.25, swaySpeedMax: 0.55, alphaMin: 0.66, alphaMax: 0.9 }
  ];

  const snow = {
    canvas: null,
    ctx: null,
    flakes: [],
    raf: 0,
    running: false,
    enabled: false,
    reduced: false,
    width: 0,
    height: 0,
    dpr: 1,
    time: 0,
    last: 0,
    resizeTimer: 0,
    motionQuery: null
  };

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function makeSnowFlake(width, height, scatter) {
    const roll = Math.random();
    const tier = roll < 0.5 ? SNOW_TIERS[0] : roll < 0.82 ? SNOW_TIERS[1] : SNOW_TIERS[2];
    const radius = randomBetween(tier.rMin, tier.rMax);
    const dir = Math.random() < 0.5 ? -1 : 1;
    return {
      x: Math.random() * width,
      y: scatter ? Math.random() * height : -radius - Math.random() * 30,
      r: radius,
      speed: randomBetween(tier.speedMin, tier.speedMax),
      drift: randomBetween(tier.drift * 0.3, tier.drift) * dir,
      sway: randomBetween(tier.swayMin, tier.swayMax),
      swaySpeed: randomBetween(tier.swaySpeedMin, tier.swaySpeedMax),
      phase: Math.random() * Math.PI * 2,
      alpha: randomBetween(tier.alphaMin, tier.alphaMax)
    };
  }

  function snowCount(width, height) {
    return Math.max(36, Math.min(110, Math.round((width * height) / 6500)));
  }

  function resizeSnow() {
    if (!snow.canvas || !snow.ctx) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    snow.width = width;
    snow.height = height;
    snow.dpr = Math.min(window.devicePixelRatio || 1, 2);
    snow.canvas.width = Math.max(1, Math.round(width * snow.dpr));
    snow.canvas.height = Math.max(1, Math.round(height * snow.dpr));
    snow.ctx.setTransform(snow.dpr, 0, 0, snow.dpr, 0, 0);
    const count = snowCount(width, height);
    snow.flakes = [];
    for (let i = 0; i < count; i += 1) snow.flakes.push(makeSnowFlake(width, height, true));
  }

  function drawSnow() {
    if (!snow.ctx) return;
    const ctx = snow.ctx;
    ctx.clearRect(0, 0, snow.width, snow.height);
    for (const flake of snow.flakes) {
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha})`;
      ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function stepSnow(now) {
    if (!snow.running) return;
    const dt = snow.last ? Math.min(0.05, Math.max(0.001, (now - snow.last) / 1000)) : 0.016;
    snow.last = now;
    snow.time += dt;
    const width = snow.width;
    const height = snow.height;
    for (const flake of snow.flakes) {
      flake.y += flake.speed * dt;
      flake.x += (flake.drift + Math.cos(snow.time * flake.swaySpeed + flake.phase) * flake.sway) * dt;
      if (flake.y - flake.r > height) {
        flake.y = -flake.r - Math.random() * 24;
        flake.x = Math.random() * width;
      }
      if (flake.x < -flake.r - 4) flake.x = width + flake.r;
      else if (flake.x > width + flake.r + 4) flake.x = -flake.r;
    }
    drawSnow();
    snow.raf = window.requestAnimationFrame(stepSnow);
  }

  function stopSnow() {
    snow.running = false;
    if (snow.raf) {
      window.cancelAnimationFrame(snow.raf);
      snow.raf = 0;
    }
  }

  function clearSnow() {
    stopSnow();
    snow.flakes = [];
    if (snow.ctx) snow.ctx.clearRect(0, 0, snow.width, snow.height);
  }

  function startSnow() {
    if (!snow.enabled || !snow.canvas || !snow.ctx || document.hidden) return;
    if (!snow.flakes.length) resizeSnow();
    if (snow.reduced) {
      stopSnow();
      drawSnow();
      return;
    }
    if (snow.running) return;
    snow.running = true;
    snow.last = 0;
    snow.raf = window.requestAnimationFrame(stepSnow);
  }

  function applyNewYear() {
    const enabled = state.settings.newYear === true;
    document.documentElement.classList.toggle('new-year', enabled);
    snow.enabled = enabled;
    if (!snow.canvas) return;
    if (!enabled) {
      clearSnow();
      return;
    }
    if (snow.motionQuery) snow.reduced = snow.motionQuery.matches;
    resizeSnow();
    startSnow();
  }

  function setNewYear(enabled) {
    const next = Boolean(enabled);
    if (state.settings.newYear === next) return;
    state.settings.newYear = next;
    persistSettings();
    applyNewYear();
    if (state.tab === 'settings') render();
  }

  function initSnow(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    snow.canvas = canvas;
    snow.ctx = ctx;
    try {
      snow.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    } catch (_error) {
      snow.motionQuery = null;
    }
    snow.reduced = Boolean(snow.motionQuery && snow.motionQuery.matches);
    if (snow.motionQuery) {
      const onMotionChange = () => {
        snow.reduced = snow.motionQuery.matches;
        if (!snow.enabled) return;
        if (snow.reduced) {
          stopSnow();
          drawSnow();
        } else {
          snow.last = 0;
          startSnow();
        }
      };
      if (typeof snow.motionQuery.addEventListener === 'function') {
        snow.motionQuery.addEventListener('change', onMotionChange);
      } else if (typeof snow.motionQuery.addListener === 'function') {
        snow.motionQuery.addListener(onMotionChange);
      }
    }
    document.addEventListener('visibilitychange', () => {
      if (!snow.enabled) return;
      if (document.hidden) stopSnow();
      else startSnow();
    });
    const onResize = () => {
      if (!snow.enabled) return;
      window.clearTimeout(snow.resizeTimer);
      snow.resizeTimer = window.setTimeout(() => {
        if (!snow.enabled) return;
        resizeSnow();
        if (snow.reduced) drawSnow();
        else if (!snow.running) startSnow();
      }, 120);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
  }

  // ------------------------------------------------------------------ Настройки, установка

  function isStandalone() {
    if (window.navigator.standalone === true) return true;
    try {
      return window.matchMedia('(display-mode: standalone)').matches;
    } catch (_error) {
      return false;
    }
  }

  async function promptInstall() {
    if (!installPrompt) return;
    const promptEvent = installPrompt;
    installPrompt = null;
    try {
      promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') {
        showToast('Приложение устанавливается на экран «Домой»');
      } else {
        showToast('Установку можно выполнить позже из меню браузера');
      }
    } catch (_error) {
      showToast('Браузер не предложил установку. Откройте меню ⋮ и выберите «Установить приложение».', {
        tone: 'error',
        duration: 5000
      });
    }
    if (state.tab === 'settings') render();
  }

  function resetDoneMarks() {
    if (!Object.keys(state.local.homeworkDone).length) return;
    if (!window.confirm('Сбросить все отметки о выполнении домашних заданий? Правки уроков останутся.')) return;
    state.local.homeworkDone = {};
    persistLocal();
    render();
    showToast('Отметки о выполнении сброшены');
  }

  function resetLessonEdits() {
    if (!Object.keys(state.local.lessonEdits).length) return;
    if (!window.confirm('Сбросить все правки уроков: кабинеты, темы и личные заметки?')) return;
    state.local.lessonEdits = {};
    persistLocal();
    render();
    showToast('Правки уроков сброшены');
  }

  function renderSettings() {
    const data = state.data;
    const counts = {
      lessons: data ? data.lessons.length : 0,
      homework: data ? data.homework.length : 0,
      events: data ? data.events.length : 0
    };
    const local = localCounts();
    const root = h('div', { class: 'settings-view' });
    root.append(pageHead('Приложение', 'Настройки', 'Данные, оформление и установка на телефон.'));

    // --- Данные
    let statusTitle;
    let statusSub;
    if (!data) {
      statusTitle = state.loading ? 'Загрузка data.json…' : 'Данных нет';
      statusSub = state.loading
        ? 'Проверяем файл рядом с приложением.'
        : 'Загрузите data.json кнопкой ниже или импортируйте файл вручную.';
    } else if (data.demo) {
      statusTitle = 'Демонстрационные данные';
      statusSub = 'Пример для предпросмотра. Синхронизация или импорт заменят его вашими данными.';
    } else if (state.dataOrigin === 'import' || state.dataOrigin === 'backup') {
      statusTitle = 'Импортированные данные';
      statusSub = 'Файл загружен вручную и сохранён в этом браузере. Обновление заменит его данными с сервера.';
    } else if (state.remoteFailed || state.online === false) {
      statusTitle = 'Сохранённая копия';
      statusSub = state.online === false
        ? 'Сети нет — открыта офлайн-копия из этого браузера.'
        : 'data.json сейчас недоступен — открыта последняя сохранённая копия.';
    } else {
      statusTitle = 'Данные дневника';
      statusSub = state.dataOrigin === 'remote'
        ? 'Загружено из data.json.'
        : 'Открыта сохранённая копия из этого браузера, идёт проверка обновлений.';
    }

    const metaRows = [];
    if (data) {
      const updated = data.updatedAt ? formatUpdated(data.updatedAt) : '';
      metaRows.push(
        h('div', { class: 'meta-row' }, h('dt', null, 'Обновлён'), h('dd', null, updated || 'дата не указана'))
      );
      metaRows.push(
        h(
          'div',
          { class: 'meta-row' },
          h('dt', null, 'В файле'),
          h(
            'dd',
            null,
            `${lessonsWord(counts.lessons)} · ${tasksWord(counts.homework)} · ${eventsWord(counts.events)}`
          )
        )
      );
    }

    const notices = [];
    if (!data && !state.loading && state.lastError) {
      notices.push(
        h('p', { class: 'notice notice-error' }, `Не удалось загрузить data.json: ${state.lastError}`)
      );
    }
    if (data && state.online === false) {
      notices.push(
        h(
          'p',
          { class: 'notice' },
          'Нет сети. Дневник работает по сохранённой копии; обновление из data.json станет доступно после подключения.'
        )
      );
    } else if (data && state.remoteFailed) {
      const fallback =
        state.dataOrigin === 'import' || state.dataOrigin === 'backup'
          ? 'Остаются импортированные данные.'
          : 'Показаны сохранённые данные.';
      notices.push(
        h(
          'p',
          { class: 'notice notice-error' },
          `Не удалось обновить data.json: ${state.lastError || 'ошибка сети'}. ${fallback}`
        )
      );
    }

    const dataCard = h(
      'div',
      { class: 'settings-card' },
      h(
        'div',
        { class: 'data-status-head' },
        h(
          'div',
          null,
          h('p', { class: 'data-status-title' }, statusTitle),
          h('p', { class: 'data-status-sub' }, statusSub)
        )
      ),
      metaRows.length ? h('dl', { class: 'meta-list' }, metaRows) : null,
      notices.length ? notices : null,
      h(
        'div',
        { class: 'btn-row settings-actions' },
        h(
          'button',
          {
            class: 'btn btn-primary',
            type: 'button',
            disabled: state.loading,
            onclick: () => loadRemoteData(true)
          },
          icon('refresh'),
          state.loading ? 'Обновляем…' : 'Обновить из data.json'
        )
      ),
      h(
        'div',
        { class: 'btn-row' },
        h(
          'button',
          { class: 'btn btn-secondary', type: 'button', onclick: () => els.importInput.click() },
          icon('upload'),
          'Импортировать data.json'
        ),
        h(
          'button',
          { class: 'btn btn-ghost', type: 'button', disabled: !data, onclick: exportData },
          icon('download'),
          'Экспортировать данные'
        )
      )
    );

    // --- Локальные изменения
    const localSummary =
      local.done === 0 && local.edits === 0
        ? 'Локальных отметок и правок пока нет.'
        : `Выполнено заданий: ${local.done}. Уроков с правками: ${local.edits}.`;
    const localCard = h(
      'div',
      { class: 'settings-card' },
      h('p', { class: 'local-summary' }, localSummary),
      h(
        'p',
        { class: 'settings-note' },
        'Отметки ДЗ и правки уроков хранятся только в этом браузере. Обновление data.json их не затрагивает, а экспорт включает их в резервную копию.'
      ),
      h(
        'div',
        { class: 'btn-row settings-actions' },
        h(
          'button',
          {
            class: 'btn btn-danger-ghost btn-small',
            type: 'button',
            disabled: local.done === 0,
            onclick: resetDoneMarks
          },
          local.done ? `Сбросить отметки ДЗ (${local.done})` : 'Сбросить отметки ДЗ'
        ),
        h(
          'button',
          {
            class: 'btn btn-danger-ghost btn-small',
            type: 'button',
            disabled: local.edits === 0,
            onclick: resetLessonEdits
          },
          local.edits ? `Сбросить правки уроков (${local.edits})` : 'Сбросить правки уроков'
        )
      )
    );

    // --- Оформление
    const wallpaper = state.wallpaper;
    const dimValue = state.settings.wallpaperDim;
    const wallpaperPanel = h(
      'div',
      { class: 'wallpaper-panel' },
      h(
        'div',
        { class: 'wallpaper-preview', id: 'wallpaper-preview' },
        wallpaper.url
          ? [
              h('img', { src: wallpaper.url, alt: 'Предпросмотр обоев' }),
              h('span', { class: 'wallpaper-preview-scrim', 'aria-hidden': 'true' }),
              h('span', { class: 'wallpaper-preview-tag', id: 'wallpaper-preview-tag' }, `${dimValue}%`)
            ]
          : h('span', { class: 'wallpaper-preview-empty' }, 'Обои не выбраны')
      ),
      h(
        'div',
        { class: 'wallpaper-controls' },
        h(
          'p',
          { class: 'wallpaper-file', id: 'wallpaper-file' },
          wallpaper.url
            ? [
                h('strong', null, wallpaper.name || 'Изображение'),
                wallpaper.size ? ` · ${formatBytes(wallpaper.size)}` : ''
              ]
            : wallpaper.loaded
              ? 'Файл не выбран. Подойдут JPG, PNG, WebP или GIF.'
              : 'Загружаем сохранённые обои…'
        ),
        h(
          'div',
          { class: 'wallpaper-actions' },
          h(
            'button',
            {
              class: 'btn btn-secondary',
              type: 'button',
              id: 'wallpaper-pick',
              disabled: !wallpaper.supported || wallpaper.busy,
              onclick: () => els.wallpaperInput && els.wallpaperInput.click()
            },
            icon('image'),
            wallpaper.busy ? 'Сохраняем…' : wallpaper.url ? 'Заменить обои' : 'Выбрать изображение'
          ),
          h(
            'button',
            {
              class: 'btn btn-danger-ghost',
              type: 'button',
              id: 'wallpaper-reset',
              disabled: !wallpaper.url || wallpaper.busy,
              onclick: resetWallpaper
            },
            'Сбросить обои'
          )
        )
      )
    );
    const dimBlock = h(
      'div',
      { class: 'wallpaper-dim' },
      h(
        'div',
        { class: 'wallpaper-dim-head' },
        h('label', { class: 'wallpaper-dim-label', for: 'wallpaper-dim' }, 'Затемнение обоев'),
        h('span', { class: 'wallpaper-dim-value', id: 'wallpaper-dim-value' }, `${dimValue}%`)
      ),
      h('input', {
        type: 'range',
        id: 'wallpaper-dim',
        min: '0',
        max: String(WALLPAPER_DIM_MAX),
        step: '1',
        value: String(dimValue),
        'aria-label': 'Затемнение обоев',
        'aria-valuetext': `${dimValue}%`,
        oninput: (event) => setWallpaperDim(event.target.value)
      }),
      h(
        'p',
        { class: 'wallpaper-dim-hint' },
        'От 0 до 70%. Даже при нулевом затемнении под текстом остаётся читаемая подложка.'
      )
    );
    const appearanceCard = h(
      'div',
      { class: 'settings-card' },
      h(
        'div',
        { class: 'settings-row' },
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, 'Тема'),
          h(
            'p',
            { class: 'settings-row-sub' },
            '«Моя школа (Светлая)» — светлый фон и синие акценты, как в приложении «Моя школа». «Тёмная» — приглушённые цвета для вечера. «Жидкое стекло» — полупрозрачные карточки с размытием, которые красиво смотрятся поверх обоев.'
          )
        ),
        renderThemeSwitch()
      ),
      h(
        'div',
        { class: 'settings-item' },
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, 'Обои'),
          h(
            'p',
            { class: 'settings-row-sub' },
            'Своё изображение с устройства. Хранится только в этом браузере (IndexedDB) и не попадает в экспорт data.json.'
          )
        ),
        wallpaper.error ? h('p', { class: 'notice notice-error' }, wallpaper.error) : null,
        wallpaperPanel,
        dimBlock
      ),
      h(
        'div',
        { class: 'settings-row settings-item' },
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, 'Новогоднее настроение'),
          h(
            'p',
            { class: 'settings-row-sub' },
            'Гирлянда с огнями вверху и падающий снег на фоне. Не влияет на данные дневника; при включённом «Уменьшении движения» снег остаётся неподвижным.'
          )
        ),
        h(
          'button',
          {
            class: 'switch',
            type: 'button',
            role: 'switch',
            id: 'new-year-toggle',
            'aria-checked': state.settings.newYear ? 'true' : 'false',
            'aria-label': 'Новогоднее настроение',
            onclick: () => setNewYear(!state.settings.newYear)
          },
          h('span', { class: 'switch-thumb', 'aria-hidden': 'true' })
        )
      )
    );

    // --- Установка
    const standalone = isStandalone();
    let installText;
    if (standalone) {
      installText = 'Дневник открыт с экрана «Домой». Оболочка и последние данные сохранены для работы офлайн.';
    } else if (installPrompt) {
      installText = 'Добавьте дневник на экран «Домой»: он откроется в отдельном окне без адресной строки и будет работать без сети.';
    } else {
      installText = 'В Chrome на Android откройте меню ⋮ и выберите «Установить приложение» или «Добавить на главный экран». После первой загрузки с интернетом дневник доступен офлайн.';
    }
    const installCard = h(
      'div',
      { class: 'settings-card' },
      h(
        'div',
        { class: 'install-row' },
        h('div', { class: 'install-icon' }, icon(standalone ? 'check' : 'phone')),
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, standalone ? 'Приложение установлено' : 'Установка на телефон'),
          h('p', { class: 'settings-row-sub' }, installText)
        )
      ),
      !standalone && installPrompt
        ? h(
            'div',
            { class: 'btn-row settings-actions' },
            h(
              'button',
              { class: 'btn btn-primary', type: 'button', onclick: promptInstall },
              icon('download'),
              'Установить приложение'
            )
          )
        : null
    );

    root.append(
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Данные'), dataCard),
      h(
        'section',
        { class: 'settings-section' },
        h('h2', { class: 'section-title' }, 'Локальные изменения'),
        localCard
      ),
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Оформление'), appearanceCard),
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Установка'), installCard),
      h('p', { class: 'app-foot' }, 'Школьный дневник · версия 1.2.0 · работает офлайн после первой загрузки')
    );
    return root;
  }

  // ------------------------------------------------------------------ Лист редактирования урока

  function closeLessonSheet(restoreFocus = true) {
    if (!activeLessonId && !els.sheetRoot.firstChild) return;
    const trigger = lastFocused;
    els.sheetRoot.replaceChildren();
    document.body.classList.remove('sheet-open');
    els.app.inert = false;
    activeLessonId = null;
    lastFocused = null;
    if (restoreFocus && trigger && document.contains(trigger)) {
      trigger.focus({ preventScroll: true });
    }
  }

  function resetLessonEdit(id) {
    delete state.local.lessonEdits[id];
    persistLocal();
    closeLessonSheet(false);
    render();
    els.main.focus({ preventScroll: true });
    showToast('Правки урока сброшены');
  }

  function saveLessonEdit(id, baseLesson, roomValue, themeValue, noteValue) {
    const overlay = {};
    const room = oneLine(roomValue, MAX_LENGTH.room);
    if (room && room !== baseLesson.room) overlay.room = room;
    const theme = oneLine(themeValue, MAX_LENGTH.theme);
    if (theme && theme !== baseLesson.theme) overlay.theme = theme;
    const note = multiLine(noteValue, MAX_LENGTH.note);
    if (note) overlay.note = note;

    const hasOverlay = Object.keys(overlay).length > 0;
    if (hasOverlay) state.local.lessonEdits[id] = overlay;
    else delete state.local.lessonEdits[id];
    persistLocal();
    closeLessonSheet(false);
    render();
    els.main.focus({ preventScroll: true });
    showToast(hasOverlay ? 'Изменения урока сохранены' : 'Правки урока очищены');
  }

  function openLessonSheet(id) {
    if (!state.data) return;
    const lesson = state.data.lessons.find((item) => item.id === id);
    if (!lesson) return;
    if (activeLessonId) closeLessonSheet(false);

    activeLessonId = id;
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const edit = state.local.lessonEdits[id] || {};
    const hasEdit = Object.keys(edit).length > 0;

    const today = todayISO();
    const timeText = [lesson.start, lesson.end].filter(Boolean).join('–');
    const dateText = lesson.date
      ? formatDayLong(lesson.date, { year: lesson.date.slice(0, 4) !== today.slice(0, 4) })
      : '';
    const eyebrow = [dateText, timeText].filter(Boolean).join(' · ');
    const sourceParts = [
      lesson.room ? `кабинет ${lesson.room}` : 'кабинет не указан',
      lesson.theme ? `тема «${lesson.theme}»` : 'тема не указана'
    ];
    const sourceText = `В data.json: ${sourceParts.join(', ')}.${lesson.note ? ` Заметка из файла: ${lesson.note}` : ''}`;

    const roomInput = h('input', {
      type: 'text',
      id: 'lesson-room',
      maxlength: String(MAX_LENGTH.room),
      autocomplete: 'off',
      placeholder: lesson.room || 'Например, 301',
      value: edit.room !== undefined ? edit.room : ''
    });
    const themeInput = h('input', {
      type: 'text',
      id: 'lesson-theme',
      maxlength: String(MAX_LENGTH.theme),
      autocomplete: 'off',
      placeholder: lesson.theme || 'Тема урока',
      value: edit.theme !== undefined ? edit.theme : ''
    });
    const noteArea = h('textarea', {
      id: 'lesson-note',
      rows: '3',
      maxlength: String(MAX_LENGTH.note),
      placeholder: 'Например: принести тетрадь для практических работ',
      value: edit.note !== undefined ? edit.note : ''
    });

    const sheet = h(
      'div',
      {
        class: 'sheet',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'lesson-sheet-title',
        tabindex: '-1'
      },
      h('div', { class: 'sheet-handle', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'sheet-head' },
        h(
          'div',
          null,
          h('p', { class: 'sheet-eyebrow' }, eyebrow || 'Урок'),
          h('h2', { class: 'sheet-title', id: 'lesson-sheet-title' }, lesson.subject)
        ),
        h(
          'button',
          {
            class: 'icon-btn sheet-close',
            type: 'button',
            'aria-label': 'Закрыть',
            onclick: () => closeLessonSheet(true)
          },
          icon('close')
        )
      ),
      h(
        'form',
        {
          class: 'sheet-form',
          novalidate: true,
          onsubmit: (event) => {
            event.preventDefault();
            saveLessonEdit(id, lesson, roomInput.value, themeInput.value, noteArea.value);
          }
        },
        h(
          'div',
          { class: 'form-field' },
          h('label', { for: 'lesson-room' }, 'Кабинет'),
          roomInput,
          h(
            'p',
            { class: 'field-hint' },
            lesson.room
              ? `В data.json: ${lesson.room}. Пустое поле — использовать значение из файла.`
              : 'В data.json кабинет не указан.'
          )
        ),
        h(
          'div',
          { class: 'form-field' },
          h('label', { for: 'lesson-theme' }, 'Тема урока'),
          themeInput,
          h(
            'p',
            { class: 'field-hint' },
            lesson.theme
              ? `В data.json: ${lesson.theme}. Пустое поле — вернуть тему из файла.`
              : 'В data.json тема не указана.'
          )
        ),
        h(
          'div',
          { class: 'form-field' },
          h('label', { for: 'lesson-note' }, 'Личная заметка'),
          noteArea,
          h('p', { class: 'field-hint' }, 'До 600 символов. Заметка хранится только в этом браузере.')
        ),
        h('p', { class: 'sheet-source' }, sourceText),
        h(
          'div',
          { class: 'sheet-actions' },
          h(
            'button',
            {
              class: 'btn btn-danger-ghost btn-small',
              type: 'button',
              disabled: !hasEdit,
              onclick: () => resetLessonEdit(id)
            },
            'Сбросить правки'
          ),
          h('span', { class: 'spacer' }),
          h(
            'button',
            { class: 'btn btn-ghost', type: 'button', onclick: () => closeLessonSheet(true) },
            'Отмена'
          ),
          h('button', { class: 'btn btn-primary', type: 'submit' }, 'Сохранить')
        )
      )
    );

    els.sheetRoot.replaceChildren(
      h('div', { class: 'sheet-backdrop', onclick: () => closeLessonSheet(true) }),
      sheet
    );
    document.body.classList.add('sheet-open');
    els.app.inert = true;
    roomInput.focus({ preventScroll: true });
  }

  function handleGlobalKeydown(event) {
    if (!activeLessonId) {
      if (event.key === 'Escape' && (state.menu || state.monthPicker)) {
        state.menu = null;
        state.monthPicker = null;
        render();
        if (els.main) {
          const trigger = els.main.querySelector('[data-popover-trigger]');
          if (trigger && typeof trigger.focus === 'function') trigger.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeLessonSheet(true);
      return;
    }
    if (event.key !== 'Tab') return;
    const sheet = els.sheetRoot.querySelector('.sheet');
    if (!sheet) return;
    const focusable = Array.from(
      sheet.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href]')
    ).filter((element) => element.getClientRects().length > 0);
    if (!focusable.length) {
      event.preventDefault();
      sheet.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!sheet.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // ------------------------------------------------------------------ Экспорт и импорт

  function exportData() {
    if (!state.data) {
      showToast('Нет данных для экспорта', { tone: 'error' });
      return;
    }
    try {
      const payload = {
        format: 'school-diary-export',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: state.data,
        local: state.local
      };
      const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `school-diary-export-${todayISO()}.json`;
      link.rel = 'noopener';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(
        `Экспорт сохранён: ${lessonsWord(payload.data.lessons.length)}, ${tasksWord(payload.data.homework.length)}, ${eventsWord(payload.data.events.length)}`,
        { duration: 4000 }
      );
    } catch (error) {
      showToast(`Не удалось экспортировать: ${error && error.message ? error.message : 'ошибка браузера'}`, {
        tone: 'error',
        duration: 5000
      });
    }
  }

  async function handleImportFile(file) {
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      showToast('Файл больше 5 МБ — это не похоже на data.json дневника', { tone: 'error', duration: 5000 });
      els.importInput.value = '';
      return;
    }
    try {
      const text = await file.text();
      let raw;
      try {
        raw = JSON.parse(text.replace(/^\uFEFF/, ''));
      } catch (_error) {
        throw new Error('файл не является корректным JSON');
      }

      let nextData;
      let nextLocal = null;
      let isBackup = false;
      if (raw && typeof raw === 'object' && !Array.isArray(raw) && raw.format === 'school-diary-export') {
        if (raw.version !== 1) throw new Error(`версия экспорта ${raw.version} не поддерживается`);
        if (!raw.data) throw new Error('в экспорте нет поля data');
        nextData = prepareData(raw.data);
        nextLocal = sanitizeLocal(raw.local);
        isBackup = true;
      } else {
        nextData = prepareData(raw);
      }

      // Импорт важнее незавершённого сетевого запроса: отменяем его результат.
      loadSequence += 1;
      loadInFlight = false;
      state.loading = false;
      state.remoteFailed = false;
      state.lastError = '';
      state.data = nextData;
      state.dataOrigin = isBackup ? 'backup' : 'import';
      if (isBackup) {
        state.local = nextLocal;
        persistLocal();
      }
      if (!writeJSON(STORAGE_KEYS.data, state.data)) warnStorageOnce();
      writeJSON(STORAGE_KEYS.origin, state.dataOrigin);
      render();

      if (isBackup) {
        showToast(
          `Импортирован экспорт: ${lessonsWord(nextData.lessons.length)}, ${tasksWord(nextData.homework.length)}; локальные отметки восстановлены`,
          { duration: 4500 }
        );
      } else {
        showToast(
          `Импортировано: ${lessonsWord(nextData.lessons.length)}, ${tasksWord(nextData.homework.length)}, ${eventsWord(nextData.events.length)}`,
          { duration: 4500 }
        );
      }
    } catch (error) {
      showToast(`Не удалось импортировать: ${error && error.message ? error.message : 'ошибка чтения файла'}`, {
        tone: 'error',
        duration: 6000
      });
    } finally {
      els.importInput.value = '';
    }
  }

  // ------------------------------------------------------------------ Тост

  function hideToast() {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    if (!els.toast) return;
    els.toast.classList.remove('show');
    els.toast.replaceChildren();
  }

  function showToast(message, options = {}) {
    if (!els.toast) return;
    if (toastTimer) clearTimeout(toastTimer);
    const toast = els.toast;
    toast.replaceChildren();
    toast.className = `toast${options.tone === 'error' ? ' toast-error' : ''}`;
    toast.append(h('span', { class: 'toast-text' }, message));
    if (options.actionLabel && typeof options.onAction === 'function') {
      toast.append(
        h(
          'button',
          {
            class: 'toast-action',
            type: 'button',
            onclick: () => {
              hideToast();
              options.onAction();
            }
          },
          options.actionLabel
        )
      );
    }
    // Перезапуск перехода, если предыдущий тост ещё был видим.
    void toast.offsetWidth;
    toast.classList.add('show');
    const defaultDuration = options.actionLabel ? 5000 : 2800;
    const duration = typeof options.duration === 'number' ? options.duration : defaultDuration;
    toastTimer = setTimeout(hideToast, duration);
  }

  // ------------------------------------------------------------------ Загрузка data.json

  let loadInFlight = false;
  let loadSequence = 0;

  function friendlyFetchError(error) {
    if (!error) return 'неизвестная ошибка';
    if (error.name === 'AbortError') return 'data.json не ответил за 15 секунд';
    const message = error.message || String(error);
    if (
      message === 'Failed to fetch' ||
      message === 'NetworkError when attempting to fetch resource.' ||
      message === 'Load failed'
    ) {
      return 'нет соединения или data.json недоступен';
    }
    return message;
  }

  async function loadRemoteData(manual = false) {
    if (loadInFlight) return;
    const seq = ++loadSequence;
    loadInFlight = true;
    state.loading = true;
    state.lastError = '';
    if (!state.data || state.tab === 'settings') render();
    else updateChip();

    let ok = false;
    let failure = '';
    let controller = null;
    let timer = null;
    try {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), 15000);
      const response = await fetch(`./data.json?ts=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(
          response.status === 404 ? 'файл data.json не найден (HTTP 404)' : `сервер вернул HTTP ${response.status}`
        );
      }
      let raw;
      try {
        raw = await response.json();
      } catch (_error) {
        throw new Error('файл data.json содержит некорректный JSON');
      }
      const data = prepareData(raw);
      if (seq !== loadSequence) return;

      state.data = data;
      state.dataOrigin = 'remote';
      state.remoteFailed = false;
      state.lastError = '';
      if (!writeJSON(STORAGE_KEYS.data, state.data)) warnStorageOnce();
      writeJSON(STORAGE_KEYS.origin, 'remote');
      ok = true;
    } catch (error) {
      if (seq !== loadSequence) return;
      state.remoteFailed = true;
      state.lastError = friendlyFetchError(error);
      failure = state.lastError;
    } finally {
      clearTimeout(timer);
    }

    if (seq !== loadSequence) return;
    loadInFlight = false;
    state.loading = false;
    render();

    if (manual) {
      if (ok) {
        showToast(
          state.data && state.data.demo
            ? 'Загружены демонстрационные данные из data.json'
            : 'Данные обновлены из data.json'
        );
      } else {
        const fallback = state.data
          ? state.dataOrigin === 'import' || state.dataOrigin === 'backup'
            ? 'Остаются импортированные данные.'
            : 'Показаны сохранённые данные.'
          : 'Данных для показа нет.';
        showToast(`Не удалось обновить data.json: ${failure}. ${fallback}`, {
          tone: 'error',
          duration: 5500
        });
      }
    } else if (!ok && state.data && state.online) {
      showToast('data.json сейчас недоступен — показаны сохранённые данные', { duration: 3500 });
    }
  }

  // ------------------------------------------------------------------ Каркас: статус, вкладки, рендер

  function chipInfo() {
    if (!state.data) {
      return state.loading ? { text: 'Загрузка…', mode: 'loading' } : { text: 'Нет данных', mode: 'empty' };
    }
    if (state.loading) return { text: 'Обновление…', mode: 'loading' };
    if (state.online === false) return { text: 'Офлайн-копия', mode: 'offline' };
    if (state.remoteFailed) {
      return state.dataOrigin === 'import' || state.dataOrigin === 'backup'
        ? { text: 'Импортировано', mode: 'ok' }
        : { text: 'Сохранённая копия', mode: 'offline' };
    }
    if (state.data.demo) return { text: 'Демо-данные', mode: 'demo' };
    if (state.dataOrigin === 'import' || state.dataOrigin === 'backup') {
      return { text: 'Импортировано', mode: 'ok' };
    }
    return { text: 'Актуально', mode: 'ok' };
  }

  function updateChip() {
    if (!els.chip) return;
    const info = chipInfo();
    els.chip.className = `status-chip status-chip-sr mode-${info.mode}`;
    const text = els.chip.querySelector('.status-text');
    if (text) text.textContent = info.text;
    const updated = state.data && state.data.updatedAt ? formatUpdated(state.data.updatedAt) : '';
    els.chip.title = updated ? `Данные обновлены: ${updated}` : info.text;
  }

  function updateBell() {
    if (!els.bellBtn) return;
    const today = todayISO();
    const upcoming = state.data
      ? state.data.events.filter((event) => {
          const end = event.endDate || event.startDate || '';
          return end && end >= today;
        })
      : [];
    if (els.bellDot) els.bellDot.hidden = upcoming.length === 0;
    els.bellBtn.classList.toggle('has-events', upcoming.length > 0);
    els.bellBtn.setAttribute(
      'aria-label',
      upcoming.length ? `События и уведомления: ${eventsWord(upcoming.length)}` : 'События и уведомления'
    );
  }

  function updateTabs() {
    if (!els.tabbar) return;
    els.tabbar.querySelectorAll('[data-tab]').forEach((button) => {
      const active = button.dataset.tab === state.tab;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }

  function render() {
    if (!els.main) return;
    updateChip();
    updateTabs();
    updateBell();
    let view;
    switch (state.tab) {
      case 'homework':
        view = renderHomework();
        break;
      case 'events':
        view = renderEvents();
        break;
      case 'settings':
        view = renderSettings();
        break;
      case 'schedule':
      default:
        view = renderSchedule();
    }
    els.main.replaceChildren(view);
    state.renderedDay = todayISO();
  }

  function switchTab(tab) {
    if (!TAB_IDS.includes(tab)) return;
    if (activeLessonId) closeLessonSheet(false);
    state.menu = null;
    state.monthPicker = null;
    const today = todayISO();
    if (tab === 'schedule' && state.weekStart === null) state.weekStart = mondayOf(today);
    if (tab === 'schedule' && state.selectedDate === null) state.selectedDate = today;
    if (tab === 'homework' && state.hwWeekStart === null) state.hwWeekStart = mondayOf(today);
    if (state.tab === tab) {
      window.scrollTo(0, 0);
      return;
    }
    state.tab = tab;
    render();
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ События и запуск

  function handleOnline() {
    const wasOffline = state.online === false;
    state.online = true;
    if (
      wasOffline &&
      (state.dataOrigin === null || state.dataOrigin === 'cache' || state.dataOrigin === 'remote')
    ) {
      loadRemoteData(false);
      return;
    }
    if (state.tab === 'settings' || !state.data) render();
    else updateChip();
  }

  function handleOffline() {
    state.online = false;
    if (state.tab === 'settings') render();
    else updateChip();
  }

  function handleVisibilityChange() {
    if (document.hidden) return;
    const today = todayISO();
    if (state.renderedDay && state.renderedDay !== today) {
      const currentMonday = mondayOf(today);
      if (state.weekStart === mondayOf(state.renderedDay)) state.weekStart = currentMonday;
      if (state.hwWeekStart === mondayOf(state.renderedDay)) state.hwWeekStart = currentMonday;
      if (state.selectedDate === state.renderedDay) state.selectedDate = today;
      render();
    }
    updateChip();
  }

  function handleBeforeInstallPrompt(event) {
    event.preventDefault();
    installPrompt = event;
    if (state.tab === 'settings') render();
  }

  function handleAppInstalled() {
    installPrompt = null;
    if (state.tab === 'settings') render();
    showToast('Приложение установлено на устройство');
  }

  function bindEvents() {
    els.tabbar.addEventListener('click', (event) => {
      const button = event.target instanceof Element ? event.target.closest('[data-tab]') : null;
      if (!button || !els.tabbar.contains(button)) return;
      switchTab(button.dataset.tab);
    });
    els.importInput.addEventListener('change', () => {
      const file = els.importInput.files && els.importInput.files[0];
      if (file) handleImportFile(file);
    });
    els.wallpaperInput.addEventListener('change', () => {
      const file = els.wallpaperInput.files && els.wallpaperInput.files[0];
      els.wallpaperInput.value = '';
      if (file) setWallpaperFromFile(file);
    });
    if (els.bellBtn) els.bellBtn.addEventListener('click', () => switchTab('events'));
    document.addEventListener('click', (event) => {
      if (!state.menu && !state.monthPicker) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target && target.closest('.ml-popover, [data-popover-trigger]')) return;
      state.menu = null;
      state.monthPicker = null;
      render();
    });
    window.addEventListener('keydown', handleGlobalKeydown);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    let controlled = Boolean(navigator.serviceWorker.controller);
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Первая установка SW на этой странице (клиент только что загрузился без него):
      // перезагружать не нужно, файлы и так свежие. Все следующие смены контроллера —
      // обновление версии, после него перезагружаемся один раз, чтобы не остаться
      // на старых styles.css/app.js из предыдущего кеша.
      if (!controlled) {
        controlled = true;
        return;
      }
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('Service worker не зарегистрирован:', error);
    });
  }

  function init() {
    els.app = document.getElementById('app');
    els.main = document.getElementById('main');
    els.chip = document.getElementById('sync-chip');
    els.bellBtn = document.getElementById('bell-btn');
    els.bellDot = document.getElementById('bell-dot');
    els.tabbar = document.getElementById('tabbar');
    els.sheetRoot = document.getElementById('sheet-root');
    els.toast = document.getElementById('toast');
    els.importInput = document.getElementById('import-input');
    els.wallpaperInput = document.getElementById('wallpaper-input');
    els.wallpaperImage = document.getElementById('wallpaper-image');
    els.snowCanvas = document.getElementById('snow-canvas');
    if (
      !els.app ||
      !els.main ||
      !els.chip ||
      !els.tabbar ||
      !els.sheetRoot ||
      !els.toast ||
      !els.importInput ||
      !els.wallpaperInput ||
      !els.wallpaperImage ||
      !els.snowCanvas
    ) {
      return;
    }

    state.settings = sanitizeSettings(readJSON(STORAGE_KEYS.settings, null));
    applyTheme();
    applyWallpaperDim();

    state.local = sanitizeLocal(readJSON(STORAGE_KEYS.local, null));

    try {
      const cached = readJSON(STORAGE_KEYS.data, null);
      if (cached) {
        state.data = prepareData(cached);
        const cachedOrigin = readJSON(STORAGE_KEYS.origin, null);
        state.dataOrigin = cachedOrigin === 'import' || cachedOrigin === 'backup' ? cachedOrigin : 'cache';
      }
    } catch (_error) {
      state.data = null;
      state.dataOrigin = null;
      try {
        localStorage.removeItem(STORAGE_KEYS.data);
        localStorage.removeItem(STORAGE_KEYS.origin);
      } catch (_removeError) {
        /* хранилище недоступно — просто начнём без кеша */
      }
    }

    state.weekStart = mondayOf(todayISO());
    state.selectedDate = todayISO();
    state.hwWeekStart = state.weekStart;
    initSnow(els.snowCanvas);
    bindEvents();
    applyNewYear();
    const keepImported = Boolean(
      state.data && (state.dataOrigin === 'import' || state.dataOrigin === 'backup')
    );
    if (keepImported) state.loading = false;
    render();
    initWallpaper();
    if (!keepImported) loadRemoteData(false);
    registerServiceWorker();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
