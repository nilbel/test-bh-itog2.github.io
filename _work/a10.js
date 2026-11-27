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
      case 'open-mistakes':
        showView('mistakes');
        break;
      case 'start-review':
        startReview();
        break;
      case 'retry':
        startTest();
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