import { makeRng } from './rng.js';
import { frac, same, show } from './number.js';
import { TOPICS } from './topics.js';

export const LEVELS = ['easy', 'medium', 'hard'];
export const COUNTS = [5, 10, 15, 20];

// Topics of a grade, plus a mixed review when there is something to mix.
export function topicsFor(grade) {
  const ids = Object.keys(TOPICS).filter((id) => grade >= TOPICS[id].grades[0] && grade <= TOPICS[id].grades[1]);
  return ids.length > 1 ? [...ids, 'mix'] : ids;
}

// Grades without topics yet (11 and 12) are left out.
export const GROUPS = [['elementary', 1, 6], ['intermediate', 7, 9], ['secondary', 10, 12]]
  .map(([name, from, to]) => ({
    name,
    grades: Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((g) => topicsFor(g).length)
  }));

// Up to 4 choices: the answer, then common mistakes, then near misses.
function makeOptions(q, r) {
  const { answer } = q, options = [answer];
  const add = (v) => {
    const fits = Number.isInteger(v.n) && (q.negative || v.n > 0) && (answer.d > 1 || v.d === 1);
    if (options.length < 4 && fits && !options.some((o) => same(o, v))) options.push(v);
  };
  r.shuffle(q.wrong).forEach(add);
  for (let k = 1; !q.fewer && options.length < 4; k++) {
    for (const n of [answer.n + k, answer.n - k]) add(q.decimals ? { n, d: answer.d } : frac(n, answer.d));
  }
  return r.shuffle(options);
}

// The same settings and seed always give the same questions and the same choices.
export function buildQuiz({ grade, topic, level, count, seed }) {
  const r = makeRng(seed);
  const pool = topic === 'mix' ? topicsFor(grade).filter((id) => id !== 'mix') : [topic];
  const seen = new Set(), questions = [];
  for (let tries = 0; questions.length < count; tries++) {
    if (tries > 5000) throw new Error(`Not enough different questions: ${topic}, grade ${grade}, ${level}`);
    const id = r.pick(pool);
    const q = TOPICS[id].make(r, grade - TOPICS[id].grades[0] + LEVELS.indexOf(level));
    const key = JSON.stringify([q.task, q.text]);
    if (seen.has(key)) continue;
    seen.add(key);
    questions.push({ ...q, topic: id, options: makeOptions(q, r) });
  }
  return questions;
}

export const showAnswer = (value, q) => show(value, q.decimals);
