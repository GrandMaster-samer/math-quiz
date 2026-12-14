// One generator per topic. Each builds its question backwards from a clean answer.
//
// make(r, stage) returns a question with no language in it:
//   text     math to show, and/or task: [textKey, params] for a question in words
//   answer   exact fraction {n, d}
//   wrong    results of common mistakes, used for multiple choice
//   hint     [textKey, params]
//   steps    list of [textKey, params]; the words live in i18n.js
// Optional: prompt, big, lowest (must be simplified), decimals (rounding), negative, fewer, figure.
//
// Difficulty is a ladder: stage = (grade - first grade) + level, so Grade 4 "easy"
// is the same as Grade 3 "medium". A topic for grades a..b needs (b - a) + 3 stages.
import { MINUS, frac, gcd, lcm, num, show } from './number.js';

const T = '×', D = '÷', SQ = '²', CU = '³', ROOT = '√', CROOT = '∛';

const whole = (n) => ({ n, d: 1 });
const par = (n) => (n < 0 ? `(${num(n)})` : String(n));
const f = (a, b) => `{${a}/${b}}`;
const fs = (x) => f(x.n, x.d);
const xterm = (c) => (c === 1 ? 'x' : c === -1 ? `${MINUS}x` : `${num(c)}x`);
const plus = (k) => (k > 0 ? ` + ${k}` : k < 0 ? ` ${MINUS} ${-k}` : '');
const plusX = (k) => (k === 1 ? ' + x' : k === -1 ? ` ${MINUS} x` : k ? `${plus(k)}x` : '');
const m = (...lines) => lines.map((line) => ['m', { m: line }]);

// 345 -> [300, 40, 5]
const places = (n) => [...String(n)].map((c, i, a) => c * 10 ** (a.length - 1 - i)).filter(Boolean);

// ---------- whole numbers ----------
function add(r, stage) {
  let a, b;
  if (stage === 0) { a = r.int(1, 9); b = r.int(1, 10 - a); }
  else if (stage === 1) { a = r.int(3, 15); b = r.int(2, 20 - a); }
  else if (stage === 2) { a = r.int(11, 88); b = r.int(2, 99 - a); }
  else {
    const [lo, hi] = [[15, 99], [100, 999], [1000, 9999]][stage - 3];
    a = r.int(lo, hi); b = r.int(lo, hi);
  }
  const sum = a + b, big = Math.max(a, b), small = Math.min(a, b);
  const carry = (a % 10) + (b % 10) >= 10;
  let steps;
  if (big < 10 && sum > 10) {
    const need = 10 - big;
    steps = [['makeTen', { small, need, rest: small - need }], ...m(`${big} + ${need} = 10`, `10 + ${small - need} = ${sum}`)];
  } else if (small < 10 && !carry) {
    steps = [['countOn', { big, small, m: `${big} + ${small} = ${sum}` }]];
  } else {
    const lines = [], sums = [];
    for (let p = 10 ** (String(big).length - 1); p >= 1; p /= 10) {
      const x = (Math.floor(a / p) % 10) * p, y = (Math.floor(b / p) % 10) * p;
      if (x && y) lines.push(`${x} + ${y} = ${x + y}`);
      if (x + y) sums.push(x + y);
    }
    if (sums.length > 1) lines.push(`${sums.join(' + ')} = ${sum}`);
    steps = [['byPlace'], ...m(...lines)];
  }
  return {
    text: `${a} + ${b}`, answer: whole(sum),
    wrong: [carry ? sum - 10 : sum + 1, sum > 100 ? sum - 100 : sum - 1, sum + 10].map(whole),
    hint: big < 10 ? ['hintCountOn', { big, small }] : ['hintPlaces'], steps
  };
}

function sub(r, stage) {
  const [lo, hi, bLo, bHi] = [
    [2, 10, 1, 9], [11, 20, 2, 19], [21, 99, 2, 98], [101, 199, 11, 99], [200, 999, 100, 998], [2000, 9999, 1000, 9998]
  ][stage];
  const a = r.int(lo, hi), b = r.int(bLo, Math.min(bHi, a - 1)), c = a - b;
  const ones = a % 10, borrow = b % 10 > ones;
  const parts = b < 10 ? (ones && borrow ? [ones, b - ones] : [b]) : places(b);
  const lines = [];
  let left = a;
  for (const p of parts) { lines.push(`${left} ${MINUS} ${p} = ${left - p}`); left -= p; }
  // Classic mistake: take the smaller digit from the larger one in every column.
  let noBorrow = 0;
  for (let p = 1; p <= a; p *= 10) noBorrow += Math.abs((Math.floor(a / p) % 10) - (Math.floor(b / p) % 10)) * p;
  return {
    text: `${a} ${MINUS} ${b}`, answer: whole(c),
    wrong: [noBorrow, borrow ? c + 10 : c + 1, c - 1, a + b].map(whole),
    hint: ['hintSub', { m: `${b} + ? = ${a}` }],
    steps: [
      ...(parts.length > 1 ? [['subParts', { b, parts: parts.join(' + ') }]] : []),
      ...m(...lines), ['check', { m: `${c} + ${b} = ${a}` }]
    ]
  };
}

function mul(r, stage) {
  const [a1, a2, b1, b2] = [[2, 5, 2, 10], [2, 10, 2, 10], [11, 99, 2, 9], [11, 60, 11, 30], [101, 400, 11, 30]][stage];
  const a = r.int(a1, a2), b = r.int(b1, b2), ans = a * b;
  if (a <= 10) {
    const line = `${a} ${T} ${b} = ${a} ${T} ${b - 1} + ${a} = ${a * (b - 1)} + ${a} = ${ans}`;
    return {
      text: `${a} ${T} ${b}`, answer: whole(ans), wrong: [ans - a, ans + a, ans + b, a + b].map(whole),
      hint: ['hintTable', { m: `${a} ${T} ${b - 1}`, a }], steps: [['knownFact', { m: line }]]
    };
  }
  const [keep, split] = b < 10 ? [b, a] : [a, b];
  const parts = places(split), products = parts.map((p) => keep * p);
  const digitsOnly = parts.reduce((s, p) => s + keep * Number(String(p)[0]), 0); // forgot the zeros
  const lines = parts.map((p) => `${keep} ${T} ${p} = ${keep * p}`);
  if (parts.length > 1) lines.push(`${products.join(' + ')} = ${ans}`);
  return {
    text: `${a} ${T} ${b}`, answer: whole(ans), wrong: [digitsOnly, ans - 10, ans + keep, ans + 100].map(whole),
    hint: ['hintSplit', { n: split, parts: parts.join(' + ') }],
    steps: [...(parts.length > 1 ? [['split', { n: split, parts: parts.join(' + ') }]] : []), ...m(...lines)]
  };
}

function div(r, stage) {
  const [d1, d2, q1, q2] = [[2, 5, 2, 10], [2, 10, 2, 10], [2, 9, 11, 30], [2, 9, 31, 120], [11, 25, 11, 60]][stage];
  const d = r.int(d1, d2), q = r.int(q1, q2), n = d * q, ones = q % 10, tens = q - ones;
  const steps = [];
  if (tens && ones) {
    steps.push(...m(
      `${d} ${T} ${tens} = ${d * tens}`, `${n} ${MINUS} ${d * tens} = ${d * ones}`,
      `${d * ones} ${D} ${d} = ${ones}`, `${tens} + ${ones} = ${q}`));
  } else {
    steps.push(['timesWhat', { m: `${d} ${T} ? = ${n}` }], ...m(`${n} ${D} ${d} = ${q}`));
  }
  steps.push(['check', { m: `${d} ${T} ${q} = ${n}` }]);
  return {
    text: `${n} ${D} ${d}`, answer: whole(q),
    wrong: (q > 10 ? [q + 10, q - 10, q + 1, q - 1] : [q + 1, q - 1, q + 2]).map(whole),
    hint: ['hintDiv', { m: `${d} ${T} ? = ${n}` }], steps
  };
}

// ---------- order of operations ----------
function ops(r, stage) {
  const a = r.int(2, 9), b = r.int(2, 9), c = r.int(2, 9);
  const q = (text, answer, wrong, steps) => ({ text, answer: whole(answer), wrong: wrong.map(whole), hint: ['hintOps'], steps });
  const powers = (line) => ['stepPowers', { m: line }], brackets = (line) => ['stepBrackets', { m: line }];
  const mulDiv = (line) => ['stepMulDiv', { m: line }], addSub = (line) => ['stepAddSub', { m: line }];
  const forms = [
    [
      () => q(`${a} + ${b} ${T} ${c}`, a + b * c, [(a + b) * c, a * b + c, a + b + c],
        [mulDiv(`${b} ${T} ${c} = ${b * c}`), addSub(`${a} + ${b * c} = ${a + b * c}`)]),
      () => q(`${a} ${T} ${b} + ${c}`, a * b + c, [a * (b + c), a + b * c, a + b + c],
        [mulDiv(`${a} ${T} ${b} = ${a * b}`), addSub(`${a * b} + ${c} = ${a * b + c}`)]),
      () => {
        const e = r.int(1, a * b - 1);
        return q(`${a} ${T} ${b} ${MINUS} ${e}`, a * b - e, [a * (b - e), a * b + e, a * b - e + 1],
          [mulDiv(`${a} ${T} ${b} = ${a * b}`), addSub(`${a * b} ${MINUS} ${e} = ${a * b - e}`)]);
      }
    ],
    [
      () => q(`(${a} + ${b}) ${T} ${c}`, (a + b) * c, [a + b * c, a * c + b, a + b + c],
        [brackets(`${a} + ${b} = ${a + b}`), mulDiv(`${a + b} ${T} ${c} = ${(a + b) * c}`)]),
      () => {
        const e = b + c; // so that e - c = b
        return q(`${a} ${T} (${e} ${MINUS} ${c})`, a * b, [a * e - c, a * e, a * (e + c)],
          [brackets(`${e} ${MINUS} ${c} = ${b}`), mulDiv(`${a} ${T} ${b} = ${a * b}`)]);
      },
      () => {
        const e = b * c + r.int(1, 30);
        return q(`${e} ${MINUS} ${b} ${T} ${c}`, e - b * c, [(e - b) * c, e + b * c, e - b - c],
          [mulDiv(`${b} ${T} ${c} = ${b * c}`), addSub(`${e} ${MINUS} ${b * c} = ${e - b * c}`)]);
      }
    ],
    [
      () => {
        const n = b * c, e = c * r.int(1, 9); // c divides e too, so the left-to-right mistake is a whole number
        return q(`${e} + ${n} ${D} ${c}`, e + b, [(e + n) / c, e + n, e + b + c],
          [mulDiv(`${n} ${D} ${c} = ${b}`), addSub(`${e} + ${b} = ${e + b}`)]);
      },
      () => {
        const total = b * c, e = r.int(1, total - 1);
        return q(`(${total - e} + ${e}) ${D} ${c}`, b, [b + 1, total, b + c],
          [brackets(`${total - e} + ${e} = ${total}`), mulDiv(`${total} ${D} ${c} = ${b}`)]);
      },
      () => {
        const n = b * c, e = n + c * r.int(1, 6);
        return q(`${e} ${MINUS} ${n} ${D} ${c}`, e - b, [(e - n) / c, e - n, e + b],
          [mulDiv(`${n} ${D} ${c} = ${b}`), addSub(`${e} ${MINUS} ${b} = ${e - b}`)]);
      }
    ],
    [
      () => {
        const d = r.int(2, 9);
        return q(`${a} ${T} ${b} + ${c} ${T} ${d}`, a * b + c * d, [(a * b + c) * d, a * (b + c) * d, a * b + c + d],
          [mulDiv(`${a} ${T} ${b} = ${a * b}`), mulDiv(`${c} ${T} ${d} = ${c * d}`), addSub(`${a * b} + ${c * d} = ${a * b + c * d}`)]);
      },
      () => {
        const d = r.int(1, 9), e = c + d;
        return q(`${a} + ${b} ${T} (${e} ${MINUS} ${d})`, a + b * c, [(a + b) * c, a + b * e - d, a + b * e],
          [brackets(`${e} ${MINUS} ${d} = ${c}`), mulDiv(`${b} ${T} ${c} = ${b * c}`), addSub(`${a} + ${b * c} = ${a + b * c}`)]);
      },
      () => {
        const d = r.int(2, 9), e = r.int(1, Math.min(9, a * b - 1));
        return q(`${a} ${T} ${b} ${MINUS} ${d * e} ${D} ${d}`, a * b - e, [(a * b - d * e) / d, a * b - d * e, a * b + e],
          [mulDiv(`${a} ${T} ${b} = ${a * b}`), mulDiv(`${d * e} ${D} ${d} = ${e}`), addSub(`${a * b} ${MINUS} ${e} = ${a * b - e}`)]);
      }
    ],
    [
      () => q(`${a}${SQ} + ${b} ${T} ${c}`, a * a + b * c, [2 * a + b * c, (a * a + b) * c, a * a + b + c],
        [powers(`${a}${SQ} = ${a * a}`), mulDiv(`${b} ${T} ${c} = ${b * c}`), addSub(`${a * a} + ${b * c} = ${a * a + b * c}`)]),
      () => {
        const s = a + b, e = r.int(1, 2 * s - 1);
        return q(`(${a} + ${b})${SQ} ${MINUS} ${e}`, s * s - e, [a * a + b * b - e, 2 * s - e, a + b * b - e],
          [brackets(`${a} + ${b} = ${s}`), powers(`${s}${SQ} = ${s * s}`), addSub(`${s * s} ${MINUS} ${e} = ${s * s - e}`)]);
      },
      () => {
        const e = r.int(1, b * b - 1), v = b * b - e;
        return q(`${a} ${T} (${b}${SQ} ${MINUS} ${e})`, a * v, [a * b * b - e, a * (2 * b - e), (a * b) ** 2 - e],
          [brackets(`${b}${SQ} ${MINUS} ${e} = ${b * b} ${MINUS} ${e} = ${v}`), mulDiv(`${a} ${T} ${v} = ${a * v}`)]);
      }
    ]
  ];
  return r.pick(forms[stage])();
}

// ---------- percentages ----------
function pct(r, stage) {
  const p = r.pick([
    [10, 20, 25, 50], [5, 10, 15, 20, 25, 30, 40, 50, 75], [2, 4, 8, 12, 15, 35, 45, 60, 65, 85], [5, 10, 15, 20, 25, 30, 40, 60, 75]
  ][stage]);
  const top = p / gcd(p, 100), bottom = 100 / gcd(p, 100);
  const base = bottom * r.int(1, Math.floor([200, 500, 1000, 600][stage] / bottom)); // keeps the answer whole
  const one = base / bottom, part = one * top, pc = `${p}%`;
  const asFraction = ['pctFraction', { p: pc, m: `${pc} = ${f(p, 100)} = ${f(top, bottom)}` }];
  if (stage === 3) {
    return {
      task: ['taskPctReverse', { p: pc, k: part }], answer: whole(base),
      wrong: [frac(p * part, 100), whole(part + p), whole(base + part), whole(part * 10)],
      hint: ['hintPctReverse', { p: pc, f: f(top, bottom) }],
      steps: [asFraction,
        ...(top > 1 ? [['onePart', { f: f(1, bottom), m: `${part} ${D} ${top} = ${one}` }]] : []),
        ['wholePart', { m: `${one} ${T} ${bottom} = ${base}` }]]
    };
  }
  return {
    task: ['taskPct', { p: pc, b: base }], big: true, answer: whole(part),
    wrong: [frac(base, p), whole(base - part), whole(one), whole(part * 10), whole(part + 10)],
    hint: ['hintPct', { p: pc, f: f(top, bottom) }],
    steps: [asFraction, ['onePart', { f: f(1, bottom), m: `${base} ${D} ${bottom} = ${one}` }],
      ...(top > 1 ? [['manyParts', { f: f(top, bottom), m: `${one} ${T} ${top} = ${part}` }]] : [])]
  };
}

// ---------- fractions ----------
function properLowest(r, lo, hi) {
  for (;;) {
    const d = r.int(lo, hi), n = r.int(1, d - 1);
    if (gcd(n, d) === 1) return { n, d };
  }
}

// A last "simplify" step, only when there is something to simplify.
const simplified = (raw) => (gcd(raw.n, raw.d) === 1 ? [] : [['simplify', { m: `${fs(raw)} = ${show(frac(raw.n, raw.d))}` }]]);

const FRACTIONS = {
  simplify(r, max) {
    const a = properLowest(r, 2, 9), k = r.int(2, max), n = a.n * k, d = a.d * k;
    return {
      task: ['taskSimplify'], text: f(n, d), answer: a, lowest: true,
      wrong: [...(a.n > 1 ? [frac(a.n - 1, a.d - 1)] : []), frac(a.n, d), frac(n, a.d), frac(a.n, a.d + 1)],
      hint: ['hintSimplify', { a: n, b: d }],
      steps: [['gcd', { a: n, b: d, g: k }], ['divideBoth', { g: k, m: `{${n} ${D} ${k}/${d} ${D} ${k}} = ${fs(a)}` }]]
    };
  },
  addSame(r) {
    const d = r.int(4, 12), a = r.int(1, d - 2), b = r.int(1, d - 1 - a), raw = { n: a + b, d };
    return {
      text: `${f(a, d)} + ${f(b, d)}`, answer: frac(a + b, d),
      wrong: [frac(a + b, 2 * d), frac(a * b, d), frac(a + b + 1, d), frac(a + b, d + 1)],
      hint: ['hintAddSame'], steps: [['addTops', { m: `{${a} + ${b}/${d}} = ${fs(raw)}` }], ...simplified(raw)]
    };
  },
  // related: one denominator is a multiple of the other.
  add(r, related, max) {
    let a, b, l;
    do {
      a = properLowest(r, 2, related ? 6 : max);
      b = related ? properLowest(r, a.d * 2, a.d * 3) : properLowest(r, 2, max);
      l = lcm(a.d, b.d);
    } while (a.d === b.d || related !== (l === Math.max(a.d, b.d)));
    const x = a.n * (l / a.d), y = b.n * (l / b.d), raw = { n: x + y, d: l };
    return {
      text: `${fs(a)} + ${fs(b)}`, answer: frac(x + y, l),
      wrong: [frac(a.n + b.n, a.d + b.d), frac(a.n + b.n, l), frac(a.n + b.n, a.d * b.d), frac(x + y, 2 * l)],
      hint: ['hintLcd', { a: a.d, b: b.d }],
      steps: [...sameDenominator(a, b, l, x, y), ['addTops', { m: `{${x} + ${y}/${l}} = ${fs(raw)}` }], ...simplified(raw)]
    };
  },
  compare(r, kind) {
    let a, b;
    do {
      const d = r.int(4, 12), n = r.int(1, 7);
      if (kind === 'sameBottom') { a = { n: r.int(1, d - 1), d }; b = { n: r.int(1, d - 1), d }; }
      else if (kind === 'sameTop') { a = { n, d: r.int(n + 1, 12) }; b = { n, d: r.int(n + 1, 12) }; }
      else { a = properLowest(r, 3, 9); b = properLowest(r, 3, 9); }
    } while (a.n * b.d === b.n * a.d || (kind === 'different' && (a.d === b.d || a.n === b.n)));
    const [hi, lo] = a.n * b.d > b.n * a.d ? [a, b] : [b, a], last = `${fs(hi)} > ${fs(lo)}`;
    const q = { task: ['taskCompare'], text: `${fs(a)} ? ${fs(b)}`, answer: hi, wrong: [lo], fewer: true };
    if (kind === 'sameBottom') return { ...q, hint: ['hintSameBottom'], steps: [['sameBottom', { m: last }]] };
    if (kind === 'sameTop') return { ...q, hint: ['hintSameTop'], steps: [['sameTop', { m: last }]] };
    const l = lcm(a.d, b.d), x = a.n * (l / a.d), y = b.n * (l / b.d);
    return {
      ...q, hint: ['hintLcd', { a: a.d, b: b.d }],
      steps: [...sameDenominator(a, b, l, x, y), ['sameBottom', { m: `${f(Math.max(x, y), l)} > ${f(Math.min(x, y), l)}` }], ...m(last)]
    };
  },
  mul(r, max) {
    const a = properLowest(r, 2, max), b = properLowest(r, 2, max), raw = { n: a.n * b.n, d: a.d * b.d };
    return {
      text: `${fs(a)} ${T} ${fs(b)}`, answer: frac(raw.n, raw.d),
      wrong: [frac(a.n * b.d, a.d * b.n), frac(a.n + b.n, a.d + b.d), frac(raw.n, a.d + b.d), frac(a.n + b.n, raw.d)],
      hint: ['hintMulFrac'],
      steps: [['mulFrac', { m: `{${a.n} ${T} ${b.n}/${a.d} ${T} ${b.d}} = ${fs(raw)}` }], ...simplified(raw)]
    };
  }
};

function sameDenominator(a, b, l, x, y) {
  const lines = [[a, x], [b, y]].filter(([v]) => v.d !== l).map(([v, top]) => `${fs(v)} = ${f(top, l)}`);
  return [['lcd', { a: a.d, b: b.d, l }], ...lines.map((line) => ['rewrite', { m: line }])];
}

function fra(r, stage) {
  const F = FRACTIONS;
  return r.pick([
    [() => F.addSame(r), () => F.compare(r, 'sameBottom')],
    [() => F.addSame(r), () => F.simplify(r, 4), () => F.compare(r, 'sameTop')],
    [() => F.simplify(r, 6), () => F.add(r, true), () => F.compare(r, 'different')],
    [() => F.add(r, true), () => F.add(r, false, 6), () => F.compare(r, 'different'), () => F.mul(r, 6)],
    [() => F.add(r, false, 8), () => F.mul(r, 9), () => F.simplify(r, 12)],
    [() => F.add(r, false, 12), () => F.mul(r, 12)]
  ][stage])();
}

// ---------- integers ----------
// Steps for a + b, for any signs.
function signedSum(a, b) {
  const sum = a + b, x = Math.abs(a), y = Math.abs(b), line = `${num(a)} + ${par(b)} = ${num(sum)}`;
  if (a > 0 && b > 0) return m(line);
  if (a < 0 && b < 0) return [['sameSigns', { calc: `${x} + ${y} = ${x + y}` }], ...m(line)];
  return [['diffSigns', { calc: `${Math.max(x, y)} ${MINUS} ${Math.min(x, y)} = ${Math.abs(sum)}`, big: num(x > y ? a : b) }], ...m(line)];
}

function int(r, stage) {
  const q = (text, answer, wrong, hint, steps) => ({ text, answer: whole(answer), wrong: wrong.map(whole), negative: true, hint, steps });
  const max = stage === 0 ? 10 : 12;
  for (;;) {
    const a = r.signed(stage > 1 ? 2 : 1, max), b = r.signed(stage > 1 ? 2 : 1, max);
    const x = Math.abs(a), y = Math.abs(b), positive = a > 0 && b > 0, product = a * b;
    if (stage === 0) {
      if (positive || a + b === 0) continue;
      return q(`${num(a)} + ${par(b)}`, a + b, [-(a + b), x + y, -(x + y), x - y], ['hintLine', { a: num(a) }], signedSum(a, b));
    }
    if (stage === 1) {
      if ((positive && a > b) || a === b) continue;
      return q(`${num(a)} ${MINUS} ${par(b)}`, a - b, [a + b, b - a, -(a + b)], ['hintOpposite'],
        [['opposite', { m: `${num(a)} ${MINUS} ${par(b)} = ${num(a)} + ${par(-b)}` }], ...signedSum(a, -b)]);
    }
    if (positive) continue;
    const signs = (u, v) => ((u < 0) === (v < 0) ? 'signsAlike' : 'signsDiffer');
    if (stage === 2 && r.int(0, 1)) {
      return q(`${num(a)} ${T} ${par(b)}`, product, [-product, a + b, product + a], ['hintSigns'],
        [...m(`${x} ${T} ${y} = ${x * y}`), [signs(a, b), { m: `${num(a)} ${T} ${par(b)} = ${num(product)}` }]]);
    }
    if (stage === 2) {
      return q(`${num(product)} ${D} ${par(b)}`, a, [-a, a + 1, a - 1], ['hintSigns'],
        [...m(`${x * y} ${D} ${y} = ${x}`), [signs(product, b), { m: `${num(product)} ${D} ${par(b)} = ${num(a)}` }]]);
    }
    const c = r.signed(2, 20);
    if (product + c === 0) continue;
    return q(`${num(a)} ${T} ${par(b)} + ${par(c)}`, product + c, [-product + c, a * (b + c), product - c], ['hintOps'],
      [[signs(a, b), { m: `${num(a)} ${T} ${par(b)} = ${num(product)}` }], ...signedSum(product, c)]);
  }
}

// ---------- squares, cubes and roots ----------
function pow(r, stage) {
  const q = (text, answer, wrong, hint, steps) => ({ text, answer: whole(answer), wrong: wrong.map(whole), hint, steps });
  const square = (n) => q(`${n}${SQ}`, n * n, [2 * n, n * n + n, n * n - n], ['hintSquare', { m: `${n} ${T} ${n}` }],
    m(`${n}${SQ} = ${n} ${T} ${n} = ${n * n}`));
  const cube = (n) => q(`${n}${CU}`, n ** 3, [3 * n, n * n, n ** 3 + n], ['hintCube', { m: `${n} ${T} ${n} ${T} ${n}` }],
    m(`${n}${CU} = ${n} ${T} ${n} ${T} ${n} = ${n * n} ${T} ${n} = ${n ** 3}`));
  const root = (n) => q(`${ROOT}${n * n}`, n, [n % 2 ? n + 2 : (n * n) / 2, n + 1, n - 1], ['hintRoot', { n: n * n }],
    [['root', { n: n * n, m: `${n} ${T} ${n} = ${n * n}` }], ...m(`${ROOT}${n * n} = ${n}`)]);
  const cubeRoot = (n) => q(`${CROOT}${n ** 3}`, n, [n * n, n + 1, n - 1, n + 2], ['hintCubeRoot', { n: n ** 3 }],
    [['cubeRoot', { n: n ** 3, m: `${n} ${T} ${n} ${T} ${n} = ${n ** 3}` }], ...m(`${CROOT}${n ** 3} = ${n}`)]);
  if (stage === 0) return r.int(0, 1) ? square(r.int(2, 15)) : root(r.int(2, 12));
  if (stage === 1) return r.pick([() => square(r.int(11, 25)), () => root(r.int(2, 20)), () => cube(r.int(2, 5))])();
  if (stage === 2) return r.pick([() => root(r.int(13, 25)), () => cube(r.int(2, 10)), () => cubeRoot(r.int(2, 6))])();
  const a = r.int(2, 12), b = r.int(2, 12), k = r.int(2, 5);
  return r.pick([
    () => q(`${ROOT}${a * a} + ${b}${SQ}`, a + b * b, [a * a + b * b, a + 2 * b, (a + b) ** 2], ['hintPowFirst'],
      m(`${ROOT}${a * a} = ${a}`, `${b}${SQ} = ${b * b}`, `${a} + ${b * b} = ${a + b * b}`)),
    () => q(`${k}${CU} + ${ROOT}${a * a}`, k ** 3 + a, [3 * k + a, k ** 3 + a * a, k * k + a], ['hintPowFirst'],
      m(`${k}${CU} = ${k ** 3}`, `${ROOT}${a * a} = ${a}`, `${k ** 3} + ${a} = ${k ** 3 + a}`)),
    () => q(`${ROOT}${a * a} ${T} ${CROOT}${k ** 3}`, a * k, [a + k, a * a * k, a * k * k], ['hintPowFirst'],
      m(`${ROOT}${a * a} = ${a}`, `${CROOT}${k ** 3} = ${k}`, `${a} ${T} ${k} = ${a * k}`))
  ])();
}

// ---------- linear equations ----------
const undo = (b) => (b > 0 ? ['subBoth', { n: b }] : ['addBoth', { n: -b }]);

function lin(r, stage) {
  const q = (text, x, wrong, steps) => ({
    text, prompt: 'x =', answer: whole(x), negative: stage > 1,
    wrong, hint: [stage === 3 ? 'hintBothSides' : 'hintLin', { x: 'x' }], steps
  });
  if (stage === 0) {
    const x = r.int(1, 12), b = r.signed(1, 20), c = x + b;
    return q(`x${plus(b)} = ${num(c)}`, x, [whole(c + b), whole(x + 1), whole(Math.abs(b))],
      [undo(b), ...m(`x = ${num(c)}${plus(-b)} = ${x}`), ['check', { m: `${x}${plus(b)} = ${num(c)}` }]]);
  }
  if (stage < 3) {
    const a = r.int(2, 9), x = stage === 1 ? r.int(1, 12) : r.signed(1, 12);
    let b = r.signed(1, 20);
    if (stage === 1 && a * x + b < 1) b = -b; // keeps the right side positive
    const c = a * x + b;
    return q(`${a}x${plus(b)} = ${num(c)}`, x, [whole(c - b - a), frac(c + b, a), whole(-x), whole(x + 1)],
      [undo(b), ...m(`${a}x = ${num(c)}${plus(-b)} = ${num(a * x)}`), ['divBoth', { n: a }],
        ...m(`x = ${num(a * x)} ${D} ${a} = ${num(x)}`), ['check', { m: `${a} ${T} ${par(x)}${plus(b)} = ${num(c)}` }]]);
  }
  const a = r.int(3, 9), x = r.signed(1, 10), b = r.signed(1, 20);
  let c;
  do { c = r.signed(1, 9); } while (Math.abs(a - c) < 2);
  const k = a - c, d = k * x + b;
  return q(`${a}x${plus(b)} = ${xterm(c)}${plus(d)}`, x, [whole(-x), frac(d - b, a + c || 1), frac(d + b, k), whole(x + 1)],
    [c > 0 ? ['subBoth', { n: xterm(c) }] : ['addBoth', { n: xterm(-c) }], ...m(`${xterm(k)}${plus(b)} = ${num(d)}`),
      undo(b), ...m(`${xterm(k)} = ${num(d)}${plus(-b)} = ${num(k * x)}`),
      ['divBoth', { n: num(k) }], ...m(`x = ${num(k * x)} ${D} ${par(k)} = ${num(x)}`),
      ['check', { m: `${a} ${T} ${par(x)}${plus(b)} = ${num(c)} ${T} ${par(x)}${plus(d)}` }]]);
}

// ---------- Pythagoras ----------
const TRIPLES = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [12, 35, 37], [9, 40, 41], [28, 45, 53], [11, 60, 61]]
  .flatMap((t) => Array.from({ length: Math.floor(100 / t[2]) }, (_, i) => t.map((v) => v * (i + 1))));

function pyt(r, stage) {
  const hypotenuse = (a, b, s) => ['pythHyp', { m: `c${SQ} = ${a}${SQ} + ${b}${SQ} = ${a * a} + ${b * b} = ${s}` }];
  if (stage === 3) {
    let a, b, s;
    do { a = r.int(2, 12); b = r.int(2, 12); s = a * a + b * b; } while (Number.isInteger(Math.sqrt(s)));
    const round1 = (v) => ({ n: Math.round(v * 10), d: 10 }), answer = round1(Math.sqrt(s));
    return {
      task: ['taskHypRound', { a, b }], figure: { a, b, c: '?', width: b, height: a }, answer, decimals: 1,
      wrong: [round1(a + b), round1(Math.sqrt(Math.abs(a * a - b * b))), round1(s / 2)], hint: ['hintHyp', { m: `a${SQ} + b${SQ} = c${SQ}`, c: 'c' }],
      steps: [hypotenuse(a, b, s), ...m(`c = ${ROOT}${s}`), ['round1', { m: `c ≈ ${show(answer, 1)}` }]]
    };
  }
  const [a, b, c] = r.pick(TRIPLES.filter((t) => t[2] <= [60, 60, 100][stage]));
  if (stage === 0 || (stage === 2 && r.int(0, 1))) {
    return {
      task: ['taskHyp', { a, b }], figure: { a, b, c: '?', width: b, height: a }, answer: whole(c),
      wrong: [a + b, b - a, a * a + b * b, c + 1].map(whole), hint: ['hintHyp', { m: `a${SQ} + b${SQ} = c${SQ}`, c: 'c' }],
      steps: [hypotenuse(a, b, c * c), ...m(`c = ${ROOT}${c * c} = ${c}`)]
    };
  }
  const [known, leg] = r.int(0, 1) ? [a, b] : [b, a];
  return {
    task: ['taskLeg', { c, a: known }], figure: { a: known, b: '?', c, width: leg, height: known }, answer: whole(leg),
    wrong: [c - known, c + known, c * c - known * known, leg + 1].map(whole), hint: ['hintLeg', { m: `a${SQ} + b${SQ} = c${SQ}` }],
    steps: [['pythLeg', { m: `b${SQ} = ${c}${SQ} ${MINUS} ${known}${SQ} = ${c * c} ${MINUS} ${known * known} = ${leg * leg}` }],
      ...m(`b = ${ROOT}${leg * leg} = ${leg}`)]
  };
}

// ---------- quadratic equations ----------
const factor = (root) => `(x${plus(-root)})`;
const poly = (a, b, c) => `${a === 1 ? '' : a}x${SQ}${plusX(b)}${plus(c)}`;

function qua(r, stage) {
  const q = (text, hi, lo, wrong, hint, steps) => ({
    task: ['taskGreater'], text, prompt: 'x =', answer: hi, wrong: [lo, ...wrong], negative: true, hint,
    steps: [...steps, ['greater', { m: `x = ${show(hi)}` }]]
  });
  if (stage === 0 && r.int(0, 2) === 0) {
    const n = r.int(2, 15);
    return q(`x${SQ} = ${n * n}`, whole(n), whole(-n), [whole(n * n), whole(n + 1)], ['hintSquareEq', { n: n * n }],
      [['bothRoots', { a: `x = ${num(-n)}`, b: `x = ${n}` }]]);
  }
  if (stage < 2) {
    let lo, hi;
    do { lo = r.signed(1, 9); hi = r.signed(1, 9); } while (lo >= hi);
    const product = `${factor(lo)}${factor(hi)} = 0`, s = lo + hi, p = lo * hi;
    const zero = ['zeroProduct', { a: `x = ${num(lo)}`, b: `x = ${num(hi)}` }];
    if (stage === 0) return q(product, whole(hi), whole(lo), [whole(-lo), whole(-hi)], ['hintZero'], [zero]);
    return q(`${poly(1, -s, p)} = 0`, whole(hi), whole(lo), [whole(-lo), whole(-hi), whole(s)], ['hintFactor', { s: num(s), p: num(p) }],
      [['sumProduct', { s: num(s), p: num(p), a: num(lo), b: num(hi) }], ['factored', { m: product }], zero]);
  }
  // (ax - n)(x - t) = 0, with solutions n/a and t
  let a, n, t;
  do { a = r.int(2, 4); n = r.signed(1, 9); t = r.signed(1, 6); } while (gcd(n, a) !== 1);
  const b = -(a * t + n), c = n * t, disc = b * b - 4 * a * c, root = Math.abs(a * t - n);
  const lo = frac(-b - root, 2 * a), hi = frac(-b + root, 2 * a), neg = (v) => ({ n: -v.n, d: v.d });
  return q(`${poly(a, b, c)} = 0`, hi, lo, [neg(lo), neg(hi), frac(-b + root, a)], ['hintDisc', { m: `Δ = b${SQ} ${MINUS} 4ac` }],
    [['disc', { m: `Δ = ${par(b)}${SQ} ${MINUS} 4 ${T} ${a} ${T} ${par(c)} = ${disc} = ${root}${SQ}` }],
      ['formula', { m: `x = {${MINUS}b ± ${ROOT}Δ/2a}` }],
      ...m(`x = {${num(-b)} ${MINUS} ${root}/${2 * a}} = ${show(lo)}`, `x = {${num(-b)} + ${root}/${2 * a}} = ${show(hi)}`)]);
}

export const TOPICS = {
  add: { grades: [1, 4], make: add },
  sub: { grades: [1, 4], make: sub },
  mul: { grades: [3, 5], make: mul },
  div: { grades: [3, 5], make: div },
  fra: { grades: [4, 7], make: fra },
  ops: { grades: [5, 7], make: ops },
  pct: { grades: [6, 7], make: pct },
  int: { grades: [6, 7], make: int },
  pow: { grades: [7, 8], make: pow },
  lin: { grades: [7, 8], make: lin },
  pyt: { grades: [8, 9], make: pyt },
  qua: { grades: [10, 10], make: qua }
};
