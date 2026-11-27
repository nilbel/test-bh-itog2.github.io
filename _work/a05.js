/* ---------- Вопрос ---------- */
  function renderQuestion() {
    const question = currentQuestion();
    if (!question || !session) return;

    const total = session.ids.length;
    const modePill = $('#quiz-mode-pill');
    if (modePill) {
      modePill.textContent = session.mode === 'review' ? 'Проработка ошибок' : 'Полный тест';
      modePill.classList.toggle('is-review', session.mode === 'review');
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
      hint.textContent = session.mode === 'review'
        ? `В проработке: ${mistakeIds().length}`
        : '';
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