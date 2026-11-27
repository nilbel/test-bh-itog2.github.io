/* global QUESTIONS */
(function () {
  'use strict';

  const QUESTIONS = Array.isArray(window.QUESTIONS) ? window.QUESTIONS : [];
  const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
  const LETTERS = ['А', 'Б', 'В', 'Г'];
  const STORAGE_KEY = 'bioquiz-nucleic-acids-v1';
  const THEME_KEY = STORAGE_KEY + ':theme';
  const MAX_HISTORY = 30;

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