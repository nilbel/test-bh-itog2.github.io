/* ---------- События и запуск ---------- */
  function bindEvents() {
    if (els.themeToggle) {
      els.themeToggle.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        announce(next === 'light' ? 'Включена светлая тема' : 'Включена тёмная тема');
      });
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