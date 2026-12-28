import { calma } from './util';

/** Menú del móvil: una ola de puntos sale del botón, cubre la pantalla y deja paso a los enlaces. */
const raiz = document.documentElement;
const barra = document.querySelector<HTMLElement>('#bar')!;
const boton = document.querySelector<HTMLButtonElement>('#burger')!;
const menu = document.querySelector<HTMLElement>('#menu')!;
const lienzo = menu.querySelector('canvas')!;
const movil = matchMedia('(max-width:900px)');

/* Milisegundos que tarda la ola en abrirse y en recogerse, separación de los puntos y ancho de la ola */
const ABRIR = 560, CERRAR = 460, PASO = 12, OLA = 210;

let abierto = false, avance = 0, ultimo = 0, pendiente = 0;
let ancho = 0, alto = 0, bx = 0, by = 0, lejos = 0, fondo = '', tinta = '';

function medir() {
  const d = Math.min(devicePixelRatio || 1, 2), r = boton.getBoundingClientRect(), estilo = getComputedStyle(raiz);
  ancho = innerWidth; alto = innerHeight;
  lienzo.width = ancho * d; lienzo.height = alto * d;
  lienzo.getContext('2d')!.scale(d, d);
  bx = r.left + r.width / 2; by = r.top + r.height / 2;
  lejos = Math.hypot(Math.max(bx, ancho - bx), alto - by);
  fondo = estilo.getPropertyValue('--bg'); tinta = estilo.getPropertyValue('--text');
}

/** Dibuja la ola: 0 es cerrada y 1, la pantalla entera. */
function pintar(p: number) {
  const g = lienzo.getContext('2d')!, frente = p * (lejos + OLA + PASO * 2);
  g.clearRect(0, 0, ancho, alto);
  const capa = (color: string, radio: (q: number) => number) => {
    g.fillStyle = color; g.beginPath();
    for (let fila = 0, y = -PASO; y < alto + PASO; y += PASO * 0.866, fila++) {
      for (let x = (fila % 2 ? PASO / 2 : 0) - PASO; x < ancho + PASO; x += PASO) {
        const q = (frente - Math.hypot(x - bx, y - by)) / OLA, r = q > 0 ? radio(q) : 0;
        if (r > 0) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); }
      }
    }
    g.fill();
  };
  // Primero los puntos del color del fondo, que crecen hasta taparlo todo; encima, los de la cresta
  capa(fondo, (q) => PASO * 0.62 * Math.min(1, q * 2.1));
  capa(tinta, (q) => (q < 1 ? PASO * 0.36 * Math.sin(Math.PI * q ** 0.8) : 0));
}

const curva = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

function paso(ahora: number) {
  pendiente = 0;
  avance = calma ? +abierto : Math.min(1, Math.max(0, avance + (ahora - ultimo) / (abierto ? ABRIR : -CERRAR)));
  ultimo = ahora;
  const fin = avance === +abierto;
  menu.classList.toggle('lleno', avance === 1);
  if (!fin || !abierto) pintar(curva(avance));
  if (!fin) { pendiente = requestAnimationFrame(paso); return; }
  if (!abierto) {
    menu.classList.remove('visible', 'cerrando');
    barra.classList.remove('con-menu');
  }
}

function cambiar(abrir: boolean) {
  if (abrir === abierto) return;
  abierto = abrir;
  medir();
  boton.setAttribute('aria-expanded', String(abrir));
  boton.setAttribute('aria-label', (abrir ? boton.dataset.cerrar : boton.dataset.menu)!);
  // Con el menú abierto, la página de detrás ni se desplaza ni recibe el foco
  raiz.classList.toggle('menu-abierto', abrir);
  document.querySelectorAll<HTMLElement>('main,footer').forEach((e) => { e.inert = abrir; });
  if (abrir) { menu.classList.add('visible'); barra.classList.add('con-menu'); }
  menu.classList.toggle('abierto', abrir);
  menu.classList.toggle('cerrando', !abrir);
  ultimo = performance.now();
  pendiente ||= requestAnimationFrame(paso);
}

boton.addEventListener('click', () => cambiar(!abierto));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && abierto) { cambiar(false); boton.focus(); } });
movil.addEventListener('change', () => { if (!movil.matches) cambiar(false); });

menu.addEventListener('click', (e) => {
  const enlace = (e.target as Element).closest('a');
  if (!enlace || enlace.target || enlace.protocol === 'mailto:') return;
  if (enlace.dataset.n) menu.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a === enlace));
  // A otra página: el menú se queda y lo tapa el telón
  if (enlace.pathname !== location.pathname || e.metaKey || e.ctrlKey || e.shiftKey) return;
  // En esta misma: se salta a la sección con la pantalla cubierta y, al recogerse la ola, ya está ahí
  e.preventDefault();
  history.pushState(null, '', enlace.href);
  const destino = enlace.hash && document.getElementById(enlace.hash.slice(1));
  setTimeout(() => {
    if (destino) destino.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' });
    cambiar(false);
  }, calma ? 0 : 130);
});

// Al volver con el botón "atrás" la página puede venir congelada con el menú abierto
addEventListener('pageshow', (e) => { if (e.persisted) cambiar(false); });
