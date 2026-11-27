/* ---------- Хранилище ---------- */
  function loadState() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (error) {
      raw = null;
    }
    return normalizeState(raw);
  }

  function normalizeState(raw) {
    const data = raw && typeof raw === 'object' ? raw : {};
    const mistakes = {};

    if (data.mistakes && typeof data.mistakes === 'object') {
      Object.keys(data.mistakes).forEach((key) => {
        const id = Number(key);
        const item = data.mistakes[key];
        const question = BY_ID.get(id);
        if (!question || !item || !Array.isArray(item.selected)) return;
        const selected = uniqueSorted(item.selected)
          .filter((n) => n >= 1 && n <= question.options.length);
        if (!selected.length) return;
        mistakes[id] = {
          selected,
          attempts: Number.isFinite(item.attempts) ? Math.max(1, Math.floor(item.attempts)) : 1,
          updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : nowIso(),
        };
      });
    }

    let best = null;
    if (data.best && Number.isFinite(data.best.percent) && Number.isFinite(data.best.total) && data.best.total > 0) {
      best = {
        percent: clamp(Math.round(data.best.percent), 0, 100),
        correct: clamp(Math.round(Number(data.best.correct) || 0), 0, data.best.total),
        total: Math.round(data.best.total),
        date: typeof data.best.date === 'string' ? data.best.date : nowIso(),
      };
    }

    const history = Array.isArray(data.history)
      ? data.history
          .filter((item) => item && Number.isFinite(item.percent))
          .slice(0, MAX_HISTORY)
          .map((item) => ({
            date: typeof item.date === 'string' ? item.date : nowIso(),
            mode: item.mode === 'review' ? 'review' : 'test',
            correct: Math.max(0, Number(item.correct) || 0),
            total: Math.max(0, Number(item.total) || 0),
            percent: clamp(Math.round(item.percent), 0, 100),
          }))
      : [];

    return {
      mistakes,
      best,
      attempts: Number.isFinite(data.attempts) ? Math.max(0, Math.floor(data.attempts)) : 0,
      history,
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      /* localStorage может быть недоступен — игра продолжает работать в памяти */
    }
  }

  function mistakeIds() {
    return Object.keys(state.mistakes)
      .map(Number)
      .filter((id) => BY_ID.has(id))
      .sort((a, b) => {
        const left = state.mistakes[a] ? state.mistakes[a].updatedAt : '';
        const right = state.mistakes[b] ? state.mistakes[b].updatedAt : '';
        return String(left).localeCompare(String(right)) || a - b;
      });
  }

  /* ---------- Тема ---------- */
  function initTheme() {
    let stored = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch (error) {
      stored = null;
    }
    const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    setTheme(stored === 'light' || stored === 'dark' ? stored : (prefersLight ? 'light' : 'dark'), false);
  }

  function setTheme(theme, persist = true) {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f2f8f5' : '#071411');
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch (error) {
        /* ignore */
      }
    }
  }