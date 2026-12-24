/* Школьный дневник — клиентское PWA без сборщиков и внешних библиотек. */
(() => {
  'use strict';

  const STORAGE_KEYS = {
    data: 'schoolDiary.data.v1',
    origin: 'schoolDiary.origin.v1',
    local: 'schoolDiary.local.v1',
    settings: 'schoolDiary.settings.v1',
    appearance: 'schoolDiary.appearance.v1',
    grades: 'schoolDiary.grades.v1',
    gradeItemOverrides: 'schoolDiary.gradeItemOverrides.v1',
    termGrades: 'schoolDiary.termGrades.v1',
    gradesCache: 'schoolDiary.gradesCache.v3'
  };
  const TAB_IDS = ['schedule', 'homework', 'grades', 'events', 'settings'];
  const GRADES_GROUPS = [
    { id: 'date', label: 'По дате' },
    { id: 'subject', label: 'По предмету' }
  ];
  const GRADES_TERMS = [
    { id: '1', label: '1 четверть', short: '1 четв.' },
    { id: '2', label: '2 четверть', short: '2 четв.' },
    { id: '3', label: '3 четверть', short: '3 четв.' },
    { id: '4', label: '4 четверть', short: '4 четв.' }
  ];
  const MAX_LENGTH = { room: 40, theme: 160, note: 600, profileName: 32, profileSubtitle: 40 };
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
  const AVATAR_RECORD_ID = 'avatar';

  const GLASS_DEFAULTS = { blur: 22, transparency: 65, veil: 20, tone: 'dark' };
  const GLASS_BLUR_MIN = 0;
  const GLASS_BLUR_MAX = 40;
  const GLASS_TRANSPARENCY_MAX = 100;
  const GLASS_VEIL_MAX = 70;
  const GLASS_TONES = ['dark', 'light'];
  const ICON_STYLES = ['outline', 'fill'];
  const SEASONS = ['none', 'winter', 'holiday', 'night'];
  const SEASON_LABELS = {
    none: 'Без декора',
    winter: 'Зима',
    holiday: 'Праздник',
    night: 'Ночь'
  };
  const GRADE_VALUES = [5, 4, 3, 2];
  const PRIMARY_GRADE_ID = 'primary';
  const GRADE_STYLES = [
    { id: 'auto', label: 'Авто' },
    { id: 'blue', label: 'Синий' },
    { id: 'emerald', label: 'Зелёный' },
    { id: 'amber', label: 'Янтарный' },
    { id: 'rose', label: 'Красный' },
    { id: 'violet', label: 'Фиолетовый' }
  ];
  const GRADE_STYLE_IDS = GRADE_STYLES.map((item) => item.id);
  const GRADE_DEFAULT_STYLE = { 5: 'emerald', 4: 'blue', 3: 'amber', 2: 'rose' };
  const WORK_TYPE_IDS = ['homework', 'practice', 'test', 'oral'];
  const WORK_TYPE_LABELS = {
    homework: 'ДЗ',
    practice: 'Практическая',
    test: 'Тест',
    oral: 'Устный ответ'
  };
  const WORK_TYPE_ALIASES = {
    'дз': 'homework',
    'домашнее задание': 'homework',
    'домашняя работа': 'homework',
    'самостоятельная': 'practice',
    'самостоятельная работа': 'practice',
    'практика': 'practice',
    'практическая': 'practice',
    'практическая работа': 'practice',
    'контрольная': 'test',
    'контрольная работа': 'test',
    'тест': 'test',
    'устный ответ': 'oral',
    'опрос': 'oral'
  };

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
    award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5.5h4V20"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="m8.4 10.8 7.2-4.4M8.4 13.2l7.2 4.4"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    runner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="15" cy="4.5" r="1.9"/><path d="m13.2 8.2-3.4 2.1 1.4 3.2-3.1 2.4"/><path d="m12.8 9.6 2.7 2.2 2.9-.4"/><path d="m11.2 13.5 2.9 2.4-.9 3.8"/><path d="m9.6 15.7-2.9 3.4"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20.5c1.6-3.7 4.5-5.5 8-5.5s6.4 1.8 8 5.5"/></svg>',
    mobile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 5.5h3M11 18.2h2"/></svg>',
    volume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a7.8 7.8 0 0 1 0 11"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2.2-.8 2.2-1.9 0-.7-.3-1.2-.7-1.7-.4-.5-.6-.9-.6-1.4 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.1 17 3 12 3z"/><circle cx="7.8" cy="10.2" r="1"/><circle cx="10.6" cy="7.1" r="1"/><circle cx="14.6" cy="7.3" r="1"/><circle cx="17" cy="10.4" r="1"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8"/><path d="m9.4 4 2.6 2.2L14.6 4M9.4 20l2.6-2.2 2.6 2.2M4.5 11l2.7-1.7-.5-3.1M19.5 13l-2.7 1.7.5 3.1M4.5 13l2.7 1.7-.5 3.1M19.5 11l-2.7-1.7.5-3.1"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
  };

  const els = {};
  let toastTimer = null;
  let installPrompt = null;
  let lastFocused = null;
  let activeLessonId = null;
  let activeGradeLessonId = null;
  let activeGradeItemId = null;
  let activeTermGradeKey = null;
  let wallpaperObjectUrl = null;
  let avatarObjectUrl = null;
  let audioContext = null;

  const state = {
    data: null,
    dataOrigin: null,
    loading: true,
    refreshing: false,
    remoteFailed: false,
    lastError: '',
    online: typeof navigator.onLine === 'boolean' ? navigator.onLine : true,
    local: { homeworkDone: {}, lessonEdits: {} },
    gradeOverrides: {},
    gradeItemOverrides: {},
    termOverrides: {},
    subjectTerms: {},
    settings: { theme: 'light', wallpaperDim: WALLPAPER_DIM_DEFAULT, newYear: false },
    appearance: {
      glassBlur: GLASS_DEFAULTS.blur,
      glassTransparency: GLASS_DEFAULTS.transparency,
      glassVeil: GLASS_DEFAULTS.veil,
      glassTone: GLASS_DEFAULTS.tone,
      season: 'none',
      iconStyle: 'outline',
      sound: false,
      profile: { name: '', subtitle: '', hideName: false }
    },
    wallpaper: { supported: true, loaded: false, busy: false, url: '', name: '', size: 0, error: '' },
    avatar: { supported: true, loaded: false, busy: false, url: '', error: '' },
    tab: 'schedule',
    weekStart: null,
    selectedDate: null,
    hwWeekStart: null,
    hwFilter: 'todo',
    gradesGroup: 'date',
    gradesTerm: '2',
    gradesTermTouched: false,
    subjectView: null,
    menu: null,
    monthPicker: null,
    renderedDay: null
  };

  // ------------------------------------------------------------------ DOM и общие помощники

  function icon(name, className) {
    const template = document.createElement('template');
    template.innerHTML = ICONS[name] || '';
    const node = template.content.firstElementChild;
    if (node) {
      const classes = ['ui-icon'];
      if (className) classes.push(className);
      node.setAttribute('class', classes.join(' '));
    }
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

  function formatUpdatedShort(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}${date.getFullYear() !== now.getFullYear() ? ` ${date.getFullYear()}` : ''}, ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function formatUpdated(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const datePart = formatUpdatedShort(iso);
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

  function parseGradeValue(raw) {
    if (typeof raw === 'number') return GRADE_VALUES.includes(raw) ? raw : null;
    if (typeof raw !== 'string') return null;
    const match = /^([2-5])(?:[.,]0+)?$/.exec(raw.trim());
    return match ? Number(match[1]) : null;
  }

  function normalizeWorkType(raw) {
    if (typeof raw !== 'string') return '';
    const text = oneLine(raw, 40).toLowerCase();
    if (!text) return '';
    if (WORK_TYPE_IDS.includes(text)) return text;
    if (WORK_TYPE_ALIASES[text]) return WORK_TYPE_ALIASES[text];
    return text;
  }

  function termIdFromRaw(raw) {
    if (typeof raw === 'number') {
      return Number.isInteger(raw) && raw >= 1 && raw <= 4 ? String(raw) : '';
    }
    if (typeof raw !== 'string') return '';
    const text = raw.trim().toLowerCase();
    if (!text) return '';
    if (/^[1-4]$/.test(text)) return text;
    const roman = { i: '1', ii: '2', iii: '3', iv: '4' };
    if (roman[text]) return roman[text];
    const words = {
      'первая': '1',
      'первой': '1',
      'вторая': '2',
      'второй': '2',
      'третья': '3',
      'третьей': '3',
      'четвёртая': '4',
      'четвертая': '4',
      'четвёртой': '4',
      'четвертой': '4'
    };
    for (const [word, id] of Object.entries(words)) {
      if (text.includes(word)) return id;
    }
    const match = /(?:четверт\w*|quarter|term|period|q)\D*([1-4])(?!\d)/.exec(text);
    if (match) return match[1];
    const prefix = /^([1-4])\s*(?:четв|quarter|term|period)/.exec(text);
    return prefix ? prefix[1] : '';
  }

  function termForDate(iso) {
    const date = parseISO(iso);
    if (!date) return '';
    const month = date.getMonth() + 1;
    if (month === 9 || month === 10) return '1';
    if (month === 11 || month === 12) return '2';
    if (month === 1 || month === 2 || month === 3) return '3';
    if (month === 4 || month === 5) return '4';
    return '';
  }

  function parseTermField(value) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return parseTermField(pick(value, 'id', 'term', 'quarter', 'period', 'name', 'label'));
    }
    if (typeof value === 'string') {
      const range = /(\d{4}-\d{2}-\d{2})\s*(?:\.\.|—|–|-|по|to)\s*(\d{4}-\d{2}-\d{2})/i.exec(value);
      if (range) {
        const start = normDate(range[1]);
        const end = normDate(range[2]);
        if (start && end && start.slice(0, 7) === end.slice(0, 7)) return termForDate(start);
      }
    }
    return termIdFromRaw(value);
  }

  function termLabel(id) {
    const term = GRADES_TERMS.find((item) => item.id === id);
    return term ? term.label : '';
  }

  function termGradeKey(subject, term) {
    return `${subject}|${term}`;
  }

  function collectTermGrades(raw) {
    const out = {};
    const put = (subjectRaw, termRaw, valueRaw, extra) => {
      const subject = oneLine(subjectRaw, 80);
      const term = parseTermField(termRaw);
      const value = parseGradeValue(valueRaw);
      if (!subject || !term || value === null) return;
      const record = { value };
      if (extra && typeof extra === 'object') {
        const comment = multiLine(pick(extra, 'comment', 'teacherComment', 'teacher_comment', 'note'), 200);
        if (comment) record.comment = comment;
      }
      out[termGradeKey(subject, term)] = record;
    };
    const addList = (list) => {
      for (const item of list) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        put(
          pick(item, 'subject', 'subject_name', 'title'),
          pick(item, 'term', 'quarter', 'period', 'termId', 'term_id', 'quarterId', 'quarter_id', 'periodId', 'period_id'),
          pick(item, 'grade', 'mark', 'value'),
          item
        );
      }
    };
    const addMap = (source) => {
      const addValue = (subject, term, valueRaw) => {
        if (valueRaw && typeof valueRaw === 'object' && !Array.isArray(valueRaw)) {
          put(subject, term, pick(valueRaw, 'grade', 'mark', 'value'), valueRaw);
        } else {
          put(subject, term, valueRaw, null);
        }
      };
      for (const [subjectRaw, byTerm] of Object.entries(source)) {
        // Плоский формат «Предмет|Четверть»: значение может быть числом или объектом {grade, comment}.
        const sep = subjectRaw.lastIndexOf('|');
        if (sep > 0) {
          addValue(subjectRaw.slice(0, sep), subjectRaw.slice(sep + 1), byTerm);
          continue;
        }
        if (!byTerm || typeof byTerm !== 'object' || Array.isArray(byTerm)) continue;
        for (const [termRaw, valueRaw] of Object.entries(byTerm)) {
          addValue(subjectRaw, termRaw, valueRaw);
        }
      }
    };
    for (const source of [raw.termGrades, raw.quarterGrades, raw.periodGrades]) {
      if (Array.isArray(source)) addList(source);
      else if (source && typeof source === 'object') addMap(source);
    }
    return out;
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
      const lesson = {
        id,
        date,
        start,
        end,
        subject,
        room,
        teacher: oneLine(teacher, 90),
        theme,
        note: baseNote
      };
      // Необязательные поля оценок берутся только из data.json. Если их нет,
      // урок не получает оценку, тип работы, комментарий или четверть.
      const workType = normalizeWorkType(
        pick(item, 'workType', 'work_type', 'gradeType', 'grade_type', 'controlType', 'work_type_name')
      );
      if (workType) lesson.workType = workType;
      const rawComment = multiLine(
        pick(item, 'comment', 'teacherComment', 'teacher_comment', 'gradeComment'),
        240
      );
      if (rawComment) lesson.comment = rawComment;
      const grade = parseGradeValue(pick(item, 'grade', 'mark', 'value'));
      if (grade !== null) lesson.grade = grade;
      const term = parseTermField(
        pick(item, 'term', 'quarter', 'period', 'termId', 'term_id', 'quarterId', 'quarter_id', 'periodId', 'period_id')
      );
      if (term) lesson.term = term;

      // Несколько оценок за урок: массив {id, value, workType, comment, term}.
      // Старый одиночный grade поддержан как одна оценка с id «primary».
      const grades = [];
      const usedGradeIds = new Set();
      const rawGrades = pick(item, 'grades', 'gradeList', 'grade_list', 'marks');
      if (Array.isArray(rawGrades)) {
        for (const rawGrade of rawGrades) {
          if (!rawGrade || typeof rawGrade !== 'object' || Array.isArray(rawGrade)) continue;
          const gradeValue = parseGradeValue(pick(rawGrade, 'value', 'grade', 'mark', 'mark_value1'));
          if (gradeValue === null) continue;
          const rawGradeId = oneLine(pick(rawGrade, 'id', 'markId', 'mark_id'), 80);
          let gradeId = rawGradeId || `${PRIMARY_GRADE_ID}-${grades.length + 1}`;
          let suffix = 2;
          while (usedGradeIds.has(gradeId)) gradeId = `${rawGradeId || PRIMARY_GRADE_ID}-${suffix++}`;
          usedGradeIds.add(gradeId);
          const gradeEntry = { id: gradeId, value: gradeValue };
          const gradeWorkType = normalizeWorkType(pick(rawGrade, 'workType', 'work_type', 'workKind', 'work_kind'));
          if (gradeWorkType) gradeEntry.workType = gradeWorkType;
          const gradeComment = multiLine(pick(rawGrade, 'comment', 'teacherComment', 'teacher_comment'), 240);
          if (gradeComment) gradeEntry.comment = gradeComment;
          const gradeTerm = parseTermField(pick(rawGrade, 'term', 'quarter', 'period', 'periodId', 'period_id'));
          if (gradeTerm) gradeEntry.term = gradeTerm;
          grades.push(gradeEntry);
        }
      }
      if (grades.length) {
        lesson.grades = grades;
      } else if (grade !== null) {
        const only = { id: PRIMARY_GRADE_ID, value: grade };
        if (lesson.workType) only.workType = lesson.workType;
        if (lesson.comment) only.comment = lesson.comment;
        if (lesson.term) only.term = lesson.term;
        lesson.grades = [only];
      }
      lessons.push(lesson);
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
      events,
      termGrades: collectTermGrades(raw)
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

  function gradeOverrideCount() {
    const lessons = state.data && Array.isArray(state.data.lessons) ? state.data.lessons : [];
    if (!lessons.length) return 0;
    const ids = new Set(lessons.map((lesson) => lesson && lesson.id).filter(Boolean));
    let count = 0;
    for (const id of Object.keys(state.gradeOverrides)) {
      if (ids.has(id)) count += 1;
    }
    for (const key of Object.keys(state.gradeItemOverrides)) {
      const sep = key.indexOf('::');
      if (sep > 0 && ids.has(key.slice(0, sep))) count += 1;
    }
    return count;
  }

  function termOverrideCount() {
    if (!state.data) return 0;
    const subjects = new Set(state.data.lessons.map((lesson) => lesson && lesson.subject).filter(Boolean));
    let count = 0;
    for (const key of Object.keys(state.termOverrides)) {
      const sep = key.lastIndexOf('|');
      if (sep <= 0) continue;
      if (!subjects.has(key.slice(0, sep))) continue;
      if (!termIdFromRaw(key.slice(sep + 1))) continue;
      count += 1;
    }
    return count;
  }

  function localCounts() {
    return {
      done: Object.keys(state.local.homeworkDone).length,
      edits: Object.keys(state.local.lessonEdits).length,
      grades: gradeOverrideCount() + termOverrideCount()
    };
  }

  // --- Оценки: значения берутся из data.json, локальные правки хранятся отдельно

  function sanitizeGradeOverride(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const value = parseGradeValue(raw.value);
    if (value === null) return null;
    const clean = { value };
    if (typeof raw.style === 'string' && GRADE_STYLE_IDS.includes(raw.style) && raw.style !== 'auto') {
      clean.style = raw.style;
    }
    if (typeof raw.workType === 'string' && WORK_TYPE_IDS.includes(raw.workType)) clean.workType = raw.workType;
    if (typeof raw.comment === 'string') clean.comment = oneLine(raw.comment, 240);
    return clean;
  }

  function sanitizeGradeOverrides(raw, lessons) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    let allowed = null;
    if (Array.isArray(lessons)) {
      allowed = new Set(lessons.map((lesson) => lesson && lesson.id).filter(Boolean));
    }
    for (const [id, override] of Object.entries(raw)) {
      if (typeof id !== 'string' || !id || id.length > 120) continue;
      if (allowed && !allowed.has(id)) continue;
      const parsed = sanitizeGradeOverride(override);
      if (parsed) clean[id] = parsed;
    }
    return clean;
  }

  function persistGradeOverrides() {
    if (!writeJSON(STORAGE_KEYS.grades, state.gradeOverrides)) warnStorageOnce();
  }

  function sanitizeGradeItemOverrides(raw, lessons) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    let allowed = null;
    if (Array.isArray(lessons)) {
      allowed = new Map();
      for (const lesson of lessons) {
        if (!lesson || !lesson.id) continue;
        allowed.set(
          lesson.id,
          new Set(rawLessonGrades(lesson).map((item) => item.id))
        );
      }
    }
    for (const [key, override] of Object.entries(raw)) {
      if (typeof key !== 'string' || !key || key.length > 200) continue;
      const sep = key.indexOf('::');
      if (sep <= 0) continue;
      const lessonId = key.slice(0, sep);
      const gradeId = key.slice(sep + 2);
      if (!lessonId || !gradeId || gradeId.length > 80) continue;
      if (allowed) {
        const ids = allowed.get(lessonId);
        if (!ids) continue;
        if (!ids.has(gradeId) && !gradeId.startsWith('local-')) continue;
      }
      const parsed = sanitizeGradeOverride(override);
      if (parsed) clean[key] = parsed;
    }
    return clean;
  }

  function persistGradeItemOverrides() {
    if (!writeJSON(STORAGE_KEYS.gradeItemOverrides, state.gradeItemOverrides)) warnStorageOnce();
  }

  function nextLocalGradeId(lesson) {
    const used = new Set();
    if (lesson) {
      for (const item of rawLessonGrades(lesson)) used.add(item.id);
      const prefix = `${lesson.id}::`;
      for (const key of Object.keys(state.gradeItemOverrides)) {
        if (key.startsWith(prefix)) used.add(key.slice(prefix.length));
      }
    }
    let index = 1;
    while (used.has(`local-${index}`)) index += 1;
    return `local-${index}`;
  }

  function migrateLegacyGradeOverrides() {
    const lessons = state.data && Array.isArray(state.data.lessons) ? state.data.lessons : [];
    if (!lessons.length) return;
    const byId = new Map(lessons.filter((lesson) => lesson && lesson.id).map((lesson) => [lesson.id, lesson]));
    for (const [lessonId, rawOverride] of Object.entries(state.gradeOverrides)) {
      const override = sanitizeGradeOverride(rawOverride);
      if (!override) continue;
      const lesson = byId.get(lessonId);
      if (!lesson) continue;
      const items = rawLessonGrades(lesson);
      const gradeId = items.length ? items[0].id : nextLocalGradeId(lesson);
      const key = gradeItemKey(lessonId, gradeId);
      if (!state.gradeItemOverrides[key]) state.gradeItemOverrides[key] = override;
    }
    state.gradeOverrides = {};
  }

  function sanitizeTermOverrides(raw, data) {
    const clean = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    let allowed = null;
    if (data) {
      allowed = new Set();
      if (Array.isArray(data.lessons)) {
        for (const lesson of data.lessons) {
          if (lesson && lesson.subject) allowed.add(lesson.subject);
        }
      }
      for (const key of Object.keys(data.termGrades || {})) {
        const sep = key.lastIndexOf('|');
        if (sep > 0) allowed.add(key.slice(0, sep));
      }
    }
    for (const [key, entry] of Object.entries(raw)) {
      if (typeof key !== 'string' || key.length > 160) continue;
      const sep = key.lastIndexOf('|');
      if (sep <= 0) continue;
      const subject = key.slice(0, sep);
      const term = termIdFromRaw(key.slice(sep + 1));
      if (!subject || !term) continue;
      if (allowed && !allowed.has(subject)) continue;
      const value = parseGradeValue(entry && typeof entry === 'object' ? entry.value ?? entry.grade : entry);
      if (value === null) continue;
      clean[termGradeKey(subject, term)] = value;
    }
    return clean;
  }

  function persistTermOverrides() {
    if (!writeJSON(STORAGE_KEYS.termGrades, state.termOverrides)) warnStorageOnce();
  }

  function syncOverridesWithData() {
    const lessons = state.data ? state.data.lessons : null;
    state.gradeOverrides = sanitizeGradeOverrides(state.gradeOverrides, lessons);
    migrateLegacyGradeOverrides();
    state.gradeItemOverrides = sanitizeGradeItemOverrides(state.gradeItemOverrides, lessons);
    state.termOverrides = sanitizeTermOverrides(state.termOverrides, state.data);
    persistGradeOverrides();
    persistGradeItemOverrides();
    persistTermOverrides();
  }

  function gradeItemKey(lessonId, gradeId) {
    return `${lessonId}::${gradeId}`;
  }

  function rawLessonGrades(lesson) {
    if (!lesson) return [];
    const items = [];
    const used = new Set();
    if (Array.isArray(lesson.grades)) {
      for (const raw of lesson.grades) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
        const value = parseGradeValue(raw.value);
        if (value === null) continue;
        const rawId = oneLine(raw.id, 80);
        let id = rawId || `g${items.length + 1}`;
        let suffix = 2;
        while (used.has(id)) id = `${rawId || 'g'}-${suffix++}`;
        used.add(id);
        const term = termIdFromRaw(raw.term) || termIdFromRaw(lesson.term) || termForDate(lesson.date);
        items.push({
          id,
          value,
          workType: normalizeWorkType(raw.workType),
          comment: multiLine(raw.comment, 240),
          term
        });
      }
    }
    if (!items.length) {
      const value = parseGradeValue(lesson.grade);
      if (value !== null) {
        items.push({
          id: PRIMARY_GRADE_ID,
          value,
          workType: normalizeWorkType(lesson.workType),
          comment: multiLine(lesson.comment, 240),
          term: termIdFromRaw(lesson.term) || termForDate(lesson.date)
        });
      }
    }
    return items;
  }

  function baseGradeForLesson(lesson) {
    const items = rawLessonGrades(lesson);
    return items.length ? items[0].value : null;
  }

  function resolveGradeItem(lesson, gradeId) {
    if (!lesson || !gradeId) return null;
    const items = rawLessonGrades(lesson);
    const index = items.findIndex((item) => item.id === gradeId);
    const item = index >= 0 ? items[index] : null;
    const baseValue = item ? item.value : null;
    const baseWorkType = item && item.workType ? item.workType : '';
    const baseComment = item && item.comment ? item.comment : '';
    const key = gradeItemKey(lesson.id, gradeId);
    const override = sanitizeGradeOverride(state.gradeItemOverrides[key]);
    if (!override) {
      if (baseValue === null) return null;
      return {
        value: baseValue,
        style: GRADE_DEFAULT_STYLE[baseValue],
        edited: false,
        baseValue,
        added: false,
        workType: baseWorkType,
        comment: baseComment,
        term: item.term || ''
      };
    }
    const workType = override.workType || baseWorkType;
    const comment = Object.prototype.hasOwnProperty.call(override, 'comment') ? override.comment : baseComment;
    const sameAsBase =
      baseValue !== null &&
      override.value === baseValue &&
      !override.style &&
      override.workType === undefined &&
      override.comment === undefined;
    if (sameAsBase) {
      return {
        value: baseValue,
        style: GRADE_DEFAULT_STYLE[baseValue],
        edited: false,
        baseValue,
        added: false,
        workType,
        comment,
        term: item.term || ''
      };
    }
    const style =
      override.style && override.style !== 'auto' ? override.style : GRADE_DEFAULT_STYLE[override.value];
    return {
      value: override.value,
      style,
      edited: true,
      baseValue,
      added: baseValue === null,
      workType,
      comment,
      term: item ? item.term || '' : ''
    };
  }

  function resolveLessonGrade(lesson) {
    const items = rawLessonGrades(lesson);
    const firstId = items.length ? items[0].id : PRIMARY_GRADE_ID;
    return resolveGradeItem(lesson, firstId);
  }

  // --- Тип работы, комментарий учителя и кэш экрана «Оценки»

  function workTypeFromData(lesson) {
    const raw = lesson && typeof lesson.workType === 'string' ? lesson.workType.trim() : '';
    if (!raw) return '';
    const normalized = normalizeWorkType(raw);
    return WORK_TYPE_IDS.includes(normalized) ? normalized : raw;
  }

  function workTypeForLesson(lesson, override) {
    if (override && typeof override.workType === 'string' && WORK_TYPE_IDS.includes(override.workType)) {
      return override.workType;
    }
    return workTypeFromData(lesson);
  }

  function workTypeLabel(id) {
    if (!id) return '';
    return WORK_TYPE_LABELS[id] || id;
  }

  function commentForEntry(lesson, override) {
    if (override && Object.prototype.hasOwnProperty.call(override, 'comment')) {
      return oneLine(override.comment, 240);
    }
    return lesson && lesson.comment ? oneLine(lesson.comment, 240) : '';
  }

  function gradeEntriesForLesson(lesson) {
    if (!lesson) return [];
    const items = rawLessonGrades(lesson);
    const ids = new Set(items.map((item) => item.id));
    const prefix = `${lesson.id}::`;
    for (const key of Object.keys(state.gradeItemOverrides)) {
      if (!key.startsWith(prefix)) continue;
      const gradeId = key.slice(prefix.length);
      if (gradeId) ids.add(gradeId);
    }
    const entries = [];
    for (const gradeId of ids) {
      const resolved = resolveGradeItem(lesson, gradeId);
      if (!resolved) continue;
      const workType = resolved.workType || '';
      entries.push({
        lessonId: lesson.id,
        gradeId,
        date: lesson.date || '',
        start: lesson.start || '',
        end: lesson.end || '',
        subject: lesson.subject || 'Без названия',
        teacher: lesson.teacher || '',
        workType,
        workTypeLabel: workTypeLabel(workType),
        comment: resolved.comment || '',
        value: resolved.value,
        style: resolved.style,
        baseValue: resolved.baseValue,
        edited: resolved.edited,
        added: resolved.added === true,
        term: resolved.term || termIdFromRaw(lesson.term) || termForDate(lesson.date)
      });
    }
    return entries;
  }

  function allGradeEntries() {
    if (!state.data) return [];
    return allEffectiveLessons()
      .filter((lesson) => lesson && lesson.subject)
      .flatMap(gradeEntriesForLesson)
      .sort(
        (a, b) =>
          (b.date || '').localeCompare(a.date || '') ||
          (b.start || '').localeCompare(a.start || '') ||
          a.subject.localeCompare(b.subject, 'ru') ||
          (a.gradeId || '').localeCompare(b.gradeId || '')
      );
  }

  function allSubjects() {
    const set = new Set();
    if (state.data) {
      for (const lesson of state.data.lessons) {
        if (lesson && lesson.subject) set.add(lesson.subject);
      }
      for (const key of Object.keys(state.data.termGrades || {})) {
        const sep = key.lastIndexOf('|');
        if (sep > 0) set.add(key.slice(0, sep));
      }
    }
    for (const key of Object.keys(state.termOverrides || {})) {
      const sep = key.lastIndexOf('|');
      if (sep > 0) set.add(key.slice(0, sep));
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }

  function termGradeValue(subject, term) {
    if (!subject || !term) return null;
    const key = termGradeKey(subject, term);
    if (Object.prototype.hasOwnProperty.call(state.termOverrides, key)) {
      const value = parseGradeValue(state.termOverrides[key]);
      if (value !== null) {
        return { value, edited: true, comment: '', source: 'local' };
      }
    }
    const stored = state.data && state.data.termGrades ? state.data.termGrades[key] : null;
    if (stored) {
      const value = parseGradeValue(stored.value);
      if (value !== null) {
        return { value, edited: false, comment: stored.comment || '', source: 'data' };
      }
    }
    return null;
  }

  function termGradeSummary() {
    const rows = [];
    for (const subject of allSubjects()) {
      for (const term of GRADES_TERMS) {
        const value = termGradeValue(subject, term.id);
        if (value) rows.push({ subject, term: term.id, value: value.value, edited: value.edited });
      }
    }
    return rows;
  }

  function buildGradesCache() {
    return {
      version: 3,
      savedAt: new Date().toISOString(),
      updatedAt: state.data && state.data.updatedAt ? state.data.updatedAt : null,
      entries: allGradeEntries(),
      termGrades: termGradeSummary(),
      subjects: allSubjects()
    };
  }

  function refreshGradesCache() {
    if (!state.data) return;
    const cache = buildGradesCache();
    if (!writeJSON(STORAGE_KEYS.gradesCache, cache)) warnStorageOnce();
  }

  function readGradesCache() {
    const raw = readJSON(STORAGE_KEYS.gradesCache, null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.version !== 3) return null;
    const entries = [];
    const subjects = new Set();
    if (Array.isArray(raw.entries)) {
      for (const item of raw.entries) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const value = parseGradeValue(item.value);
        if (value === null) continue;
        const subject = oneLine(item.subject, 80) || 'Без названия';
        const date = typeof item.date === 'string' && parseISO(item.date) ? item.date : '';
        const workType = WORK_TYPE_IDS.includes(item.workType) ? item.workType : '';
        const baseValue = parseGradeValue(item.baseValue);
        entries.push({
          lessonId: typeof item.lessonId === 'string' ? item.lessonId : '',
          gradeId: typeof item.gradeId === 'string' ? item.gradeId : '',
          date,
          start: typeof item.start === 'string' ? item.start.slice(0, 5) : '',
          end: typeof item.end === 'string' ? item.end.slice(0, 5) : '',
          subject,
          teacher: oneLine(item.teacher, 90),
          workType,
          workTypeLabel:
            workTypeLabel(workType) || oneLine(item.workTypeLabel, 60),
          comment: oneLine(item.comment, 240),
          value,
          style:
            GRADE_STYLE_IDS.includes(item.style) && item.style !== 'auto'
              ? item.style
              : GRADE_DEFAULT_STYLE[value],
          baseValue,
          edited: item.edited === true,
          added: item.added === true,
          term: termIdFromRaw(item.term) || termForDate(item.date)
        });
        subjects.add(subject);
      }
    }
    const termGrades = {};
    if (Array.isArray(raw.termGrades)) {
      for (const item of raw.termGrades) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const subject = oneLine(item.subject, 80);
        const term = termIdFromRaw(item.term);
        const value = parseGradeValue(item.value);
        if (!subject || !term || value === null) continue;
        termGrades[termGradeKey(subject, term)] = { value, edited: item.edited === true };
        subjects.add(subject);
      }
    }
    if (Array.isArray(raw.subjects)) {
      for (const subject of raw.subjects) {
        const clean = oneLine(subject, 80);
        if (clean) subjects.add(clean);
      }
    }
    return {
      savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : '',
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
      entries,
      termGrades,
      subjects: Array.from(subjects)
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
    playFeedback('homework');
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
            h('span', { class: 'hw-filter-label' }, filter.label)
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

  // ------------------------------------------------------------------ Оценки (вкладка)

  function formatGradesCacheDate(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getDate()} ${MONTHS_GEN[date.getMonth()]}, ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function setGradesGroup(group) {
    if (!GRADES_GROUPS.some((item) => item.id === group) || state.gradesGroup === group) return;
    state.gradesGroup = group;
    render();
  }

  function setGradesTerm(term) {
    if (!GRADES_TERMS.some((item) => item.id === term)) return;
    state.gradesTerm = term;
    state.gradesTermTouched = true;
    state.subjectView = null;
    render();
  }

  function activeGradesTerm(display) {
    if (GRADES_TERMS.some((item) => item.id === state.gradesTerm)) {
      if (!state.gradesTermTouched) {
        const currentDisplay = display || gradeEntriesForDisplay();
        const entries = currentDisplay.entries;
        const subjects = currentDisplay.subjects;
        const hasCurrent =
          entries.some((entry) => entry.term === state.gradesTerm) ||
          subjects.some((subject) => lookupTermGrade(currentDisplay, subject, state.gradesTerm));
        if (!hasCurrent) {
          const withGrades = entries.find((entry) => entry.term);
          if (withGrades) return withGrades.term;
          const termWithGrade = GRADES_TERMS.find((item) =>
            subjects.some((subject) => lookupTermGrade(currentDisplay, subject, item.id))
          );
          if (termWithGrade) return termWithGrade.id;
        }
      }
      return state.gradesTerm;
    }
    return '2';
  }

  function lookupTermGrade(display, subject, term) {
    if (!subject || !term) return null;
    if (!display.fromCache) return termGradeValue(subject, term);
    const stored = display.termGrades ? display.termGrades[termGradeKey(subject, term)] : null;
    if (!stored) return null;
    return {
      value: stored.value,
      edited: stored.edited === true,
      comment: '',
      source: stored.edited ? 'local' : 'data'
    };
  }

  function gradeEntriesForDisplay() {
    if (state.data) {
      return {
        entries: allGradeEntries(),
        termGrades: state.data.termGrades || {},
        subjects: allSubjects(),
        fromCache: false,
        cache: null
      };
    }
    const cached = readGradesCache();
    if (cached) {
      const cachedSubjects = new Set(cached.subjects);
      for (const entry of cached.entries) {
        if (entry && entry.subject) cachedSubjects.add(entry.subject);
      }
      for (const key of Object.keys(cached.termGrades || {})) {
        const sep = key.lastIndexOf('|');
        if (sep > 0) cachedSubjects.add(key.slice(0, sep));
      }
      return {
        entries: cached.entries,
        termGrades: cached.termGrades,
        subjects: Array.from(cachedSubjects).sort((a, b) => a.localeCompare(b, 'ru')),
        fromCache: true,
        cache: cached
      };
    }
    return { entries: [], termGrades: {}, subjects: [], fromCache: false, cache: null };
  }

  function averageForEntries(entries) {
    if (!entries || !entries.length) return null;
    const sum = entries.reduce((total, entry) => total + Number(entry.value), 0);
    const rounded = Math.round((sum / entries.length) * 100) / 100;
    return {
      count: entries.length,
      value: rounded,
      text: String(rounded).replace('.', ',')
    };
  }

  function groupGradeEntries(entries, group) {
    const sorted = entries.slice().sort((a, b) => {
      if (group === 'subject') {
        return (
          a.subject.localeCompare(b.subject, 'ru') ||
          (b.date || '').localeCompare(a.date || '') ||
          (b.start || '').localeCompare(a.start || '')
        );
      }
      return (
        (b.date || '').localeCompare(a.date || '') ||
        (b.start || '').localeCompare(a.start || '') ||
        a.subject.localeCompare(b.subject, 'ru')
      );
    });
    const groups = [];
    const indexByKey = new Map();
    const currentYear = todayISO().slice(0, 4);
    for (const entry of sorted) {
      const key = group === 'subject' ? `subject:${entry.subject}` : `date:${entry.date || 'none'}`;
      let groupIndex = indexByKey.get(key);
      if (groupIndex === undefined) {
        groupIndex = groups.length;
        indexByKey.set(key, groupIndex);
        const heading =
          group === 'subject'
            ? entry.subject
            : entry.date
              ? capitalize(formatDayLong(entry.date, { year: entry.date.slice(0, 4) !== currentYear }))
              : 'Без даты';
        groups.push({ key, heading, entries: [] });
      }
      groups[groupIndex].entries.push(entry);
    }
    return groups;
  }

  function gradeGroupSummary(entries) {
    if (!entries.length) return 'Нет оценок за период';
    const avg = averageForEntries(entries);
    const count = `${entries.length} ${plural(entries.length, 'оценка', 'оценки', 'оценок')}`;
    return `${count} · средний ${avg.text}`;
  }

  function renderTermChips(currentId, onSelect, options = {}) {
    const ids = GRADES_TERMS.map((item) => item.id);
    if (options.includeAll) ids.push('all');
    return h(
      'div',
      {
        class: 'segmented grades-term-switch',
        role: 'group',
        'aria-label': options.label || 'Четверть'
      },
      ids.map((id) => {
        const term = GRADES_TERMS.find((item) => item.id === id);
        const label = term ? term.short : 'Все';
        return h(
          'button',
          {
            type: 'button',
            'aria-label': term ? term.label : 'Все четверти',
            'aria-pressed': currentId === id ? 'true' : 'false',
            dataset: { gradesTerm: id },
            onclick: () => onSelect(id)
          },
          label
        );
      })
    );
  }

  function renderGradeRow(entry) {
    const lesson = state.data ? state.data.lessons.find((item) => item.id === entry.lessonId) : null;
    const canEdit = Boolean(lesson);
    const dateText = entry.date ? formatLessonDateShort(entry.date) : '';
    const weekdayText = entry.date ? weekdayName(entry.date, true) : '';
    const timeText = [entry.start, entry.end].filter(Boolean).join('–');
    const termText = entry.term ? termLabel(entry.term) : '';
    const meta = [
      dateText && weekdayText ? `${dateText}, ${weekdayText}` : dateText || weekdayText,
      timeText,
      termText,
      entry.teacher
    ]
      .filter(Boolean)
      .join(' · ');
    const statusLabel = entry.edited
      ? entry.added
        ? 'Добавлено локально'
        : 'Изменено локально'
      : '';
    const gradeLabel = `Оценка ${entry.value} по предмету ${entry.subject}${statusLabel ? `, ${statusLabel.toLowerCase()}` : ''}${
      canEdit ? '. Нажмите, чтобы изменить' : ''
    }`;

    return h(
      'article',
      {
        class: `grade-row${entry.edited ? ' is-edited' : ''}`,
        dataset: { gradeRow: entry.lessonId, gradeId: entry.gradeId || '' }
      },
      h(
        'button',
        {
          class: `grade-badge grade-${entry.style}${entry.edited ? ' is-edited' : ''}`,
          type: 'button',
          disabled: !canEdit,
          title: canEdit
            ? entry.edited
              ? `${statusLabel} — нажмите, чтобы изменить`
              : 'Нажмите, чтобы изменить оценку'
            : 'Оценка из сохранённого кэша',
          'aria-label': gradeLabel,
          dataset: { gradeLesson: entry.lessonId, gradeId: entry.gradeId || '' },
          onclick: () => openGradeSheet(entry.lessonId, entry.gradeId)
        },
        h('span', { class: 'grade-badge-value' }, String(entry.value)),
        entry.edited ? h('span', { class: 'grade-badge-dot', 'aria-hidden': 'true' }) : null
      ),
      h(
        'div',
        { class: 'grade-row-body' },
        h(
          'div',
          { class: 'grade-row-top' },
          h('h3', { class: 'grade-row-subject' }, entry.subject),
          entry.edited ? h('span', { class: 'grade-local-tag' }, statusLabel) : null
        ),
        entry.workTypeLabel
          ? h(
              'div',
              { class: 'grade-row-tags' },
              h('span', { class: 'grade-work-tag' }, `Тип работы: ${entry.workTypeLabel}`)
            )
          : null,
        meta ? h('p', { class: 'grade-row-meta' }, meta) : null,
        entry.comment ? h('p', { class: 'grade-row-comment' }, entry.comment) : null,
        entry.edited && canEdit
          ? h(
              'button',
              {
                class: 'grade-inline-reset',
                type: 'button',
                'aria-label': `Сбросить локальную правку оценки: ${entry.subject}`,
                onclick: () => resetGradeOverride(entry.lessonId, entry.gradeId)
              },
              entry.added ? 'Убрать локальную оценку' : 'Сбросить правку'
            )
          : null
      )
    );
  }

  function renderSubjectCard(display, subject, term) {
    const entries = display.entries.filter((entry) => entry.subject === subject);
    const termInfo = lookupTermGrade(display, subject, term);
    const termEntries = entries.filter((entry) => entry.term === term);
    const avg = averageForEntries(termEntries);
    const period = termLabel(term).toLowerCase();
    let termMeta = `За ${period} оценок нет`;
    if (termInfo) {
      termMeta = `Итог за ${period}: ${termInfo.value}${termInfo.edited ? ' · изменён локально' : ''}`;
    } else if (termEntries.length) {
      termMeta = `Итог за ${period} не указан в termGrades`;
    } else if (entries.length) {
      termMeta = `За ${period} оценок нет · всего оценок: ${entries.length}`;
    }
    const aria = termInfo
      ? `итог за ${period} ${termInfo.value}, средний балл ${avg ? avg.text : 'нет'}`
      : avg
        ? `итог за ${period} не указан, средний балл ${avg.text} по ${avg.count} ${plural(
            avg.count,
            'оценке',
            'оценкам',
            'оценкам'
          )}`
        : `итог за ${period} не указан, оценок нет`;
    return h(
      'button',
      {
        class: 'grade-subject-card',
        type: 'button',
        dataset: { subjectCard: subject },
        'aria-label': `${subject}: ${aria}. Открыть предмет`,
        onclick: () => openSubjectView(subject)
      },
      h(
        'span',
        { class: 'grade-subject-main' },
        h(
          'span',
          { class: 'grade-subject-name-row' },
          h('span', { class: 'grade-subject-name' }, subject),
          termInfo && termInfo.edited
            ? h('span', { class: 'grade-local-tag' }, 'Итог изменён')
            : null
        ),
        h('span', { class: 'grade-subject-meta' }, termMeta)
      ),
      h(
        'span',
        { class: 'grade-subject-metric', title: `Средний балл за ${period}: ${avg ? avg.text : '—'}` },
        h('span', { class: 'grade-subject-metric-label' }, 'Средний балл'),
        h(
          'span',
          { class: `grade-subject-metric-value${avg ? '' : ' is-empty'}`, 'aria-hidden': 'true' },
          avg ? avg.text : '—'
        ),
        avg
          ? h(
              'span',
              { class: 'grade-subject-metric-note', 'aria-hidden': 'true' },
              `${avg.count} ${plural(avg.count, 'оценка', 'оценки', 'оценок')}`
            )
          : null
      ),
      h('span', { class: 'grade-subject-chevron', 'aria-hidden': 'true' }, icon('chevronRight'))
    );
  }

  function renderGrades() {
    const display = gradeEntriesForDisplay();
    if (!state.data && !display.cache) return renderNoData();

    const term = activeGradesTerm(display);
    const termEntries = display.entries.filter((entry) => entry.term === term);
    const termAverage = averageForEntries(termEntries);
    const root = h('div', { class: 'grades-view ml-grades' });
    const hasTermGrades =
      Object.keys(display.termGrades || {}).length > 0 || Object.keys(state.termOverrides).length > 0;
    const headerSub = display.entries.length
      ? `${termLabel(term)}${
          termAverage
            ? ` · средний ${termAverage.text} (${termAverage.count})`
            : ` · за ${termLabel(term).toLowerCase()} оценок нет`
        }${display.entries.length !== termEntries.length ? ` · всего оценок: ${display.entries.length}` : ''}`
      : hasTermGrades
        ? 'Оценок за уроки нет — показаны только итоговые оценки за четверть'
        : state.data
          ? 'В data.json нет оценок — показаны прочерки и пустые состояния'
          : 'Сохранённых оценок в кэше нет';
    root.append(
      h(
        'header',
        { class: 'ml-page-head' },
        h('h1', { class: 'ml-page-title' }, 'Оценки'),
        h('p', { class: 'ml-page-sub' }, headerSub)
      )
    );

    const groupId = GRADES_GROUPS.some((group) => group.id === state.gradesGroup)
      ? state.gradesGroup
      : 'date';

    root.append(
      h(
        'div',
        { class: 'segmented grades-group-switch', role: 'group', 'aria-label': 'Группировка оценок' },
        GRADES_GROUPS.map((group) =>
          h(
            'button',
            {
              type: 'button',
              'aria-pressed': groupId === group.id ? 'true' : 'false',
              dataset: { gradesGroup: group.id },
              onclick: () => setGradesGroup(group.id)
            },
            group.label
          )
        )
      ),
      renderTermChips(term, setGradesTerm, { label: 'Четверть для оценок' })
    );

    if (display.fromCache) {
      const saved = formatGradesCacheDate(display.cache.savedAt);
      root.append(
        h(
          'p',
          { class: 'grades-cache-note' },
          saved
            ? `Сохранённые оценки из кэша этого браузера · ${saved}`
            : 'Сохранённые оценки из кэша этого браузера'
        )
      );
    }

    if (groupId === 'subject') {
      const subjects = display.subjects.slice();
      if (!subjects.length) {
        root.append(
          h(
            'div',
            { class: 'ml-empty-card grades-empty' },
            h('span', { class: 'ml-empty-icon', 'aria-hidden': 'true' }, icon('award')),
            h('p', { class: 'ml-empty-title' }, 'Предметов пока нет'),
            h(
              'p',
              { class: 'ml-empty-text' },
              state.data
                ? 'В data.json нет уроков с предметами. Когда данные появятся, здесь будут оценки за четверть и средний балл.'
                : 'Нет данных для оценок. Откройте дневник с интернетом или импортируйте data.json.'
            )
          )
        );
        return root;
      }
      if (
        !display.entries.length &&
        !Object.keys(display.termGrades).length &&
        !Object.keys(state.termOverrides).length
      ) {
        root.append(
          h(
            'p',
            { class: 'grades-data-note' },
            'В data.json нет оценок и итоговых оценок за четверть. Оценка, тип работы и комментарий появятся только из файла или ваших локальных правок.'
          )
        );
      }
      root.append(
        h(
          'div',
          { class: 'grade-subject-list' },
          subjects.map((subject) => renderSubjectCard(display, subject, term))
        )
      );
      return root;
    }

    if (!termEntries.length) {
      root.append(
        h(
          'div',
          { class: 'ml-empty-card grades-empty' },
          h('span', { class: 'ml-empty-icon', 'aria-hidden': 'true' }, icon('award')),
          h('p', { class: 'ml-empty-title' }, `Оценок за ${termLabel(term).toLowerCase()} нет`),
          h(
            'p',
            { class: 'ml-empty-text' },
            display.entries.length
              ? `В data.json и локальных правках нет оценок за ${termLabel(term).toLowerCase()}. Переключите четверть или откройте «По предмету», чтобы увидеть оценки за четверть и средний балл.`
              : state.data
                ? 'В data.json нет уроков с оценками. Оценки, тип работы, комментарий и даты берутся только из файла или ваших локальных правок — без автоматической генерации.'
                : 'Нет данных для оценок. Откройте дневник с интернетом или импортируйте data.json — сохранённые оценки появятся здесь.'
          )
        )
      );
      return root;
    }

    const groups = groupGradeEntries(termEntries, 'date');
    for (const group of groups) {
      root.append(
        h(
          'section',
          { class: 'grade-group', 'aria-label': group.heading },
          h(
            'header',
            { class: 'grade-group-head' },
            h('h2', { class: 'grade-group-title' }, group.heading),
            h('span', { class: 'grade-group-sub' }, gradeGroupSummary(group.entries))
          ),
          h('div', { class: 'grade-group-list' }, group.entries.map(renderGradeRow))
        )
      );
    }
    return root;
  }

  function openSubjectView(subject) {
    if (!subject) return;
    state.subjectView = subject;
    window.scrollTo(0, 0);
    render();
    if (els.main) els.main.focus({ preventScroll: true });
  }

  function closeSubjectView() {
    state.subjectView = null;
    render();
    window.scrollTo(0, 0);
    if (els.main) els.main.focus({ preventScroll: true });
  }

  function setSubjectTerm(subject, term) {
    if (!subject) return;
    if (term !== 'all' && !GRADES_TERMS.some((item) => item.id === term)) return;
    state.subjectTerms[subject] = term;
    render();
  }

  function renderSubjectView() {
    const display = gradeEntriesForDisplay();
    const subject = state.subjectView;
    if (!subject) return renderGrades();
    const subjectEntries = display.entries
      .filter((entry) => entry.subject === subject)
      .sort(
        (a, b) =>
          (b.date || '').localeCompare(a.date || '') ||
          (b.start || '').localeCompare(a.start || '') ||
          a.value - b.value
      );
    const storedTerm = state.subjectTerms[subject];
    const selectedTermId =
      storedTerm === 'all' || GRADES_TERMS.some((item) => item.id === storedTerm)
        ? storedTerm
        : activeGradesTerm(display);
    const isAll = selectedTermId === 'all';
    const term = isAll ? activeGradesTerm(display) : selectedTermId;
    const listEntries = isAll
      ? subjectEntries
      : subjectEntries.filter((entry) => entry.term === term);
    const termInfo = isAll ? null : lookupTermGrade(display, subject, term);
    const avg = averageForEntries(listEntries);

    const root = h('div', { class: 'grades-view subject-view ml-grades' });
    root.append(
      h(
        'div',
        { class: 'subject-top' },
        h(
          'button',
          {
            class: 'btn btn-ghost btn-small subject-back',
            type: 'button',
            onclick: closeSubjectView
          },
          icon('chevronLeft'),
          'К оценкам'
        )
      ),
      h(
        'header',
        { class: 'ml-page-head subject-head' },
        h('h1', { class: 'ml-page-title' }, subject),
        h('p', { class: 'ml-page-sub' }, 'Оценки и итог за четверть из data.json и локальных правок')
      ),
      renderTermChips(selectedTermId, (next) => setSubjectTerm(subject, next), {
        includeAll: true,
        label: `Период для предмета ${subject}`
      })
    );

    const period = termLabel(term).toLowerCase();
    const summaryItems = [];
    if (isAll) {
      summaryItems.push(
        h(
          'div',
          { class: 'subject-stat' },
          h('p', { class: 'subject-stat-label' }, 'Оценок всего'),
          h(
            'p',
            { class: `subject-stat-value${subjectEntries.length ? '' : ' is-empty'}` },
            subjectEntries.length ? String(subjectEntries.length) : '—'
          ),
          h(
            'p',
            { class: 'subject-stat-sub' },
            subjectEntries.length
              ? `За все четверти · ${subjectEntries.length} ${plural(
                  subjectEntries.length,
                  'оценка',
                  'оценки',
                  'оценок'
                )}`
              : 'Нет оценок в data.json и локальных правках'
          )
        )
      );
    } else if (termInfo) {
      summaryItems.push(
        h(
          'div',
          { class: 'subject-stat subject-stat-term' },
          h('p', { class: 'subject-stat-label' }, `Оценка за ${period}`),
          h('p', { class: 'subject-stat-value' }, String(termInfo.value)),
          h(
            'p',
            { class: 'subject-stat-sub' },
            termInfo.edited ? 'Изменено локально' : 'Из data.json'
          ),
          state.data
            ? h(
                'button',
                {
                  class: 'btn btn-secondary btn-small subject-term-edit',
                  type: 'button',
                  onclick: () => openTermGradeSheet(subject, term)
                },
                'Изменить оценку за четверть'
              )
            : null
        )
      );
    }
    summaryItems.push(
      h(
        'div',
        { class: 'subject-stat' },
        h(
          'p',
          { class: 'subject-stat-label' },
          isAll ? 'Средний балл за всё время' : `Средний балл за ${period}`
        ),
        h('p', { class: `subject-stat-value${avg ? '' : ' is-empty'}` }, avg ? avg.text : '—'),
        h(
          'p',
          { class: 'subject-stat-sub' },
          avg
            ? `${avg.count} ${plural(avg.count, 'оценка', 'оценки', 'оценок')} · ${
                isAll ? 'за всё время' : termLabel(term).toLowerCase()
              }`
            : isAll
              ? 'Нет оценок в data.json'
              : `За ${period} оценок нет`
        )
      )
    );
    const summary = h(
      'section',
      {
        class: `subject-summary${summaryItems.length === 1 ? ' is-single' : ''}`,
        'aria-label': 'Итоги по предмету'
      },
      ...summaryItems
    );
    root.append(summary);

    if (!isAll && !termInfo && state.data) {
      root.append(
        h(
          'div',
          { class: 'subject-term-missing' },
          h(
            'p',
            { class: 'subject-empty-note' },
            avg
              ? `Итоговая оценка за ${period} в termGrades не указана — средний балл рассчитан по ${avg.count} ${plural(
                  avg.count,
                  'оценке',
                  'оценкам',
                  'оценкам'
                )}.`
              : `Итоговая оценка за ${period} в termGrades не указана, оценок за этот период нет.`
          ),
          h(
            'button',
            {
              class: 'btn btn-secondary btn-small subject-term-edit',
              type: 'button',
              onclick: () => openTermGradeSheet(subject, term)
            },
            'Указать оценку за четверть'
          )
        )
      );
    }

    root.append(
      h(
        'section',
        { class: 'grade-group subject-grades', 'aria-label': `Оценки по предмету ${subject}` },
        h(
          'header',
          { class: 'grade-group-head' },
          h('h2', { class: 'grade-group-title' }, isAll ? 'Все оценки' : `Оценки за ${termLabel(term).toLowerCase()}`),
          h('span', { class: 'grade-group-sub' }, gradeGroupSummary(listEntries))
        ),
        listEntries.length
          ? h('div', { class: 'grade-group-list' }, listEntries.map(renderGradeRow))
          : h(
              'div',
              { class: 'ml-empty-card grades-empty subject-grades-empty' },
              h('span', { class: 'ml-empty-icon', 'aria-hidden': 'true' }, icon('award')),
              h('p', { class: 'ml-empty-title' }, 'Оценок нет'),
              h(
                'p',
                { class: 'ml-empty-text' },
                subjectEntries.length
                  ? 'За выбранный период оценок нет. Переключите четверть или выберите «Все».'
                  : state.data
                    ? 'В data.json нет оценок по этому предмету. Локальную оценку можно добавить из расписания.'
                    : 'В сохранённом кэше нет оценок по этому предмету.'
              )
            )
      )
    );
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
    const lessonEntries = gradeEntriesForLesson(lesson);
    const gradeControls = lessonEntries.map((grade) => {
      const gradeStatus = grade.added
        ? 'добавлено локально'
        : grade.edited
          ? 'изменено локально'
          : '';
      const gradeLabel = `Оценка ${grade.value} по предмету ${lesson.subject}${gradeStatus ? `, ${gradeStatus}` : ''}. Нажмите, чтобы изменить`;
      return h(
        'button',
        {
          class: `grade-badge grade-${grade.style}${grade.edited ? ' is-edited' : ''}`,
          type: 'button',
          dataset: { gradeLesson: lesson.id, gradeId: grade.gradeId || '' },
          title: grade.edited
            ? `${gradeStatus === 'добавлено локально' ? 'Оценка добавлена' : 'Оценка изменена'} локально — нажмите, чтобы изменить`
            : 'Нажмите, чтобы изменить оценку',
          'aria-label': gradeLabel,
          onclick: (event) => {
            event.stopPropagation();
            openGradeSheet(lesson.id, grade.gradeId);
          }
        },
        h('span', { class: 'grade-badge-value' }, String(grade.value)),
        grade.edited ? h('span', { class: 'grade-badge-dot', 'aria-hidden': 'true' }) : null,
        grade.edited ? h('span', { class: 'status-chip-sr' }, gradeStatus) : null
      );
    });
    const addGradeButton = h(
      'button',
      {
        class: 'grade-add-btn',
        type: 'button',
        dataset: { gradeLesson: lesson.id },
        title: lessonEntries.length ? 'Добавить ещё одну локальную оценку' : 'Оценки в data.json нет — добавить локальную',
        'aria-label': `Добавить локальную оценку по предмету ${lesson.subject}`,
        onclick: (event) => {
          event.stopPropagation();
          openGradeSheet(lesson.id, null);
        }
      },
      icon('plus')
    );
    const gradeControl = h('span', { class: 'grade-badges' }, gradeControls, addGradeButton);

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
          gradeControl,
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

  function sanitizeAppearance(raw, legacyNewYear) {
    const clean = {
      glassBlur: GLASS_DEFAULTS.blur,
      glassTransparency: GLASS_DEFAULTS.transparency,
      glassVeil: GLASS_DEFAULTS.veil,
      glassTone: GLASS_DEFAULTS.tone,
      season: legacyNewYear === true ? 'holiday' : 'none',
      iconStyle: 'outline',
      sound: false,
      profile: { name: '', subtitle: '', hideName: false }
    };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
    const blur = Number(raw.glassBlur);
    if (Number.isFinite(blur)) {
      clean.glassBlur = Math.max(GLASS_BLUR_MIN, Math.min(GLASS_BLUR_MAX, Math.round(blur)));
    }
    const transparency = Number(raw.glassTransparency);
    if (Number.isFinite(transparency)) {
      clean.glassTransparency = Math.max(0, Math.min(GLASS_TRANSPARENCY_MAX, Math.round(transparency)));
    }
    const veil = Number(raw.glassVeil);
    if (Number.isFinite(veil)) clean.glassVeil = Math.max(0, Math.min(GLASS_VEIL_MAX, Math.round(veil)));
    if (GLASS_TONES.includes(raw.glassTone)) clean.glassTone = raw.glassTone;
    if (SEASONS.includes(raw.season)) clean.season = raw.season;
    if (ICON_STYLES.includes(raw.iconStyle)) clean.iconStyle = raw.iconStyle;
    clean.sound = raw.sound === true;
    if (raw.profile && typeof raw.profile === 'object' && !Array.isArray(raw.profile)) {
      if (typeof raw.profile.name === 'string') clean.profile.name = oneLine(raw.profile.name, MAX_LENGTH.profileName);
      if (typeof raw.profile.subtitle === 'string') {
        clean.profile.subtitle = oneLine(raw.profile.subtitle, MAX_LENGTH.profileSubtitle);
      }
      clean.profile.hideName = raw.profile.hideName === true;
    }
    return clean;
  }

  function persistAppearance() {
    if (!writeJSON(STORAGE_KEYS.appearance, state.appearance)) warnStorageOnce();
  }

  function glassCardAlpha() {
    const transparency = Math.max(0, Math.min(GLASS_TRANSPARENCY_MAX, state.appearance.glassTransparency));
    return Number((0.49 - transparency * 0.0045).toFixed(3));
  }

  function applyAppearance() {
    const appearance = state.appearance;
    const root = document.documentElement;
    root.dataset.iconStyle = appearance.iconStyle === 'fill' ? 'fill' : 'outline';
    root.dataset.glassTone = appearance.glassTone === 'light' ? 'light' : 'dark';
    root.dataset.season = SEASONS.includes(appearance.season) ? appearance.season : 'none';
    root.style.setProperty('--glass-blur', `${appearance.glassBlur}px`);
    root.style.setProperty('--glass-alpha', String(glassCardAlpha()));
    root.style.setProperty('--glass-veil', String(appearance.glassVeil / 100));
    root.classList.toggle('season-night', appearance.season === 'night');
    applyProfile();
  }

  function updateGlassRangeValue(inputId, valueId, text) {
    const range = document.getElementById(inputId);
    if (range) {
      const value = String(state.appearance[range.dataset.glassKey] ?? range.value);
      if (range.value !== value) range.value = value;
      range.setAttribute('aria-valuetext', text);
    }
    const label = document.getElementById(valueId);
    if (label) label.textContent = text;
  }

  function setGlassSetting(key, value) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    if (key === 'glassBlur') {
      state.appearance.glassBlur = Math.max(GLASS_BLUR_MIN, Math.min(GLASS_BLUR_MAX, Math.round(parsed)));
      updateGlassRangeValue('glass-blur', 'glass-blur-value', `${state.appearance.glassBlur} px`);
    } else if (key === 'glassTransparency') {
      state.appearance.glassTransparency = Math.max(
        0,
        Math.min(GLASS_TRANSPARENCY_MAX, Math.round(parsed))
      );
      updateGlassRangeValue(
        'glass-opacity',
        'glass-opacity-value',
        `${state.appearance.glassTransparency}%`
      );
    } else if (key === 'glassVeil') {
      state.appearance.glassVeil = Math.max(0, Math.min(GLASS_VEIL_MAX, Math.round(parsed)));
      updateGlassRangeValue('glass-veil', 'glass-veil-value', `${state.appearance.glassVeil}%`);
    } else {
      return;
    }
    applyAppearance();
    persistAppearance();
  }

  function setGlassTone(tone) {
    if (!GLASS_TONES.includes(tone) || state.appearance.glassTone === tone) return;
    state.appearance.glassTone = tone;
    persistAppearance();
    applyAppearance();
    if (state.tab === 'settings') render();
  }

  function setSeason(season) {
    if (!SEASONS.includes(season)) return;
    const changed = state.appearance.season !== season;
    state.appearance.season = season;
    state.settings.newYear = season === 'holiday';
    if (season === 'night' && state.settings.theme !== 'dark') state.settings.theme = 'dark';
    persistAppearance();
    persistSettings();
    applyTheme();
    applyAppearance();
    applyNewYear();
    if (state.tab === 'settings') render();
    if (changed) {
      const message =
        season === 'winter'
          ? 'Включена зимняя атмосфера: мягкий снег без гирлянды'
          : season === 'holiday'
            ? 'Праздничный декор: снег и гирлянда'
            : season === 'night'
              ? 'Ночной режим: тёмная тема и спокойный снег'
              : 'Декор отключён';
      showToast(message);
    }
  }

  function setIconStyle(style) {
    if (!ICON_STYLES.includes(style) || state.appearance.iconStyle === style) return;
    state.appearance.iconStyle = style;
    persistAppearance();
    applyAppearance();
    if (state.tab === 'settings') render();
  }

  function setSound(enabled) {
    const next = Boolean(enabled);
    if (state.appearance.sound === next) return;
    state.appearance.sound = next;
    persistAppearance();
    if (next) playFeedback('toggle');
    if (state.tab === 'settings') render();
  }

  function playFeedback(kind) {
    if (!state.appearance.sound) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) {
        if (!audioContext) audioContext = new AudioCtor();
        if (audioContext.state === 'suspended') {
          const resumed = audioContext.resume();
          if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
        }
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        const pulse = kind === 'homework' ? 1.17 : 1;
        oscillator.type = kind === 'homework' ? 'triangle' : 'sine';
        oscillator.frequency.setValueAtTime((kind === 'homework' ? 740 : 520) * pulse, now);
        oscillator.frequency.exponentialRampToValueAtTime(320 * pulse, now + 0.055);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(kind === 'homework' ? 0.05 : 0.035, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        oscillator.start(now);
        oscillator.stop(now + 0.09);
      }
    } catch (_error) {
      // Web Audio недоступен или заблокирован — молча пропускаем.
    }
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        const played = navigator.vibrate(kind === 'homework' ? 14 : 8);
        if (played === false) {
          // Устройство отклонило вибрацию (например, нет разрешения) — это нормально.
        }
      }
    } catch (_error) {
      // Вибрация не поддерживается — молча пропускаем.
    }
  }

  // --- Профиль: имя, подпись, аватар и маскировка ФИО

  function profileInitials() {
    const name = state.appearance.profile.name || 'Моя школа';
    const parts = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2);
    return parts.map((part) => part.charAt(0).toUpperCase()).join('') || 'МШ';
  }

  function applyProfile() {
    const appearance = state.appearance;
    const profile = appearance.profile;
    const hidden = profile.hideName === true;
    const root = document.documentElement;
    root.classList.toggle('profile-hidden', hidden);
    root.dataset.season = SEASONS.includes(appearance.season) ? appearance.season : 'none';

    const nameEl = document.getElementById('profile-name');
    if (nameEl) nameEl.textContent = hidden ? 'Скрыто' : profile.name || 'Моя школа';
    const subEl = document.getElementById('profile-sub');
    if (subEl) subEl.textContent = hidden ? 'ФИО скрыто' : profile.subtitle || 'Ученик';
    const avatarEl = document.getElementById('profile-avatar');
    if (avatarEl) {
      const image = avatarEl.querySelector('img');
      const initials = avatarEl.querySelector('.avatar-initials');
      const hasImage = Boolean(state.avatar.url && image);
      if (image) {
        if (state.avatar.url) {
          if (image.getAttribute('src') !== state.avatar.url) image.src = state.avatar.url;
          image.hidden = false;
          image.alt = hidden ? 'Аватар профиля (ФИО скрыто)' : `Аватар: ${profile.name || 'Моя школа'}`;
        } else {
          image.hidden = true;
          image.removeAttribute('src');
          image.alt = '';
        }
      }
      if (initials) {
        initials.hidden = hasImage;
        initials.textContent = hidden ? '—' : profileInitials();
      }
    }
  }

  function persistProfile() {
    persistAppearance();
    applyProfile();
  }

  function setProfileName(value) {
    state.appearance.profile.name = oneLine(value, MAX_LENGTH.profileName);
    persistProfile();
    const preview = document.getElementById('profile-preview-avatar');
    if (preview && !state.avatar.url) {
      const initials = preview.querySelector('.avatar-initials');
      if (initials) {
        initials.textContent = state.appearance.profile.hideName ? '—' : profileInitials();
      }
    }
    const status = document.getElementById('profile-status');
    if (status) status.textContent = state.appearance.profile.name ? 'Имя сохранено' : 'Используется имя по умолчанию';
  }

  function setProfileSubtitle(value) {
    state.appearance.profile.subtitle = oneLine(value, MAX_LENGTH.profileSubtitle);
    persistProfile();
    const status = document.getElementById('profile-status');
    if (status) status.textContent = state.appearance.profile.subtitle ? 'Подпись сохранена' : 'Используется подпись «Ученик»';
  }

  function setHideName(enabled) {
    const next = Boolean(enabled);
    if (state.appearance.profile.hideName === next) return;
    state.appearance.profile.hideName = next;
    persistAppearance();
    applyProfile();
    if (state.tab === 'settings') render();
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

  // --- Аватар профиля в том же IndexedDB (ключ avatar)

  function readAvatarRecord() {
    return wallpaperDBRequest('readonly', (store) => store.get(AVATAR_RECORD_ID));
  }

  function writeAvatarRecord(record) {
    return wallpaperDBRequest('readwrite', (store) => store.put(record));
  }

  function deleteAvatarRecord() {
    return wallpaperDBRequest('readwrite', (store) => store.delete(AVATAR_RECORD_ID));
  }

  function applyAvatarRecord(record) {
    const blob = record && record.blob instanceof Blob ? record.blob : null;
    if (avatarObjectUrl) {
      URL.revokeObjectURL(avatarObjectUrl);
      avatarObjectUrl = null;
    }
    if (!blob) {
      state.avatar.url = '';
      applyProfile();
      return;
    }
    avatarObjectUrl = URL.createObjectURL(blob);
    state.avatar.url = avatarObjectUrl;
    applyProfile();
  }

  async function initAvatar() {
    if (!('indexedDB' in window)) {
      state.avatar.supported = false;
      state.avatar.loaded = true;
      state.avatar.error = 'IndexedDB недоступен в этом браузере — аватар сохранить не получится.';
      if (state.tab === 'settings') render();
      return;
    }
    try {
      const record = await readAvatarRecord();
      if (record && record.blob instanceof Blob) applyAvatarRecord(record);
      else applyAvatarRecord(null);
    } catch (error) {
      state.avatar.error = 'Не удалось загрузить сохранённый аватар из хранилища браузера.';
      console.warn('Аватар не загружен:', error);
      applyAvatarRecord(null);
    } finally {
      state.avatar.loaded = true;
      if (state.tab === 'settings') render();
    }
  }

  async function setAvatarFromFile(file) {
    if (!file || state.avatar.busy) return;
    if (!state.avatar.supported) {
      showToast('Аватар нельзя сохранить: IndexedDB недоступен в этом браузере', { tone: 'error', duration: 4500 });
      return;
    }
    if (typeof file.type !== 'string' || !file.type.startsWith('image/')) {
      showToast('Выберите файл изображения (JPG, PNG или WebP)', { tone: 'error', duration: 4500 });
      return;
    }
    if (file.size > MAX_WALLPAPER_BYTES) {
      showToast('Изображение больше 15 МБ — выберите файл поменьше', { tone: 'error', duration: 4500 });
      return;
    }
    state.avatar.busy = true;
    state.avatar.error = '';
    if (state.tab === 'settings') render();
    try {
      const decodable = await canDecodeImage(file);
      if (!decodable) {
        state.avatar.error = 'Браузер не смог открыть это изображение. Выберите JPG, PNG или WebP.';
        showToast('Не удалось распознать изображение', { tone: 'error', duration: 4500 });
        return;
      }
      const record = {
        id: AVATAR_RECORD_ID,
        blob: file,
        name: typeof file.name === 'string' && file.name ? file.name.slice(0, 120) : 'Аватар',
        type: file.type,
        size: file.size,
        updatedAt: Date.now()
      };
      await writeAvatarRecord(record);
      applyAvatarRecord(record);
      showToast('Аватар обновлён');
    } catch (error) {
      state.avatar.error = 'Не удалось сохранить аватар: хранилище браузера недоступно или переполнено.';
      console.warn('Аватар не сохранён:', error);
      showToast('Не удалось сохранить аватар в браузере', { tone: 'error', duration: 4500 });
    } finally {
      state.avatar.busy = false;
      if (state.tab === 'settings') render();
    }
  }

  async function removeAvatar() {
    if (state.avatar.busy || !state.avatar.url) return;
    state.avatar.busy = true;
    state.avatar.error = '';
    if (state.tab === 'settings') render();
    try {
      await deleteAvatarRecord();
      applyAvatarRecord(null);
      showToast('Аватар удалён');
    } catch (error) {
      state.avatar.error = 'Не удалось удалить аватар из хранилища браузера.';
      console.warn('Аватар не удалён:', error);
      showToast('Не удалось удалить аватар из хранилища', { tone: 'error', duration: 4500 });
    } finally {
      state.avatar.busy = false;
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
    intensity: 1,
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
    const count = Math.max(14, Math.round(snowCount(width, height) * (snow.intensity || 1)));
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

  function snowEnabledForSeason(season) {
    return season === 'winter' || season === 'holiday' || season === 'night';
  }

  function applyNewYear() {
    const season = SEASONS.includes(state.appearance.season) ? state.appearance.season : 'none';
    const holidayActive = season === 'holiday';
    const enabled = snowEnabledForSeason(season);
    document.documentElement.classList.toggle('new-year', holidayActive);
    document.documentElement.dataset.season = season;
    snow.enabled = enabled;
    snow.intensity = season === 'night' ? 0.55 : 1;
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
    if (next) state.appearance.season = 'holiday';
    else if (state.appearance.season === 'holiday') state.appearance.season = 'none';
    persistSettings();
    persistAppearance();
    applyAppearance();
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

  async function resetAppearance() {
    const confirmed = window.confirm(
      'Сбросить оформление к значениям по умолчанию? Темы, стекло, декор, иконки, звук и профиль вернутся к исходным. Обои и аватар будут удалены из хранилища браузера. Оценки, отметки ДЗ, правки уроков и data.json не изменятся.'
    );
    if (!confirmed) return;
    try {
      localStorage.removeItem(STORAGE_KEYS.appearance);
    } catch (_error) {
      // localStorage может быть недоступен — состояние всё равно сбросим в памяти.
    }
    state.settings.theme = 'light';
    state.settings.newYear = false;
    state.settings.wallpaperDim = WALLPAPER_DIM_DEFAULT;
    persistSettings();
    state.appearance = sanitizeAppearance(null, false);
    persistAppearance();
    applyTheme();
    applyWallpaperDim();
    applyAppearance();
    applyNewYear();

    let mediaCleared = true;
    try {
      if ('indexedDB' in window) {
        await deleteWallpaperRecord();
        await deleteAvatarRecord();
      }
      applyWallpaperRecord(null);
      applyAvatarRecord(null);
    } catch (error) {
      mediaCleared = false;
      console.warn('Не удалось очистить обои или аватар:', error);
    }
    render();
    showToast(
      mediaCleared
        ? 'Оформление сброшено. Оценки, отметки ДЗ и data.json сохранены.'
        : 'Оформление сброшено, но обои или аватар не удалось очистить из хранилища.',
      { duration: 4500 }
    );
  }

  function resetAllGrades() {
    if (
      !Object.keys(state.gradeOverrides).length &&
      !Object.keys(state.gradeItemOverrides).length &&
      !Object.keys(state.termOverrides).length
    ) {
      return;
    }
    if (!window.confirm('Сбросить все локальные правки оценок? Будут показаны только оценки из data.json.')) return;
    state.gradeOverrides = {};
    state.gradeItemOverrides = {};
    state.termOverrides = {};
    persistGradeOverrides();
    persistGradeItemOverrides();
    persistTermOverrides();
    refreshGradesCache();
    render();
    showToast('Все локальные правки оценок сброшены');
  }

  function resetGradeOverride(lessonId, gradeId) {
    let changed = false;
    if (gradeId) {
      const key = gradeItemKey(lessonId, gradeId);
      if (Object.prototype.hasOwnProperty.call(state.gradeItemOverrides, key)) {
        delete state.gradeItemOverrides[key];
        changed = true;
      }
    } else {
      const prefix = `${lessonId}::`;
      for (const key of Object.keys(state.gradeItemOverrides)) {
        if (key.startsWith(prefix)) {
          delete state.gradeItemOverrides[key];
          changed = true;
        }
      }
      if (Object.prototype.hasOwnProperty.call(state.gradeOverrides, lessonId)) {
        delete state.gradeOverrides[lessonId];
        changed = true;
      }
    }
    if (!changed) return;
    persistGradeOverrides();
    persistGradeItemOverrides();
    refreshGradesCache();
    render();
    showToast('Локальная оценка убрана');
  }

  function resetTermOverride(subject, term) {
    const key = termGradeKey(subject, term);
    if (!Object.prototype.hasOwnProperty.call(state.termOverrides, key)) return;
    delete state.termOverrides[key];
    persistTermOverrides();
    refreshGradesCache();
    render();
    showToast('Локальная правка оценки за четверть убрана');
  }

  function formatLessonDateShort(dateISO) {
    const date = parseISO(dateISO);
    if (!date) return '';
    return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}`;
  }

  // ------------------------------------------------------------------ Лист локальной оценки

  function closeGradeSheet(restoreFocus = true) {
    if (!activeGradeLessonId && !activeTermGradeKey && !els.sheetRoot.firstChild) return;
    const trigger = lastFocused;
    els.sheetRoot.replaceChildren();
    document.body.classList.remove('sheet-open');
    els.app.inert = false;
    activeGradeLessonId = null;
    activeGradeItemId = null;
    activeTermGradeKey = null;
    lastFocused = null;
    if (restoreFocus && trigger && document.contains(trigger)) {
      trigger.focus({ preventScroll: true });
    }
  }

  function closeAnySheet(restoreFocus = true) {
    if (activeLessonId) closeLessonSheet(restoreFocus);
    else if (activeGradeLessonId || activeTermGradeKey) closeGradeSheet(restoreFocus);
  }

  function saveGradeOverride(lessonId, gradeId, value, style, details = {}) {
    const lesson = state.data ? state.data.lessons.find((item) => item.id === lessonId) : null;
    if (!lesson) return;
    let targetGradeId = gradeId;
    if (!targetGradeId) {
      targetGradeId = nextLocalGradeId(lesson);
    }
    const sourceItem = rawLessonGrades(lesson).find((item) => item.id === targetGradeId) || null;
    const baseValue = sourceItem ? sourceItem.value : null;
    const baseWorkType = sourceItem ? sourceItem.workType || '' : '';
    const baseComment = sourceItem && sourceItem.comment ? oneLine(sourceItem.comment, 240) : '';
    const parsedValue = parseGradeValue(value);
    if (parsedValue === null) return;
    const validStyle = GRADE_STYLE_IDS.includes(style) ? style : 'auto';
    const key = gradeItemKey(lessonId, targetGradeId);
    const previous = sanitizeGradeOverride(state.gradeItemOverrides[key]);
    const workType =
      WORK_TYPE_IDS.includes(details.workType) && details.workType !== baseWorkType ? details.workType : '';

    let comment = '';
    let hasCommentOverride = false;
    if (details.commentTouched && typeof details.comment === 'string') {
      const nextComment = oneLine(details.comment, 240);
      if (nextComment !== baseComment) {
        comment = nextComment;
        hasCommentOverride = true;
      }
    } else if (previous && Object.prototype.hasOwnProperty.call(previous, 'comment')) {
      if (previous.comment !== baseComment) {
        comment = previous.comment;
        hasCommentOverride = true;
      }
    }

    const hasOverride =
      baseValue === null ||
      parsedValue !== baseValue ||
      validStyle !== 'auto' ||
      Boolean(workType) ||
      hasCommentOverride;
    if (hasOverride) {
      const clean = { value: parsedValue };
      if (validStyle !== 'auto') clean.style = validStyle;
      if (workType) clean.workType = workType;
      if (hasCommentOverride) clean.comment = comment;
      state.gradeItemOverrides[key] = clean;
    } else {
      delete state.gradeItemOverrides[key];
    }
    persistGradeItemOverrides();
    refreshGradesCache();
    closeGradeSheet(false);
    render();
    els.main.focus({ preventScroll: true });
    showToast(
      hasOverride
        ? baseValue === null
          ? 'Оценка добавлена локально'
          : 'Локальная правка оценки сохранена'
        : 'Показана оценка из data.json'
    );
  }

  function resetGradeOverrideFromSheet(lessonId, gradeId) {
    if (gradeId) {
      const key = gradeItemKey(lessonId, gradeId);
      if (Object.prototype.hasOwnProperty.call(state.gradeItemOverrides, key)) {
        delete state.gradeItemOverrides[key];
        persistGradeItemOverrides();
      }
    }
    if (Object.prototype.hasOwnProperty.call(state.gradeOverrides, lessonId)) {
      delete state.gradeOverrides[lessonId];
      persistGradeOverrides();
    }
    refreshGradesCache();
    closeGradeSheet(false);
    render();
    els.main.focus({ preventScroll: true });
    showToast('Локальная оценка убрана');
  }

  function saveTermGrade(subject, term, value) {
    if (!state.data || !subject || !term) return;
    const parsed = parseGradeValue(value);
    if (parsed === null) return;
    const key = termGradeKey(subject, term);
    const stored = state.data.termGrades ? state.data.termGrades[key] : null;
    const baseValue = stored ? parseGradeValue(stored.value) : null;
    const hasOverride = baseValue === null || parsed !== baseValue;
    if (hasOverride) state.termOverrides[key] = parsed;
    else delete state.termOverrides[key];
    persistTermOverrides();
    refreshGradesCache();
    closeGradeSheet(false);
    render();
    if (els.main) els.main.focus({ preventScroll: true });
    showToast(
      hasOverride ? `Оценка за ${termLabel(term).toLowerCase()} сохранена локально` : 'Показана оценка из data.json'
    );
  }

  function resetTermOverrideFromSheet(subject, term) {
    const key = termGradeKey(subject, term);
    if (!Object.prototype.hasOwnProperty.call(state.termOverrides, key)) return;
    delete state.termOverrides[key];
    persistTermOverrides();
    refreshGradesCache();
    closeGradeSheet(false);
    render();
    if (els.main) els.main.focus({ preventScroll: true });
    showToast('Локальная правка убрана');
  }

  function openTermGradeSheet(subject, term) {
    if (!state.data || !subject || !term) return;
    if (activeLessonId) closeLessonSheet(false);
    if (activeGradeLessonId || activeTermGradeKey) closeGradeSheet(false);
    activeTermGradeKey = termGradeKey(subject, term);
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const stored = state.data.termGrades ? state.data.termGrades[termGradeKey(subject, term)] : null;
    const baseValue = stored ? parseGradeValue(stored.value) : null;
    const hasLocalOverride = Object.prototype.hasOwnProperty.call(state.termOverrides, activeTermGradeKey);
    const current = termGradeValue(subject, term);
    let draftValue = current ? current.value : null;

    const previewBadge = h('span', { class: 'grade-badge grade-preview', 'aria-hidden': 'true' }, '—');
    const editedTag = h('span', { class: 'grade-local-tag' }, 'Изменено локально');
    const statusText = h('p', { class: 'grade-sheet-status-text' });
    const saveButton = h(
      'button',
      {
        class: 'btn btn-primary',
        type: 'button',
        id: 'term-grade-save',
        onclick: () => saveTermGrade(subject, term, draftValue)
      },
      'Сохранить'
    );
    const resetButton = h(
      'button',
      {
        class: 'btn btn-danger-ghost btn-small',
        type: 'button',
        id: 'term-grade-reset',
        onclick: () => resetTermOverrideFromSheet(subject, term)
      },
      'Сбросить правку'
    );
    const baseText = `В data.json: ${baseValue !== null ? baseValue : 'оценки нет'}. Локальная правка сохранится только в этом браузере.`;

    const valueButtons = GRADE_VALUES.map((value) =>
      h(
        'button',
        {
          type: 'button',
          dataset: { termGradeValue: String(value) },
          'aria-label': `Оценка ${value}`,
          'aria-pressed': 'false',
          onclick: () => {
            draftValue = value;
            syncTermEditor();
          }
        },
        String(value)
      )
    );

    function syncTermEditor() {
      valueButtons.forEach((button) => {
        const active = draftValue !== null && Number(button.dataset.termGradeValue) === draftValue;
        button.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      previewBadge.textContent = draftValue === null ? '—' : String(draftValue);
      previewBadge.className =
        draftValue === null
          ? 'grade-badge grade-preview grade-auto'
          : `grade-badge grade-preview grade-${GRADE_DEFAULT_STYLE[draftValue]}`;
      const pendingOverride = draftValue !== null && (baseValue === null || draftValue !== baseValue);
      const savedMatchesDraft = Boolean(hasLocalOverride && current && draftValue === current.value);
      editedTag.hidden = !pendingOverride;
      editedTag.textContent =
        baseValue === null
          ? savedMatchesDraft
            ? 'Добавлено локально'
            : 'Будет добавлено локально'
          : 'Изменено локально';
      statusText.textContent =
        draftValue === null
          ? 'Выберите оценку 2–5, чтобы сохранить её локально.'
          : pendingOverride
            ? baseValue === null
              ? savedMatchesDraft
                ? 'Локальная оценка за четверть уже сохранена в этом браузере.'
                : 'Будет добавлена локальная оценка за четверть.'
              : savedMatchesDraft
                ? 'Локальная правка оценки за четверть уже сохранена в этом браузере.'
                : 'Будет сохранена локальная правка оценки за четверть.'
            : hasLocalOverride
              ? 'Совпадает с оценкой из data.json — локальная правка будет убрана.'
              : 'Совпадает с оценкой из data.json.';
      saveButton.disabled = draftValue === null;
      resetButton.disabled = !hasLocalOverride;
    }

    const sheet = h(
      'div',
      {
        class: 'sheet',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-labelledby': 'term-grade-sheet-title',
        tabindex: '-1'
      },
      h('div', { class: 'sheet-handle', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'sheet-head' },
        h(
          'div',
          null,
          h('p', { class: 'sheet-eyebrow' }, `Оценка за ${termLabel(term).toLowerCase()}`),
          h('h2', { class: 'sheet-title', id: 'term-grade-sheet-title' }, subject),
          h('p', { class: 'sheet-sub' }, 'Итоговая оценка за период · локальная правка')
        ),
        h(
          'button',
          {
            class: 'icon-btn sheet-close',
            type: 'button',
            'aria-label': 'Закрыть',
            onclick: () => closeGradeSheet(true)
          },
          icon('close')
        )
      ),
      h(
        'div',
        { class: 'grade-sheet-preview' },
        previewBadge,
        h('div', { class: 'grade-sheet-status' }, editedTag, statusText)
      ),
      h(
        'div',
        { class: 'grade-editor-block' },
        h('p', { class: 'grade-editor-label' }, `Оценка за ${termLabel(term).toLowerCase()}`),
        h('div', { class: 'segmented grade-value-picker', role: 'group', 'aria-label': 'Значение оценки за четверть' }, valueButtons)
      ),
      h('p', { class: 'sheet-source' }, baseText),
      h('div', { class: 'sheet-actions' }, resetButton, h('span', { class: 'spacer' }), h(
        'button',
        { class: 'btn btn-ghost', type: 'button', onclick: () => closeGradeSheet(true) },
        'Отмена'
      ), saveButton)
    );

    syncTermEditor();
    els.sheetRoot.replaceChildren(
      h('div', { class: 'sheet-backdrop', onclick: () => closeGradeSheet(true) }),
      sheet
    );
    document.body.classList.add('sheet-open');
    els.app.inert = true;
    const focusTarget = valueButtons.find((button) => button.getAttribute('aria-pressed') === 'true') || valueButtons[0];
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }

  function openGradeSheet(lessonId, gradeId) {
    if (!state.data) return;
    const lesson = state.data.lessons.find((item) => item.id === lessonId);
    if (!lesson) return;
    if (activeLessonId) closeLessonSheet(false);
    if (activeGradeLessonId || activeTermGradeKey) closeGradeSheet(false);

    const items = rawLessonGrades(lesson);
    const knownIds = new Set(items.map((item) => item.id));
    const prefix = `${lessonId}::`;
    for (const key of Object.keys(state.gradeItemOverrides)) {
      if (key.startsWith(prefix)) knownIds.add(key.slice(prefix.length));
    }
    let targetGradeId = gradeId;
    if (targetGradeId === undefined) {
      targetGradeId = items.length ? items[0].id : null;
    } else if (targetGradeId && !knownIds.has(targetGradeId)) {
      targetGradeId = null;
    }

    activeGradeLessonId = lessonId;
    activeGradeItemId = targetGradeId;
    lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const sourceItem = targetGradeId ? items.find((item) => item.id === targetGradeId) || null : null;
    const baseValue = sourceItem ? sourceItem.value : null;
    const baseWorkType = sourceItem ? sourceItem.workType || '' : '';
    const baseComment = sourceItem && sourceItem.comment ? oneLine(sourceItem.comment, 240) : '';
    const current = targetGradeId ? resolveGradeItem(lesson, targetGradeId) : null;
    const existing = targetGradeId
      ? sanitizeGradeOverride(state.gradeItemOverrides[gradeItemKey(lessonId, targetGradeId)])
      : null;
    let draftValue = current ? current.value : 5;
    let draftStyle = existing && existing.style ? existing.style : 'auto';
    let draftWorkType = current && current.workType ? current.workType : '';
    let commentTouched = Boolean(existing && Object.prototype.hasOwnProperty.call(existing, 'comment'));
    let draftComment = commentTouched ? existing.comment : baseComment;

    function styleFor(value, styleId) {
      return styleId && styleId !== 'auto' ? styleId : GRADE_DEFAULT_STYLE[value] || 'auto';
    }

    const previewBadge = h('span', { class: 'grade-badge grade-preview', 'aria-hidden': 'true' }, String(draftValue));
    const editedTag = h('span', { class: 'grade-local-tag' }, baseValue === null ? 'Добавлено локально' : 'Изменено локально');
    const statusText = h('p', { class: 'grade-sheet-status-text' });
    const sourceText = h('p', { class: 'sheet-source' });
    const resetButton = h(
      'button',
      {
        class: 'btn btn-danger-ghost btn-small',
        type: 'button',
        id: 'grade-reset',
        onclick: () => resetGradeOverrideFromSheet(lessonId, activeGradeItemId)
      },
      baseValue === null ? 'Убрать оценку' : 'Сбросить правку'
    );

    const valueButtons = GRADE_VALUES.map((value) =>
      h(
        'button',
        {
          type: 'button',
          dataset: { gradeValue: String(value) },
          'aria-label': `Оценка ${value}`,
          'aria-pressed': 'false',
          onclick: () => {
            draftValue = value;
            syncGradeEditor();
          }
        },
        String(value)
      )
    );
    const styleButtons = GRADE_STYLES.map((item) =>
      h(
        'button',
        {
          type: 'button',
          class: 'grade-style-option',
          dataset: { gradeStyle: item.id },
          'aria-pressed': 'false',
          onclick: () => {
            draftStyle = item.id;
            syncGradeEditor();
          }
        },
        h('span', {
          class: `grade-style-swatch grade-${item.id === 'auto' ? 'auto' : item.id}`,
          'aria-hidden': 'true'
        }),
        h('span', null, item.label)
      )
    );

    const workTypeSelect = h(
      'select',
      {
        class: 'grade-type-select',
        id: 'grade-work-type',
        'aria-label': 'Тип работы',
        onchange: (event) => {
          const next = event.target.value;
          draftWorkType = WORK_TYPE_IDS.includes(next) ? next : '';
          syncGradeEditor();
        }
      },
      [
        h('option', { value: '', selected: !draftWorkType }, 'Не указан'),
        ...WORK_TYPE_IDS.map((id) => h('option', { value: id, selected: draftWorkType === id }, workTypeLabel(id)))
      ]
    );

    const commentInput = h('textarea', {
      class: 'grade-comment-input',
      id: 'grade-comment',
      rows: '2',
      maxlength: '240',
      placeholder: 'Комментарий учителя',
      'aria-label': 'Комментарий учителя',
      oninput: (event) => {
        commentTouched = true;
        draftComment = event.target.value;
        syncGradeEditor();
      }
    });
    commentInput.value = draftComment;

    function syncGradeEditor() {
      const styleId = styleFor(draftValue, draftStyle);
      previewBadge.className = `grade-badge grade-preview grade-${styleId}`;
      previewBadge.textContent = String(draftValue);
      const normalizedComment = oneLine(draftComment, 240);
      const commentDiffers = normalizedComment !== baseComment;
      const workTypeDiffers = Boolean(draftWorkType) && draftWorkType !== baseWorkType;
      const nextOverrideExists =
        baseValue === null ||
        draftValue !== baseValue ||
        draftStyle !== 'auto' ||
        commentDiffers ||
        workTypeDiffers;
      editedTag.hidden = !nextOverrideExists;
      resetButton.disabled = !existing;
      valueButtons.forEach((button) => {
        button.setAttribute('aria-pressed', button.dataset.gradeValue === String(draftValue) ? 'true' : 'false');
      });
      styleButtons.forEach((button) => {
        button.setAttribute('aria-pressed', button.dataset.gradeStyle === draftStyle ? 'true' : 'false');
      });
      workTypeSelect.value = draftWorkType;
      const styleLabel = (GRADE_STYLES.find((item) => item.id === draftStyle) || GRADE_STYLES[0]).label;
      const details = [`оценка ${draftValue}`];
      if (draftStyle !== 'auto') details.push(`стиль «${styleLabel}»`);
      if (workTypeDiffers) details.push(`тип работы «${workTypeLabel(draftWorkType)}»`);
      if (commentDiffers) details.push('свой комментарий учителя');
      statusText.textContent =
        baseValue === null
          ? `Оценки в data.json нет. Будет добавлена локальная оценка: ${details.join(', ')}.`
          : nextOverrideExists
            ? `Будет сохранено локально: ${details.join(', ')}.`
            : `Будет использоваться оценка ${baseValue} из data.json.`;
      const baseParts = [];
      if (baseValue !== null) baseParts.push(`оценка ${baseValue}`);
      if (baseWorkType) baseParts.push(`тип работы «${workTypeLabel(baseWorkType)}»`);
      if (baseComment) baseParts.push(`комментарий «${baseComment}»`);
      sourceText.textContent =
        baseParts.length > 0
          ? `В data.json: ${baseParts.join(', ')}. Локальная правка сохранится только в этом браузере и не изменит файл.`
          : 'В data.json у этого урока нет оценки, типа работы и комментария. Локальная правка сохранится только в этом браузере и не изменит файл.';
    }

    const dateText = lesson.date
      ? formatDayLong(lesson.date, { year: lesson.date.slice(0, 4) !== todayISO().slice(0, 4) })
      : '';
    const timeText = [lesson.start, lesson.end].filter(Boolean).join('–');
    const eyebrow = [dateText, timeText].filter(Boolean).join(' · ');

    const sheet = h(
      'div',
      { class: 'sheet grade-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'grade-sheet-title' },
      h('div', { class: 'sheet-handle', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'sheet-head' },
        h(
          'div',
          null,
          eyebrow ? h('p', { class: 'sheet-eyebrow' }, eyebrow) : null,
          h('h2', { class: 'sheet-title', id: 'grade-sheet-title' }, lesson.subject),
          h('p', { class: 'sheet-sub' }, 'Оценка за урок · локальная правка')
        ),
        h(
          'button',
          {
            class: 'icon-btn sheet-close',
            type: 'button',
            'aria-label': 'Закрыть',
            onclick: () => closeGradeSheet(true)
          },
          icon('close')
        )
      ),
      h(
        'div',
        { class: 'grade-sheet-preview' },
        previewBadge,
        h('div', { class: 'grade-sheet-status' }, editedTag, statusText)
      ),
      h(
        'div',
        { class: 'grade-editor-block' },
        h('p', { class: 'grade-editor-label' }, 'Оценка'),
        h('div', { class: 'segmented grade-value-picker', role: 'group', 'aria-label': 'Значение оценки' }, valueButtons)
      ),
      h(
        'div',
        { class: 'grade-editor-block' },
        h('p', { class: 'grade-editor-label' }, 'Цвет и акцент'),
        h('div', { class: 'grade-style-picker', role: 'group', 'aria-label': 'Стиль оценки' }, styleButtons)
      ),
      h(
        'div',
        { class: 'grade-editor-block' },
        h('label', { class: 'grade-editor-label', for: 'grade-work-type' }, 'Тип работы'),
        workTypeSelect
      ),
      h(
        'div',
        { class: 'grade-editor-block' },
        h('label', { class: 'grade-editor-label', for: 'grade-comment' }, 'Комментарий учителя'),
        commentInput
      ),
      sourceText,
      h(
        'div',
        { class: 'sheet-actions' },
        resetButton,
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn btn-ghost', type: 'button', onclick: () => closeGradeSheet(true) }, 'Отмена'),
        h(
          'button',
          {
            class: 'btn btn-primary',
            type: 'button',
            id: 'grade-save',
            onclick: () =>
              saveGradeOverride(lessonId, activeGradeItemId, draftValue, draftStyle, {
                workType: draftWorkType,
                comment: draftComment,
                commentTouched
              })
          },
          'Сохранить'
        )
      )
    );

    syncGradeEditor();
    els.sheetRoot.replaceChildren(
      h('div', { class: 'sheet-backdrop', onclick: () => closeGradeSheet(true) }),
      sheet
    );
    document.body.classList.add('sheet-open');
    els.app.inert = true;
    const activeValue = valueButtons.find((button) => button.getAttribute('aria-pressed') === 'true');
    if (activeValue) activeValue.focus({ preventScroll: true });
  }

  function renderGlassControls() {
    const a = state.appearance;
    const slider = (id, key, label, min, max, valueText, hint) => {
      const hintId = `${id}-hint`;
      return h(
        'div',
        { class: 'appearance-slider' },
        h(
          'div',
          { class: 'appearance-slider-head' },
          h('label', { class: 'appearance-slider-label', for: id }, label),
          h('span', { class: 'appearance-slider-value', id: `${id}-value` }, valueText)
        ),
        h('input', {
          type: 'range',
          id,
          min: String(min),
          max: String(max),
          step: '1',
          value: String(a[key]),
          dataset: { glassKey: key },
          'aria-label': label,
          'aria-valuetext': valueText,
          'aria-describedby': hintId,
          oninput: (event) => setGlassSetting(key, event.target.value)
        }),
        h('p', { class: 'appearance-slider-hint', id: hintId }, hint)
      );
    };

    return h(
      'div',
      { class: 'glass-controls' },
      h(
        'div',
        { class: 'appearance-subhead-row' },
        h('p', { class: 'appearance-subhead' }, 'Жидкое стекло'),
        h('span', { class: 'appearance-badge' }, state.settings.theme === 'glass' ? 'активно' : 'для темы «Стекло»')
      ),
      h(
        'p',
        { class: 'settings-note' },
        'Настройки стекла применяются к теме «Жидкое стекло». Ползунки меняют размытие, прозрачность карточек и затемнение фона.'
      ),
      h(
        'div',
        { class: 'glass-tone-row' },
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, 'Вариант стекла'),
          h('p', { class: 'settings-row-sub' }, 'Тёмное стекло — как сейчас. Светлое — полупрозрачные светлые карточки с тёмным текстом.')
        ),
        h(
          'div',
          { class: 'segmented glass-tone-switch', role: 'group', 'aria-label': 'Вариант стекла' },
          [
            ['dark', 'Тёмное'],
            ['light', 'Светлое']
          ].map(([id, label]) =>
            h(
              'button',
              {
                type: 'button',
                dataset: { glassToneId: id },
                'aria-pressed': a.glassTone === id ? 'true' : 'false',
                onclick: () => setGlassTone(id)
              },
              label
            )
          )
        )
      ),
      slider(
        'glass-blur',
        'glassBlur',
        'Сила размытия',
        GLASS_BLUR_MIN,
        GLASS_BLUR_MAX,
        `${a.glassBlur} px`,
        'От 0 до 40 px. 0 px отключает размытие, оставляя полупрозрачные карточки.'
      ),
      slider(
        'glass-opacity',
        'glassTransparency',
        'Прозрачность карточек',
        0,
        GLASS_TRANSPARENCY_MAX,
        `${a.glassTransparency}%`,
        '0% — плотные карточки, 100% — максимально прозрачные.'
      ),
      slider(
        'glass-veil',
        'glassVeil',
        'Затемнение фона',
        0,
        GLASS_VEIL_MAX,
        `${a.glassVeil}%`,
        'От 0 до 70%. Приглушает фон и обои, чтобы карточки и текст читались контрастнее.'
      )
    );
  }

  function renderSeasonSwitch() {
    const descriptions = {
      none: 'Чистая тема «Моя школа» без декора и снега',
      winter: 'Только мягкий падающий снег, без гирлянды',
      holiday: 'Снег и праздничная гирлянда с огнями',
      night: 'Тёмная тема и спокойный негустой снег'
    };
    return h(
      'div',
      { class: 'season-block' },
      h(
        'div',
        { class: 'settings-row-text' },
        h('p', { class: 'settings-row-title' }, 'Сезонный декор'),
        h(
          'p',
          { class: 'settings-row-sub' },
          'Пресеты меняют атмосферу целиком. «Праздник» также включает переключатель «Новогоднее настроение»; «Ночь» переключает тему на тёмную.'
        )
      ),
      h(
        'div',
        { class: 'season-grid', role: 'group', 'aria-label': 'Сезонные пресеты' },
        SEASONS.map((id) =>
          h(
            'button',
            {
              class: 'season-option',
              type: 'button',
              dataset: { seasonId: id },
              title: descriptions[id],
              'aria-label': `${SEASON_LABELS[id]}: ${descriptions[id]}`,
              'aria-pressed': state.appearance.season === id ? 'true' : 'false',
              onclick: () => setSeason(id)
            },
            h(
              'span',
              { class: 'season-option-icon', 'aria-hidden': 'true' },
              icon(id === 'none' ? 'palette' : id === 'holiday' ? 'bell' : 'snow')
            ),
            h('span', { class: 'season-option-label' }, SEASON_LABELS[id])
          )
        )
      )
    );
  }

  function renderIconStyleSwitch() {
    return h(
      'div',
      { class: 'settings-row settings-item' },
      h(
        'div',
        { class: 'settings-row-text' },
        h('p', { class: 'settings-row-title' }, 'Стиль иконок'),
        h(
          'p',
          { class: 'settings-row-sub' },
          '«Контур» — тонкие линейные значки. «Заливка» — более плотные заполненные иконки в навигации и карточках.'
        )
      ),
      h(
        'div',
        { class: 'segmented icon-style-switch', role: 'group', 'aria-label': 'Стиль иконок' },
        [
          ['outline', 'Контур'],
          ['fill', 'Заливка']
        ].map(([id, label]) =>
          h(
            'button',
            {
              type: 'button',
              dataset: { iconStyleId: id },
              'aria-pressed': state.appearance.iconStyle === id ? 'true' : 'false',
              onclick: () => setIconStyle(id)
            },
            label
          )
        )
      )
    );
  }

  function renderProfileCard() {
    const profile = state.appearance.profile;
    const avatar = state.avatar;
    const hidden = profile.hideName === true;
    const previewLabel = hidden ? '—' : profileInitials();
    return h(
      'div',
      { class: 'settings-card profile-card' },
      h(
        'div',
        { class: 'profile-editor-head' },
        h(
          'span',
          { class: 'avatar profile-avatar-preview', id: 'profile-preview-avatar' },
          avatar.url
            ? h('img', { src: avatar.url, alt: hidden ? 'Аватар профиля (ФИО скрыто)' : 'Аватар профиля' })
            : h('span', { class: 'avatar-initials', 'aria-hidden': 'true' }, previewLabel)
        ),
        h(
          'div',
          { class: 'profile-editor-info' },
          h('p', { class: 'profile-editor-title' }, 'Профиль в шапке'),
          h(
            'p',
            { class: 'settings-row-sub' },
            'Имя и подпись показываются рядом с аватаром. Всё хранится только в этом браузере.'
          ),
          h(
            'div',
            { class: 'wallpaper-actions profile-avatar-actions' },
            h(
              'button',
              {
                class: 'btn btn-secondary btn-small',
                type: 'button',
                id: 'profile-avatar-pick',
                disabled: !avatar.supported || avatar.busy,
                onclick: () => els.avatarInput && els.avatarInput.click()
              },
              icon('image'),
              avatar.busy ? 'Сохраняем…' : avatar.url ? 'Заменить аватар' : 'Выбрать аватар'
            ),
            h(
              'button',
              {
                class: 'btn btn-danger-ghost btn-small',
                type: 'button',
                id: 'profile-avatar-remove',
                disabled: !avatar.url || avatar.busy,
                onclick: removeAvatar
              },
              'Удалить аватар'
            )
          )
        )
      ),
      avatar.error ? h('p', { class: 'notice notice-error' }, avatar.error) : null,
      h('p', { class: 'settings-note' }, 'Аватар хранится в IndexedDB браузера (до 15 МБ, JPG, PNG или WebP) и не попадает в экспорт.'),
      h(
        'div',
        { class: 'form-field profile-field' },
        h('label', { for: 'profile-name-input' }, 'Имя'),
        h('input', {
          type: 'text',
          id: 'profile-name-input',
          maxlength: String(MAX_LENGTH.profileName),
          autocomplete: 'off',
          placeholder: 'Моя школа',
          value: profile.name,
          oninput: (event) => setProfileName(event.target.value),
          onchange: (event) => {
            const clean = oneLine(event.target.value, MAX_LENGTH.profileName);
            event.target.value = clean;
            setProfileName(clean);
          }
        }),
        h('p', { class: 'field-hint' }, `До ${MAX_LENGTH.profileName} символов. Пустое поле вернёт «Моя школа».`)
      ),
      h(
        'div',
        { class: 'form-field profile-field' },
        h('label', { for: 'profile-subtitle-input' }, 'Подпись'),
        h('input', {
          type: 'text',
          id: 'profile-subtitle-input',
          maxlength: String(MAX_LENGTH.profileSubtitle),
          autocomplete: 'off',
          placeholder: 'Ученик',
          value: profile.subtitle,
          oninput: (event) => setProfileSubtitle(event.target.value),
          onchange: (event) => {
            const clean = oneLine(event.target.value, MAX_LENGTH.profileSubtitle);
            event.target.value = clean;
            setProfileSubtitle(clean);
          }
        }),
        h('p', { class: 'field-hint' }, 'Например: класс, школа или короткая подпись. Пустое поле вернёт «Ученик».')
      ),
      h(
        'div',
        { class: 'settings-row profile-hide-row' },
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, 'Скрыть ФИО'),
          h(
            'p',
            { class: 'settings-row-sub' },
            'Маскирует имя, подпись и инициалы в шапке для скриншотов: вместо них показывается «Скрыто» и «ФИО скрыто». Сам аватар остаётся. Поля выше не очищаются.'
          )
        ),
        h(
          'button',
          {
            class: 'switch',
            type: 'button',
            role: 'switch',
            id: 'hide-name-toggle',
            'aria-checked': hidden ? 'true' : 'false',
            'aria-label': 'Скрыть ФИО',
            onclick: () => setHideName(!hidden)
          },
          h('span', { class: 'switch-thumb', 'aria-hidden': 'true' })
        )
      ),
      h('p', { class: 'settings-status-line', id: 'profile-status', role: 'status' }, 'Изменения сохраняются сразу')
    );
  }

  function renderGradesCard() {
    const rows = [];
    const pushOverrideRow = (lesson, gradeId, grade) => {
      if (!lesson || !grade) return;
      const date = formatLessonDateShort(lesson.date);
      const baseText = grade.baseValue !== null ? `в data.json: ${grade.baseValue}` : 'в data.json оценки нет';
      const meta = [date, lesson.start, baseText].filter(Boolean).join(' · ');
      rows.push(
        h(
          'div',
          { class: 'grade-override-row' },
          h(
            'span',
            { class: `grade-badge grade-badge-small grade-${grade.style} is-edited`, 'aria-hidden': 'true' },
            String(grade.value)
          ),
          h(
            'div',
            { class: 'grade-override-text' },
            h('p', { class: 'grade-override-title' }, lesson.subject),
            h('p', { class: 'grade-override-sub' }, meta)
          ),
          h(
            'button',
            {
              class: 'icon-btn grade-override-reset',
              type: 'button',
              title: 'Убрать локальную оценку',
              'aria-label': `Убрать локальную оценку: ${lesson.subject}`,
              onclick: () => resetGradeOverride(lesson.id, gradeId)
            },
            icon('close')
          )
        )
      );
    };
    const lessonsById = new Map(
      (state.data && Array.isArray(state.data.lessons) ? state.data.lessons : [])
        .filter((lesson) => lesson && lesson.id)
        .map((lesson) => [lesson.id, lesson])
    );
    for (const key of Object.keys(state.gradeItemOverrides)) {
      const sep = key.indexOf('::');
      if (sep <= 0) continue;
      const lessonId = key.slice(0, sep);
      const gradeId = key.slice(sep + 2);
      const lesson = lessonsById.get(lessonId);
      if (!lesson) continue;
      pushOverrideRow(lesson, gradeId, resolveGradeItem(lesson, gradeId));
    }
    for (const lessonId of Object.keys(state.gradeOverrides)) {
      const lesson = lessonsById.get(lessonId);
      if (!lesson) continue;
      pushOverrideRow(lesson, null, resolveLessonGrade(lesson));
    }
    for (const [key, value] of Object.entries(state.termOverrides)) {
      const sep = key.lastIndexOf('|');
      if (sep <= 0) continue;
      const subject = key.slice(0, sep);
      const term = termIdFromRaw(key.slice(sep + 1));
      if (!term) continue;
      const parsed = parseGradeValue(value);
      if (parsed === null) continue;
      const baseText =
        state.data && state.data.termGrades && state.data.termGrades[key]
          ? `в data.json: ${parseGradeValue(state.data.termGrades[key].value)}`
          : 'в data.json оценки нет';
      rows.push(
        h(
          'div',
          { class: 'grade-override-row' },
          h(
            'span',
            {
              class: `grade-badge grade-badge-small grade-${GRADE_DEFAULT_STYLE[parsed]} is-edited`,
              'aria-hidden': 'true'
            },
            String(parsed)
          ),
          h(
            'div',
            { class: 'grade-override-text' },
            h('p', { class: 'grade-override-title' }, `${subject} · ${termLabel(term)}`),
            h('p', { class: 'grade-override-sub' }, `${baseText} · итог за четверть`)
          ),
          h(
            'button',
            {
              class: 'icon-btn grade-override-reset',
              type: 'button',
              title: 'Убрать локальную правку',
              'aria-label': `Убрать локальную правку: ${subject}, ${termLabel(term)}`,
              onclick: () => resetTermOverride(subject, term)
            },
            icon('close')
          )
        )
      );
    }

    return h(
      'div',
      { class: 'settings-card grades-settings-card' },
      h(
        'div',
        { class: 'settings-row-text' },
        h('p', { class: 'settings-row-title' }, 'Локальные оценки'),
        h(
          'p',
          { class: 'settings-row-sub' },
          'Оценки, типы работ, комментарии и итоги за четверть берутся только из data.json. Локально можно изменить оценку урока или указать оценку за четверть — правка сохранится только в этом браузере и не изменит файл.'
        )
      ),
      rows.length
        ? h('div', { class: 'grade-override-list' }, rows)
        : h('p', { class: 'settings-note grade-empty-note' }, 'Локальных правок оценок пока нет.'),
      h(
        'div',
        { class: 'btn-row settings-actions' },
        h(
          'button',
          {
            class: 'btn btn-danger-ghost btn-small',
            type: 'button',
            id: 'grades-reset-all',
            disabled: rows.length === 0,
            onclick: resetAllGrades
          },
          rows.length ? `Сбросить все правки оценок (${rows.length})` : 'Сбросить все правки оценок'
        )
      )
    );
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
      local.done === 0 && local.edits === 0 && local.grades === 0
        ? 'Локальных отметок и правок пока нет.'
        : `Выполнено заданий: ${local.done}. Уроков с правками: ${local.edits}. Оценок изменено локально: ${local.grades}.`;
    const localCard = h(
      'div',
      { class: 'settings-card' },
      h('p', { class: 'local-summary' }, localSummary),
      h(
        'p',
        { class: 'settings-note' },
        'Отметки ДЗ, правки уроков и локальные оценки хранятся только в этом браузере. Обновление data.json их не затрагивает, а экспорт включает их в резервную копию.'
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
      { class: 'settings-card appearance-card' },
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
      h('div', { class: 'appearance-divider', 'aria-hidden': 'true' }),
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
      h('div', { class: 'appearance-divider', 'aria-hidden': 'true' }),
      renderGlassControls(),
      h('div', { class: 'appearance-divider', 'aria-hidden': 'true' }),
      renderSeasonSwitch(),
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
            'Гирлянда с огнями вверху и падающий снег на фоне. Связано с пресетом «Праздник»; при включённом «Уменьшении движения» снег остаётся неподвижным.'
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
      ),
      h('div', { class: 'appearance-divider', 'aria-hidden': 'true' }),
      renderIconStyleSwitch(),
      h(
        'div',
        { class: 'settings-row settings-item' },
        h(
          'div',
          { class: 'settings-row-text' },
          h('p', { class: 'settings-row-title' }, 'Звук и вибрация'),
          h(
            'p',
            { class: 'settings-row-sub' },
            'Тихий синтезированный клик и лёгкая вибрация при отметке домашнего задания и переключении вкладок. Если браузер или устройство не поддерживает звук либо вибрацию, просто ничего не произойдёт.'
          )
        ),
        h(
          'button',
          {
            class: 'switch',
            type: 'button',
            role: 'switch',
            id: 'sound-toggle',
            'aria-checked': state.appearance.sound ? 'true' : 'false',
            'aria-label': 'Звук и вибрация',
            onclick: () => setSound(!state.appearance.sound)
          },
          h('span', { class: 'switch-thumb', 'aria-hidden': 'true' })
        )
      ),
      h('div', { class: 'appearance-divider', 'aria-hidden': 'true' }),
      h(
        'div',
        { class: 'appearance-reset-block' },
        h(
          'p',
          { class: 'settings-note' },
          'Сброс вернёт светлую тему, стандартное стекло, «Без декора», контурные иконки, тишину и пустой профиль. Обои и аватар будут удалены из IndexedDB. Файл data.json, отметки ДЗ, правки уроков и оценки не изменятся.'
        ),
        h(
          'div',
          { class: 'btn-row settings-actions' },
          h(
            'button',
            {
              class: 'btn btn-danger-ghost btn-small',
              type: 'button',
              id: 'appearance-reset',
              onclick: resetAppearance
            },
            'Сбросить оформление'
          )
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
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Профиль'), renderProfileCard()),
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Оформление'), appearanceCard),
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Оценки'), renderGradesCard()),
      h('section', { class: 'settings-section' }, h('h2', { class: 'section-title' }, 'Установка'), installCard),
      h('p', { class: 'app-foot' }, 'Школьный дневник · версия 1.5.2 · работает офлайн после первой загрузки')
    );
    return root;
  }

  // ------------------------------------------------------------------ Лист редактирования урока

  function closeLessonSheet(restoreFocus = true) {
    if (!activeLessonId && !activeGradeLessonId && !activeTermGradeKey && !els.sheetRoot.firstChild) return;
    const trigger = lastFocused;
    els.sheetRoot.replaceChildren();
    document.body.classList.remove('sheet-open');
    els.app.inert = false;
    activeLessonId = null;
    activeGradeLessonId = null;
    activeTermGradeKey = null;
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
    if (activeLessonId || activeGradeLessonId || activeTermGradeKey) closeLessonSheet(false);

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
      (() => {
        const entries = gradeEntriesForLesson(lesson);
        const parts = entries.map(
          (grade) =>
            `Оценка ${grade.value}${
              grade.edited
                ? grade.added
                  ? ' (добавлена локально)'
                  : ' (изменена локально)'
                : ''
            }`
        );
        const gradeText = parts.length
          ? `${parts.join(', ')}${entries.some((grade) => !grade.edited) ? ' · из data.json' : ''}`
          : 'Оценки в data.json нет';
        return h(
          'div',
          { class: 'lesson-grade-panel' },
          h(
            'div',
            { class: 'lesson-grade-panel-text' },
            h('p', { class: 'lesson-grade-panel-title' }, entries.length > 1 ? `Оценки за урок · ${entries.length}` : 'Оценка за урок'),
            h('p', { class: 'lesson-grade-panel-sub' }, gradeText)
          ),
          h(
            'button',
            {
              class: 'btn btn-secondary btn-small',
              type: 'button',
              id: 'lesson-grade-open',
              onclick: () => openGradeSheet(id)
            },
            entries.length ? 'Изменить' : 'Добавить'
          )
        );
      })(),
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
    if (!activeLessonId && !activeGradeLessonId && !activeTermGradeKey) {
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
      closeAnySheet(true);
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
        local: {
          ...state.local,
          gradeOverrides: state.gradeOverrides,
          gradeItemOverrides: state.gradeItemOverrides,
          termOverrides: state.termOverrides
        }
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
      let nextGrades = null;
      let nextItemGrades = null;
      let nextTermGrades = null;
      let isBackup = false;
      if (raw && typeof raw === 'object' && !Array.isArray(raw) && raw.format === 'school-diary-export') {
        if (raw.version !== 1) throw new Error(`версия экспорта ${raw.version} не поддерживается`);
        if (!raw.data) throw new Error('в экспорте нет поля data');
        nextData = prepareData(raw.data);
        nextLocal = sanitizeLocal(raw.local);
        nextGrades = sanitizeGradeOverrides(raw.local && raw.local.gradeOverrides, nextData.lessons);
        nextItemGrades = sanitizeGradeItemOverrides(
          raw.local && raw.local.gradeItemOverrides,
          nextData.lessons
        );
        nextTermGrades = sanitizeTermOverrides(raw.local && raw.local.termOverrides, nextData);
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
        state.gradeOverrides = nextGrades;
        state.gradeItemOverrides = nextItemGrades;
        state.termOverrides = nextTermGrades;
        syncOverridesWithData();
      } else {
        syncOverridesWithData();
      }
      if (!writeJSON(STORAGE_KEYS.data, state.data)) warnStorageOnce();
      writeJSON(STORAGE_KEYS.origin, state.dataOrigin);
      refreshGradesCache();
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

  const DATA_REFRESH_TIMEOUT_MS = 2800;
  const DATA_MANUAL_TIMEOUT_MS = 12000;
  const DATA_CACHE_READ_TIMEOUT_MS = 700;
  let loadInFlight = false;
  let loadSequence = 0;
  let cacheHydrationInFlight = false;

  function friendlyFetchError(error, timeoutMs) {
    if (!error) return 'неизвестная ошибка';
    if (error.name === 'AbortError') {
      const seconds = Math.max(1, Math.round((timeoutMs || DATA_REFRESH_TIMEOUT_MS) / 100) / 10);
      return `data.json не ответил за ${String(seconds).replace('.', ',')} с`;
    }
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

  async function hydrateDataFromCacheStorage() {
    if (state.data || cacheHydrationInFlight || !('caches' in window) || typeof caches.match !== 'function') {
      return false;
    }
    cacheHydrationInFlight = true;
    try {
      const dataUrl = new URL('./data.json', document.baseURI).href;
      let timer = null;
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), DATA_CACHE_READ_TIMEOUT_MS);
      });
      const cached = await Promise.race([
        caches.match(dataUrl, { ignoreSearch: true }).catch(() => null),
        timeout
      ]);
      clearTimeout(timer);
      if (!cached || !cached.ok || state.data) return false;
      let raw;
      try {
        raw = await cached.json();
      } catch (_error) {
        return false;
      }
      if (state.data) return false;
      const prepared = prepareData(raw);
      if (state.data) return false;
      state.data = prepared;
      state.dataOrigin = 'cache';
      state.remoteFailed = state.online === false;
      state.lastError = '';
      syncOverridesWithData();
      if (!writeJSON(STORAGE_KEYS.data, state.data)) warnStorageOnce();
      writeJSON(STORAGE_KEYS.origin, state.dataOrigin);
      refreshGradesCache();
      render();
      return true;
    } catch (_error) {
      return false;
    } finally {
      cacheHydrationInFlight = false;
    }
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
    let usedOfflineCache = false;
    let failure = '';
    let controller = null;
    let timer = null;
    const timeoutMs = manual ? DATA_MANUAL_TIMEOUT_MS : DATA_REFRESH_TIMEOUT_MS;
    try {
      controller = new AbortController();
      timer = setTimeout(() => controller.abort(), timeoutMs);
      const response = await fetch(`./data.json?ts=${Date.now()}`, {
        cache: 'no-store',
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(
          response.status === 404 ? 'файл data.json не найден (HTTP 404)' : `сервер вернул HTTP ${response.status}`
        );
      }
      const fromOfflineCache = response.headers.get('X-School-Diary-Cache') === 'fallback';
      let raw;
      try {
        raw = await response.json();
      } catch (_error) {
        throw new Error('файл data.json содержит некорректный JSON');
      }
      const data = prepareData(raw);
      if (seq !== loadSequence) return;

      state.data = data;
      state.dataOrigin = fromOfflineCache ? 'cache' : 'remote';
      state.remoteFailed = fromOfflineCache;
      state.lastError = fromOfflineCache ? 'нет соединения или data.json недоступен' : '';
      usedOfflineCache = fromOfflineCache;
      syncOverridesWithData();
      if (!writeJSON(STORAGE_KEYS.data, state.data)) warnStorageOnce();
      writeJSON(STORAGE_KEYS.origin, state.dataOrigin);
      refreshGradesCache();
      ok = !fromOfflineCache;
    } catch (error) {
      if (seq !== loadSequence) return;
      state.remoteFailed = true;
      state.lastError = friendlyFetchError(error, timeoutMs);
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
    } else if (!ok && state.data && state.online && !usedOfflineCache) {
      showToast('data.json сейчас недоступен — показаны сохранённые данные', { duration: 3500 });
    }
  }

  // ------------------------------------------------------------------ Каркас: статус, вкладки, рендер

  function chipInfo() {
    if (!state.data) {
      return state.loading
        ? { text: 'Загрузка…', mode: 'loading', visible: false }
        : { text: 'Нет данных', mode: 'empty', visible: false };
    }
    if (state.loading) return { text: 'Обновление…', mode: 'loading', visible: false };
    if (state.online === false || state.remoteFailed) {
      const updated = formatUpdatedShort(state.data.updatedAt);
      return {
        text: updated ? `Офлайн · данные от ${updated}` : 'Офлайн · сохранённые данные',
        mode: 'offline',
        visible: true
      };
    }
    if (state.data.demo) return { text: 'Демо-данные', mode: 'demo', visible: false };
    if (state.dataOrigin === 'import' || state.dataOrigin === 'backup') {
      return { text: 'Импортировано', mode: 'ok', visible: false };
    }
    return { text: 'Актуально', mode: 'ok', visible: false };
  }

  function updateChip() {
    if (!els.chip) return;
    const info = chipInfo();
    els.chip.className = `status-chip mode-${info.mode}`;
    els.chip.hidden = !info.visible;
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
    applyProfile();
    let view;
    switch (state.tab) {
      case 'homework':
        view = renderHomework();
        break;
      case 'grades':
        view = state.subjectView ? renderSubjectView() : renderGrades();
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
    if (activeLessonId || activeGradeLessonId || activeTermGradeKey) closeAnySheet(false);
    state.menu = null;
    state.monthPicker = null;
    const today = todayISO();
    if (tab === 'schedule' && state.weekStart === null) state.weekStart = mondayOf(today);
    if (tab === 'schedule' && state.selectedDate === null) state.selectedDate = today;
    if (tab === 'homework' && state.hwWeekStart === null) state.hwWeekStart = mondayOf(today);
    if (state.tab === tab) {
      if (tab === 'grades' && state.subjectView) {
        state.subjectView = null;
        render();
      }
      window.scrollTo(0, 0);
      return;
    }
    state.tab = tab;
    if (tab !== 'grades') state.subjectView = null;
    playFeedback('tab');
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
    if (els.avatarInput) {
      els.avatarInput.addEventListener('change', () => {
        const file = els.avatarInput.files && els.avatarInput.files[0];
        els.avatarInput.value = '';
        if (file) setAvatarFromFile(file);
      });
    }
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

  function afterFirstPaint(callback) {
    let done = false;
    const run = () => {
      if (done) return;
      done = true;
      window.setTimeout(callback, 0);
    };
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(run);
      window.setTimeout(run, 120);
    } else {
      run();
    }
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
    els.avatarInput = document.getElementById('avatar-input');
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
    const storedAppearance = readJSON(STORAGE_KEYS.appearance, null);
    state.appearance = sanitizeAppearance(storedAppearance, state.settings.newYear);
    const syncedNewYear = state.appearance.season === 'holiday';
    if (state.settings.newYear !== syncedNewYear) {
      state.settings.newYear = syncedNewYear;
      persistSettings();
    }
    if (!storedAppearance) persistAppearance();
    state.gradeOverrides = sanitizeGradeOverrides(readJSON(STORAGE_KEYS.grades, null));
    state.gradeItemOverrides = sanitizeGradeItemOverrides(
      readJSON(STORAGE_KEYS.gradeItemOverrides, null)
    );
    state.termOverrides = sanitizeTermOverrides(readJSON(STORAGE_KEYS.termGrades, null));
    applyTheme();
    applyWallpaperDim();
    applyAppearance();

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
    if (state.data) {
      syncOverridesWithData();
      refreshGradesCache();
    }
    initSnow(els.snowCanvas);
    bindEvents();
    applyNewYear();
    const keepImported = Boolean(
      state.data && (state.dataOrigin === 'import' || state.dataOrigin === 'backup')
    );
    if (keepImported) state.loading = false;
    render();
    afterFirstPaint(() => {
      if (!state.data) void hydrateDataFromCacheStorage();
      if (!keepImported) void loadRemoteData(false);
      registerServiceWorker();
    });
    afterFirstPaint(() => {
      initWallpaper();
      initAvatar();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
