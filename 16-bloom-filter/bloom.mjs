// Bloom filter: a space-efficient probabilistic set. `has()` may return a false
// positive but NEVER a false negative — if it says "no", the item is definitely
// absent. Sizing (bits m, hash count k) is derived from the expected item count
// and target false-positive rate. Zero dependencies.
//
//   m = ceil(-n * ln(p) / (ln2)^2)      optimal bit count
//   k = round((m/n) * ln2)              optimal number of hashes
//
// k hashes are produced by double hashing (Kirsch–Mitzenmacher): h1 + i*h2.

const LN2 = Math.LN2;

function fnv1a(str, seed = 2166136261) {
  let h = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function djb2(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = (Math.imul(h, 33) ^ str.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

export class BloomFilter {
  constructor(expectedItems = 1000, falsePositiveRate = 0.01) {
    if (expectedItems <= 0) throw new Error("expectedItems must be > 0");
    if (!(falsePositiveRate > 0 && falsePositiveRate < 1)) throw new Error("rate must be in (0,1)");
    this.n = expectedItems;
    this.p = falsePositiveRate;
    this.m = Math.max(8, Math.ceil((-expectedItems * Math.log(falsePositiveRate)) / (LN2 * LN2)));
    this.k = Math.max(1, Math.round((this.m / expectedItems) * LN2));
    this.bits = new Uint8Array(Math.ceil(this.m / 8));
    this.count = 0;
  }

  #indexes(item) {
    const s = String(item);
    const h1 = fnv1a(s);
    const h2 = djb2(s) | 1; // odd, so it's coprime-ish with m for good spread
    const out = new Array(this.k);
    for (let i = 0; i < this.k; i++) out[i] = ((h1 + i * h2) >>> 0) % this.m;
    return out;
  }

  add(item) {
    for (const idx of this.#indexes(item)) this.bits[idx >> 3] |= 1 << (idx & 7);
    this.count++;
    return this;
  }

  has(item) {
    for (const idx of this.#indexes(item)) {
      if ((this.bits[idx >> 3] & (1 << (idx & 7))) === 0) return false; // definitely absent
    }
    return true; // probably present
  }

  // Estimated current false-positive probability given how full it is:
  // (1 - e^(-k*count/m))^k
  currentFalsePositiveRate() {
    return Math.pow(1 - Math.exp((-this.k * this.count) / this.m), this.k);
  }

  // Fraction of bits set — saturation indicator.
  fillRatio() {
    let set = 0;
    for (let i = 0; i < this.m; i++) if (this.bits[i >> 3] & (1 << (i & 7))) set++;
    return set / this.m;
  }

  stats() {
    return { bits: this.m, hashes: this.k, items: this.count, bytes: this.bits.length,
             fillRatio: Number(this.fillRatio().toFixed(3)),
             estFalsePositiveRate: Number(this.currentFalsePositiveRate().toFixed(4)) };
  }
}
