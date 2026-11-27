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