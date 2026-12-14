// Turns texts and math into page elements. Only text nodes are used, never HTML strings.
import { TEXT } from './i18n.js';

export function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

// Math stays left to right in every language. {top/bottom} becomes a stacked fraction.
export function math(value, lang) {
  let s = String(value);
  if (lang === 'fr') s = s.replace(/(\d)\.(\d)/g, '$1,$2');
  const span = el('span', 'math');
  span.dir = 'ltr';
  for (const part of s.split(/(\{[^{}/]+\/[^{}/]+\})/)) {
    const fraction = /^\{([^/]+)\/([^/]+)\}$/.exec(part);
    if (fraction) {
      span.append(el('span', 'frac', el('span', 'top', fraction[1]), el('span', 'sr', '/'), el('span', 'bottom', fraction[2])));
    } else if (part) span.append(part);
  }
  return span;
}

// The text for key, with every {name} replaced by math.
export function say(lang, key, params = {}) {
  const out = document.createDocumentFragment();
  TEXT[lang][key].split(/\{(\w+)\}/).forEach((part, i) => {
    if (i % 2) out.append(math(params[part], lang));
    else if (part) out.append(part);
  });
  return out;
}

// Right triangle with legs a (upright) and b (flat), drawn in proportion.
export function triangle({ a, b, c, width, height }) {
  const svg = (tag, attrs, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const scale = Math.min(210 / width, 130 / height);
  const w = Math.max(width * scale, 45), h = Math.max(height * scale, 45), x = 55, y = 20 + h;
  const label = (value, lx, ly, anchor) => svg('text', { x: lx, y: ly, 'text-anchor': anchor, class: value === '?' ? 'unknown' : '' }, value);
  const root = svg('svg', { viewBox: `0 0 ${x + w + 45} ${y + 34}`, class: 'figure', 'aria-hidden': 'true' });
  root.append(
    svg('path', { d: `M${x} ${y} V${y - h} L${x + w} ${y} Z`, class: 'shape' }),
    svg('path', { d: `M${x} ${y - 13} h13 v13`, class: 'corner' }),
    label(a, x - 10, y - h / 2 + 6, 'end'),
    label(b, x + w / 2, y + 25, 'middle'),
    label(c, x + w / 2 + 10, y - h / 2 - 8, 'start')
  );
  root.style.maxWidth = `${x + w + 45}px`;
  return root;
}
