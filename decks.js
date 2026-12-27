export class Decks {
  constructor() { this.list = []; this.hit = null; this.any = false; }
  add(d) { this.list.push(d); return d; }
  at(x, y, feet) { let h = -1e9; this.hit = null; for (const d of this.list) { if (!d.on || x < d.x0 || x > d.x1 || y < d.y0 || y > d.y1) continue; const z = d.z(x, y); if (z > h && z <= feet + 0.55) { h = z; this.hit = d; } } return h; }
  tidy() { this.any = this.list.some(d => d.on); }
}
export const DECKS = new Decks();
