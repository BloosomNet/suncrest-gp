// Deterministic mulberry32 PRNG for reproducible shots and procedural layout
export function createRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + (max - min) * this.next();
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}

export function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeInOut(a, b, p) {
  return a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5);
}

export function wrapZ(z, length) {
  let r = z % length;
  if (r < 0) r += length;
  return r;
}
