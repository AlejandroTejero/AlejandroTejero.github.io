// Reglas de Tactical Battle, pasadas del Python original (personajes.py y jugador.py)
export type Clase = 'MED' | 'ART' | 'FRA' | 'INT';
export interface Unidad { k: Clase; vida: number; max: number; pos: string; enf: number }
export interface Accion { u: Clase; tipo: 'mover' | 'hab'; celda: string }
export interface Suceso { k: Clase; pos: string; que: 'herido' | 'baja' | 'visto'; vida: number }

export const COLS = ['A', 'B', 'C', 'D'];
export const CELDAS = [1, 2, 3, 4].flatMap((f) => COLS.map((c) => c + f));
export const ORDEN: Clase[] = ['MED', 'ART', 'FRA', 'INT'];
const VIDA: Record<Clase, number> = { MED: 1, ART: 2, FRA: 3, INT: 2 };
const DANO: Record<Clase, number> = { MED: 0, ART: 1, FRA: 3, INT: 0 };

export const crear = (k: Clase, pos: string): Unidad => ({ k, vida: VIDA[k], max: VIDA[k], pos, enf: 0 });
export const viva = (u: Unidad) => u.vida > 0;
export const alAzar = <T>(l: T[]): T => l[Math.floor(Math.random() * l.length)];
export const equipoAlAzar = () => {
  const libres = [...CELDAS];
  return ORDEN.map((k) => crear(k, libres.splice(Math.floor(Math.random() * libres.length), 1)[0]));
};
const existe = (c: string) => CELDAS.includes(c);
const mover = (c: string, dx: number, dy: number) => String.fromCharCode(c.charCodeAt(0) + dx) + (Number(c[1]) + dy);
/** Zona de 2x2 desde la esquina superior izquierda, recortada al tablero */
export const zona = (c: string) => [c, mover(c, 1, 0), mover(c, 0, 1), mover(c, 1, 1)].filter(existe);
/** Casillas contiguas y libres; las que ocupa una unidad caída siguen bloqueadas, como en el original */
export const contiguas = (u: Unidad, eq: Unidad[]) =>
  [mover(u.pos, 1, 0), mover(u.pos, -1, 0), mover(u.pos, 0, 1), mover(u.pos, 0, -1)].filter((c) => existe(c) && !eq.some((o) => o.pos === c));
export const heridos = (eq: Unidad[]) => eq.filter((u) => viva(u) && u.vida < u.max);
export const lista = (u: Unidad, eq: Unidad[]) => u.enf === 0 && (u.k !== 'MED' || heridos(eq).length > 0);
export const enfriar = (eq: Unidad[]) => eq.forEach((u) => { if (u.enf) u.enf--; });
export const derrotado = (eq: Unidad[]) => !eq.some((u) => viva(u) && (u.k === 'ART' || u.k === 'FRA'));

/** Lo que hace el que ataca. Devuelve el código que viaja por la red (FA1, AB2, IC3) o null si se ha movido o ha curado */
export const actuar = (a: Accion, eq: Unidad[]): string | null => {
  const u = eq.find((x) => x.k === a.u)!;
  if (a.tipo === 'mover') { u.pos = a.celda; return null; }
  u.enf = 2;
  if (u.k === 'MED') { const h = eq.find((x) => x.pos === a.celda)!; h.vida = h.max; return null; }
  return u.k[0] + a.celda;
};
/** Lo que hace el cliente atacado al recibir el código: calcula el daño en su propio tablero */
export const recibir = (codigo: string | null, eq: Unidad[]): Suceso[] => {
  if (!codigo) return [];
  const k = ({ F: 'FRA', A: 'ART', I: 'INT' } as Record<string, Clase>)[codigo[0]], celda = codigo.slice(1);
  const celdas = k === 'FRA' ? [celda] : zona(celda);
  return eq.filter((u) => viva(u) && celdas.includes(u.pos)).map((u) => {
    u.vida = Math.max(0, u.vida - DANO[k]);
    return { k: u.k, pos: u.pos, que: k === 'INT' ? 'visto' : viva(u) ? 'herido' : 'baja', vida: u.vida };
  });
};

/** La máquina juega con lo que sabe: solo los informes que ha recibido, nunca mira tu tablero */
export class Maquina {
  private sabe = new Map<Clase, { pos: string; t: number }>();
  private probadas: string[] = [];
  private t = 0;
  anotar(codigo: string | null, s: Suceso[]) {
    if (codigo) this.probadas = [codigo, ...this.probadas].slice(0, 6);
    s.forEach((x) => (x.que === 'baja' ? this.sabe.delete(x.k) : this.sabe.set(x.k, { pos: x.pos, t: this.t })));
  }
  decidir(eq: Unidad[]): Accion | null {
    this.t++;
    const u = (k: Clase) => { const x = eq.find((y) => y.k === k)!; return viva(x) && lista(x, eq) ? x : null; };
    const vistas = [...this.sabe].filter(([, v]) => this.t - v.t <= 2).sort(([a], [b]) => Number(b === 'FRA' || b === 'ART') - Number(a === 'FRA' || a === 'ART'));
    const nueva = (l: string, c: string[]) => { const n = c.filter((x) => !this.probadas.includes(l + x)); return alAzar(n.length ? n : c); };
    const esquinas = CELDAS.filter((c) => c[0] !== 'D' && c[1] !== '4');
    const hab = (k: Clase, celda: string): Accion => ({ u: k, tipo: 'hab', celda });
    if (vistas.length) {
      const [k, { pos }] = vistas[0];
      if (u('FRA')) { this.sabe.delete(k); return hab('FRA', pos); }
      if (u('ART')) return hab('ART', alAzar(esquinas.filter((c) => zona(c).includes(pos))));
    }
    if (u('MED') && Math.random() < 0.6) return hab('MED', alAzar(heridos(eq)).pos);
    if (u('INT') && Math.random() < 0.8) return hab('INT', nueva('I', esquinas));
    if (u('ART')) return hab('ART', nueva('A', esquinas));
    if (u('FRA') && Math.random() < 0.6) return hab('FRA', nueva('F', CELDAS));
    const mueve = eq.filter((x) => viva(x) && contiguas(x, eq).length).sort((a, b) => Number(b.vida < b.max) - Number(a.vida < a.max));
    if (mueve.length) { const m = mueve[0].vida < mueve[0].max ? mueve[0] : alAzar(mueve); return { u: m.k, tipo: 'mover', celda: alAzar(contiguas(m, eq)) }; }
    return null;
  }
}
