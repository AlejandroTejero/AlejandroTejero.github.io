import { calma } from './util';

/**
 * Proyectos de la portada: empiezan como pósters desperdigados y, con el scroll, forman las columnas.
 * El diseño final es el del CSS: aquí se mide, se interpola hacia él y, al llegar, se quitan los estilos.
 */
const pista = document.querySelector<HTMLElement>('#destacados .pista')!;
const cols = pista.querySelector<HTMLElement>('.cols')!;
const columnas = [...cols.querySelectorAll<HTMLElement>('.col')];
const fija = matchMedia('(min-width:901px) and (min-height:620px)');
const movil = matchMedia('(max-width:900px)');

// Posición de cada póster (centro, en fracción del hueco) y giro
const disperso = [[0.13, 0.3, -11], [0.86, 0.24, 10], [0.5, 0.45, -5], [0.24, 0.8, 8], [0.76, 0.79, -8]];
const dispersoMovil = [[0.27, 0.13, -9], [0.73, 0.2, 8], [0.36, 0.45, -5], [0.7, 0.62, 9], [0.3, 0.83, -7]];

interface Caja { x: number; y: number; w: number; h: number }
let destino: Caja[] = [];
let W = 0, H = 0;
let p = 0, meta = 0, volando = false, marco = 0, antes = 0;
// Imán: con el scroll casi hecho, las columnas terminan de juntarse solas y ya responden al ratón
const JUNTA = 0.8, SEPARA = 0.68;
let juntas = false;
let raton: [number, number] | null = null;

const limitar = (v: number) => Math.max(0, Math.min(1, v));
const curva = (v: number) => v * v * (3 - 2 * v);
const animar = () => !calma && (fija.matches || movil.matches);

const abrir = (col: HTMLElement) => columnas.forEach((c) => c.classList.toggle('on', c === col));

function soltar() {
  volando = false;
  // Sin transiciones: si no, las columnas se encogerían y volverían a crecer al soltarlas
  cols.classList.add('mide');
  cols.classList.remove('vuelo');
  cols.style.height = '';
  columnas.forEach((c) => ['width', 'height', 'transform', '--q'].forEach((s) => c.style.removeProperty(s)));
  void cols.offsetWidth;
  cols.classList.remove('mide');
}

/** Fin del viaje: las columnas quedan activas al momento, sin tener que mover el ratón. */
function llegar() {
  soltar();
  cols.classList.add('recien');
  setTimeout(() => cols.classList.remove('recien'), 700);
  const encima = raton && document.elementFromPoint(...raton)?.closest<HTMLElement>('.col');
  if (encima) abrir(encima);
}

/** Mide las columnas en su sitio, sin transiciones a medias. */
function medir() {
  soltar();
  cols.classList.add('mide');
  W = cols.clientWidth; H = cols.clientHeight;
  destino = columnas.map((c) => ({ x: c.offsetLeft, y: c.offsetTop, w: c.offsetWidth, h: c.offsetHeight }));
  cols.classList.remove('mide');
}

function calcularMeta() {
  let v: number;
  if (fija.matches) {
    // La escena se queda fija: se forman en el primer 80 % del recorrido
    v = limitar(-pista.getBoundingClientRect().top / ((pista.offsetHeight - innerHeight) * 0.8));
  } else {
    // En móvil no se fija nada: se ordenan mientras la lista sube por la pantalla
    v = limitar((innerHeight * 0.6 - cols.getBoundingClientRect().top) / (innerHeight * 0.4));
  }
  // Dos umbrales distintos para que no dude si te paras justo en el límite
  juntas = v >= (juntas ? SEPARA : JUNTA);
  meta = juntas ? 1 : v;
}

function pintar() {
  if (p >= 1) { if (volando) llegar(); return; }
  if (!volando) {
    medir();
    volando = true;
    cols.style.height = `${H}px`;
    cols.classList.add('vuelo');
  }
  const m = movil.matches;
  const w0 = m ? W * 0.46 : Math.min(330, W * 0.23), h0 = m ? 190 : Math.min(290, H * 0.56);
  columnas.forEach((c, i) => {
    const t = curva(limitar(p * 1.24 - i * 0.06)), d = destino[i];
    const [cx, cy, giro] = (m ? dispersoMovil : disperso)[i];
    const mezcla = (a: number, b: number) => a + (b - a) * t;
    c.style.width = `${mezcla(w0, d.w)}px`;
    c.style.height = `${mezcla(h0, d.h)}px`;
    c.style.transform = `translate(${mezcla(cx * W - w0 / 2, d.x)}px,${mezcla(cy * H - h0 / 2, d.y)}px) rotate(${giro * (1 - t)}deg)`;
    // --q: el póster se convierte en columna al final del viaje
    c.style.setProperty('--q', String(limitar((t - 0.6) / 0.4)));
  });
}

function bucle(ahora: number) {
  const ms = antes ? Math.min(50, ahora - antes) : 16.7;
  antes = ahora;
  // Sigue al scroll con suavidad, pero con una velocidad mínima: así no se eterniza el último tramo
  const dif = meta - p, paso = Math.max(Math.abs(dif) * (1 - Math.exp(-ms * 0.0105)), ms * 0.0007);
  p = Math.abs(dif) <= paso ? meta : p + Math.sign(dif) * paso;
  pintar();
  if (p === meta) { marco = 0; antes = 0; } else marco = requestAnimationFrame(bucle);
}
const mover = () => { if (!animar()) return; calcularMeta(); if (!marco && p !== meta) marco = requestAnimationFrame(bucle); };
function colocar() {
  cancelAnimationFrame(marco); marco = 0; antes = 0;
  soltar();
  if (!animar()) { p = 1; return; }
  calcularMeta(); p = meta; pintar();
}

columnas.forEach((c) => {
  ['mouseenter', 'pointermove', 'focusin', 'click'].forEach((ev) => c.addEventListener(ev, () => { if (!volando && !c.classList.contains('on')) abrir(c); }));
  // Con el teclado se va directo a las columnas ya formadas
  c.addEventListener('focusin', () => {
    if (!volando || !c.matches(':focus-visible')) return;
    abrir(c);
    const y = fija.matches ? pista.getBoundingClientRect().top + pista.offsetHeight - innerHeight : cols.getBoundingClientRect().top - 90;
    scrollTo({ top: scrollY + y, behavior: 'instant' });
    colocar();
  });
  // Mientras es un póster, pulsarlo abre el proyecto
  c.addEventListener('click', (e) => {
    if (!volando || (e.target as Element).closest('a')) return;
    c.querySelector<HTMLAnchorElement>('.go')?.click();
  });
});

addEventListener('pointermove', (e) => { raton = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }, { passive: true });
addEventListener('scroll', mover, { passive: true });
let ancho = innerWidth, altura = innerHeight;
addEventListener('resize', () => {
  // La barra del navegador del móvil cambia el alto al desplazarse: eso no obliga a recolocar
  if (movil.matches && innerWidth === ancho && Math.abs(innerHeight - altura) < 160) return;
  ancho = innerWidth; altura = innerHeight;
  colocar();
});
colocar();
