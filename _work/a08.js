/* ---------- Результат ---------- */
  function renderResult(result) {
    const remaining = mistakeIds().length;
    setBadges(remaining);

    const ring = els.resultRing;
    if (ring) {
      ring.dataset.level = result.percent >= 80 ? 'high' : result.percent >= 50 ? 'mid' : 'low';
      ring.style.setProperty('--value', '0');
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
      if (eyebrow) eyebrow.textContent = 'Полный тест завершён';
      if (ringLabel) ringLabel.textContent = 'результат';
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
    if (retry) retry.textContent = result.mode === 'review' ? 'Пройти полный тест' : 'Пройти снова';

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