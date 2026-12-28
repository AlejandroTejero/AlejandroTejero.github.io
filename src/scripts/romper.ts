import { calma } from './util';

/**
 * Letras que se parten en trozos cerca del ratón y vuelven a su sitio.
 * Cada letra se recorta en varios polígonos (clip-path, en em: valen para cualquier tamaño). En reposo se ve
 * la letra original entera; los trozos solo aparecen mientras se mueven.
 */
/* Alcance del ratón y separación máxima (en em), y giro máximo (en radianes) */
const RADIO = 0.3, FUERZA = 0.085, GIRO = 0.16;

type Punto = [number, number];
interface Trozo { el: HTMLElement; cx: number; cy: number; signo: number; x: number; y: number; r: number; vx: number; vy: number; vr: number }

/** Corta un polígono convexo por la recta que pasa por a y b. */
function cortar(p: Punto[], a: Punto, b: Punto) {
  const lado = (q: Punto) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
  const dos: [Punto[], Punto[]] = [[], []];
  p.forEach((q, i) => {
    const s = p[(i + 1) % p.length], u = lado(q), v = lado(s);
    dos[u >= 0 ? 0 : 1].push(q);
    if (u * v < 0) {
      const t = u / (u - v), c: Punto = [q[0] + (s[0] - q[0]) * t, q[1] + (s[1] - q[1]) * t];
      dos[0].push(c); dos[1].push(c);
    }
  });
  return dos.filter((x) => x.length > 2);
}

export function romper(nombre: HTMLElement) {
  if (calma) return;
  // Azar con semilla: los cortes son siempre los mismos
  let semilla = 11;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

  const letras = [...nombre.querySelectorAll<HTMLElement>('i')].map((caja) => {
    const texto = caja.textContent!, em = parseFloat(getComputedStyle(caja).fontSize);
    const w = caja.offsetWidth / em, h = caja.offsetHeight / em;
    const entera = Object.assign(document.createElement('span'), { className: 'entera', textContent: texto });
    caja.replaceChildren(entera);
    let polis: Punto[][] = [[[-0.3, -0.35], [w + 0.3, -0.35], [w + 0.3, h + 0.45], [-0.3, h + 0.45]]];
    for (let c = 0; c < 3; c++) {
      const an = c * 1.05 + azar() * 0.7 - 0.2, px = w / 2 + (azar() - 0.5) * w * 0.4, py = h * (0.38 + azar() * 0.36);
      const dx = Math.cos(an) * 9, dy = Math.sin(an) * 9;
      polis = polis.flatMap((p) => cortar(p, [px - dx, py - dy], [px + dx, py + dy]));
    }
    const trozos: Trozo[] = polis.map((p) => {
      const el = Object.assign(document.createElement('span'), { className: 'trozo', textContent: texto });
      el.setAttribute('aria-hidden', 'true');
      // Centro del trozo dentro de la letra (las esquinas del recorte quedan muy lejos)
      const d = p.map(([x, y]) => [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))]);
      const cx = d.reduce((s, q) => s + q[0], 0) / d.length, cy = d.reduce((s, q) => s + q[1], 0) / d.length;
      el.style.clipPath = `polygon(${p.map(([x, y]) => `${x.toFixed(4)}em ${y.toFixed(4)}em`).join(',')})`;
      el.style.transformOrigin = `${cx.toFixed(4)}em ${cy.toFixed(4)}em`;
      caja.append(el);
      return { el, cx, cy, signo: azar() * 2 - 1, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0 };
    });
    return { caja, trozos, rota: false };
  });

  let raton: Punto | null = null, marco = 0, antes = 0, soltar = 0;
  const bucle = (ahora: number) => {
    const em = parseFloat(getComputedStyle(nombre).fontSize), dt = antes ? Math.min(2, (ahora - antes) / 16.7) : 1;
    antes = ahora;
    let viva = false;
    for (const l of letras) {
      const c = l.caja.getBoundingClientRect();
      let mueve = false;
      for (const t of l.trozos) {
        let mx = 0, my = 0, mr = 0;
        if (raton) {
          const dx = c.left / em + t.cx - raton[0] / em, dy = c.top / em + t.cy - raton[1] / em, d = Math.hypot(dx, dy) || 0.01;
          const f = Math.exp(-((d / RADIO) ** 2));
          if (f > 0.02) { mx = (dx / d) * f * FUERZA; my = (dy / d) * f * FUERZA; mr = t.signo * f * GIRO; }
        }
        // Muelle: vuelve a su sitio con un rebote corto
        const freno = 0.74 ** dt;
        t.vx = (t.vx + (mx - t.x) * 0.15 * dt) * freno; t.vy = (t.vy + (my - t.y) * 0.15 * dt) * freno; t.vr = (t.vr + (mr - t.r) * 0.15 * dt) * freno;
        t.x += t.vx * dt; t.y += t.vy * dt; t.r += t.vr * dt;
        const quieto = Math.abs(t.x) + Math.abs(t.y) + Math.abs(t.r) < 0.0012 && Math.abs(t.vx) + Math.abs(t.vy) + Math.abs(t.vr) < 0.0012;
        if (!quieto || mx || my) mueve = true;
        t.el.style.transform = `translate(${t.x.toFixed(4)}em,${t.y.toFixed(4)}em) rotate(${t.r.toFixed(4)}rad)`;
      }
      if (mueve !== l.rota) { l.rota = mueve; l.caja.classList.toggle('rota', mueve); }
      viva ||= mueve;
    }
    if (viva) marco = requestAnimationFrame(bucle); else { marco = 0; antes = 0; }
  };
  const mover = () => { marco ||= requestAnimationFrame(bucle); };
  const cerca = (e: PointerEvent) => {
    const r = nombre.getBoundingClientRect(), m = 60;
    return e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m;
  };

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (cerca(e)) raton = [e.clientX, e.clientY]; else if (raton) raton = null; else return;
    mover();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (raton) { raton = null; mover(); } });

  // Táctil: se abre donde tocas y se cierra solo
  nombre.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    raton = [e.clientX, e.clientY];
    clearTimeout(soltar);
    soltar = window.setTimeout(() => { raton = null; mover(); }, 650);
    mover();
  });
}
