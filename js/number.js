// Exact fractions {n, d}. A decimal such as 7.2 is stored as 72/10.
export const MINUS = '−';

export const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
export const lcm = (a, b) => (a * b) / gcd(a, b);

export function frac(n, d = 1) {
  const g = gcd(n, d) * (d < 0 ? -1 : 1);
  return { n: n / g, d: d / g };
}

export const same = (a, b) => a.n * b.d === b.n * a.d;
export const isLowest = (f) => gcd(f.n, f.d) === 1;

export const num = (n) => (n < 0 ? MINUS + Math.abs(n) : String(n));

// Math text. A stacked fraction is written {top/bottom}.
export function show(f, decimals = 0) {
  if (decimals) return (f.n / f.d).toFixed(decimals);
  if (f.d === 1) return num(f.n);
  return `${f.n < 0 ? MINUS : ''}{${Math.abs(f.n)}/${f.d}}`;
}

const MAX = 1e12; // keeps the cross products in same() exact

// Reads what the student typed. Returns {n, d} as typed (not simplified), or null.
export function parseAnswer(raw, lang = 'en') {
  let s = raw
    .replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x0660) // Arabic-Indic digits
    .replace(/[۰-۹]/g, (c) => c.charCodeAt(0) - 0x06f0) // Persian digits
    .replace(/[−–—]/g, '-')
    .replace(/[⁄∕]/g, '/')
    .replace(/،/g, ',')
    .replace(/٫/g, '.')
    .replace(/٬/g, '')
    .replace(/[‎‏؜]/g, '') // invisible direction marks
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/ ?\/ ?/g, '/')
    .replace(/^([+-]) /, '$1');

  // 1 234 is one number, but "1 1/2" is a mixed number.
  if (/^[+-]?\d{1,3}( \d{3})+([.,]\d+)?$/.test(s)) s = s.replace(/ /g, '');
  // 1,234 is a thousands separator in English and Arabic, a decimal comma in French.
  if (lang !== 'fr' && /^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  s = s.replace(',', '.');

  const m = /^([+-]?)(?:(\d+)(?:\.(\d+))?|(?:(\d+) )?(\d+)\/(\d+))$/.exec(s);
  if (!m) return null;
  let n, d;
  if (m[2] !== undefined) {
    d = 10 ** (m[3] || '').length;
    n = Number(m[2] + (m[3] || ''));
  } else {
    d = Number(m[6]);
    n = Number(m[4] || 0) * d + Number(m[5]);
  }
  if (d === 0 || n > MAX || d > MAX) return null;
  return { n: m[1] === '-' && n ? -n : n, d };
}

// 'ok', 'wrong', or a reason to let the student try again without losing the mark.
export function checkTyped(value, q) {
  if (q.decimals) {
    if (same(value, q.answer)) return 'ok';
    const p = 10 ** q.decimals;
    const tooLong = value.d > p && Math.round((value.n / value.d) * p) === Math.round((q.answer.n / q.answer.d) * p);
    return tooLong ? 'roundMore' : 'wrong';
  }
  if (!same(value, q.answer)) return 'wrong';
  return q.lowest && !isLowest(value) ? 'simplifyMore' : 'ok';
}
