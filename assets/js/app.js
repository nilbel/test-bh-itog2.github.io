/* global QUESTIONS */
(function () {
  'use strict';

  const QUESTIONS = Array.isArray(window.QUESTIONS) ? window.QUESTIONS : [];
  const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
  const LETTERS = ['А', 'Б', 'В', 'Г'];
  const STORAGE_KEY = 'bioquiz-nucleic-acids-v1';
  const THEME_KEY = STORAGE_KEY + ':theme';
  const MAX_HISTORY = 30;
  const QUICK_COUNT = 10;
  const MODE_LABELS = {
    test: 'Полный тест',
    shuffle: 'Перемешанный тест',
    quick: 'Быстрый тест · 10 вопросов',
    review: 'Проработка ошибок',
  };
  const MODE_RESULT_LABELS = {
    test: 'Полный тест завершён',
    shuffle: 'Перемешанный тест завершён',
    quick: 'Быстрый тест завершён',
    review: 'Проработка завершена',
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const els = {
    views: $$('.view'),
    body: document.body,
    themeToggle: $('#theme-toggle'),
    modal: $('#modal'),
    modalTitle: $('#modal-title'),
    modalText: $('#modal-text'),
    modalIcon: $('#modal-icon'),
    modalConfirm: $('#modal-confirm'),
    modalCancel: $('#modal-cancel'),
    options: $('#options'),
    submitBtn: $('#submit-btn'),
    nextBtn: $('#next-btn'),
    nextBtnText: $('#next-btn-text'),
    feedback: $('#feedback'),
    feedbackIcon: $('#feedback-icon'),
    feedbackTitle: $('#feedback-title'),
    feedbackText: $('#feedback-text'),
    feedbackAnswers: $('#feedback-answers'),
    resultRing: $('#result-ring'),
    resultReviewBtn: $('#result-review-btn'),
    resultReviewCount: $('#result-review-count'),
    resultReviewLabel: $('#result-review-label'),
    toastStack: $('#toast-stack'),
    mistakesContent: $('#mistakes-content'),
    srStatus: $('#sr-status'),
  };

  let state = loadState();
  let session = null;
  let lastResultMode = null;
  let modalState = null;
  let lastFocused = null;

  /* ---------- Утилиты ---------- */
  function uniqueSorted(values) {
    return Array.from(new Set(values.map(Number))).sort((a, b) => a - b);
  }

  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    return a.every((value, index) => value === b[index]);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function plural(number, one, few, many) {
    const mod10 = number % 10;
    const mod100 = number % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[char]));
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function shuffleArray(values) {
    const list = values.slice();
    for (let index = list.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      const temporary = list[index];
      list[index] = list[randomIndex];
      list[randomIndex] = temporary;
    }
    return list;
  }

  function isTestMode(mode) {
    return mode === 'test' || mode === 'shuffle' || mode === 'quick';
  }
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
            mode: ['test', 'shuffle', 'quick', 'review'].includes(item.mode) ? item.mode : 'test',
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
/* ---------- Модальное окно ---------- */
  function askConfirm(options) {
    const settings = Object.assign({
      title: 'Подтвердите действие',
      text: '',
      confirmText: 'Подтвердить',
      cancelText: 'Отмена',
      danger: false,
      icon: '!',
    }, options || {});

    return new Promise((resolve) => {
      if (modalState) modalState.resolve(false);
      modalState = { resolve };
      lastFocused = document.activeElement;

      els.modalTitle.textContent = settings.title;
      els.modalText.textContent = settings.text;
      els.modalConfirm.textContent = settings.confirmText;
      els.modalCancel.textContent = settings.cancelText;
      els.modalIcon.textContent = settings.icon;
      els.modalIcon.classList.toggle('is-danger', Boolean(settings.danger));
      els.modal.hidden = false;
      els.body.classList.add('modal-open');
      requestAnimationFrame(() => els.modalConfirm.focus());
    });
  }

  function closeModal(result) {
    if (!modalState) return;
    const resolve = modalState.resolve;
    modalState = null;
    els.modal.hidden = true;
    els.body.classList.remove('modal-open');
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({ preventScroll: true });
    }
    lastFocused = null;
    resolve(Boolean(result));
  }

  /* ---------- Уведомления ---------- */
  function showToast(message, type = 'info') {
    if (!els.toastStack) return;
    const toast = document.createElement('div');
    toast.className = 'toast is-' + type;
    const symbol = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
    toast.innerHTML = `<span class="toast-icon">${symbol}</span><span>${escapeHtml(message)}</span>`;
    els.toastStack.appendChild(toast);

    while (els.toastStack.children.length > 4) {
      els.toastStack.removeChild(els.toastStack.firstElementChild);
    }

    window.setTimeout(() => {
      toast.classList.add('is-leaving');
      window.setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function announce(message) {
    if (!els.srStatus) return;
    els.srStatus.textContent = '';
    window.setTimeout(() => {
      els.srStatus.textContent = message;
    }, 30);
  }

  /* ---------- Экраны ---------- */
  function showView(name) {
    els.body.dataset.view = name;
    els.views.forEach((view) => {
      view.hidden = view.dataset.view !== name;
    });
    updateHeader();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    if (name === 'home') renderHome();
    if (name === 'mistakes') renderMistakes();
    if (name === 'qa') renderQa();
  }

  function goHome() {
    session = null;
    showView('home');
  }

  function updateHeader() {
    const label = $('#header-progress-text');
    if (!label) return;
    const inQuiz = els.body.dataset.view === 'quiz' && session;
    if (inQuiz) {
      const correct = session.answers.filter((answer) => answer.correct).length;
      label.textContent = `Верно ${correct} из ${session.ids.length}`;
    } else {
      label.textContent = `Проработка: ${mistakeIds().length}`;
    }
  }

  function setBadges(count) {
    ['home-mistakes-badge', 'home-mistakes-badge-2', 'mode-review-badge', 'result-review-count']
      .forEach((id) => {
        const badge = document.getElementById(id);
        if (!badge) return;
        badge.textContent = String(count);
        badge.dataset.count = String(count);
      });
  }
/* ---------- Главная ---------- */
  function renderHome() {
    const ids = mistakeIds();
    const count = ids.length;

    setBadges(count);
    const totalNode = $('#stat-total');
    const mistakesNode = $('#stat-mistakes');
    const bestNode = $('#stat-best');
    const attemptsNode = $('#stat-attempts');
    if (totalNode) totalNode.textContent = String(QUESTIONS.length);
    if (mistakesNode) mistakesNode.textContent = String(count);
    if (bestNode) bestNode.textContent = state.best ? state.best.percent + '%' : '—';
    if (attemptsNode) attemptsNode.textContent = String(state.attempts);

    const reviewText = $('#mode-review-text');
    if (reviewText) {
      reviewText.textContent = count
        ? `В списке ${count} ${plural(count, 'вопрос', 'вопроса', 'вопросов')}. Ответьте верно — и ${count === 1 ? 'он исчезнет' : 'они исчезнут'} из проработки.`
        : 'Здесь появятся вопросы, в которых вы ошиблись. Отвечайте верно — и они исчезнут из списка.';
    }
    updateHeader();
  }

  /* ---------- Сессия ---------- */
  function createSession(mode, ids) {
    return {
      mode,
      ids: ids.slice(),
      index: 0,
      answers: [],
      selection: new Set(),
      answered: false,
      startedAt: Date.now(),
      reviewResolved: 0,
      reviewInitial: mode === 'review' ? ids.length : 0,
    };
  }

  function ensureQuestions() {
    if (QUESTIONS.length) return true;
    showToast('Вопросы не загрузились. Проверьте файл questions.js', 'error');
    return false;
  }

  function startTest() {
    if (!ensureQuestions()) return;
    session = createSession('test', QUESTIONS.map((question) => question.id));
    showView('quiz');
    renderQuestion();
    announce('Полный тест начат.');
  }

  function startShuffle() {
    if (!ensureQuestions()) return;
    const ids = shuffleArray(QUESTIONS.map((question) => question.id));
    session = createSession('shuffle', ids);
    showView('quiz');
    renderQuestion();
    announce('Перемешанный тест начат. Вопросы идут в случайном порядке.');
  }

  function startQuick() {
    if (!ensureQuestions()) return;
    const count = Math.min(QUICK_COUNT, QUESTIONS.length);
    const ids = shuffleArray(QUESTIONS.map((question) => question.id)).slice(0, count);
    session = createSession('quick', ids);
    showView('quiz');
    renderQuestion();
    showToast(`Экспресс-тест: ${count} ${plural(count, 'вопрос', 'вопроса', 'вопросов')}`, 'info');
    announce(`Быстрый тест начат. ${count} случайных вопросов.`);
  }

  function startReview(ids) {
    const requested = Array.isArray(ids) ? ids : null;
    const available = mistakeIds();
    const list = requested
      ? requested.filter((id) => state.mistakes[id] && BY_ID.has(id))
      : available;

    if (!list.length) {
      showView('mistakes');
      showToast('Список ошибок пуст — сначала пройдите тест', 'info');
      return;
    }

    session = createSession('review', list);
    showView('quiz');
    renderQuestion();
    showToast(
      list.length === 1
        ? 'Повторяем вопрос из проработки'
        : `В проработке ${list.length} ${plural(list.length, 'вопрос', 'вопроса', 'вопросов')}`,
      'info'
    );
    announce('Проработка ошибок начата.');
  }

  function currentQuestion() {
    if (!session) return null;
    return BY_ID.get(session.ids[session.index]) || null;
  }
/* ---------- Вопрос ---------- */
  function renderQuestion() {
    const question = currentQuestion();
    if (!question || !session) return;

    const total = session.ids.length;
    const modePill = $('#quiz-mode-pill');
    if (modePill) {
      modePill.textContent = MODE_LABELS[session.mode] || 'Тест';
      modePill.classList.toggle('is-review', session.mode === 'review');
      modePill.classList.toggle('is-shuffle', session.mode === 'shuffle');
      modePill.classList.toggle('is-express', session.mode === 'quick');
    }

    const progressLabel = $('#quiz-progress-label');
    if (progressLabel) progressLabel.textContent = `Вопрос ${session.index + 1} из ${total}`;
    const number = $('#q-number');
    if (number) number.textContent = `№ ${question.id}`;
    const tag = $('#q-tag');
    if (tag) tag.textContent = `PDF · с. ${question.page}`;
    const text = $('#q-text');
    if (text) text.textContent = question.q;

    els.options.innerHTML = question.options.map((option, index) => {
      const value = index + 1;
      return `<button class="option" type="button" data-option="${value}" role="checkbox" aria-checked="false">
        <span class="option-key">${LETTERS[index]}</span>
        <span class="option-text">${escapeHtml(option)}</span>
        <span class="option-mark" aria-hidden="true"></span>
      </button>`;
    }).join('');

    els.feedback.hidden = true;
    els.feedback.className = 'feedback';
    els.feedbackAnswers.innerHTML = '';
    els.submitBtn.hidden = false;
    els.submitBtn.disabled = true;
    els.nextBtn.hidden = true;
    if (els.nextBtnText) {
      els.nextBtnText.textContent = session.index === total - 1 ? 'Показать результат' : 'Следующий вопрос';
    }

    session.selection.clear();
    session.answered = false;
    updateQuizStats();
    updateHeader();
  }

  function updateQuizStats() {
    if (!session) return;
    const total = session.ids.length;
    const answered = session.answers.length;
    const correct = session.answers.filter((answer) => answer.correct).length;
    const wrong = answered - correct;
    const left = Math.max(0, total - answered);
    const percent = total ? Math.round((answered / total) * 100) : 0;

    const correctNode = $('#quiz-correct-count');
    const wrongNode = $('#quiz-wrong-count');
    const leftNode = $('#quiz-left-count');
    if (correctNode) correctNode.textContent = String(correct);
    if (wrongNode) wrongNode.textContent = String(wrong);
    if (leftNode) leftNode.textContent = String(left);

    const bar = $('#quiz-progress-bar');
    if (bar) bar.style.width = percent + '%';
    const track = $('#quiz-progress');
    if (track) track.setAttribute('aria-valuenow', String(percent));

    const hint = $('#quiz-mode-hint');
    if (hint) {
      if (session.mode === 'review') {
        hint.textContent = `В проработке: ${mistakeIds().length}`;
      } else if (session.mode === 'quick') {
        hint.textContent = `Экспресс · ${total} ${plural(total, 'вопрос', 'вопроса', 'вопросов')}`;
      } else if (session.mode === 'shuffle') {
        hint.textContent = 'Случайный порядок';
      } else {
        hint.textContent = '';
      }
    }
  }

  function toggleOption(value) {
    if (!session || session.answered) return;
    if (session.selection.has(value)) {
      session.selection.delete(value);
    } else {
      session.selection.add(value);
    }

    const button = els.options.querySelector(`[data-option="${value}"]`);
    if (button) {
      const selected = session.selection.has(value);
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-checked', selected ? 'true' : 'false');
    }
    els.submitBtn.disabled = session.selection.size === 0;
  }
function markAnswers(question, selected) {
    const buttons = $$('.option', els.options);
    buttons.forEach((button) => {
      const value = Number(button.dataset.option);
      const isSelected = selected.includes(value);
      const isCorrect = question.correct.includes(value);

      button.disabled = true;
      button.classList.remove('is-selected');
      if (isCorrect) {
        button.classList.add('is-correct');
      } else if (isSelected) {
        button.classList.add('is-wrong');
      } else {
        button.classList.add('is-dimmed');
      }
      button.setAttribute('aria-checked', isSelected ? 'true' : 'false');
    });
  }

  function showFeedback(question, isCorrect) {
    const chips = question.correct
      .map((value) => `<span class="answer-chip"><b>${LETTERS[value - 1]}.</b> ${escapeHtml(question.options[value - 1])}</span>`)
      .join('');

    els.feedback.hidden = false;
    els.feedback.className = 'feedback ' + (isCorrect ? 'is-success' : 'is-error');
    els.feedbackIcon.textContent = isCorrect ? '✓' : '✕';

    if (isCorrect) {
      els.feedbackTitle.textContent = session.mode === 'review' ? 'Ошибка отработана!' : 'Верно!';
      els.feedbackText.textContent = session.mode === 'review'
        ? 'Вопрос убран из списка проработки. Так держать!'
        : 'Отличный ответ. Переходите к следующему вопросу.';
    } else {
      els.feedbackTitle.textContent = 'Есть ошибка';
      els.feedbackText.textContent = session.mode === 'review'
        ? 'Правильные ответы отмечены жёлтым. Вопрос останется в проработке.'
        : 'Правильные ответы отмечены жёлтым. Вопрос добавлен в проработку.';
    }

    els.feedbackAnswers.innerHTML = chips;
  }

  function submitAnswer() {
    if (!session || session.answered) return;
    const question = currentQuestion();
    if (!question || !session.selection.size) return;

    const selected = uniqueSorted(Array.from(session.selection));
    const isCorrect = sameSet(selected, uniqueSorted(question.correct));

    session.answered = true;
    session.answers.push({ id: question.id, selected, correct: isCorrect });

    if (isCorrect) {
      if (session.mode === 'review' && state.mistakes[question.id]) {
        delete state.mistakes[question.id];
        session.reviewResolved += 1;
        saveState();
        showToast(`Вопрос № ${question.id} отработан и убран из списка`, 'success');
      }
    } else {
      const previous = state.mistakes[question.id];
      state.mistakes[question.id] = {
        selected,
        attempts: (previous ? previous.attempts : 0) + 1,
        updatedAt: nowIso(),
      };
      saveState();
      showToast(
        previous
          ? `Вопрос № ${question.id} остаётся в проработке`
          : `Вопрос № ${question.id} отправлен в проработку`,
        'error'
      );
    }

    markAnswers(question, selected);
    showFeedback(question, isCorrect);

    els.submitBtn.hidden = true;
    els.nextBtn.hidden = false;
    els.nextBtn.focus({ preventScroll: true });
    updateQuizStats();
    updateHeader();
    announce(isCorrect ? 'Ответ верный.' : 'Ответ с ошибкой. Вопрос добавлен в проработку.');
  }
function nextQuestion() {
    if (!session || !session.answered) return;
    if (session.index >= session.ids.length - 1) {
      finishSession();
      return;
    }

    session.index += 1;
    session.answered = false;
    renderQuestion();
    const card = $('#question-card');
    if (card) card.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    const text = $('#q-text');
    if (text) text.focus({ preventScroll: true });
  }

  async function requestFinish() {
    if (!session) return;
    const total = session.ids.length;
    const answered = session.answers.length;

    if (answered < total) {
      const confirmed = await askConfirm({
        title: 'Завершить тест?',
        text: `Вы ответили на ${answered} из ${total}. Неотвеченные вопросы снизят итоговый процент, а уже допущенные ошибки останутся в проработке.`,
        confirmText: 'Завершить',
        danger: true,
        icon: '!',
      });
      if (!confirmed) return;
    }
    finishSession();
  }

  function finishSession() {
    if (!session) return;
    const total = session.ids.length;
    const answered = session.answers.length;
    const correct = session.answers.filter((answer) => answer.correct).length;
    const wrong = answered - correct;
    const percent = total ? Math.round((correct / total) * 100) : 0;
    const mode = session.mode;
    const resolved = session.reviewResolved;
    const wrongAnswers = session.answers.filter((answer) => !answer.correct);

    if (isTestMode(mode)) {
      state.attempts += 1;
      state.history.unshift({
        date: nowIso(),
        mode,
        correct,
        total,
        percent,
      });
      state.history = state.history.slice(0, MAX_HISTORY);
      if (!state.best || percent > state.best.percent) {
        state.best = {
          percent,
          correct,
          total,
          date: nowIso(),
        };
      }
      saveState();
    }

    lastResultMode = mode;
    renderResult({ mode, total, answered, correct, wrong, percent, resolved, wrongAnswers });
    session = null;
    showView('result');

    if (isTestMode(mode) && percent >= 80) celebrate();
    if (mode === 'review' && mistakeIds().length === 0) celebrate();
  }
/* ---------- Результат ---------- */
  function renderResult(result) {
    const remaining = mistakeIds().length;
    setBadges(remaining);

    const ring = els.resultRing;
    if (ring) {
      ring.dataset.level = result.percent >= 80 ? 'high' : result.percent >= 50 ? 'mid' : 'low';
      ring.style.setProperty('--value', '0%');
      requestAnimationFrame(() => animateRing(ring, result.percent));
    }

    const percentNode = $('#result-percent');
    if (percentNode) percentNode.textContent = result.percent + '%';

    const eyebrow = $('#result-eyebrow');
    const title = $('#result-title');
    const subtitle = $('#result-subtitle');
    const ringLabel = $('#result-ring-label');
    const answeredNote = result.answered < result.total
      ? ` Отвечено ${result.answered} из ${result.total}.`
      : '';

    if (result.mode === 'review') {
      if (eyebrow) eyebrow.textContent = 'Проработка завершена';
      if (ringLabel) ringLabel.textContent = 'проработано';
      if (remaining === 0) {
        if (title) title.textContent = 'Все ошибки отработаны!';
        if (subtitle) subtitle.textContent = `Вы отработали ${result.resolved} из ${result.total} ${plural(result.total, 'вопроса', 'вопросов', 'вопросов')}. Список проработки пуст — можно пройти полный тест заново.`;
      } else {
        if (title) title.textContent = 'Есть над чем поработать';
        if (subtitle) {
          subtitle.textContent = `Отработано ${result.resolved} из ${result.total}. В проработке осталось ${remaining} ${plural(remaining, 'вопрос', 'вопроса', 'вопросов')}.${answeredNote}`;
        }
      }
    } else {
      if (eyebrow) eyebrow.textContent = MODE_RESULT_LABELS[result.mode] || 'Тест завершён';
      if (ringLabel) ringLabel.textContent = result.mode === 'quick' ? 'экспресс' : 'результат';
      if (result.percent >= 90) {
        if (title) title.textContent = 'Превосходно!';
        if (subtitle) subtitle.textContent = `Материал усвоен отлично: ${result.correct} из ${result.total}.${answeredNote}`;
      } else if (result.percent >= 75) {
        if (title) title.textContent = 'Хороший результат';
        if (subtitle) subtitle.textContent = `Большинство вопросов закрыто. Разберите оставшиеся ошибки, чтобы закрепить материал.${answeredNote}`;
      } else if (result.percent >= 50) {
        if (title) title.textContent = 'Есть над чем поработать';
        if (subtitle) subtitle.textContent = `Верных ответов: ${result.correct} из ${result.total}. Ошибки уже собраны в проработке.${answeredNote}`;
      } else {
        if (title) title.textContent = 'Стоит повторить материал';
        if (subtitle) subtitle.textContent = `Верных ответов: ${result.correct} из ${result.total}. Начните с проработки ошибок — там собраны все слабые места.${answeredNote}`;
      }
    }

    const correctNode = $('#result-correct');
    const wrongNode = $('#result-wrong');
    const totalNode = $('#result-total');
    if (correctNode) correctNode.textContent = String(result.correct);
    if (wrongNode) wrongNode.textContent = String(result.wrong);
    if (totalNode) totalNode.textContent = String(result.total);

    const labels = result.mode === 'review'
      ? ['отработано', 'с ошибкой', 'всего']
      : ['верно', 'с ошибкой', 'из всего'];
    $$('.result-stats > div > span').forEach((span, index) => {
      if (labels[index]) span.textContent = labels[index];
    });

    if (els.resultReviewBtn) {
      els.resultReviewBtn.hidden = remaining === 0;
      if (els.resultReviewLabel) {
        els.resultReviewLabel.textContent = result.mode === 'review'
          ? 'Продолжить проработку'
          : 'Проработать ошибки';
      }
      if (els.resultReviewCount) {
        els.resultReviewCount.textContent = String(remaining);
        els.resultReviewCount.dataset.count = String(remaining);
      }
    }

    const retry = $('#result-retry-btn');
    if (retry) {
      if (result.mode === 'review') {
        retry.textContent = 'Пройти полный тест';
      } else if (result.mode === 'quick') {
        retry.textContent = 'Ещё 10 вопросов';
      } else if (result.mode === 'shuffle') {
        retry.textContent = 'Перемешать снова';
      } else {
        retry.textContent = 'Пройти снова';
      }
    }

    renderResultDetails(result);
  }

  function renderResultDetails(result) {
    const details = $('#result-details');
    const list = $('#result-mistakes-list');
    const count = $('#result-details-count');
    const title = $('#result-details-title');
    if (!details || !list) return;

    if (!result.wrongAnswers.length) {
      details.hidden = true;
      list.innerHTML = '';
      return;
    }

    details.hidden = false;
    if (title) {
      title.textContent = result.mode === 'review'
        ? 'Не отработано в этой попытке'
        : 'Вопросы с ошибками';
    }
    if (count) count.textContent = String(result.wrongAnswers.length);

    list.innerHTML = result.wrongAnswers.map((answer) => {
      const question = BY_ID.get(answer.id);
      if (!question) return '';
      return `<article class="mistake-item">
        <span class="mistake-number">№ ${question.id}</span>
        <div class="mistake-main">
          <h4 class="mistake-question">${escapeHtml(question.q)}</h4>
          <div class="mistake-answers">
            <div class="answer-row">
              <span class="answer-label">Ваш ответ</span>
              <span class="answer-value is-wrong">${formatAnswers(question, answer.selected)}</span>
            </div>
            <div class="answer-row">
              <span class="answer-label">Правильно</span>
              <span class="answer-value is-right">${formatAnswers(question, question.correct)}</span>
            </div>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function formatAnswers(question, values) {
    if (!values || !values.length) return '—';
    return values
      .filter((value) => value >= 1 && value <= question.options.length)
      .map((value) => `<b>${LETTERS[value - 1]}.</b> ${escapeHtml(question.options[value - 1])}`)
      .join('<br>');
  }
function animateRing(element, target) {
    if (reducedMotion()) {
      element.style.setProperty('--value', target + '%');
      return;
    }
    const duration = 900;
    let start = null;

    function step(timestamp) {
      if (start === null) start = timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.style.setProperty('--value', (target * eased).toFixed(2) + '%');
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function celebrate() {
    if (reducedMotion()) return;
    const existing = $('.confetti-layer');
    if (existing) existing.remove();

    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    const colors = ['#3ddcae', '#ffdf57', '#67c8ff', '#b59cff', '#5ce6a1'];

    for (let index = 0; index < 46; index += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + '%';
      piece.style.background = colors[index % colors.length];
      piece.style.width = (5 + Math.random() * 6).toFixed(1) + 'px';
      piece.style.height = (8 + Math.random() * 8).toFixed(1) + 'px';
      piece.style.animationDuration = (2.2 + Math.random() * 1.9).toFixed(2) + 's';
      piece.style.animationDelay = (Math.random() * 0.55).toFixed(2) + 's';
      piece.style.setProperty('--drift', (Math.random() * 240 - 120).toFixed(0) + 'px');
      layer.appendChild(piece);
    }

    document.body.appendChild(layer);
    window.setTimeout(() => layer.remove(), 5200);
  }

  /* ---------- Проработка ---------- */
  function renderMistakes() {
    const ids = mistakeIds();
    setBadges(ids.length);
    updateHeader();
    if (!els.mistakesContent) return;

    if (!ids.length) {
      els.mistakesContent.innerHTML = `<div class="empty-state card">
        <span class="empty-icon">✓</span>
        <h2>Ошибок нет</h2>
        <p>Отлично! Сейчас список проработки пуст. Пройдите полный тест — если ошибки появятся, они автоматически попадут сюда.</p>
        <button class="btn btn-primary" type="button" data-action="start-test">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z"/></svg>
          Пройти тест
        </button>
      </div>`;
      return;
    }

    const cards = ids.map((id) => mistakeCardHTML(id)).join('');
    els.mistakesContent.innerHTML = `<div class="mistakes-summary card">
      <div class="summary-info">
        <span class="summary-count">${ids.length}</span>
        <div>
          <strong>${ids.length} ${plural(ids.length, 'вопрос', 'вопроса', 'вопросов')} в проработке</strong>
          <span>Отвечайте верно — вопросы будут исчезать из списка</span>
        </div>
      </div>
      <div class="summary-actions">
        <button class="btn btn-primary" type="button" data-action="start-review">Начать проработку <span aria-hidden="true">→</span></button>
        <button class="btn btn-danger-ghost" type="button" data-action="clear-mistakes">Очистить список</button>
      </div>
    </div>
    <div class="mistakes-list">${cards}</div>`;
  }

  function mistakeCardHTML(id) {
    const question = BY_ID.get(id);
    const mistake = state.mistakes[id];
    if (!question || !mistake) return '';

    return `<article class="mistake-card card">
      <span class="mistake-number">№ ${question.id}</span>
      <div class="mistake-main">
        <h3 class="mistake-question">${escapeHtml(question.q)}</h3>
        <div class="mistake-answers">
          <div class="answer-row">
            <span class="answer-label">Ваш ответ</span>
            <span class="answer-value is-wrong">${formatAnswers(question, mistake.selected)}</span>
          </div>
          <div class="answer-row">
            <span class="answer-label">Правильно</span>
            <span class="answer-value is-right">${formatAnswers(question, question.correct)}</span>
          </div>
        </div>
        <div class="mistake-meta">
          <span class="meta-badge">Попыток: ${mistake.attempts}</span>
          <span class="meta-badge">PDF · с. ${question.page}</span>
        </div>
      </div>
      <div class="mistake-card-actions">
        <button class="btn btn-soft" type="button" data-action="review-one" data-id="${question.id}">Отработать</button>
      </div>
    </article>`;
  }
async function clearMistakes() {
    const ids = mistakeIds();
    if (!ids.length) return;

    const confirmed = await askConfirm({
      title: 'Очистить список?',
      text: `Все ${ids.length} ${plural(ids.length, 'вопрос', 'вопроса', 'вопросов')} будут удалены из проработки. Это действие нельзя отменить.`,
      confirmText: 'Очистить',
      danger: true,
      icon: '⌫',
    });
    if (!confirmed) return;

    state.mistakes = {};
    saveState();
    renderMistakes();
    renderHome();
    setBadges(0);
    showToast('Список ошибок очищен', 'success');
  }

  /* ---------- Справочник «Вопрос — ответ» ---------- */
  function qaItemHTML(question) {
    const answers = question.correct
      .filter((value) => value >= 1 && value <= question.options.length)
      .map((value) => `<li><span class="qa-answer-letter">${LETTERS[value - 1]}</span><span>${escapeHtml(question.options[value - 1])}</span></li>`)
      .join('');

    return `<details class="qa-item">
      <summary class="qa-summary">
        <span class="qa-number">№ ${question.id}</span>
        <span class="qa-question">${escapeHtml(question.q)}</span>
        <span class="qa-page">с. ${question.page}</span>
        <span class="qa-chevron" aria-hidden="true"></span>
      </summary>
      <div class="qa-answer">
        <span class="qa-answer-label">Правильный ответ</span>
        <ul class="qa-answer-list">${answers}</ul>
      </div>
    </details>`;
  }

  function renderQa() {
    const list = $('#qa-list');
    if (!list) return;

    if (!QUESTIONS.length) {
      list.innerHTML = `<div class="empty-state card">
        <span class="empty-icon">!</span>
        <h2>Вопросы не загрузились</h2>
        <p>Проверьте, что файл <code>assets/js/questions.js</code> подключён и не повреждён.</p>
      </div>`;
      return;
    }

    list.innerHTML = QUESTIONS.map(qaItemHTML).join('') + `<div class="qa-empty card" id="qa-empty" hidden>
      <span class="qa-empty-icon" aria-hidden="true">⌕</span>
      <h2>Ничего не найдено</h2>
      <p>Попробуйте другой запрос — поиск работает и по тексту вопроса, и по правильному ответу.</p>
    </div>`;

    applyQaFilter();
  }

  function applyQaFilter() {
    const list = $('#qa-list');
    const input = $('#qa-search');
    const progress = $('#qa-progress');
    const empty = $('#qa-empty');
    if (!list || !input) return;

    const query = input.value.trim().toLowerCase();
    let visible = 0;

    $$('.qa-item', list).forEach((item) => {
      const matches = !query || item.textContent.toLowerCase().includes(query);
      item.hidden = !matches;
      if (matches) visible += 1;
    });

    if (empty) empty.hidden = visible !== 0;
    if (progress) {
      progress.textContent = query
        ? `Найдено ${visible} из ${QUESTIONS.length}`
        : `${QUESTIONS.length} ${plural(QUESTIONS.length, 'вопрос', 'вопроса', 'вопросов')}`;
    }
  }

  function setQaOpen(open) {
    const list = $('#qa-list');
    if (!list) return;
    $$('.qa-item', list).forEach((item) => {
      item.open = open;
    });
  }

  function retryLastMode() {
    if (lastResultMode === 'shuffle') {
      startShuffle();
    } else if (lastResultMode === 'quick') {
      startQuick();
    } else {
      startTest();
    }
  }

  async function exitQuiz() {
    if (els.body.dataset.view !== 'quiz' || !session) {
      goHome();
      return;
    }

    const answered = session.answers.length;
    const confirmed = await askConfirm({
      title: 'Выйти из теста?',
      text: answered
        ? 'Прогресс текущей попытки не сохранится. Уже допущенные ошибки останутся в проработке.'
        : 'Вы ещё не ответили ни на один вопрос.',
      confirmText: 'Выйти',
      danger: true,
      icon: '!',
    });
    if (!confirmed) return;

    session = null;
    goHome();
  }

  /* ---------- Действия ---------- */
  async function handleAction(action, element) {
    switch (action) {
      case 'go-home':
        if (els.body.dataset.view === 'quiz' && session) {
          await exitQuiz();
        } else {
          goHome();
        }
        break;
      case 'start-test':
        startTest();
        break;
      case 'start-shuffle':
        startShuffle();
        break;
      case 'start-quick':
        startQuick();
        break;
      case 'open-mistakes':
        showView('mistakes');
        break;
      case 'open-qa':
        showView('qa');
        break;
      case 'qa-expand':
        setQaOpen(true);
        break;
      case 'qa-collapse':
        setQaOpen(false);
        break;
      case 'start-review':
        startReview();
        break;
      case 'retry':
        retryLastMode();
        break;
      case 'exit-quiz':
        await exitQuiz();
        break;
      case 'finish-quiz':
        await requestFinish();
        break;
      case 'submit-answer':
        submitAnswer();
        break;
      case 'next-question':
        nextQuestion();
        break;
      case 'review-one':
        startReview([Number(element.dataset.id)]);
        break;
      case 'clear-mistakes':
        await clearMistakes();
        break;
      default:
        break;
    }
  }
/* ---------- События и запуск ---------- */
  function bindEvents() {
    if (els.themeToggle) {
      els.themeToggle.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        announce(next === 'light' ? 'Включена светлая тема' : 'Включена тёмная тема');
      });
    }

    const qaSearch = $('#qa-search');
    if (qaSearch) {
      qaSearch.addEventListener('input', applyQaFilter);
      qaSearch.addEventListener('search', applyQaFilter);
    }

    if (els.options) {
      els.options.addEventListener('click', (event) => {
        const button = event.target.closest('.option');
        if (!button || !session || session.answered) return;
        toggleOption(Number(button.dataset.option));
      });
    }

    document.addEventListener('click', (event) => {
      const modalButton = event.target.closest('[data-modal]');
      if (modalButton) {
        event.preventDefault();
        closeModal(modalButton.dataset.modal === 'confirm');
        return;
      }

      const actionElement = event.target.closest('[data-action]');
      if (!actionElement || actionElement.disabled) return;
      if (actionElement.tagName === 'A') event.preventDefault();

      handleAction(actionElement.dataset.action, actionElement).catch((error) => {
        console.error(error);
        showToast('Что-то пошло не так. Попробуйте ещё раз.', 'error');
      });
    });

    document.addEventListener('keydown', (event) => {
      if (!els.modal.hidden) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeModal(false);
        }
        return;
      }

      if (els.body.dataset.view !== 'quiz' || !session) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        exitQuiz();
        return;
      }

      if (event.key === 'Enter') {
        if (event.target.closest && event.target.closest('.option')) return;
        event.preventDefault();
        if (session.answered) {
          nextQuestion();
        } else {
          submitAnswer();
        }
        return;
      }

      const optionIndex = ['1', '2', '3', '4'].indexOf(event.key);
      if (optionIndex === -1 || session.answered) return;
      const question = currentQuestion();
      if (!question || optionIndex + 1 > question.options.length) return;
      event.preventDefault();
      toggleOption(optionIndex + 1);
    });
  }

  function init() {
    initTheme();
    bindEvents();

    if (!QUESTIONS.length) {
      showToast('Файл с вопросами не загрузился. Обновите страницу.', 'error');
    }

    renderHome();
    showView('home');

    if (window.location.hash === '#mistakes') {
      showView('mistakes');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();