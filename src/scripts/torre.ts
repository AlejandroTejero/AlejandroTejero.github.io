import url from '../assets/trama/torre.bin?url';
import { ajustar, cargarPuntos, fotograma, pintar } from './trama';
import { calma, suave } from './util';

const ANCHO = 652, ALTO = 790;

async function torre(c: HTMLCanvasElement) {
  const puntos = await cargarPuntos(url);
  let g = ajustar(c), escala = 1, inicio: number | null = null, visible = true;
  const raton = { x: -999, y: -999, fuerza: 0, meta: 0 };

  const pedir = fotograma((ahora) => {
    // mientras suena la intro, el reloj de la montaje no corre
    if (document.documentElement.classList.contains('intro-on')) inicio = ahora;
    inicio ??= ahora;
    const s = calma || document.documentElement.classList.contains('intro-torre') ? 9 : (ahora - inicio) / 1000;
    raton.fuerza += (raton.meta - raton.fuerza) * 0.12;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    const k = (escala = Math.min(c.width / 660, c.height / 800));
    const flotar = calma ? 0 : Math.sin(ahora / 1100) * 7 * k;
    g.translate((c.width - ANCHO * k) / 2, (c.height - ALTO * k) / 2 + flotar);
    pintar(g, puntos, {
      escala: k, x: 124, y: 54,
      crecer: s > 2.4 ? null : (_, y) => suave((s - 0.35 - ((830 - y) / 760) * 1.2) / 0.9),
      cerca: raton.fuerza > 0.01 ? (x, y) => {
        const d = ((x - raton.x) ** 2 + (y - raton.y) ** 2) / 9000;
        return d > 5 ? 0 : 5 * raton.fuerza * Math.exp(-d);
      } : null,
    });
    if (!calma && visible) pedir();
  });
  pedir();

  if (!calma) {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect(), s = (escala * r.width) / c.width;
      raton.x = 124 + (e.clientX - r.left - (r.width - ANCHO * s) / 2) / s;
      raton.y = 54 + (e.clientY - r.top - (r.height - ALTO * s) / 2) / s;
      raton.meta = 1;
    });
    c.addEventListener('pointerleave', () => { raton.meta = 0; });
  }
  addEventListener('resize', () => { g = ajustar(c); pedir(); });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; pedir(); }).observe(c);
}

const lienzo = document.querySelector<HTMLCanvasElement>('#tower');
if (lienzo) torre(lienzo);
