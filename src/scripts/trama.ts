/** Dibujo en trama de puntos: cada punto son tres números (x, y, radio). */
const RADIO = 7.6;

export async function cargarPuntos(url: string) {
  const datos = new DataView(await (await fetch(url)).arrayBuffer());
  const puntos = new Float32Array(datos.byteLength / 2);
  for (let i = 0; i < puntos.length; i++) puntos[i] = datos.getUint16(i * 2, true) / (i % 3 === 2 ? 20 : 10);
  return puntos;
}

export interface Opciones {
  escala: number;
  x: number;
  y: number;
  /** Tamaño relativo (0 a 1) de cada punto, para la entrada. */
  crecer?: ((x: number, y: number) => number) | null;
  /** Radio extra de cada punto, para reaccionar al ratón. */
  cerca?: ((x: number, y: number) => number) | null;
}

export function pintar(g: CanvasRenderingContext2D, puntos: ArrayLike<number>, { escala: k, x: ox, y: oy, crecer, cerca }: Opciones) {
  // Primera pasada: círculos blancos. Segunda: la sombra de cada uno, en el color del tema (--trama)
  const oscuro = getComputedStyle(g.canvas).getPropertyValue('--trama').trim() || '#111c4e';
  for (const sombra of [false, true]) {
    g.fillStyle = sombra ? oscuro : '#fff';
    g.beginPath();
    for (let i = 0; i < puntos.length; i += 3) {
      const e = crecer ? crecer(puntos[i], puntos[i + 1]) : 1;
      if (e <= 0) continue;
      let r = (sombra ? puntos[i + 2] : RADIO) * e;
      if (sombra && cerca) r = Math.min(RADIO, r + cerca(puntos[i], puntos[i + 1]));
      const x = (puntos[i] - ox) * k, y = (puntos[i + 1] - oy) * k;
      g.moveTo(x + r * k, y);
      g.arc(x, y, r * k, 0, 6.2832);
    }
    g.fill();
  }
}

/** Ajusta la resolución del canvas a su tamaño en pantalla. */
export function ajustar(c: HTMLCanvasElement) {
  const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.max(1, (r.width * d) | 0);
  c.height = Math.max(1, (r.height * d) | 0);
  return c.getContext('2d')!;
}

/** Pide un solo fotograma aunque se llame varias veces. */
export function fotograma(dibujar: (ahora: number) => void) {
  let pendiente = 0;
  return () => { pendiente ||= requestAnimationFrame((ahora) => { pendiente = 0; dibujar(ahora); }); };
}
