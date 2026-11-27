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

  function startTest() {
    if (!QUESTIONS.length) {
      showToast('Вопросы не загрузились. Проверьте файл questions.js', 'error');
      return;
    }
    session = createSession('test', QUESTIONS.map((question) => question.id));
    showView('quiz');
    renderQuestion();
    announce('Тест начат. Вопрос 127.');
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