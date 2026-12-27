import url from '../assets/trama/enchufe.bin?url';
import { ajustar, cargarPuntos, fotograma, pintar } from './trama';
import { calma } from './util';

/** Las dos mitades se acercan cuando el bloque entra en pantalla. */
async function enchufe(c: HTMLCanvasElement) {
  const puntos = await cargarPuntos(url);
  const izquierda: number[] = [], derecha: number[] = [];
  for (let i = 0; i < puntos.length; i += 3) (puntos[i] < 932 ? izquierda : derecha).push(puntos[i], puntos[i + 1], puntos[i + 2]);
  let g = ajustar(c), union = 0, meta = 0;

  const pedir = fotograma(() => {
    union = calma || Math.abs(meta - union) < 0.002 ? meta : union + (meta - union) * 0.075;
    const k = c.width / 1800, y = -(c.height / k - 560) / 2, x = union * 62;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    pintar(g, derecha, { escala: k, x, y });
    pintar(g, izquierda, { escala: k, x: -x, y });
    if (union !== meta) pedir();
  });
  pedir();

  // Al cambiar de tema cambia el color de la sombra
  new MutationObserver(pedir).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  addEventListener('resize', () => { g = ajustar(c); pedir(); });
  new IntersectionObserver(([e]) => { meta = e.intersectionRatio > 0.7 ? 1 : 0; pedir(); }, { threshold: [0, 0.7, 1] }).observe(c);
}

const lienzo = document.querySelector<HTMLCanvasElement>('#plug');
if (lienzo) enchufe(lienzo);
