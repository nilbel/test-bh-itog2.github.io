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