export class Nums {
  constructor(T = Float32Array) { this.T = T; this.a = new T(256); this.length = 0; }
  push(a, b, c, d, e, f) {
    const n = arguments.length; if (this.length + n > this.a.length) { const o = new this.T(Math.ceil((this.length + n) * 1.5)); o.set(this.a); this.a = o; }
    const t = this.a; let i = this.length; t[i++] = a; if (n > 1) { t[i++] = b; if (n > 2) { t[i++] = c; if (n > 3) { t[i++] = d; if (n > 4) { t[i++] = e; if (n > 5) t[i++] = f; } } } } return this.length = i;
  }
  done() { return this.a.slice(0, this.length); }
}
export const corners = (I, n) => n < 65535 ? Uint16Array.from(I.a.subarray(0, I.length)) : I.done();      // a list of corners of a shape with n points
