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

    if (mode === 'test') {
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

    if (mode === 'test' && percent >= 80) celebrate();
    if (mode === 'review' && mistakeIds().length === 0) celebrate();
  }