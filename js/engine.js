/* fx-82ES PLUS web edition — exact math engine
 * Works in browser (window.FXEngine) and Node (module.exports).
 */
(function (global) {
  'use strict';

  class CalcError extends Error {
    constructor(message) { super(message); this.name = 'CalcError'; this.message = message; }
  }
  class NotExact extends Error {}
  function mathError() { return new CalcError('Math ERROR'); }
  function syntaxError() { return new CalcError('Syntax ERROR'); }

  // ---------------------------------------------------------------- BigInt utils
  function babs(a) { return a < 0n ? -a : a; }
  function gcd(a, b) {
    a = babs(a); b = babs(b);
    while (b) { const t = a % b; a = b; b = t; }
    return a;
  }
  function lcm(a, b) { return (a === 0n || b === 0n) ? 0n : (a / gcd(a, b)) * b; }

  function isqrt(n) {
    if (n < 0n) throw new RangeError('isqrt of negative');
    if (n < 2n) return n;
    let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
    for (;;) {
      const y = (x + n / x) >> 1n;
      if (y >= x) return x;
      x = y;
    }
  }

  const sqCache = new Map();
  // n = s^2 * r, r square-free (best effort for huge n)
  function extractSquare(n) {
    n = BigInt(n);
    if (n <= 0n) throw new RangeError('extractSquare');
    if (n === 1n) return { s: 1n, r: 1n };
    const key = n.toString();
    const cached = sqCache.get(key);
    if (cached) return cached;
    const q = isqrt(n);
    if (q * q === n) { const res = { s: q, r: 1n }; sqCache.set(key, res); return res; }
    let s = 1n, r = 1n, m = n, e = 0;
    while ((m & 1n) === 0n) { m >>= 1n; e++; }
    if (e >> 1) s <<= BigInt(e >> 1);
    if (e & 1) r <<= 1n;
    if (m > 1n) {
      if (m > 100000000000n) {
        r *= m; // give up factoring enormous numbers
      } else {
        let p = 3n;
        while (p * p <= m) {
          if (m % p === 0n) {
            let c = 0;
            while (m % p === 0n) { m /= p; c++; }
            const half = c >> 1;
            if (half) s *= p ** BigInt(half);
            if (c & 1) r *= p;
          }
          p += 2n;
        }
        if (m > 1n) r *= m;
      }
    }
    const res = { s, r };
    if (sqCache.size < 3000) sqCache.set(key, res);
    return res;
  }

  function smallestPrimeFactor(n) {
    if ((n & 1n) === 0n) return 2n;
    for (let p = 3n; p * p <= n && p < 100000n; p += 2n) {
      if (n % p === 0n) return p;
    }
    return n;
  }

  // ---------------------------------------------------------------- Rational
  class Frac {
    constructor(n, d = 1n) {
      n = BigInt(n); d = BigInt(d);
      if (d === 0n) throw mathError();
      if (d < 0n) { n = -n; d = -d; }
      if (n === 0n) { this.n = 0n; this.d = 1n; return; }
      const g = gcd(n, d) || 1n;
      this.n = n / g; this.d = d / g;
    }
    static of(n) { return new Frac(BigInt(n), 1n); }
    add(o) { return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
    sub(o) { return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
    mul(o) { return new Frac(this.n * o.n, this.d * o.d); }
    div(o) { if (o.n === 0n) throw mathError(); return new Frac(this.n * o.d, this.d * o.n); }
    neg() { return new Frac(-this.n, this.d); }
    abs() { return this.n < 0n ? this.neg() : this; }
    inv() { if (this.n === 0n) throw mathError(); return new Frac(this.d, this.n); }
    sign() { return this.n < 0n ? -1 : this.n > 0n ? 1 : 0; }
    isZero() { return this.n === 0n; }
    isInt() { return this.d === 1n; }
    isNeg() { return this.n < 0n; }
    cmp(o) { const x = this.n * o.d, y = o.n * this.d; return x < y ? -1 : x > y ? 1 : 0; }
    equals(o) { return this.n === o.n && this.d === o.d; }
    toNumber() { return Number(this.n) / Number(this.d); }
    toString() { return this.d === 1n ? this.n.toString() : this.n.toString() + '/' + this.d.toString(); }
    powInt(e) {
      e = BigInt(e);
      if (e === 0n) return Frac.of(1);
      if (e < 0n) return this.inv().powInt(-e);
      return new Frac(this.n ** e, this.d ** e);
    }
  }
  const F0 = new Frac(0n, 1n);
  const F1 = new Frac(1n, 1n);

  // ---------------------------------------------------------------- Sym: sums of rational * pi^k * sqrt(d)
  function symKey(piExp, rad) { return piExp + '|' + rad.toString(); }
  function parseSymKey(k) {
    const i = k.indexOf('|');
    return { piExp: Number(k.slice(0, i)), rad: BigInt(k.slice(i + 1)) };
  }
  const mulRadCache = new Map();
  function mulRad(a, b) {
    if (a === 1n) return { s: 1n, r: b };
    if (b === 1n) return { s: 1n, r: a };
    if (a === b) return { s: a, r: 1n };
    const key = a < b ? a + '|' + b : b + '|' + a;
    let res = mulRadCache.get(key);
    if (!res) {
      res = extractSquare(a * b);
      if (mulRadCache.size < 5000) mulRadCache.set(key, res);
    }
    return res;
  }

  class Sym {
    constructor(terms) {
      this.terms = new Map();
      if (terms) {
        for (const [k, v] of terms) {
          const f = v instanceof Frac ? v : new Frac(BigInt(v), 1n);
          if (!f.isZero()) this.terms.set(k, f);
        }
      }
    }
    static zero() { return new Sym(); }
    static fromFrac(f) {
      f = f instanceof Frac ? f : new Frac(BigInt(f), 1n);
      return f.isZero() ? new Sym() : new Sym([[symKey(0, 1n), f]]);
    }
    static fromInt(n) { return Sym.fromFrac(new Frac(BigInt(n), 1n)); }
    static pi(power = 1, coef = F1) { return new Sym([[symKey(power, 1n), coef]]); }
    static radical(rad, coef = F1, piExp = 0) {
      rad = BigInt(rad);
      return new Sym([[symKey(piExp, rad), coef]]);
    }
    static sqrtFrac(f) {
      if (f.sign() < 0) throw mathError();
      if (f.isZero()) return Sym.zero();
      const N = f.n * f.d;
      const { s, r } = extractSquare(N);
      const coef = new Frac(s, f.d);
      return Sym.radical(r, coef, 0);
    }
    clone() { return new Sym(this.terms); }
    numTerms() { return this.terms.size; }
    isZero() { return this.terms.size === 0; }
    add(o) {
      const m = new Map(this.terms);
      for (const [k, v] of o.terms) {
        const cur = m.get(k);
        const nv = cur ? cur.add(v) : v;
        if (nv.isZero()) m.delete(k); else m.set(k, nv);
      }
      return new Sym(m);
    }
    neg() {
      const m = new Map();
      for (const [k, v] of this.terms) m.set(k, v.neg());
      return new Sym(m);
    }
    sub(o) { return this.add(o.neg()); }
    scale(f) {
      if (f.isZero()) return new Sym();
      const m = new Map();
      for (const [k, v] of this.terms) m.set(k, v.mul(f));
      return new Sym(m);
    }
    mul(o) {
      if (this.isZero() || o.isZero()) return new Sym();
      const m = new Map();
      for (const [k1, c1] of this.terms) {
        const p1 = parseSymKey(k1);
        for (const [k2, c2] of o.terms) {
          const p2 = parseSymKey(k2);
          const { s, r } = mulRad(p1.rad, p2.rad);
          const key = symKey(p1.piExp + p2.piExp, r);
          const coef = c1.mul(c2).mul(new Frac(s, 1n));
          const cur = m.get(key);
          const nv = cur ? cur.add(coef) : coef;
          if (nv.isZero()) m.delete(key); else m.set(key, nv);
        }
      }
      return new Sym(m);
    }
    approx() {
      let sum = 0;
      for (const [k, c] of this.terms) {
        const { piExp, rad } = parseSymKey(k);
        sum += c.toNumber() * Math.pow(Math.PI, piExp) * Math.sqrt(Number(rad));
      }
      return sum;
    }
    absSym() {
      if (this.isZero()) return this.clone();
      return this.approx() < 0 ? this.neg() : this.clone();
    }
    powInt(exp) {
      exp = BigInt(exp);
      if (exp === 0n) return Sym.fromInt(1);
      const neg = exp < 0n;
      let e = neg ? -exp : exp;
      if (e > 10000n) throw new NotExact();
      if (this.terms.size > 1 && e > 256n) throw new NotExact();
      let result = Sym.fromInt(1);
      let base = this;
      while (e > 0n) {
        if (e & 1n) {
          result = result.mul(base);
          if (result.terms.size > 160) throw new NotExact();
        }
        e >>= 1n;
        if (e > 0n) {
          base = base.mul(base);
          if (base.terms.size > 160) throw new NotExact();
        }
      }
      if (neg) {
        if (result.isZero()) throw mathError();
        return symDiv(Sym.fromInt(1), result);
      }
      return result;
    }
  }

  function singleTerm(sym) {
    if (!sym || sym.terms.size !== 1) return null;
    const [k, coef] = sym.terms.entries().next().value;
    const p = parseSymKey(k);
    return { piExp: p.piExp, rad: p.rad, coef };
  }

  // Recursively invert a sum of radicals with rational coefficients (no pi factors)
  function invertRadSum(B, depth = 0) {
    if (depth > 20) throw new NotExact();
    if (B.terms.size === 0) throw mathError();
    if (B.terms.size === 1) {
      const { rad, coef } = singleTerm(B);
      if (!coef) throw new NotExact();
      // 1 / (c * sqrt(d)) = sqrt(d) / (c * d)
      const invCoef = coef.inv().div(new Frac(rad, 1n));
      return Sym.radical(rad, invCoef, 0);
    }
    let p = null;
    for (const k of B.terms.keys()) {
      const { rad } = parseSymKey(k);
      if (rad > 1n) { p = smallestPrimeFactor(rad); break; }
    }
    if (p === null) throw new NotExact();
    const Xm = new Map(), Ym = new Map();
    for (const [k, c] of B.terms) {
      const { piExp, rad } = parseSymKey(k);
      if (piExp !== 0) throw new NotExact();
      if (rad % p === 0n) {
        const nk = symKey(0, rad / p);
        const cur = Ym.get(nk);
        const nv = cur ? cur.add(c) : c;
        if (nv.isZero()) Ym.delete(nk); else Ym.set(nk, nv);
      } else {
        Xm.set(k, c);
      }
    }
    const X = new Sym(Xm), Y = new Sym(Ym);
    // B = X + Y√p  =>  B⁻¹ = (X − Y√p) / (X² − p·Y²)
    const sqrtP = Sym.radical(p, F1, 0);
    const D = X.mul(X).sub(Y.mul(Y).scale(new Frac(p, 1n)));
    const invD = invertRadSum(D, depth + 1);
    return X.sub(Y.mul(sqrtP)).mul(invD);
  }

  function symDiv(a, b) {
    if (b.isZero()) throw mathError();
    if (a.isZero()) return Sym.zero();
    if (b.terms.size === 1) {
      const sp = singleTerm(b);
      const m = new Map();
      for (const [ka, ca] of a.terms) {
        const pa = parseSymKey(ka);
        const newPi = pa.piExp - sp.piExp;
        if (newPi < 0) throw new NotExact();
        const { s, r } = mulRad(pa.rad, sp.rad);
        // ca*√ra / (c*√rb) = (ca/c) * (s/rb) * √r
        const coef = ca.div(sp.coef).mul(new Frac(s, 1n)).div(new Frac(sp.rad, 1n));
        const key = symKey(newPi, r);
        const cur = m.get(key);
        const nv = cur ? cur.add(coef) : coef;
        if (nv.isZero()) m.delete(key); else m.set(key, nv);
      }
      return new Sym(m);
    }
    // multi-term denominator: only works when all terms share the same pi power
    let kp = null;
    for (const k of b.terms.keys()) {
      const p = parseSymKey(k).piExp;
      if (kp === null) kp = p; else if (kp !== p) throw new NotExact();
    }
    const Bm = new Map();
    for (const [k, c] of b.terms) Bm.set(symKey(0, parseSymKey(k).rad), c);
    const B = new Sym(Bm);
    const invB = invertRadSum(B);
    const prod = a.mul(invB);
    if (kp === 0) return prod;
    const m = new Map();
    for (const [k, c] of prod.terms) {
      const p = parseSymKey(k);
      const newPi = p.piExp - kp;
      if (newPi < 0) throw new NotExact();
      const key = symKey(newPi, p.rad);
      const cur = m.get(key);
      const nv = cur ? cur.add(c) : c;
      if (nv.isZero()) m.delete(key); else m.set(key, nv);
    }
    return new Sym(m);
  }

  function intRoot(n, q) {
    // exact integer q-th root of n>=0, or null
    if (q < 2n) return n;
    if (q > 64n) return null;
    if (n < 2n) return n;
    if (n.toString(2).length > 4000) return null;
    const qn = Number(q);
    let hi = 1n << BigInt(Math.ceil(n.toString(2).length / qn) + 1);
    let lo = 1n;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1n;
      const pw = mid ** q;
      if (pw === n) return mid;
      if (pw < n) lo = mid + 1n; else hi = mid - 1n;
    }
    return null;
  }

  // ---------------------------------------------------------------- CalcVal
  class CalcVal {
    constructor(exact = null, approx = undefined) {
      this.exact = exact || null;
      this.approx = approx;
    }
    static exact(sym) { return new CalcVal(sym, undefined); }
    static float(x) {
      if (typeof x !== 'number' || Number.isNaN(x) || !Number.isFinite(x)) throw mathError();
      return new CalcVal(null, x);
    }
    num() {
      if (this.approx === undefined) this.approx = this.exact ? this.exact.approx() : 0;
      return this.approx;
    }
    isExact() { return this.exact !== null; }
  }
  const CV_ZERO = CalcVal.exact(Sym.zero());
  const CV_ONE = CalcVal.exact(Sym.fromInt(1));

  function isZeroVal(v) {
    if (v.exact) return v.exact.isZero();
    return v.num() === 0;
  }
  function rationalOf(v) {
    if (!v || !v.exact) return null;
    if (v.exact.isZero()) return F0;
    const s = singleTerm(v.exact);
    if (s && s.piExp === 0 && s.rad === 1n) return s.coef;
    return null;
  }
  function piMultipleOf(v) {
    if (!v || !v.exact) return null;
    const s = singleTerm(v.exact);
    if (s && s.piExp === 1 && s.rad === 1n) return s.coef;
    return null;
  }
  function valAdd(a, b) {
    if (a.exact && b.exact) return CalcVal.exact(a.exact.add(b.exact));
    return CalcVal.float(a.num() + b.num());
  }
  function valSub(a, b) {
    if (a.exact && b.exact) return CalcVal.exact(a.exact.sub(b.exact));
    return CalcVal.float(a.num() - b.num());
  }
  function valMul(a, b) {
    if (a.exact && b.exact) {
      try { return CalcVal.exact(a.exact.mul(b.exact)); }
      catch (e) { if (!(e instanceof NotExact)) throw e; }
    }
    return CalcVal.float(a.num() * b.num());
  }
  function valDiv(a, b) {
    if (isZeroVal(b)) throw mathError();
    if (a.exact && b.exact) {
      try { return CalcVal.exact(symDiv(a.exact, b.exact)); }
      catch (e) { if (!(e instanceof NotExact)) throw e; }
    }
    return CalcVal.float(a.num() / b.num());
  }
  function valNeg(a) {
    return a.exact ? CalcVal.exact(a.exact.neg()) : CalcVal.float(-a.num());
  }
  function valAbs(a) {
    return a.exact ? CalcVal.exact(a.exact.absSym()) : CalcVal.float(Math.abs(a.num()));
  }

  function valPow(base, exp) {
    const pe = rationalOf(exp);
    if (pe) {
      if (isZeroVal(base)) {
        if (pe.sign() > 0) return CV_ZERO;
        throw mathError();
      }
      if (pe.isInt()) {
        const e = pe.n;
        if (e === 0n) return CV_ONE;
        if (base.exact) {
          try { return CalcVal.exact(base.exact.powInt(e)); }
          catch (err) { if (!(err instanceof NotExact)) throw err; }
        }
        const x = base.num();
        let r;
        if (Math.abs(Number(e)) > 1e6) {
          // use logs to avoid overflow inside Math.pow
          const lg = Number(e) * Math.log(Math.abs(x));
          if (lg > 709) throw mathError();
          r = Math.pow(x, Number(e));
        } else {
          r = Math.pow(x, Number(e));
        }
        return CalcVal.float(r);
      }
      const p = pe.n, q = pe.d;
      const rb = rationalOf(base);
      if (rb) {
        const neg = rb.sign() < 0;
        if (neg && (q % 2n === 0n)) throw mathError();
        if (q === 2n) {
          const root = Sym.sqrtFrac(rb.abs());
          try {
            const sym = root.powInt(p);
            return CalcVal.exact(neg ? sym.neg() : sym);
          } catch (err) { if (!(err instanceof NotExact)) throw err; }
        } else {
          const rn = intRoot(rb.n >= 0n ? rb.n : -rb.n, q);
          const rd = intRoot(rb.d, q);
          if (rn !== null && rd !== null) {
            const rootF = new Frac(neg ? -rn : rn, rd);
            try { return CalcVal.exact(Sym.fromFrac(rootF).powInt(p)); }
            catch (err) { if (!(err instanceof NotExact)) throw err; }
          }
        }
      }
      const x = base.num();
      if (x < 0 && (q % 2n === 0n)) throw mathError();
      let r = Math.pow(Math.abs(x), Number(p) / Number(q));
      if (x < 0 && (p % 2n !== 0n)) r = -r;
      return CalcVal.float(r);
    }
    // irrational exponent -> float
    const x = base.num(), y = exp.num();
    if (x < 0) {
      const r0 = Math.round(y);
      if (Math.abs(y - r0) > 1e-12) throw mathError();
    }
    return CalcVal.float(Math.pow(x, y));
  }

  function valSqrt(v) {
    if (isZeroVal(v)) return CV_ZERO;
    const x = v.num();
    if (x < 0) throw mathError();
    const rb = rationalOf(v);
    if (rb) {
      if (rb.sign() < 0) throw mathError();
      return CalcVal.exact(Sym.sqrtFrac(rb));
    }
    return CalcVal.float(Math.sqrt(x));
  }

  function nthRootValue(n, v) {
    // n is a JS integer >= 2
    const x = v.num();
    if (x < 0 && n % 2 === 0) throw mathError();
    if (x === 0) return CV_ZERO;
    const rb = rationalOf(v);
    if (rb && n <= 64) {
      const neg = rb.sign() < 0;
      const rn = intRoot(neg ? -rb.n : rb.n, BigInt(n));
      const rd = intRoot(rb.d, BigInt(n));
      if (rn !== null && rd !== null) {
        return CalcVal.exact(Sym.fromFrac(new Frac(neg ? -rn : rn, rd)));
      }
    }
    let r = Math.pow(Math.abs(x), 1 / n);
    if (x < 0) r = -r;
    return CalcVal.float(r);
  }

  function valNroot(nVal, radVal) {
    const nf = rationalOf(nVal);
    if (!nf || !nf.isInt() || nf.n < 2n || nf.n > 100n) throw mathError();
    const n = Number(nf.n);
    if (n === 2) return valSqrt(radVal);
    return nthRootValue(n, radVal);
  }

  function valFact(v) {
    const rf = rationalOf(v);
    if (!rf || !rf.isInt() || rf.n < 0n || rf.n > 69n) throw mathError();
    const n = Number(rf.n);
    let r = 1n;
    for (let i = 2; i <= n; i++) r *= BigInt(i);
    return CalcVal.exact(Sym.fromFrac(new Frac(r, 1n)));
  }

  function valLog(base, arg) {
    const b = base.num(), a = arg.num();
    if (!(b > 0) || !(a > 0) || b === 1) throw mathError();
    const rb = rationalOf(base), ra = rationalOf(arg);
    if (rb && ra && rb.sign() > 0 && ra.sign() > 0) {
      // try exact integer exponent k in [-80, 80]
      let cur = F1;
      for (let k = 0; k <= 80; k++) {
        if (cur.equals(ra)) return CalcVal.exact(Sym.fromInt(k));
        cur = cur.mul(rb);
      }
      cur = F1;
      for (let k = 1; k <= 80; k++) {
        cur = cur.div(rb);
        if (cur.equals(ra)) return CalcVal.exact(Sym.fromInt(-k));
      }
    }
    return CalcVal.float(Math.log(a) / Math.log(b));
  }

  function valLn(arg) {
    const a = arg.num();
    if (!(a > 0)) throw mathError();
    const ra = rationalOf(arg);
    if (ra && ra.n === 1n && ra.d === 1n) return CV_ZERO;
    return CalcVal.float(Math.log(a));
  }

  function valExp(x) {
    if (isZeroVal(x)) return CV_ONE;
    return CalcVal.float(Math.exp(x.num()));
  }

  // ---------------------------------------------------------------- Trigonometry
  let TRIG_TABLE = null;
  function buildTrigTable() {
    if (TRIG_TABLE) return;
    const s1 = Sym.radical(6n, new Frac(1n, 4n)).sub(Sym.radical(2n, new Frac(1n, 4n))); // sin 15
    const s5 = Sym.radical(6n, new Frac(1n, 4n)).add(Sym.radical(2n, new Frac(1n, 4n))); // sin 75
    const base = [
      Sym.zero(),
      s1,
      Sym.fromFrac(new Frac(1n, 2n)),
      Sym.radical(2n, new Frac(1n, 2n)),
      Sym.radical(3n, new Frac(1n, 2n)),
      s5,
      Sym.fromInt(1),
    ];
    const t = new Array(24);
    for (let k = 0; k < 24; k++) {
      if (k <= 6) t[k] = base[k];
      else if (k <= 12) t[k] = base[12 - k];
      else t[k] = t[k - 12].neg();
    }
    TRIG_TABLE = t;
  }

  function exactDegreesForTrig(arg, ctx) {
    if (ctx.angle === 'D') {
      const r = rationalOf(arg);
      return r ? r : null;
    }
    if (ctx.angle === 'G') {
      const r = rationalOf(arg);
      return r ? r.mul(new Frac(9n, 10n)) : null;
    }
    const c = piMultipleOf(arg);
    return c ? c.mul(new Frac(180n, 1n)) : null;
  }

  function trigForward(fn, arg, ctx) {
    const deg = exactDegreesForTrig(arg, ctx);
    if (deg) {
      const r = deg.div(new Frac(15n, 1n));
      if (r.isInt()) {
        buildTrigTable();
        let k = Number(((r.n % 24n) + 24n) % 24n);
        const s = TRIG_TABLE[k];
        if (fn === 'sin') return CalcVal.exact(s.clone());
        const c = TRIG_TABLE[(k + 6) % 24];
        if (fn === 'cos') return CalcVal.exact(c.clone());
        if (c.isZero()) throw mathError();
        return CalcVal.exact(symDiv(s, c));
      }
    }
    const x = arg.num();
    const rad = ctx.angle === 'D' ? x * Math.PI / 180 : ctx.angle === 'G' ? x * Math.PI / 200 : x;
    const y = fn === 'sin' ? Math.sin(rad) : fn === 'cos' ? Math.cos(rad) : Math.tan(rad);
    if (fn === 'tan' && Math.abs(Math.cos(rad)) < 1e-14) throw mathError();
    return CalcVal.float(y);
  }

  let INVERSE_TABLES = null;
  function buildInverseTables() {
    if (INVERSE_TABLES) return;
    const r6 = Sym.radical(6n, new Frac(1n, 4n)), r2 = Sym.radical(2n, new Frac(1n, 4n));
    const s15 = r6.sub(r2); // (√6-√2)/4
    const s75 = r6.add(r2); // (√6+√2)/4
    const r2h = Sym.radical(2n, new Frac(1n, 2n));
    const r3h = Sym.radical(3n, new Frac(1n, 2n));
    const r3_3 = Sym.radical(3n, new Frac(1n, 3n));
    const rt3 = Sym.radical(3n, F1);
    const asin = [
      { v: Sym.zero(), deg: new Frac(0n, 1n) },
      { v: s15, deg: new Frac(15n, 1n) },
      { v: Sym.fromFrac(new Frac(1n, 2n)), deg: new Frac(30n, 1n) },
      { v: r2h, deg: new Frac(45n, 1n) },
      { v: r3h, deg: new Frac(60n, 1n) },
      { v: s75, deg: new Frac(75n, 1n) },
      { v: Sym.fromInt(1), deg: new Frac(90n, 1n) },
    ];
    const atan = [
      { v: Sym.zero(), deg: new Frac(0n, 1n) },
      { v: Sym.fromInt(2).sub(rt3), deg: new Frac(15n, 1n) }, // 2 - √3
      { v: r3_3, deg: new Frac(30n, 1n) },
      { v: Sym.fromInt(1), deg: new Frac(45n, 1n) },
      { v: rt3, deg: new Frac(60n, 1n) },
      { v: Sym.fromInt(2).add(rt3), deg: new Frac(75n, 1n) }, // 2 + √3
    ];
    INVERSE_TABLES = { asin, atan };
  }

  function symEquals(a, b) { return a.sub(b).isZero(); }

  function findAsinDeg(argSym) {
    // returns Frac degrees in [-90, 90] or null
    buildInverseTables();
    const neg = argSym.approx() < 0;
    const absSym = neg ? argSym.neg() : argSym;
    for (const row of INVERSE_TABLES.asin) {
      if (symEquals(absSym, row.v)) return neg ? row.deg.neg() : row.deg;
    }
    return null;
  }

  function findAtanDeg(argSym) {
    buildInverseTables();
    const neg = argSym.approx() < 0;
    const absSym = neg ? argSym.neg() : argSym;
    for (const row of INVERSE_TABLES.atan) {
      if (symEquals(absSym, row.v)) return neg ? row.deg.neg() : row.deg;
    }
    return null;
  }

  function degreesToAngleVal(deg, ctx) {
    if (ctx.angle === 'D') return CalcVal.exact(Sym.fromFrac(deg));
    if (ctx.angle === 'R') return CalcVal.exact(Sym.pi(1, deg.div(new Frac(180n, 1n))));
    return CalcVal.exact(Sym.fromFrac(deg.mul(new Frac(10n, 9n))));
  }

  function angleNumberFromRad(rad, ctx) {
    if (ctx.angle === 'D') return rad * 180 / Math.PI;
    if (ctx.angle === 'G') return rad * 200 / Math.PI;
    return rad;
  }

  function trigInverse(fn, arg, ctx) {
    const x = arg.num();
    if ((fn === 'asin' || fn === 'acos') && (x < -1 || x > 1)) throw mathError();
    if (arg.exact) {
      buildInverseTables();
      if (fn === 'asin') {
        const d = findAsinDeg(arg.exact);
        if (d) return degreesToAngleVal(d, ctx);
      } else if (fn === 'acos') {
        // acos(x) = 90° - asin(x)
        const d = findAsinDeg(arg.exact);
        if (d) return degreesToAngleVal(new Frac(90n, 1n).sub(d), ctx);
      } else {
        const d = findAtanDeg(arg.exact);
        if (d) return degreesToAngleVal(d, ctx);
      }
    }
    const rad = fn === 'asin' ? Math.asin(x) : fn === 'acos' ? Math.acos(x) : Math.atan(x);
    return CalcVal.float(angleNumberFromRad(rad, ctx));
  }

  function hyperbolic(fn, arg) {
    const x = arg.num();
    switch (fn) {
      case 'sinh':
        if (x === 0) return CV_ZERO;
        return CalcVal.float(Math.sinh(x));
      case 'cosh':
        if (x === 0) return CV_ONE;
        return CalcVal.float(Math.cosh(x));
      case 'tanh':
        if (x === 0) return CV_ZERO;
        return CalcVal.float(Math.tanh(x));
      case 'asinh':
        if (x === 0) return CV_ZERO;
        return CalcVal.float(Math.asinh(x));
      case 'acosh':
        if (x < 1) throw mathError();
        return CalcVal.float(Math.acosh(x));
      case 'atanh':
        if (x <= -1 || x >= 1) throw mathError();
        if (x === 0) return CV_ZERO;
        return CalcVal.float(Math.atanh(x));
    }
    throw mathError();
  }

  function funcVal(name, arg, ctx) {
    switch (name) {
      case 'sin': case 'cos': case 'tan':
        return trigForward(name, arg, ctx);
      case 'asin': case 'acos': case 'atan':
        return trigInverse(name, arg, ctx);
      case 'sinh': case 'cosh': case 'tanh': case 'asinh': case 'acosh': case 'atanh':
        return hyperbolic(name, arg);
      case 'ln': return valLn(arg);
      case 'log': return valLog(CalcVal.exact(Sym.fromInt(10)), arg);
      case 'Rnd': {
        const x = arg.num();
        if (x === 0) return CV_ZERO;
        return CalcVal.float(Number(x.toPrecision(10)));
      }
      default:
        throw syntaxError();
    }
  }

  // ---------------------------------------------------------------- Tree evaluator
  function evalSeq(seq, ctx, allowEmpty) {
    if (!seq || seq.length === 0) {
      if (allowEmpty) return CV_ZERO;
      throw syntaxError();
    }
    let pos = 0;
    const peek = () => (pos < seq.length ? seq[pos] : null);
    const next = () => seq[pos++];

    function startsAtom(tok) {
      if (!tok) return false;
      if (tok.t === 'num' || tok.t === 'const' || tok.t === 'ans' || tok.t === 'var' || tok.t === 'ran') return true;
      if (tok.t === 'frac' || tok.t === 'mixed' || tok.t === 'pow' || tok.t === 'sqrt' || tok.t === 'cbrt' ||
          tok.t === 'nroot' || tok.t === 'logbase' || tok.t === 'wrap' || tok.t === 'post') return true;
      if (tok.t === 'op' && tok.op === 'neg') return true;
      return false;
    }

    function parseExpr() {
      let left = parseTerm();
      for (;;) {
        const t = peek();
        if (t && t.t === 'op' && (t.op === '+' || t.op === '-')) {
          next();
          const right = parseTerm();
          left = t.op === '+' ? valAdd(left, right) : valSub(left, right);
        } else break;
      }
      return left;
    }

    function parseTerm() {
      let left = parseImplicit();
      for (;;) {
        const t = peek();
        if (t && t.t === 'op' && (t.op === '*' || t.op === '/' || t.op === 'P' || t.op === 'C')) {
          next();
          const right = parseImplicit();
          if (t.op === '*') left = valMul(left, right);
          else if (t.op === '/') left = valDiv(left, right);
          else {
            // nPr / nCr
            const nf = rationalOf(left), rf = rationalOf(right);
            if (!nf || !rf || !nf.isInt() || !rf.isInt() || nf.n < 0n || rf.n < 0n || rf.n > nf.n) throw mathError();
            const n = Number(nf.n), r = Number(rf.n);
            if (n > 69 || r > 69) throw mathError();
            let num = 1n;
            for (let i = 0; i < r; i++) num *= BigInt(n - i);
            if (t.op === 'C') {
              let den = 1n;
              for (let i = 2; i <= r; i++) den *= BigInt(i);
              num /= den;
            }
            left = CalcVal.exact(Sym.fromFrac(new Frac(num, 1n)));
          }
        } else break;
      }
      return left;
    }

    function parseImplicit() {
      let left = parseUnary();
      while (peek() && startsAtom(peek())) {
        const right = parseUnary();
        left = valMul(left, right);
      }
      return left;
    }

    function parseUnary() {
      const t = peek();
      if (t && t.t === 'op' && t.op === 'neg') {
        next();
        return valNeg(parseUnary());
      }
      return parseAtom();
    }

    function parseNumberLiteral() {
      let text = '';
      let hasDot = false;
      while (peek() && peek().t === 'num') {
        const ch = next().ch;
        if (ch === '.') {
          if (hasDot) throw syntaxError();
          hasDot = true;
        }
        text += ch;
      }
      if (hasDot) ctx.hasDecimal = true;
      if (text === '' || text === '.') throw syntaxError();
      const parts = text.split('.');
      const intPart = parts[0] || '0';
      const fracPart = parts.length > 1 ? parts[1] : '';
      if (!/^\d*$/.test(intPart) || !/^\d*$/.test(fracPart)) throw syntaxError();
      const digits = (intPart + fracPart) || '0';
      const n = BigInt(digits);
      const d = 10n ** BigInt(fracPart.length);
      return CalcVal.exact(Sym.fromFrac(new Frac(n, d)));
    }

    function parseAtom() {
      const t = peek();
      if (!t) throw syntaxError();
      if (t.t === 'num') return parseNumberLiteral();
      if (t.t === 'const') {
        next();
        if (t.c === 'π') return CalcVal.exact(Sym.pi(1, F1));
        if (t.c === 'e') return CalcVal.float(Math.E);
        throw syntaxError();
      }
      if (t.t === 'ans') { next(); return ctx.ans || CV_ZERO; }
      if (t.t === 'var') {
        next();
        return (ctx.vars && ctx.vars[t.v]) || CV_ZERO;
      }
      if (t.t === 'ran') { next(); return CalcVal.float(Math.random()); }
      if (t.t === 'op' && t.op === 'neg') { next(); return valNeg(parseUnary()); }
      if (t.t === 'frac') {
        next();
        const n = evalSeq(t.num, ctx, false);
        const d = evalSeq(t.den, ctx, false);
        return valDiv(n, d);
      }
      if (t.t === 'mixed') {
        next();
        const w = evalSeq(t.whole, ctx, false);
        const n = evalSeq(t.num, ctx, false);
        const d = evalSeq(t.den, ctx, false);
        const fracPart = valDiv(n, d);
        const wf = rationalOf(w);
        if (wf && wf.sign() < 0) return valNeg(valAdd(valAbs(w), fracPart));
        return valAdd(w, fracPart);
      }
      if (t.t === 'pow') {
        next();
        const b = evalSeq(t.base, ctx, false);
        const e = evalSeq(t.exp, ctx, false);
        return valPow(b, e);
      }
      if (t.t === 'sqrt') { next(); return valSqrt(evalSeq(t.rad, ctx, false)); }
      if (t.t === 'cbrt') { next(); return nthRootValue(3, evalSeq(t.rad, ctx, false)); }
      if (t.t === 'nroot') {
        next();
        const n = evalSeq(t.n, ctx, false);
        const rad = evalSeq(t.rad, ctx, false);
        return valNroot(n, rad);
      }
      if (t.t === 'logbase') {
        next();
        const b = evalSeq(t.base, ctx, false);
        const a = evalSeq(t.arg, ctx, false);
        return valLog(b, a);
      }
      if (t.t === 'wrap') {
        next();
        const a = evalSeq(t.arg, ctx, false);
        if (t.kind === 'abs') return valAbs(a);
        if (t.kind === 'paren') return a;
        return funcVal(t.name, a, ctx);
      }
      if (t.t === 'post') {
        next();
        const a = evalSeq(t.arg, ctx, false);
        switch (t.op) {
          case 'sq': return valMul(a, a);
          case 'cube': return valMul(valMul(a, a), a);
          case 'inv': return valDiv(CV_ONE, a);
          case 'fact': return valFact(a);
          case 'pct': return valDiv(a, CalcVal.exact(Sym.fromInt(100)));
          default: throw syntaxError();
        }
      }
      throw syntaxError();
    }

    const result = parseExpr();
    if (pos < seq.length) throw syntaxError();
    return result;
  }

  function createContext(opts) {
    opts = opts || {};
    const vars = {};
    for (const v of ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y']) vars[v] = CV_ZERO;
    return {
      angle: opts.angle || 'D',
      ans: opts.ans || CV_ZERO,
      vars: opts.vars || vars,
      hasDecimal: false,
    };
  }

  function evaluate(expr, ctx) {
    ctx.hasDecimal = false;
    const val = evalSeq(expr, ctx, true);
    return { val, hasDecimal: ctx.hasDecimal };
  }

  // ---------------------------------------------------------------- Decimal formatting
  // Returns { neg, isSci, digits, exp, intDigits, fracDigits }
  function decimalParts(x, sig = 10) {
    if (typeof x !== 'number' || Number.isNaN(x) || !Number.isFinite(x)) throw mathError();
    if (Object.is(x, -0)) x = 0;
    const neg = x < 0;
    x = Math.abs(x);
    if (x === 0) return { neg: false, isSci: false, digits: '0', exp: 0, plain: '0', mantissa: '0' };
    const s = x.toExponential(sig - 1);
    const [m, eStr] = s.split('e');
    const exp = parseInt(eStr, 10);
    const digits = m.replace('.', '');
    const isSci = exp >= sig || exp <= -sig; // < 10^-9 or >= 10^10 for sig=10
    let plain = null, mantissa = null;
    if (!isSci) {
      if (exp >= 0) {
        if (exp + 1 >= digits.length) {
          plain = digits + '0'.repeat(exp + 1 - digits.length);
        } else {
          const ip = digits.slice(0, exp + 1);
          let fp = digits.slice(exp + 1).replace(/0+$/, '');
          plain = fp ? ip + '.' + fp : ip;
        }
      } else {
        let fp = '0'.repeat(-exp - 1) + digits;
        fp = fp.replace(/0+$/, '');
        plain = '0.' + fp;
      }
      plain = plain.replace(/^0+(?=\d)/, '');
    } else {
      let rest = digits.slice(1).replace(/0+$/, '');
      mantissa = digits[0] + (rest ? '.' + rest : '');
    }
    return { neg, isSci, digits, exp, plain, mantissa };
  }

  // ---------------------------------------------------------------- exports
  const api = {
    CalcError, NotExact, mathError, syntaxError,
    Frac, Sym, CalcVal,
    CV_ZERO, CV_ONE,
    singleTerm, rationalOf, piMultipleOf,
    symDiv, valAdd, valSub, valMul, valDiv, valNeg, valAbs, valPow, valSqrt, valNroot,
    valFact, valLog, valLn, valExp, funcVal,
    createContext, evaluate, evalSeq,
    decimalParts,
    extractSquare, isqrt, intRoot,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.FXEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
