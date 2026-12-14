// Seeded random numbers (mulberry32): the same seed gives the same quiz on every device.
export function makeRng(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a, b) => Math.floor(next() * (b - a + 1)) + a;
  const pick = (arr) => arr[int(0, arr.length - 1)];
  const shuffle = (arr) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(0, i);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  // A non-zero whole number from -max to max.
  const signed = (min, max) => (next() < 0.5 ? -int(min, max) : int(min, max));
  return { int, pick, shuffle, signed };
}
