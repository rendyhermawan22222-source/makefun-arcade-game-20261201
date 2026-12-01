// A seeded RNG (sfc32) so one ?seed=N always grows the same reef: the same
// waves, the same plankton, the same hazards — and the same screenshots.
export function createRandom(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  let b = (a ^ 0x85ebca6b) >>> 0;
  let c = (b ^ 0xc2b2ae35) >>> 0;
  let counter = 1;
  return {
    next() {
      const t = (a + b + counter) | 0;
      counter = (counter + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return ((t >>> 0) / 4294967296);
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
  };
}
