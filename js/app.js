import { LANGS, TEXT } from './i18n.js';
import { checkTyped, parseAnswer, same } from './number.js';
import { COUNTS, GROUPS, LEVELS, buildQuiz, showAnswer, topicsFor } from './quiz.js';
import { el, math, say, triangle } from './render.js';

const $ = (id) => document.getElementById(id);
const SCREENS = ['setup', 'quiz', 'results'];
const STORE = 'math-quiz.settings'; // other apps share this origin, so the name has a prefix

// ---------- settings ----------
const settings = loadSettings();
let state = null;

function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(STORE)) || {}; } catch { /* blocked or damaged: use defaults */ }
  const oneOf = (value, list, fallback) => (list.includes(value) ? value : fallback);
  const langs = Object.keys(LANGS);
  const grade = oneOf(saved.grade, GROUPS.flatMap((g) => g.grades), 1);
  return {
    lang: oneOf(saved.lang, langs, oneOf(navigator.language.slice(0, 2), langs, 'en')),
    grade,
    topic: oneOf(saved.topic, topicsFor(grade), topicsFor(grade)[0]),
    level: oneOf(saved.level, LEVELS, 'easy'),
    count: oneOf(saved.count, COUNTS, 10),
    mode: oneOf(saved.mode, ['typed', 'choice'], 'typed')
  };
}

function saveSettings() {
  try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* private mode: nothing to do */ }
}

const text = (key) => TEXT[settings.lang][key];
const phrase = (key, params) => say(settings.lang, key, params);

// ---------- setup screen ----------
function show(id) {
  SCREENS.forEach((s) => { $(s).hidden = s !== id; });
  window.scrollTo(0, 0);
}

function option(value, label, selected) {
  const node = el('option', '', label);
  node.value = value;
  node.selected = selected;
  return node;
}

function pills(name, values, label) {
  $(`${name}-pills`).replaceChildren(...values.map((value) => {
    const input = el('input');
    Object.assign(input, { type: 'radio', name, value, checked: settings[name] === value });
    input.addEventListener('change', () => {
      settings[name] = value;
      saveSettings();
      if (name === 'lang') renderSetup();
      if (name === 'lang') document.querySelector('input[name="lang"]:checked').focus();
    });
    const span = el('span', '', label(value));
    if (name === 'lang') span.lang = value;
    return el('label', 'pill', input, span);
  }));
}

function renderTopics() {
  const topics = topicsFor(settings.grade);
  if (!topics.includes(settings.topic)) settings.topic = topics[0];
  $('topic').replaceChildren(...topics.map((id) => option(id, text(id), id === settings.topic)));
}

function renderSetup() {
  document.documentElement.lang = settings.lang;
  document.documentElement.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = text('appName');
  document.querySelectorAll('[data-t]').forEach((node) => { node.textContent = text(node.dataset.t); });
  $('grade').replaceChildren(...GROUPS.map((group) => {
    const node = el('optgroup', '', ...group.grades.map((g) => option(g, text(`grade${g}`), g === settings.grade)));
    node.label = text(group.name);
    return node;
  }));
  renderTopics();
  pills('lang', Object.keys(LANGS), (v) => LANGS[v]);
  pills('level', LEVELS, text);
  pills('mode', ['typed', 'choice'], text);
  pills('count', COUNTS, String);
}

// ---------- quiz screen ----------
function startQuiz() {
  const { grade, topic, level, count } = settings;
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  state = { questions: buildQuiz({ grade, topic, level, count, seed }), index: 0, checked: false, log: [], startedAt: Date.now() };
  show('quiz');
  renderQuestion();
}

// The question itself; also used in the review list.
function questionNodes(q) {
  const nodes = [];
  if (q.task) nodes.push(el('div', q.big ? 'expression' : 'task', phrase(...q.task)));
  if (q.text) nodes.push(el('div', 'expression', math(q.text, settings.lang)));
  return nodes;
}

const solutionList = (q) => el('ol', 'steps', ...q.steps.map((step) => el('li', '', phrase(...step))));

function feedback(kind, ...nodes) {
  $('feedback').className = `feedback ${kind}`;
  $('feedback').replaceChildren(...nodes);
}

function renderQuestion() {
  const q = state.questions[state.index], total = state.questions.length, typed = settings.mode === 'typed';
  state.checked = false;
  $('progress-label').replaceChildren(phrase('progress', { i: state.index + 1, n: total }));
  $('topic-label').textContent = text(q.topic);
  $('fill').style.width = `${(state.index / total) * 100}%`;
  $('question').replaceChildren(...questionNodes(q), ...(q.figure ? [triangle(q.figure)] : []));
  feedback('');
  $('hint').replaceChildren();
  $('hint-btn').hidden = false;
  $('solution').hidden = true;

  $('answer-row').hidden = !typed;
  $('answer').disabled = !typed; // a disabled field is skipped by the keyboard and the form
  $('options').hidden = typed;
  $('submit-btn').hidden = !typed;
  $('submit-btn').textContent = text('checkAnswer');
  if (typed) {
    $('options').replaceChildren();
    $('answer-label').replaceChildren(q.prompt ? math(q.prompt, settings.lang) : text('answer'));
    $('answer').value = '';
    $('answer').focus();
  } else {
    $('options').replaceChildren(...q.options.map((value) => {
      const button = el('button', 'option', math(showAnswer(value, q), settings.lang));
      button.type = 'button';
      button.addEventListener('click', () => finishQuestion(value, same(value, q.answer)));
      return button;
    }));
    $('options').firstChild.focus({ preventScroll: true });
  }
}

function checkAnswer() {
  const q = state.questions[state.index], raw = $('answer').value;
  const value = parseAnswer(raw, settings.lang);
  const verdict = value && checkTyped(value, q);
  if (verdict === 'ok' || verdict === 'wrong') {
    finishQuestion(value, verdict === 'ok', raw.trim());
    return;
  }
  // Not counted as a mistake: the student can correct the form of the answer.
  if (value) feedback('retry', phrase(verdict));
  else if (raw.trim()) feedback('retry', phrase('badFormat', { a: '12', b: '−3', c: '3/4' }));
  else feedback('retry', phrase('typeFirst'));
  $('answer').focus();
}

// given: the student's own writing (typed), or the option picked.
function finishQuestion(value, correct, typedText) {
  const q = state.questions[state.index], answer = showAnswer(q.answer, q);
  state.checked = true;
  state.log.push({ q, correct, given: typedText ?? showAnswer(value, q) });
  if (correct) feedback('good', phrase('correct'));
  else feedback('bad', phrase('notQuite', { a: answer }));

  $('answer').disabled = true;
  [...$('options').children].forEach((button, i) => {
    button.disabled = true;
    if (same(q.options[i], q.answer)) button.classList.add('right');
    else if (q.options[i] === value) button.classList.add('wrong');
  });
  $('hint').replaceChildren();
  $('hint-btn').hidden = true;
  $('solution-steps').replaceChildren(solutionList(q));
  $('solution').hidden = false;
  const last = state.index === state.questions.length - 1;
  $('submit-btn').hidden = false;
  $('submit-btn').textContent = text(last ? 'seeResults' : 'next');
  $('submit-btn').focus();
}

// ---------- results screen ----------
function finishQuiz() {
  const total = state.log.length, missed = state.log.filter((entry) => !entry.correct), right = total - missed.length;
  const seconds = Math.round((Date.now() - state.startedAt) / 1000);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  $('score').replaceChildren(math(`${right} / ${total}`));
  $('summary').replaceChildren(
    phrase('summary', { p: `${Math.round((right / total) * 100)}%`, t: time }),
    ` ${text(`grade${settings.grade}`)} · ${text(settings.topic)} · ${text(settings.level)}`);
  $('review').replaceChildren(...(missed.length
    ? missed.map(({ q, given }) => el('li', '', ...questionNodes(q),
      el('p', '', phrase('youAnswered', { a: given, b: showAnswer(q.answer, q) })),
      el('details', '', el('summary', '', text('solution')), solutionList(q))))
    : [el('li', 'none', text('noMistakes'))]));
  show('results');
  $('results-title').focus();
}

// ---------- events ----------
$('grade').addEventListener('change', (e) => {
  settings.grade = Number(e.target.value);
  renderTopics();
  saveSettings();
});
$('topic').addEventListener('change', (e) => { settings.topic = e.target.value; saveSettings(); });
$('setup-form').addEventListener('submit', (e) => { e.preventDefault(); startQuiz(); });
$('answer-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!state.checked) checkAnswer();
  else if (state.index === state.questions.length - 1) finishQuiz();
  else { state.index += 1; renderQuestion(); }
});
$('hint-btn').addEventListener('click', () => {
  $('hint').replaceChildren(phrase(...state.questions[state.index].hint));
  $('hint-btn').hidden = true;
  if (settings.mode === 'typed') $('answer').focus(); else $('options').firstChild.focus();
});
$('quit-btn').addEventListener('click', () => show('setup'));
$('again-btn').addEventListener('click', startQuiz);
$('change-btn').addEventListener('click', () => show('setup'));

renderSetup();
$('boot').remove();
show('setup');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* the app still works online */ });
