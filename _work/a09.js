function animateRing(element, target) {
    if (reducedMotion()) {
      element.style.setProperty('--value', String(target));
      return;
    }
    const duration = 900;
    let start = null;

    function step(timestamp) {
      if (start === null) start = timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      element.style.setProperty('--value', (target * eased).toFixed(2));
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