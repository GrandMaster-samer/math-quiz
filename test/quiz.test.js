// Re-solves every generated question without using the generator's own answer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GROUPS, LEVELS, buildQuiz, showAnswer, topicsFor } from '../js/quiz.js';
import { TOPICS } from '../js/topics.js';
import { checkTyped, isLowest, parseAnswer, same } from '../js/number.js';
import { LANGS, TEXT } from '../js/i18n.js';

const GRADES = GROUPS.flatMap((g) => g.grades);
const SEEDS = 60;

// Works out math text such as "3x² − 2 × (−4) + {1/2}" for a value of x.
function evaluate(text, x) {
  const js = text
    .replace(/\{([^{}/]+)\/([^{}/]+)\}/g, '(($1)/($2))')
    .replace(/([\d.]+)%/g, '($1/100)')
    .replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
    .replace(/√(\d+)/g, 'Math.sqrt($1)').replace(/∛(\d+)/g, 'Math.cbrt($1)')
    .replace(/(\d)x/g, '$1*x').replace(/\)\(/g, ')*(').replace(/x/g, '(x)')
    .replace(/(\d+|\([^()]*\))²/g, '($1**2)').replace(/(\d+)³/g, '($1**3)');
  return new Function('x', `return ${js}`)(x);
}
const close = (a, b) => Math.abs(a - b) < 1e-9;

// Every quiz the app can build, for many seeds.
function* quizzes() {
  for (const grade of GRADES) for (const topic of topicsFor(grade)) for (const level of LEVELS) {
    for (let seed = 1; seed <= SEEDS; seed++) {
      yield { grade, topic, level, seed, questions: buildQuiz({ grade, topic, level, count: 20, seed }) };
    }
  }
}
function forEachQuestion(fn) {
  for (const { grade, topic, level, seed, questions } of quizzes()) {
    for (const q of questions) {
      const where = `${topic} G${grade} ${level} seed ${seed}: ${JSON.stringify(q.task || '')} ${q.text || ''}`;
      fn(q, where, grade);
    }
  }
}

function solve(q) {
  const [key, p] = q.task || [];
  if (key === 'taskPct') return evaluate(p.p) * p.b;
  if (key === 'taskPctReverse') return p.k / evaluate(p.p);
  if (key === 'taskHyp') return Math.hypot(p.a, p.b);
  if (key === 'taskHypRound') return Number(Math.hypot(p.a, p.b).toFixed(1));
  if (key === 'taskLeg') return Math.sqrt(p.c ** 2 - p.a ** 2);
  if (key === 'taskCompare') return Math.max(...q.text.split(' ? ').map((t) => evaluate(t)));
  if (key === 'taskSimplify' || !q.prompt) return evaluate(q.text);
  // Equations: read a, b, c of ax² + bx + c = 0 from three values of (left - right).
  const [left, right] = q.text.split(' = ');
  const g = (x) => evaluate(left, x) - evaluate(right, x);
  const c = g(0), a = (g(1) + g(-1)) / 2 - c, b = (g(1) - g(-1)) / 2;
  if (Math.abs(a) < 1e-9) return -c / b;
  return Math.max(...[1, -1].map((s) => (-b + s * Math.sqrt(b * b - 4 * a * c)) / (2 * a)));
}

test('every answer is correct', () => {
  forEachQuestion((q, where) => {
    assert.ok(close(solve(q), q.answer.n / q.answer.d), `${where} -> ${showAnswer(q.answer, q)}, expected ${solve(q)}`);
  });
});

test('no impossible answers', () => {
  forEachQuestion((q, where, grade) => {
    const { n, d } = q.answer;
    assert.ok(Number.isSafeInteger(n) && Number.isSafeInteger(d) && d > 0, where);
    if (!q.negative) assert.ok(n > 0, where);
    if (grade < 6) assert.ok(!q.negative && !/\(−|^−/.test(q.text || ''), `negative number too early: ${where}`);
    if (grade < 4) assert.equal(d, 1, `fraction too early: ${where}`);
    if (q.lowest) assert.ok(isLowest(q.answer), where);
  });
});

test('no repeated question within one quiz', () => {
  for (const { grade, topic, level, questions } of quizzes()) {
    const keys = new Set(questions.map((q) => JSON.stringify([q.task, q.text])));
    assert.equal(keys.size, 20, `${topic} G${grade} ${level}`);
  }
});

test('typing the shown answer is accepted in every language', () => {
  forEachQuestion((q, where) => {
    const typed = showAnswer(q.answer, q).replace(/[{}]/g, '');
    for (const lang of Object.keys(LANGS)) {
      const local = lang === 'fr' ? typed.replace('.', ',') : typed;
      assert.equal(checkTyped(parseAnswer(local, lang), q), 'ok', `${where} typed ${local}`);
    }
  });
});

test('multiple choice has one right option and different wrong ones', () => {
  forEachQuestion((q, where) => {
    assert.equal(q.options.length, q.fewer ? 2 : 4, where);
    assert.equal(q.options.filter((o) => same(o, q.answer)).length, 1, where);
    q.options.forEach((o, i) => {
      assert.ok(Number.isInteger(o.n) && Number.isInteger(o.d) && o.d > 0, where);
      if (!q.negative) assert.ok(o.n > 0, where);
      assert.ok(q.options.every((other, j) => i === j || !same(o, other)), where);
    });
  });
});

test('every line of every solution is true', () => {
  forEachQuestion((q, where) => {
    const x = q.answer.n / q.answer.d;
    const steps = q.steps.filter(([key]) => !['formula', 'timesWhat'].includes(key));
    assert.ok(steps.length > 0, where);
    for (const [key, params = {}] of steps) {
      for (const line of [params.m, params.calc].filter(Boolean)) {
        if (line.includes(' > ')) {
          const [hi, lo] = line.split(' > ').map((s) => evaluate(s));
          assert.ok(hi > lo, `${where} step ${line}`);
          continue;
        }
        // "c² = 9 + 16 = 25": drop the unknown on the left, then compare the rest.
        let sides = line.split(/ = | ≈ /);
        if (/^[bcΔ]²?$/.test(sides[0])) sides = sides.slice(1);
        if (q.topic === 'qua' && sides[0] === 'x' && key === 'm') sides = sides.slice(1);
        const values = sides.map((s) => evaluate(s, x));
        assert.ok(values.every((v) => close(v, values[0])), `${where} step ${line} gives ${values}`);
      }
    }
    // The solution must arrive at the answer.
    const shown = showAnswer(q.answer, q);
    assert.ok(q.steps.some(([, p]) => p && Object.values(p).some((v) => String(v).includes(shown))), `${where}: answer never shown`);
  });
});

test('the same seed gives the same quiz, another seed does not', () => {
  const settings = { grade: 7, topic: 'mix', level: 'medium', count: 20 };
  assert.deepEqual(buildQuiz({ ...settings, seed: 42 }), buildQuiz({ ...settings, seed: 42 }));
  assert.notDeepEqual(buildQuiz({ ...settings, seed: 42 }), buildQuiz({ ...settings, seed: 43 }));
  // A fixed sample: if this changes, quizzes from old seeds change too.
  assert.deepEqual(
    buildQuiz({ grade: 4, topic: 'add', level: 'medium', count: 5, seed: 7 }).map((q) => q.text)[2], '581 + 366');
});

test('parsing typed answers', () => {
  const cases = [
    ['12', 'en', 12, 1], [' -3 ', 'en', -3, 1], ['− 3', 'en', -3, 1], ['3/4', 'en', 3, 4], ['-3 / 4', 'en', -3, 4],
    ['1 1/2', 'en', 3, 2], ['-1 1/2', 'en', -3, 2], ['7.25', 'en', 725, 100], ['7,2', 'fr', 72, 10], ['7,2', 'en', 72, 10],
    ['1,234', 'en', 1234, 1], ['1,234', 'fr', 1234, 1000], ['1 234', 'fr', 1234, 1], ['0,125', 'en', 125, 1000],
    ['١٢', 'ar', 12, 1], ['٣/٤', 'ar', 3, 4], ['٧٫٢', 'ar', 72, 10], ['۱۲', 'ar', 12, 1]
  ];
  for (const [raw, lang, n, d] of cases) assert.deepEqual(parseAnswer(raw, lang), { n, d }, raw);
  for (const raw of ['', 'abc', '1/0', '1/', '1.2.3', '--3', '1e5', '1/2/3', '9999999999999', '<b>1</b>']) {
    assert.equal(parseAnswer(raw), null, raw);
  }
});

test('equal fractions are accepted; simplify and rounding ask for another try', () => {
  const half = { answer: { n: 1, d: 2 } };
  assert.equal(checkTyped(parseAnswer('2/4'), half), 'ok');
  assert.equal(checkTyped(parseAnswer('0.5'), half), 'ok');
  assert.equal(checkTyped(parseAnswer('2/3'), half), 'wrong');
  assert.equal(checkTyped(parseAnswer('2/4'), { ...half, lowest: true }), 'simplifyMore');
  assert.equal(checkTyped(parseAnswer('1/2'), { ...half, lowest: true }), 'ok');
  const rounded = { answer: { n: 86, d: 10 }, decimals: 1 };
  assert.equal(checkTyped(parseAnswer('8.6'), rounded), 'ok');
  assert.equal(checkTyped(parseAnswer('8.602'), rounded), 'roundMore');
  assert.equal(checkTyped(parseAnswer('8.5'), rounded), 'wrong');
});

test('all languages have the same texts with the same {names}', () => {
  const names = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]))].sort();
  for (const lang of Object.keys(LANGS)) {
    assert.deepEqual(Object.keys(TEXT[lang]).sort(), Object.keys(TEXT.en).sort(), lang);
    for (const key of Object.keys(TEXT.en)) assert.deepEqual(names(TEXT[lang][key]), names(TEXT.en[key]), `${lang}.${key}`);
  }
  for (const [key, s] of Object.entries(TEXT.ar)) {
    assert.doesNotMatch(s.replace(/\{\w+\}/g, ''), /[A-Za-z0-9]/, `ar.${key} must pass math as {name}`);
  }
});

test('every text a question uses exists, with all its values', () => {
  for (const id of [...Object.keys(TOPICS), 'mix']) assert.ok(TEXT.en[id], id);
  forEachQuestion((q, where) => {
    for (const [key, params = {}] of [q.hint, ...q.steps, ...(q.task ? [q.task] : [])]) {
      assert.ok(TEXT.en[key], `${where}: no text for ${key}`);
      for (const [, name] of TEXT.en[key].matchAll(/\{(\w+)\}/g)) assert.ok(params[name] !== undefined, `${where}: ${key} needs {${name}}`);
    }
  });
});
