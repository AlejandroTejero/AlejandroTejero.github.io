import torreUrl from '../assets/trama/torre.bin?url';
import { cargarPuntos } from './trama';

/*
 * Intro de la portada: unos 10 s dibujados en un canvas.
 * Empieza y acaba con puntos: un mar que forma la bienvenida, y una esfera que se convierte en la torre de la portada.
 * En medio, cada escena sale de la anterior: las piezas de la ventana se recolocan como nodos, la cámara sigue el
 * cable hasta Postgres y la tapa de la base de datos, vista desde arriba, es el principio de la esfera.
 * Todo es función del tiempo (t en ms), así que cada fotograma se puede repetir
 * y el tamaño de la ventana puede cambiar en cualquier momento.
 */

const raiz = document.documentElement;
const intro = document.querySelector<HTMLElement>('#intro');

/* ---------- guion (ms) ---------- */
const T_WEB = 2050, T_AUTO = T_WEB + 1900, T_DATA = T_AUTO + 2000, T_FIN = T_DATA + 1850;
const SALE = [0, 1480, 1090, 1330];   // cuándo se va el título de cada escena (en tiempo de escena)
const CLIC = 1160;            // clic en el botón de la ventana
const DESARMA = T_AUTO - 380; // la página se desmonta
const VIAJE = T_AUTO + 1200, LLEGA = 860;   // la cámara sigue el cable hasta entrar en Postgres
const CENITAL = T_FIN - 470;  // la cámara sube hasta ver los discos desde arriba
const AGUANTE = 1750;         // la gran esfera se queda este tiempo en el centro antes de formar la torre
const CIERRE = 3000;          // duración total del cierre
const SH = AGUANTE - 760;     // retraso del cambio de fondo del cierre
const DUR = T_FIN + CIERRE;

/* ---------- la torre de la portada ---------- */
const RADIO = 7.6, TOR_W = 652, TOR_H = 790, TOR_X = 124, TOR_Y = 54;

/* ---------- paleta ---------- */
const GRAFITO = '#0e1013', GRIS = '#e5e7ea', WHITE = '#f4f6fb', ORANGE = '#ff6d5a', MINT = '#5eead4', AZUL = '#3551c9', VERDE = '#34d17c';
const SANS = '"Inter Tight Variable","Inter Tight",system-ui,sans-serif';
const MONO = '"JetBrains Mono",ui-monospace,monospace';

/* ---------- curvas ---------- */
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const tramo = (t: number, a: number, d: number) => clamp((t - a) / d);
const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
const out3 = (x: number) => 1 - (1 - x) ** 3;
const outExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const in3 = (x: number) => x * x * x;
const inOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const back = (x: number, s = 1.8) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2);
/** escala de entrada con rebote (0 antes de empezar) */
const pop = (t: number, a: number, d = 480, s = 1.8) => back(tramo(t, a, d), s);
const TAU = Math.PI * 2;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mezcla = (a: string, b: string, x: number) => {
  const p = rgb(a), q = rgb(b);
  return `#${p.map((v, i) => Math.round(lerp(v, q[i], clamp(x))).toString(16).padStart(2, '0')).join('')}`;
};

type Ctx = CanvasRenderingContext2D;
interface Tema { bg: [string, string, string]; fg: string; sub: string; acc: string; claro: boolean }
const oscuro = (acc: string): Tema => ({ bg: ['#20242b', '#14171b', '#0e1013'], fg: WHITE, sub: 'rgba(255,255,255,.66)', acc, claro: false });
const claro = (acc: string): Tema => ({ bg: ['#f3f4f6', '#e5e7ea', '#d5d9df'], fg: GRAFITO, sub: 'rgba(14,16,19,.68)', acc, claro: true });
/* bienvenida, web, automatización, datos y cierre: grafito y claro se alternan */
const TEMAS = [oscuro(WHITE), claro(AZUL), oscuro(ORANGE), claro(AZUL), oscuro(MINT)];
interface Textos {
  bienvenida: { titulo: string };
  escenas: { titulo: string; sub: string }[];
  cierre: string[];
}

function rr(g: Ctx, x: number, y: number, w: number, h: number, r: number) {
  w = Math.max(0, w); h = Math.max(0, h);
  g.beginPath();
  g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}
/** círculo; con radio 0 deja el trazado vacío para que un fill() posterior no pinte la figura anterior */
function disco(g: Ctx, x: number, y: number, r: number) {
  g.beginPath();
  if (r > 0) g.arc(x, y, r, 0, TAU);
}

async function arrancar(el: HTMLElement) {
  const lienzo = el.querySelector<HTMLCanvasElement>('#intro-cv')!;
  const g = lienzo.getContext('2d')!;
  const saltar = el.querySelector<HTMLButtonElement>('#intro-saltar')!;
  const textos: Textos = JSON.parse(el.querySelector('#intro-textos')!.textContent || '{}');
  const previo = document.activeElement as HTMLElement | null;
  let fin = false, vivo = true;

  scrollTo(0, 0);
  saltar.focus({ preventScroll: true });

  const quitar = () => {
    vivo = false;
    raiz.classList.remove('intro-on');
    el.remove();
    scrollTo(0, 0);
    previo?.focus?.({ preventScroll: true });
  };
  /** completo: la torre ya está colocada y se queda mientras aparece la portada */
  const salir = (completo: boolean) => {
    if (fin) return;
    fin = true;
    raiz.classList.remove('intro-on');
    if (completo) {
      raiz.classList.add('intro-torre');
      el.classList.add('fin-ok');
      setTimeout(() => lienzo.classList.add('apaga'), 1000);
      setTimeout(quitar, 1600);
    } else {
      el.classList.add('fin-salto');
      setTimeout(quitar, 520);
    }
  };
  el.addEventListener('click', () => salir(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') salir(false); });

  // las letras se dibujan en el canvas: hay que esperar a las fuentes (como mucho 1,2 s)
  await Promise.race([
    Promise.all([`600 80px ${SANS}`, `300 80px ${SANS}`, `800 80px ${SANS}`, `400 12px ${MONO}`].map((f) => document.fonts.load(f))),
    new Promise((r) => setTimeout(r, 1200)),
  ]).catch(() => {});
  const puntos = await cargarPuntos(torreUrl);
  if (fin) return;

  /* ---------- los puntos ---------- */
  const N = puntos.length / 3;
  // azar con semilla: la intro es siempre la misma
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const ex = new Float32Array(N), ey = new Float32Array(N), ez = new Float32Array(N);   // esfera unidad
  const tx = new Float32Array(N), ty = new Float32Array(N);                             // torre en pantalla
  const ret = new Float32Array(N), ret2 = new Float32Array(N), dly = new Float32Array(N);
  const px = new Float32Array(N), py = new Float32Array(N);                             // palabra de bienvenida
  const sitio = new Uint16Array(N);                                                     // reparto en cada figura
  const oro = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y);
    ex[i] = Math.cos(i * oro) * r; ey[i] = y; ez[i] = Math.sin(i * oro) * r;
    ret[i] = azar(); ret2[i] = azar(); sitio[i] = i;
  }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [sitio[i], sitio[j]] = [sitio[j], sitio[i]]; }
  const LIENZO = Math.floor(N * 0.3);   // puntos que hacen de lienzo punteado, por toda la pantalla

  /* ---------- medidas ---------- */
  let W = 0, H = 0, dpr = 1, movil = true, pad = 40;
  let gcols = 1, gs = 36, wx0 = 0, wy0 = 0, wpaso = 6;
  let fondos: CanvasGradient[] = [];
  let vx = 0, vy = 0, vs = 300, u = 1;            // caja de los dibujos (400 x 400 unidades)
  let txX = 40, txBase = 600, txMax = 300, txFs = 60, subFs = 16, subW = 300;
  let wFs = 60;
  let k = 1, oX = 0, oY = 0, sx = 0, sy = 0, sR = 100;

  function medir() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
    movil = W < 760 || H > W * 1.05;
    pad = Math.min(44, Math.max(18, W * 0.03)) + 19;
    if (movil) {
      vs = Math.min(W - 2 * pad, H * 0.44); vx = W / 2; vy = H * 0.42;
      txBase = H - Math.max(150, H * 0.18); txFs = Math.min(W * 0.17, 76); txMax = W - 2 * pad;
      subFs = 16; subW = W - 2 * pad;
      wFs = Math.min(W * 0.24, 120);
    } else {
      vs = Math.min(W * 0.44, H * 0.72); vx = W * 0.71; vy = H * 0.45;
      txBase = H - Math.max(110, H * 0.17); txFs = Math.min(W * 0.088, H * 0.17, 150); txMax = W * 0.46;
      subFs = Math.min(21, Math.max(16, H * 0.022)); subW = Math.min(460, W * 0.36);
      wFs = Math.min(W * 0.19, H * 0.4, 360);
    }
    txX = pad;
    u = vs / 400;
    const c = document.querySelector<HTMLCanvasElement>('#tower');
    if (c && c.getBoundingClientRect().width > 0) {
      const r = c.getBoundingClientRect();
      k = Math.min(r.width / 660, r.height / 800);
      oX = r.left + (r.width - TOR_W * k) / 2; oY = r.top + (r.height - TOR_H * k) / 2;
    } else { k = Math.min(W / 700, H / 900); oX = W / 2 - (TOR_W * k) / 2; oY = H / 2 - (TOR_H * k) / 2; }
    for (let i = 0; i < N; i++) {
      tx[i] = oX + (puntos[i * 3] - TOR_X) * k; ty[i] = oY + (puntos[i * 3 + 1] - TOR_Y) * k;
      // la torre se construye de abajo arriba, como en la portada
      dly[i] = (1 - (puntos[i * 3 + 1] - TOR_Y) / TOR_H) * 360 + ret[i] * 110;
    }
    sx = W / 2; sy = H / 2;
    // la esfera ocupa el 80 % de la pantalla (del alto en ordenador, del ancho en móvil)
    sR = Math.min(W, H) * 0.4;
    medidas.clear();
    fondos = TEMAS.map((th, i) => {
      const cx = i === 0 || i === 4 ? W / 2 : vx, cy = i === 0 || i === 4 ? H / 2 : vy;
      const l = g.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(W, H) * 0.75);
      th.bg.forEach((c, j) => l.addColorStop([0, 0.5, 1][j], c));
      return l;
    });
    gs = Math.sqrt((W * H) / LIENZO); gcols = Math.ceil(W / gs);
    palabraEnPuntos();
  }

  /* ---------- texto ---------- */
  const medidas = new Map<string, { xs: number[]; w: number }>();
  /** posición de cada letra (con el interletrado apretado de la web) */
  function letras(txt: string, fs: number, peso = 600) {
    const clave = `${peso}|${fs}|${txt}`;
    let m = medidas.get(clave);
    if (!m) {
      g.font = `${peso} ${fs}px ${SANS}`;
      const tr = -0.045 * fs, xs = [...txt].map((_, i) => g.measureText(txt.slice(0, i)).width + i * tr);
      m = { xs, w: g.measureText(txt).width + (txt.length - 1) * tr };
      medidas.set(clave, m);
    }
    return m;
  }
  const ajustar = (txt: string, fs: number, max: number, peso = 600) => Math.min(fs, (fs * max) / letras(txt, fs, peso).w);

  /** la palabra de bienvenida, rellena de puntos en una trama que gasta (casi) todos los que hay */
  const aux = document.createElement('canvas'), a2 = aux.getContext('2d', { willReadFrequently: true })!;
  function palabraEnPuntos() {
    const txt = textos.bienvenida.titulo, fs = (wFs = ajustar(txt, wFs, (W - 2 * pad) * (movil ? 1 : 0.86), 700));
    const { xs, w } = letras(txt, fs, 700), alto = Math.ceil(fs * 1.1);
    wx0 = (W - w) / 2; wy0 = H / 2 + fs * 0.36;
    aux.width = Math.ceil(w + 8); aux.height = alto;
    a2.font = `700 ${fs}px ${SANS}`; a2.fillStyle = '#000'; a2.textBaseline = 'alphabetic';
    [...txt].forEach((c, i) => a2.fillText(c, xs[i], fs));
    const d = a2.getImageData(0, 0, aux.width, alto).data;
    let lista: [number, number][] = [];
    for (wpaso = Math.max(1.6, fs * 0.016); ; wpaso *= 1.02) {
      lista = [];
      for (let r = 0, y = 0; y < alto; r++, y = r * wpaso * 0.866) for (let x = r % 2 ? wpaso / 2 : 0; x < aux.width; x += wpaso) {
        if (d[(Math.floor(y) * aux.width + Math.floor(x)) * 4 + 3] > 110) lista.push([x, y]);
      }
      if (lista.length <= N) break;
    }
    lista.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < N; i++) { const [x, y] = lista[Math.floor((i * lista.length) / N)]; px[i] = wx0 + x; py[i] = wy0 - fs + y; }
  }
  /**
   * Texto que aparece y se va a través de una trama de puntos que crecen de izquierda a derecha.
   * ve: 0 a 1 de entrada, va: 0 a 1 de salida
   */
  function tramado(txt: string, x: number, y: number, fs: number, ve: number, va: number, color: string, peso = 600, s = Math.max(5, fs / 13)) {
    if (ve <= 0 || va >= 1) return;
    const { xs, w } = letras(txt, fs, peso), alto = fs * 1.35, y1 = y - fs * 1.02;
    const pinta = (c: Ctx, ox: number, oy: number) => {
      c.font = `${peso} ${fs}px ${SANS}`; c.fillStyle = color; c.textBaseline = 'alphabetic';
      [...txt].forEach((l, i) => c.fillText(l, ox + xs[i], oy));
    };
    if (ve >= 1 && va <= 0) { pinta(g, x, y); return; }
    const an = Math.ceil((w + fs * 0.2) * dpr), al = Math.ceil(alto * dpr);
    if (aux.width !== an || aux.height !== al) { aux.width = an; aux.height = al; }
    a2.setTransform(dpr, 0, 0, dpr, 0, 0); a2.globalCompositeOperation = 'source-over';
    a2.clearRect(0, 0, w + fs, alto); pinta(a2, fs * 0.05, y - y1);
    a2.globalCompositeOperation = 'destination-in'; a2.beginPath();
    for (let r = 0, yy = 0; yy < alto + s; r++, yy = r * s * 0.866) for (let xx = r % 2 ? s / 2 : 0; xx < w + fs * 0.2 + s; xx += s) {
      const f = xx / (w + fs * 0.2), q = clamp((ve * 1.5 - f) / 0.5) * (1 - clamp((va * 1.5 - f) / 0.5));
      if (q > 0.02) { a2.moveTo(xx + q * s * 0.64, yy); a2.arc(xx, yy, q * s * 0.64, 0, TAU); }
    }
    a2.fill();
    g.drawImage(aux, x - fs * 0.05, y1, an / dpr, al / dpr);
  }
  /** titular que sube letra a letra desde una máscara y sale hacia arriba */
  function rotulo(txt: string, x: number, y: number, fs: number, tin: number, tout: number, color: string, peso = 600, paso = 36) {
    if (tin <= 0) return;
    const { xs, w } = letras(txt, fs, peso);
    g.save();
    g.beginPath(); g.rect(x - fs * 0.2, y - fs * 1.08, w + fs * 0.6, fs * 1.34); g.clip();
    g.font = `${peso} ${fs}px ${SANS}`; g.fillStyle = color; g.textBaseline = 'alphabetic';
    [...txt].forEach((c, i) => {
      const e = outExpo(tramo(tin, i * paso, 640));
      const o = tout > 0 ? in3(tramo(tout, i * 16, 260)) : 0;
      if (e <= 0 || o >= 1) return;
      g.fillText(c, x + xs[i], y + (1 - e) * fs * 1.12 - o * fs * 1.15);
    });
    g.restore();
  }
  /** texto mono que se escribe solo, con cursor */
  function teclea(txt: string, x: number, y: number, fs: number, tin: number, dur: number, color: string, alfa = 1) {
    if (tin <= 0 || alfa <= 0) return;
    const n = Math.round(txt.length * tramo(tin, 0, dur));
    g.font = `400 ${fs}px ${MONO}`; g.fillStyle = color; g.globalAlpha = alfa;
    const s = txt.slice(0, n).toUpperCase();
    g.fillText(s, x, y);
    if (tin < dur + 500 && Math.floor(tin / 120) % 2 === 0) g.fillRect(x + g.measureText(s).width + 2, y - fs * 0.8, fs * 0.55, fs * 0.95);
    g.globalAlpha = 1;
  }
  function envolver(txt: string, fs: number, max: number) {
    g.font = `500 ${fs}px ${SANS}`;
    const out: string[] = [];
    let linea = '';
    for (const p of txt.split(' ')) {
      const prueba = linea ? `${linea} ${p}` : p;
      if (g.measureText(prueba).width > max && linea) { out.push(linea); linea = p; } else linea = prueba;
    }
    if (linea) out.push(linea);
    return out;
  }
  function subtitulo(txt: string, x: number, y: number, tin: number, tout: number, color: string) {
    const a = out3(tramo(tin, 0, 500)) * (1 - tramo(tout, 0, 160));
    if (a <= 0) return;
    g.font = `500 ${subFs}px ${SANS}`; g.fillStyle = color; g.globalAlpha = a;
    envolver(txt, subFs, subW).forEach((l, i) => g.fillText(l, x, y + i * subFs * 1.35 + (1 - a) * 10));
    g.globalAlpha = 1;
  }

  /* ---------- piezas comunes ---------- */
  function rejilla(color: string, alfa: number) {
    const ed = pad - 19, ancho = (W - 2 * ed) / 4;
    g.strokeStyle = color; g.globalAlpha = alfa; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i <= 4; i++) { const x = Math.round(ed + i * ancho) + 0.5; g.moveTo(x, 0); g.lineTo(x, H); }
    g.stroke(); g.globalAlpha = 1;
  }
  function fondo(n: number) { g.fillStyle = fondos[n]; g.fillRect(0, 0, W, H); rejilla(TEMAS[n].fg, 0.07); }

  const ZOOM = [1, 1.2, 1, 1, 1];
  /* los datos se ven primero a lo lejos y se acercan, para seguir el impulso del viaje */
  function camara(n: number, t: number): [number, number, number] {
    return [vx, vy, n === 3 ? lerp(0.35, 1, outExpo(tramo(t, T_DATA - 230, 1000))) : 1];
  }
  /* inclinación: q = 1 es isométrica, q = 0 es de frente; z levanta cada capa */
  const giroWeb = (τ: number) => 0.92 * (1 - inOut(tramo(τ, 520, 520)));
  let X = 0, Y = 0, R = 0, A = 1, C = 0;   // punto que se está calculando: sitio, radio, alfa y color (0: según el fondo)
  function aPantalla(n: number, t: number, x: number, y: number, z = 0, q = 0) {
    const [cx, cy, z0] = camara(n, t);
    const xx = x * lerp(1, 0.84, q) - y * 0.84 * q, yy = x * 0.46 * q + y * lerp(1, 0.5, q) - z * q;
    const e = u * ZOOM[n];
    X = cx + (vx + xx * e - cx) * z0; Y = cy + (vy + yy * e - cy) * z0;
    return z0;
  }
  function enCaja(n: number, t: number, dibujo: () => void, q = 0, z = 0, zoom = ZOOM[n]) {
    const [cx, cy, z0] = camara(n, t);
    g.save(); g.translate(cx, cy); g.scale(z0, z0); g.translate(vx - cx, vy - cy); g.scale(u * zoom, u * zoom);
    g.transform(lerp(1, 0.84, q), 0.46 * q, -0.84 * q, lerp(1, 0.5, q), 0, -z * q);
    dibujo(); g.restore();
  }
  /** esquinas de "visor" alrededor de cada dibujo, con su etiqueta técnica */
  function visor(th: Tema, τ: number, etiqueta: string, sale: number) {
    const e = outExpo(tramo(τ, 300, 600)), a = tramo(τ, 300, 200) * (1 - tramo(τ, sale - 120, 200));
    if (a <= 0) return;
    const B = 200 * lerp(1.35, 1, e), L = 16;
    g.strokeStyle = th.fg; g.globalAlpha = 0.5 * a; g.lineWidth = 1.5 / u;
    g.beginPath();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.moveTo(i * B, j * B - j * L); g.lineTo(i * B, j * B); g.lineTo(i * B - i * L, j * B);
    }
    g.stroke();
    g.font = `400 ${10 / u}px ${MONO}`; g.fillStyle = th.fg;
    g.fillText(etiqueta.toUpperCase(), -B, -B - 9 / u);
    g.globalAlpha = 1;
  }
  /** número, título y subtítulo de cada servicio */
  function bloque(n: number, τ: number) {
    const th = TEMAS[n], e = textos.escenas[n - 1], fs = ajustar(e.titulo, txFs, txMax), sale = τ - SALE[n];
    teclea(`0${n} / 0${textos.escenas.length}`, txX, txBase - fs * 0.9 - 14, 12, τ - 160, 260, th.acc, 1 - tramo(sale, 0, 150));
    rotulo(e.titulo, txX, txBase, fs, τ - 130, sale, th.fg);
    subtitulo(e.sub, txX, txBase + Math.max(28, fs * 0.42), τ - 420, sale, th.sub);
  }
  function cursor(x: number, y: number, s: number) {
    g.save(); g.translate(x, y); g.scale(s * 1.25, s * 1.25);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 20); g.lineTo(5.5, 15); g.lineTo(9.5, 24); g.lineTo(13, 22.5); g.lineTo(9, 13.5); g.lineTo(16, 13); g.closePath();
    g.fillStyle = GRAFITO; g.fill(); g.strokeStyle = WHITE; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
    g.restore();
  }

  /* ================= de la bienvenida a la ventana: una trama de puntos que crece hasta taparlo todo ================= */
  const CAMBIO = T_WEB - 250, TAPA = 640, BANDA = 0.42;
  const tapado = (t: number, x: number, y: number) => clamp((tramo(t, CAMBIO, TAPA) * (1 + BANDA) - Math.hypot(x - W / 2, y - H / 2) / Math.hypot(W / 2, H / 2)) / BANDA);
  function tapar(t: number) {
    const s = movil ? 17 : 24;
    g.fillStyle = fondos[1]; g.beginPath();
    for (let r = 0, y = 0; y < H + s; r++, y = r * s * 0.866) for (let x = r % 2 ? s / 2 : 0; x < W + s; x += s) {
      const q = tapado(t, x, y) * s * 0.62;
      if (q > 0.2) { g.moveTo(x + q, y); g.arc(x, y, q, 0, TAU); }
    }
    g.fill();
  }

  /* ================= figuras que forman los puntos ================= */
  /** 0 · un mar de puntos en perspectiva */
  function mar(i: number, t: number) {
    const col = Math.floor(i / 48), fila = i % 48, z = 0.42 + fila * 0.075, x = (col - 36) * 0.072;
    const y = 0.5 + 0.075 * Math.sin(col * 0.32 + t * 0.0052) + 0.06 * Math.sin(fila * 0.42 - t * 0.0065);
    const nace = clamp((t - Math.abs(x / z) * 70 - fila * 2) / 200);
    X = W / 2 + (x / z) * W * 0.5; Y = H * 0.3 + (y / z) * H * 0.52;
    R = Math.min(4, 2.3 / Math.sqrt(z)) * nace; A = clamp(1.3 - z * 0.2); C = 0;
  }
  /** 1 · la palabra: una ola de luz la recorre y los puntos engordan a su paso */
  function palabra(i: number, t: number) {
    const f = (px[i] - W / 2) / W, z = 1 + 0.12 * in3(tramo(t, T_WEB - 420, 400));
    const ola = Math.exp(-(((f + 0.65 - tramo(t, 620, 1000) * 1.4) / 0.12) ** 2));
    X = W / 2 + (px[i] - W / 2) * z; Y = H / 2 + (py[i] - H / 2) * z - ola * wFs * 0.035;
    // debajo de la letra maciza se esconden, para que el borde quede limpio
    R = wpaso * (0.33 + 0.2 * ola) * Math.max(1 - tramo(t, 1175 + f * 270, 120), tramo(t, T_WEB - 440, 80)); A = 1; C = 0;
  }
  /** lienzo punteado de fondo */
  function lienzoFondo(j: number, alfa: number) {
    X = ((j % gcols) + 0.5) * gs; Y = (Math.floor(j / gcols) + 0.5) * gs; R = 1.3; A = alfa; C = 0;
  }
  function punteado(color: string, alfa: number) {
    g.fillStyle = color; g.globalAlpha = alfa; g.beginPath();
    for (let j = 0; j < LIENZO; j++) { lienzoFondo(j, 1); g.moveTo(X + R, Y); g.arc(X, Y, R, 0, TAU); }
    g.fill(); g.globalAlpha = 1;
  }
  /* 2 · la ventana: [x, y, capa, color] */
  const VENTANA: [number, number, number, number][] = [];
  const relleno = (x: number, y: number, w: number, h: number, s: number, z: number, c = 0, dentro: (a: number, b: number) => boolean = () => true) => {
    for (let b = s / 2; b < h; b += s) for (let a = s / 2; a < w; a += s) if (dentro(x + a, y + b)) VENTANA.push([x + a, y + b, z, c]);
  };
  const contorno = (x: number, y: number, w: number, h: number, s: number, z: number, c = 0) => {
    for (let a = 0; a < w; a += s) VENTANA.push([x + a, y, z, c], [x + a, y + h, z, c]);
    for (let b = 0; b < h; b += s) VENTANA.push([x, y + b, z, c], [x + w, y + b, z, c]);
  };
  const CAPA = [0, 34, 68, 102];
  contorno(-150, -110, 300, 220, 3, CAPA[0]); contorno(-150, -110, 300, 220, 3, CAPA[0]);
  relleno(-150, -110, 300, 30, 6, CAPA[1]);
  relleno(-130, -46, 150, 15, 5, CAPA[2]); relleno(-130, -24, 112, 15, 5, CAPA[2]); relleno(-130, 2, 128, 6, 6, CAPA[2]); relleno(-130, 14, 96, 6, 6, CAPA[2]);
  relleno(-130, 45, 82, 26, 5, CAPA[3], 2);
  relleno(30, -50, 84, 84, 5.5, CAPA[3], 2, (a, b) => Math.hypot(a - 72, b + 8) < 42);
  relleno(-150, -80, 300, 190, 10, CAPA[0]);
  function ventana(i: number, t: number) {
    const j = sitio[i], τ = t - T_WEB;
    if (j < LIENZO) return lienzoFondo(j, 0.3);
    const v = VENTANA[(j - LIENZO) % VENTANA.length];
    const z0 = aPantalla(1, t, v[0], v[1], v[2], giroWeb(τ));
    // con la página ya montada se esconden
    R = 1.04 * u * z0 * (1 - tramo(τ, 560, 240)); A = 1; C = v[3];
  }
  /** la esfera, que gira sobre sí misma; devuelve la profundidad del punto (-1 delante, 1 detrás) */
  function esfera(i: number, t: number) {
    const τ = t - T_FIN, ay = τ * 0.0007 + 0.6, ax = 0.38, ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
    const x1 = ex[i] * ca + ez[i] * sa, z1 = -ex[i] * sa + ez[i] * ca, y1 = ey[i] * cb - z1 * sb, z2 = ey[i] * sb + z1 * cb;
    const p = 4 / (4 + z2), cerca = 1 - clamp((z2 + 1) / 2);
    X = sx + x1 * sR * p; Y = sy + y1 * sR * p; R = (0.9 + 1.1 * cerca) * p * Math.max(1, sR / 190); A = 0.3 + 0.7 * cerca; C = i % 17 === 0 ? 4 : 0;
    return z2;
  }

  /* ================= vuelos: de una figura a la siguiente ================= */
  const FIGURAS = [mar, palabra, ventana];
  /** llegada a cada figura: cuándo empieza, cuánto dura cada punto y cuánto se escalonan */
  const VUELO = [[0, 1, 0], [230, 530, 300], [T_WEB - 330, 700, 200]];
  function punto(i: number, t: number) {
    const n = t >= VUELO[2][0] ? 2 : t >= VUELO[1][0] ? 1 : 0;
    if (!n) return mar(i, t);
    const [t0, dur, esc] = VUELO[n], orden = n === 1 ? (i / N) * 0.75 + ret[i] * 0.25 : ret[i];
    const m0 = tramo(t, t0 + orden * esc, dur);
    if (m0 >= 1) return FIGURAS[n](i, t);
    FIGURAS[n - 1](i, t);
    if (m0 <= 0) return;
    const ax = X, ay = Y, ar = R, aa = A, ac = C;
    FIGURAS[n](i, t);
    const m = inOut(m0), arco = Math.sin(m0 * Math.PI);
    let x = lerp(ax, X, m), y = lerp(ay, Y, m), r = lerp(ar, R, m);
    if (n === 1) {                       // la ola se levanta y se enrosca
      x += Math.sin(m0 * 5 + ret[i] * TAU) * arco * W * 0.035; y -= arco * H * (0.1 + 0.22 * ret2[i]);
      r *= 1 + arco * 0.9 * ret2[i];
    } else {                             // estalla hacia la cámara y se recoge
      const dx = ax - W / 2, dy = (ay - H / 2) * 2.2, d = Math.hypot(dx, dy) + 40, f = arco * (0.12 + 0.55 * ret2[i]) * W * 0.5;
      x += (dx / d) * f; y += (dy / d) * f; r *= 1 - arco * 0.5 + arco * 7 * ret2[i] ** 14;
    }
    X = x; Y = y; R = r; A = clamp(lerp(aa, A, m) + arco * 0.5); C = m0 > 0.6 ? C : ac;
  }

  /* color de los puntos: 0 según el fondo, 1 blanco, 2 azul, 3 naranja, 4 menta, 5 azul claro */
  const COLOR = [WHITE, GRAFITO, AZUL, ORANGE, MINT, '#8ea2ff'];
  const pilas = Array.from({ length: COLOR.length * 4 }, () => ({ discos: [] as number[], rayas: new Map<number, number[]>() }));
  /** apunta el punto que se acaba de calcular; con x0, y0 deja estela si va deprisa */
  function meter(claro: boolean, x0 = X, y0 = Y) {
    if (R < 0.15 || A < 0.03 || X < -60 || X > W + 60 || Y < -60 || Y > H + 60) return;
    const p = pilas[(C === 0 ? (claro ? 1 : 0) : C === 1 ? 0 : C) * 4 + Math.min(3, Math.floor(A * 4))], d = Math.hypot(X - x0, Y - y0);
    if (d > R * 0.9 && d < 260) {
      const g0 = Math.max(1, Math.round(R * 1.7)), l = p.rayas.get(g0) ?? [];
      if (!l.length) p.rayas.set(g0, l);
      l.push(x0, y0, X, Y);
    } else p.discos.push(X, Y, R);
  }
  function nube(t: number) {
    for (let i = 0; i < N; i++) {
      punto(i, t - 16);
      const x0 = X, y0 = Y;
      punto(i, t);
      meter(t > CAMBIO && tapado(t, X, Y) > 0.5, x0, y0);
    }
    volcar();
  }
  function volcar() {
    g.lineCap = 'round';
    pilas.forEach((p, j) => {
      g.globalAlpha = [0.2, 0.42, 0.68, 1][j % 4]; g.fillStyle = g.strokeStyle = COLOR[Math.floor(j / 4)];
      if (p.discos.length) {
        g.beginPath();
        for (let k0 = 0; k0 < p.discos.length; k0 += 3) { g.moveTo(p.discos[k0] + p.discos[k0 + 2], p.discos[k0 + 1]); g.arc(p.discos[k0], p.discos[k0 + 1], p.discos[k0 + 2], 0, TAU); }
        g.fill();
      }
      for (const [ancho, l] of p.rayas) {
        g.lineWidth = ancho; g.beginPath();
        for (let k0 = 0; k0 < l.length; k0 += 4) { g.moveTo(l[k0], l[k0 + 1]); g.lineTo(l[k0 + 2], l[k0 + 3]); }
        g.stroke();
      }
    });
    for (const p of pilas) { p.discos.length = 0; p.rayas.clear(); }
    g.globalAlpha = 1;
  }

  /* ================= 0 · Bienvenida: la palabra pasa de puntos a letra maciza y vuelve a deshacerse ================= */
  function bienvenida(t: number) {
    const z = 1 + 0.12 * in3(tramo(t, T_WEB - 420, 400));
    g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2);
    tramado(textos.bienvenida.titulo, wx0, wy0, wFs, tramo(t, 900, 400), tramo(t, T_WEB - 400, 260), WHITE, 700, wpaso * 2);
    g.restore();
  }

  /* ================= 1 · Diseño web: las capas de la página flotan, se apilan y se publica ================= */
  function web(t: number) {
    const τ = t - T_WEB, q = giroWeb(τ), th = TEMAS[1];
    enCaja(1, t, () => visor(th, τ, 'fig.01 — interface', SALE[1]), 0, 0, 1);
    if (t >= DESARMA) return;   // desde aquí las piezas son de la escena siguiente
    const capa = (n: number, dibujo: () => void) => {
      const e = pop(τ, 420 + n * 70, 420, 1.2);
      if (e <= 0) return;
      enCaja(1, t, () => { g.globalAlpha = clamp(e * 1.6); g.scale(lerp(0.86, 1, e), lerp(0.86, 1, e)); dibujo(); g.globalAlpha = 1; }, q, CAPA[n]);
    };
    capa(0, () => {
      rr(g, -150 + 12, -110 + 16, 300, 220, 16); g.fillStyle = 'rgba(14,16,19,.13)'; g.fill();
      rr(g, -150, -110, 300, 220, 16); g.fillStyle = '#ffffff'; g.fill(); g.strokeStyle = 'rgba(14,16,19,.16)'; g.lineWidth = 1 / u; g.stroke();
    });
    capa(1, () => {
      g.beginPath(); g.roundRect(-150, -110, 300, 30, [16, 16, 0, 0]); g.fillStyle = GRAFITO; g.fill();
      [ORANGE, '#f3c14b', VERDE].forEach((c, i) => { g.fillStyle = c; disco(g, -131 + i * 13, -95, 4); g.fill(); });
      rr(g, -72, -102, 150, 14, 7); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill();
    });
    capa(2, () => {
      g.fillStyle = GRAFITO; disco(g, -124, -64, 5.5); g.fill();
      g.fillStyle = '#b9bec8'; for (let i = 0; i < 3; i++) { rr(g, 58 + i * 28, -67, 20, 5, 2.5); g.fill(); }
      const l = (x: number, y: number, w: number, h: number, a: number) => { rr(g, x, y, w * outExpo(tramo(τ, a, 500)), h, 4); g.fill(); };
      g.fillStyle = GRAFITO; l(-130, -46, 150, 15, 560); l(-130, -24, 112, 15, 620);
      g.fillStyle = '#c3c7d0'; l(-130, 2, 128, 6, 680); l(-130, 14, 96, 6, 720);
    });
    capa(3, () => {
      g.fillStyle = AZUL; disco(g, 72, -8, 42); g.fill();
      g.save(); g.translate(102, 28); g.rotate(0.25 + τ * 0.0006); rr(g, -23, -23, 46, 46, 8); g.fillStyle = GRAFITO; g.fill(); g.restore();
      // botón: se aprieta con el clic
      const aprieta = 1 - 0.14 * Math.sin(tramo(τ, CLIC, 190) * Math.PI);
      g.save(); g.translate(-89, 58); g.scale(aprieta, aprieta);
      rr(g, -41, -13, 82, 26, 13); g.fillStyle = mezcla(AZUL, GRAFITO, tramo(τ, CLIC, 120)); g.fill();
      rr(g, -24, -3, 48, 6, 3); g.fillStyle = WHITE; g.fill();
      g.restore();
    });
    enCaja(1, t, () => {
      const et = pop(τ, CLIC + 50, 360, 2.2);
      if (et > 0) {
        g.save(); g.translate(96, 104); g.scale(et, et);
        rr(g, -54, -16, 108, 32, 10); g.fillStyle = GRAFITO; g.fill();
        g.fillStyle = VERDE; disco(g, -36, 0, 5); g.fill();
        g.font = `600 12px ${MONO}`; g.fillStyle = WHITE; g.fillText('LIVE', -24, 4.5);
        g.restore();
      }
      for (let k0 = 0; k0 < 2; k0++) {   // ondas del clic
        const pr = tramo(τ, CLIC + k0 * 80, 280);
        if (pr <= 0 || pr >= 1) continue;
        g.strokeStyle = AZUL; g.globalAlpha = 1 - pr; g.lineWidth = 2.2 / u;
        disco(g, -89, 58, 16 + 60 * out3(pr)); g.stroke(); g.globalAlpha = 1;
      }
      if (τ > 780) {
        const p = inOut(tramo(τ, 800, 340)), cs = 1 - 0.2 * Math.sin(tramo(τ, CLIC - 10, 160) * Math.PI);
        g.globalAlpha = tramo(τ, 780, 120);
        cursor(lerp(190, -82, p), lerp(190, 62, p) - Math.sin(p * Math.PI) * 70, (cs / u) * 1.05);
        g.globalAlpha = 1;
      }
    });
  }

  /* ================= 2 · Automatización: las piezas de la página se recolocan y forman un flujo estilo n8n ================= */
  const LADO = 38;
  const NODOS = [
    { x: -144, y: -14, t: 'Webhook', ic: 0, a: 760 },
    { x: -8, y: -14, t: 'AI Agent', ic: 1, a: 910 },
    { x: 130, y: -100, t: 'Send email', ic: 2, a: 1070 },
    { x: 130, y: 72, t: 'Postgres', ic: 3, a: 1200 + LLEGA * 0.62 },   // se enciende cuando llega la cámara
  ];
  const ARISTAS: [number, number, number, number][] = [[0, 1, 760, 150], [1, 2, 910, 160], [1, 3, 1200 + LLEGA * 0.1, LLEGA * 0.52]];
  const EJECUTA = [-86, 150];
  const bez = (a: number, b: number, p: number): [number, number] => {
    const D = NODOS[a], B = NODOS[b], x1 = D.x + LADO, y1 = D.y, x2 = B.x - LADO, y2 = B.y, c = (x2 - x1) * 0.55, q = 1 - p;
    return [q ** 3 * x1 + 3 * q * q * p * (x1 + c) + 3 * q * p * p * (x2 - c) + p ** 3 * x2, q ** 3 * y1 + 3 * q * q * p * y1 + 3 * q * p * p * y2 + p ** 3 * y2];
  };
  function icono(i: number) {
    g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = WHITE; g.fillStyle = WHITE;
    g.beginPath();
    if (i === 0) { g.fillStyle = ORANGE; g.moveTo(5, -16); g.lineTo(-10, 3); g.lineTo(-1, 3); g.lineTo(-5, 16); g.lineTo(10, -4); g.lineTo(1, -4); g.closePath(); g.fill(); }
    else if (i === 1) { g.moveTo(0, -16); g.quadraticCurveTo(2, -2, 16, 0); g.quadraticCurveTo(2, 2, 0, 16); g.quadraticCurveTo(-2, 2, -16, 0); g.quadraticCurveTo(-2, -2, 0, -16); g.fill(); }
    else if (i === 2) { g.roundRect(-15, -10, 30, 21, 4); g.moveTo(-14, -9); g.lineTo(0, 3); g.lineTo(14, -9); g.stroke(); }
    else {
      g.ellipse(0, -9, 13, 5, 0, 0, TAU); g.moveTo(-13, -9); g.lineTo(-13, 9); g.ellipse(0, 9, 13, 5, 0, 0, Math.PI);
      g.moveTo(13, 9); g.lineTo(13, -9); g.moveTo(-13, 0); g.ellipse(0, 0, 13, 5, 0, Math.PI, 0, true); g.stroke();
    }
  }
  /* Cada pieza de la ventana (x, y, ancho, alto, radio, giro, color) y el nodo en que se convierte */
  const Z = ZOOM[1];
  const PIEZAS: { de: number[]; color: string; a: number; ini: number; arco: number }[] = [
    { de: [-74, -16.5, 112, 15, 4, 0], color: GRAFITO, a: 2, ini: 70, arco: 60 },
    { de: [-55, -38.5, 150, 15, 4, 0], color: GRAFITO, a: 2, ini: 110, arco: 90 },
    { de: [102, 28, 46, 46, 8, 0.25 + (DESARMA - T_WEB) * 0.0006], color: GRAFITO, a: 3, ini: 40, arco: -40 },
    { de: [72, -8, 84, 84, 42, 0], color: AZUL, a: 1, ini: 0, arco: -70 },
    { de: [-89, 58, 82, 26, 13, 0], color: GRAFITO, a: 0, ini: 150, arco: 50 },
  ];
  const VUELA = 640;   // lo que tarda cada pieza en llegar a su sitio
  /** cámara del viaje: [lugar de la pantalla, punto del dibujo que cae ahí, zoom, giro] */
  function viaje(t: number) {
    const p = tramo(t, VIAJE, LLEGA), s = inOut(tramo(p, 0.08, 0.56));
    let [fx, fy] = bez(1, 3, s);
    const [ax, ay] = bez(1, 3, Math.max(0, s - 0.02)), [bx, by] = bez(1, 3, Math.min(1, s + 0.02));
    // al llegar, el centro pasa del borde del nodo a la tapa del icono
    const d = inOut(tramo(p, 0.56, 0.24));
    fx = lerp(fx, NODOS[3].x, d); fy = lerp(fy, NODOS[3].y - 10.8, d);
    const z = Math.exp(Math.log(6.5) * inOut(tramo(p, 0, 0.5)) + Math.log(26) * in3(tramo(p, 0.56, 0.44)) * 1);
    const giro = -Math.atan2(by - ay, bx - ax) * 0.8 * inOut(tramo(p, 0.05, 0.3)) * (1 - inOut(tramo(p, 0.46, 0.3)));
    const c = inOut(tramo(p, 0, 0.45)), X0 = vx + fx * u, Y0 = vy + fy * u;
    return { p, z, giro, X0, Y0, cx: lerp(X0, W / 2, c), cy: lerp(Y0, H / 2, c) };
  }
  function auto(t: number) {
    const τ = t - T_AUTO, th = TEMAS[2], v = viaje(t);
    // la barra oscura del navegador crece hasta ser el fondo
    const ef = inOut(tramo(t, DESARMA, 520));
    if (ef < 1) {
      const x = lerp(vx - 150 * Z * u, 0, ef), y = lerp(vy - 110 * Z * u, 0, ef), w = lerp(300 * Z * u, W, ef), h = lerp(30 * Z * u, H, ef), q = 16 * Z * u * (1 - ef);
      g.save(); g.beginPath(); g.roundRect(x, y, w, h, [q, q, 0, 0]); g.clip();
      g.fillStyle = GRAFITO; g.fillRect(x, y, w, h); g.globalAlpha = ef; g.fillStyle = fondos[2]; g.fillRect(x, y, w, h); g.globalAlpha = 1;
      rejilla(th.fg, 0.07 * ef); punteado(WHITE, 0.24 * ef);
      g.restore();
    } else fondo(2);

    g.save();
    if (v.p > 0) { g.translate(v.cx, v.cy); g.rotate(v.giro); g.scale(v.z, v.z); g.translate(-v.X0, -v.Y0); }
    if (ef >= 1) punteado(WHITE, 0.24);
    enCaja(2, t, () => {
      visor(th, τ, 'fig.02 — workflow', SALE[2]);
      const m = (ini: number) => tramo(t, DESARMA + ini, VUELA);

      // la hoja blanca se encoge hasta ser el botón de ejecutar
      g.font = `600 ${12 / u}px ${MONO}`;
      const bw = g.measureText('Execute workflow').width + 52 / u, bh = 34 / u, mh = inOut(m(20)), va = 1 - tramo(τ, 1200, 160);
      if (va > 0) {
        const pr = 1 - 0.12 * Math.sin(tramo(τ, 640, 170) * Math.PI), w = lerp(300 * Z, bw, mh) * pr, h = lerp(190 * Z, bh, mh) * pr;
        const x = lerp(0, EJECUTA[0], mh), y = lerp(15 * Z, EJECUTA[1], mh), rp = tramo(τ, 650, 380);
        g.globalAlpha = va;
        if (rp > 0 && rp < 1) { g.strokeStyle = ORANGE; g.globalAlpha = 1 - rp; g.lineWidth = 2 / u; const e = (18 * rp) / u; rr(g, x - w / 2 - e, y - h / 2 - e, w + 2 * e, h + 2 * e, 10 / u + e); g.stroke(); g.globalAlpha = va; }
        const q0 = lerp(0, 10 / u, tramo(mh, 0, 0.3)), q1 = lerp(16 * Z, 10 / u, mh), som = 1 - tramo(mh, 0, 0.25);
        if (som > 0) { g.beginPath(); g.roundRect(x - w / 2 + 12 * Z, y - h / 2, w, h + 16 * Z, q1); g.fillStyle = `rgba(14,16,19,${0.13 * som})`; g.fill(); }
        g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, [q0, q0, q1, q1]); g.fillStyle = mezcla('#ffffff', ORANGE, tramo(mh, 0.45, 0.5)); g.fill();
        const at = va * tramo(τ, 210, 160);
        if (at > 0) {
          g.globalAlpha = at; g.fillStyle = GRAFITO; g.beginPath(); g.moveTo(x - bw / 2 + 18 / u, y - 6 / u); g.lineTo(x - bw / 2 + 18 / u, y + 6 / u); g.lineTo(x - bw / 2 + 28 / u, y); g.closePath(); g.fill();
          g.fillText('Execute workflow', x - bw / 2 + 36 / u, y + 4.5 / u);
        }
        g.globalAlpha = 1;
      }

      // los renglones de texto se estiran y se curvan: son las conexiones
      const RENGLON = [[-130, 5, 128], [58, -64.5, 76], [-130, 17, 96]];
      g.lineCap = 'round';
      ARISTAS.forEach(([a, b, ini, dur], i) => {
        const e = inOut(m(90 + i * 50)), L = RENGLON[i];
        const traza = (hasta: number) => {
          g.beginPath();
          for (let j = 0; j <= 40; j++) {
            const s = (j / 40) * hasta, [bx, by] = bez(a, b, s), x = lerp((L[0] + L[2] * s) * Z, bx, e), y = lerp(L[1] * Z, by, e) - Math.sin(e * Math.PI) * 30 * Math.sin(s * Math.PI);
            j ? g.lineTo(x, y) : g.moveTo(x, y);
          }
          g.stroke();
        };
        g.strokeStyle = mezcla('#c3c7d0', '#6a707c', e); g.lineWidth = lerp(6 * Z, 2.6, e); traza(1);
        const va2 = tramo(τ, ini, dur);
        if (va2 > 0) {
          const s = i === 2 ? inOut(tramo(v.p, 0.08, 0.56)) : va2;
          g.strokeStyle = ORANGE; g.lineWidth = 3; traza(s);
          // paquetes que corren por el cable
          g.fillStyle = WHITE; g.beginPath();
          for (let j = 0; j < 9; j++) { const q = (j / 9 + τ * 0.0011) % 1; if (q < s) { const [x, y] = bez(a, b, q); g.moveTo(x + 1.1, y); g.arc(x, y, 1.1, 0, TAU); } }
          g.fill();
          if (s < 1) { const [x, y] = bez(a, b, s); g.fillStyle = ORANGE; g.globalAlpha = 0.25; disco(g, x, y, 9); g.fill(); g.globalAlpha = 1; disco(g, x, y, 5); g.fill(); g.fillStyle = WHITE; disco(g, x, y, 2.4); g.fill(); }
        }
      });

      // el agente piensa: dos órbitas que lo rodean
      const eo = out3(tramo(τ, 900, 400)) * (1 - tramo(τ, 1300, 250));
      if (eo > 0) for (const k2 of [1, -1]) {
        g.save(); g.translate(NODOS[1].x, NODOS[1].y); g.rotate(0.5 * k2);
        g.strokeStyle = ORANGE; g.globalAlpha = 0.35 * eo; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, lerp(50, 74, eo), 26, 0, 0, TAU); g.stroke();
        const an = τ * 0.006 * k2; g.globalAlpha = eo; g.fillStyle = ORANGE; disco(g, Math.cos(an) * lerp(50, 74, eo), Math.sin(an) * 26, 3.2); g.fill();
        g.restore(); g.globalAlpha = 1;
      }

      // las piezas vuelan (con dos ecos detrás), cambian de forma y aterrizan como nodos
      PIEZAS.forEach((P, n) => {
        const N0 = NODOS[P.a], fin0 = m(P.ini), on = τ >= N0.a;
        if (n === 0 && fin0 >= 1) return;
        for (const eco of fin0 > 0 && fin0 < 1 ? [60, 30, 0] : [0]) {
          const m0 = tramo(t - eco, DESARMA + P.ini, VUELA), e = inOut(m0), arco = Math.sin(m0 * Math.PI), D = P.de;
          const cae = 1 + 0.1 * Math.sin(tramo(t, DESARMA + P.ini + VUELA - 60, 260) * Math.PI) * (n ? 1 : 0), late = on ? 1 + 0.12 * Math.sin(Math.min(1, tramo(τ, N0.a, 420) * 2.2) * Math.PI) : 1;
          const w = lerp(D[2] * Z, LADO * 2, e), h = lerp(D[3] * Z, LADO * 2, e), q = lerp(D[4] * Z, 14, e), izq = P.a === 0 ? lerp(D[4] * Z, LADO, e) : q;
          g.save(); g.globalAlpha = eco ? (eco === 60 ? 0.12 : 0.25) : 1;
          g.translate(lerp(D[0] * Z, N0.x, e) + arco * P.arco * 0.5, lerp(D[1] * Z, N0.y, e) - arco * P.arco);
          g.rotate(lerp(D[5], P.a === 3 ? Math.PI : 0, e) + arco * 0.12 * (n % 2 ? 1 : -1)); g.scale((1 + arco * 0.16) * cae * late, (1 + arco * 0.16) * cae * late);
          g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, [izq, q, q, izq]);
          const vuelo = P.color === AZUL ? AZUL : mezcla(P.color, P.a ? '#dfe3ea' : ORANGE, tramo(t - eco, DESARMA + 150, 130));   // se aclaran cuando el fondo es oscuro
          const base = mezcla(vuelo, '#24282f', tramo(e, 0.72, 0.28));
          g.fillStyle = on ? mezcla('#24282f', '#3a2a2a', tramo(τ, N0.a, 200)) : base; g.fill();
          g.strokeStyle = on ? ORANGE : mezcla(vuelo, '#7a808c', tramo(e, 0.72, 0.28)); g.lineWidth = on ? 3 : 2; g.stroke();
          g.restore();
        }
        g.globalAlpha = 1;
        if (!n) return;
        const ei = pop(t, DESARMA + P.ini + VUELA - 40, 320, 1.8);
        if (ei <= 0) return;
        g.save(); g.translate(N0.x, N0.y);
        g.fillStyle = on ? ORANGE : '#8b909c';
        if (P.a < 2) { disco(g, LADO, 0, 4.5 * ei); g.fill(); }
        if (P.a > 0) { disco(g, -LADO, 0, 4.5 * ei); g.fill(); }
        // la tapa del icono de Postgres se ilumina: por ahí se entra en los datos
        if (P.a === 3 && v.p > 0.5) { g.beginPath(); g.ellipse(0, -10.8, 15.6, 6, 0, 0, TAU); g.globalAlpha = tramo(v.p, 0.56, 0.12); g.fillStyle = TEMAS[3].bg[1]; g.fill(); g.globalAlpha = 1; }
        g.save(); g.scale(1.2 * ei, 1.2 * ei); icono(N0.ic); g.restore();
        const al = tramo(τ, 420, 200) * (1 - tramo(τ, 1200, 200));
        if (al > 0) { g.globalAlpha = al; g.font = `500 ${11 / u}px ${MONO}`; g.fillStyle = 'rgba(255,255,255,.82)'; g.textAlign = 'center'; g.fillText(N0.t, 0, LADO + 5 + 13 / u); g.textAlign = 'left'; g.globalAlpha = 1; }
        const pul = tramo(τ, N0.a, 520);
        if (pul > 0 && pul < 1 && P.a < 3) { g.strokeStyle = ORANGE; g.globalAlpha = 0.7 * (1 - pul); g.lineWidth = 2; const e = 30 * out3(pul); rr(g, -LADO - e, -LADO - e, (LADO + e) * 2, (LADO + e) * 2, 14 + e); g.stroke(); g.globalAlpha = 1; }
        const ck = P.a < 3 ? pop(τ, N0.a + 120, 300, 2.4) : 0;
        if (ck > 0) {
          g.translate(LADO - 4, -LADO + 4); g.scale(ck, ck); g.fillStyle = VERDE; disco(g, 0, 0, 9); g.fill();
          g.strokeStyle = WHITE; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-4, 0.5); g.lineTo(-1, 3.5); g.lineTo(4.5, -3); g.stroke();
        }
        g.restore();
      });

      // lo que no se convierte en nada se apaga en su sitio
      const queda = 1 - tramo(t, DESARMA, 190);
      if (queda > 0) {
        g.save(); g.scale(Z, Z); g.globalAlpha = queda;
        [ORANGE, '#f3c14b', VERDE].forEach((c, i) => { g.fillStyle = c; disco(g, -131 + i * 13, -95, 4 * queda); g.fill(); });
        rr(g, -72, -102, 150, 14, 7); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill();
        g.fillStyle = GRAFITO; disco(g, -124, -64, 5.5 * queda); g.fill();
        rr(g, -89 - 24 * queda, 55, 48 * queda, 6, 3); g.fillStyle = WHITE; g.fill();
        g.translate(96, 104); g.scale(queda, queda); rr(g, -54, -16, 108, 32, 10); g.fillStyle = GRAFITO; g.fill();
        g.fillStyle = VERDE; disco(g, -36, 0, 5); g.fill(); g.font = `600 12px ${MONO}`; g.fillStyle = WHITE; g.fillText('LIVE', -24, 4.5);
        g.restore();
      }

      // el mismo cursor de la página baja a ejecutar el flujo
      const ac = 1 - tramo(τ, 860, 160);
      if (ac > 0) {
        const p = inOut(tramo(τ, 60, 520)), cs = 1 - 0.2 * Math.sin(tramo(τ, 630, 160) * Math.PI);
        g.globalAlpha = ac; cursor(lerp(-82 * Z, EJECUTA[0] + 34, p) - Math.sin(p * Math.PI) * 30, lerp(62 * Z, EJECUTA[1] + 3, p), (cs / u) * 1.05 * Z); g.globalAlpha = 1;
      }
    });
    g.restore();

    // líneas de velocidad en la dirección del cable
    const vel = Math.sin(clamp(tramo(v.p, 0.12, 0.6)) * Math.PI);
    if (vel > 0.02) {
      g.save(); g.translate(W / 2, H / 2); g.lineCap = 'round';
      const D = Math.hypot(W, H);
      for (let j = 0; j < 46; j++) {
        const y = (ret[j] - 0.5) * H * 1.5, cerca = 0.35 + ret2[j], x = D * 0.7 - ((ret[j + 60] + v.p * 2.6 * cerca) % 1) * D * 1.4;
        if (Math.abs(y) < H * 0.05) continue;
        g.strokeStyle = j % 4 ? WHITE : ORANGE; g.globalAlpha = 0.3 * vel * cerca; g.lineWidth = 1 + 2 * ret2[j];
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (90 + 260 * cerca) * vel, y); g.stroke();
      }
      g.restore(); g.globalAlpha = 1;
    }
    // la tapa se hace ventana: dentro ya se ven los datos
    if (v.p > 0.62) {
      const ex0 = v.cx + (vx + NODOS[3].x * u - v.X0) * v.z, ey0 = v.cy + (vy + (NODOS[3].y - 10.8) * u - v.Y0) * v.z;
      g.save(); g.beginPath(); g.ellipse(ex0, ey0, 15.6 * u * v.z, 6 * u * v.z, v.giro, 0, TAU); g.clip();
      g.globalAlpha = tramo(v.p, 0.62, 0.1); fondo(3); datos(t); g.restore(); g.globalAlpha = 1;
    }
  }

  /* ================= 3 · Datos: tres discos que giran, barras hechas de puntos y filas que caen dentro ================= */
  const DX = -78, RX = 92, ALTO = 40, PISOS = [70, 14, -42], BARRAS = [15, 22, 11, 27], INCL = Math.asin(0.272);
  /** cuánto ha crecido cada disco */
  const macizo = (n: number, τ: number) => back(tramo(τ, -170 + n * 60, 460), 1.3);
  /** la tapa de arriba en pantalla: al final la cámara sube hasta verla de frente, en el centro y a tamaño de esfera */
  function tapa(t: number) {
    const e = inOut(tramo(t, CENITAL, 640)), an = lerp(INCL, Math.PI / 2, e), z = aPantalla(3, t, DX, PISOS[2]);
    return { e, x: lerp(X, sx, e), y: lerp(Y, sy, e), esc: lerp(u * z, (sR * 1.03) / RX, e * e), s: Math.sin(an), c: Math.cos(an) / Math.cos(INCL) };
  }
  function datos(t: number) {
    const τ = t - T_DATA, th = TEMAS[3], sale = 1 - tramo(t, CENITAL - 40, 260), T = tapa(t);
    punteado(GRAFITO, 0.2 * (1 - T.e));
    enCaja(3, t, () => visor(th, τ, 'fig.03 — storage', SALE[3]));
    const som = clamp(macizo(0, τ)) * (1 - T.e);
    if (som > 0.01) { g.beginPath(); g.ellipse(T.x + 6 * u, T.y + (PISOS[0] - PISOS[2] + ALTO + 12) * T.esc * T.c, RX * 1.08 * som * T.esc, RX * T.s * 1.1 * som * T.esc, 0, 0, TAU); g.fillStyle = 'rgba(14,16,19,.12)'; g.fill(); }
    PISOS.forEach((p0, n) => {
      const e = macizo(n, τ), y = T.y + (p0 - PISOS[2]) * T.esc * T.c + Math.sin(τ * 0.02 + n) * (n === 2 ? 2.4 : 1.2) * u * tramo(τ, 600, 200) * (1 - T.e), rx = RX * e * T.esc, ry = rx * T.s, h = ALTO * clamp(e) * T.esc * T.c;
      if (e <= 0.02) return;
      const grano = Math.min(u, T.esc) * clamp(e);
      const l = g.createLinearGradient(T.x - rx, 0, T.x + rx, 0);
      l.addColorStop(0, '#0e1013'); l.addColorStop(0.35, '#2c313a'); l.addColorStop(0.7, '#171a1f'); l.addColorStop(1, '#0a0b0d');
      g.beginPath(); g.moveTo(T.x - rx, y); g.lineTo(T.x - rx, y + h); g.ellipse(T.x, y + h, rx, ry, 0, Math.PI, 0, true); g.lineTo(T.x + rx, y); g.ellipse(T.x, y, rx, ry, 0, 0, Math.PI, true); g.closePath();
      g.fillStyle = l; g.fill();
      g.beginPath(); g.ellipse(T.x, y, rx, ry, 0, 0, TAU); g.fillStyle = '#31363f'; g.fill();
      if (T.e > 0) { g.globalAlpha = T.e; g.fillStyle = fondos[4]; g.fill(); g.globalAlpha = 1; }
      g.strokeStyle = `rgba(255,255,255,${0.28 * (1 - T.e)})`; g.lineWidth = 1.2; g.stroke();
      // puntos del lateral: cuatro filas que giran; solo se ve la mitad de delante
      if (T.c > 0.05) for (let a = 0; a < 63; a++) {
        const an = (a / 63) * TAU + τ * 0.0011 * (n % 2 ? -1 : 1), sa = Math.sin(an);
        if (sa <= 0) continue;
        for (let f = 0; f < 4; f++) {
          const led = (a + n * 9) % 21 < 4 && f === 1;
          X = T.x + Math.cos(an) * rx; Y = y + sa * ry + (7 + f * 8.6) * clamp(e) * T.esc * T.c; R = (led ? 1.7 : 1.1) * grano * T.c; A = 0.55 + 0.45 * sa; C = led ? 5 : 1; meter(true);
        }
      }
      // anillos de la tapa: se apagan cuando empiezan a salir los puntos de la esfera
      if (n === 2) [[18, 0.28], [42, 0.58], [96, 0.88]].forEach(([tot, rad]) => {
        for (let a = 0; a < tot; a++) {
          const an = (a / tot) * TAU - τ * 0.0014;
          X = T.x + Math.cos(an) * rx * rad; Y = y + Math.sin(an) * ry * rad; R = 1.1 * grano; A = 1 - tramo(T.e, 0.35, 0.4); C = 1; meter(true);
        }
      });
    });
    volcar();
    // barras: crecen fila a fila y se hunden al salir
    const baja = in3(tramo(t, CENITAL - 40, 330));
    BARRAS.forEach((h, b) => { for (let f = 0; f < h; f++) for (let c = 0; c < 4; c++) {
      const e = back(tramo(τ, 120 + b * 70 + f * 17, 300), 1.2) * (1 - clamp(baja * 1.6 - (1 - f / h) * 0.6));
      if (e <= 0) continue;
      const z = aPantalla(3, t, 52 + b * 36 + c * 7.2, 116 - f * 7.2 * (1 - baja));
      R = 2.7 * u * z * clamp(e * 1.2); A = 1; C = b === 3 ? 2 : 0; meter(true);
    } });
    // filas que caen dentro del disco de arriba
    const lluvia = tramo(τ, 180, 250) * sale;
    if (lluvia > 0) for (let i = 0; i < 260; i++) {
      const s = (ret[i] + τ * 0.0011 + 2) % 1, x = DX + Math.round((ret2[i] - 0.5) * 8) * 16, z = aPantalla(3, t, x, lerp(-420, PISOS[2], Math.max(0, s - 0.018) ** 2)), y0 = Y;
      aPantalla(3, t, x, lerp(-420, PISOS[2], s * s));
      R = 1.5 * u * z * (i % 5 ? 0.8 : 1.4); A = clamp((1 - s) * 5) * clamp(s * 4) * lluvia; C = i % 5 ? 0 : 2; meter(true, X, y0);
    }
    volcar();
    enCaja(3, t, () => {
      const eb = out3(tramo(τ, 120, 400));
      g.globalAlpha = sale * 0.5; g.strokeStyle = th.fg; g.lineWidth = 1.5 / u;
      g.beginPath(); g.moveTo(44, 122); g.lineTo(44 + 146 * eb, 122); g.stroke();
      const ac = out3(tramo(τ, 200, 300)) * sale, ec = tramo(τ, 220, 800);
      if (ac > 0) {
        g.font = `400 ${11 / u}px ${MONO}`; g.fillStyle = th.fg; g.globalAlpha = ac * 0.65; g.fillText('ROWS SYNCED', 46, -150);
        g.globalAlpha = ac;
        g.font = `500 ${30 / u}px ${MONO}`; g.fillText(Math.round(12480 * out3(ec)).toLocaleString('en-US'), 46, -150 + 33 / u);
        g.font = `400 ${11 / u}px ${MONO}`; g.fillStyle = AZUL; g.fillText(`● ${Math.round(lerp(48, 12, out3(ec)))} MS`, 46, -150 + 54 / u);
      }
      g.globalAlpha = 1;
    });
  }
  /** de la tapa a la esfera: los puntos la llenan como un mapa plano que después se cierra en una bola */
  function nace(t: number) {
    const T = tapa(t);
    for (let i = 0; i < N; i++) {
      const prof = esfera(i, t), x = X, y = Y, r = R, a = A, dx = X - sx, dy = Y - sy, d = Math.hypot(dx, dy) || 1;
      const plano = Math.sqrt(clamp((prof + 1) / 2)) * 0.95 * RX * T.esc, m = inOut(tramo(t, T_FIN + 110 + ret[i] * 90, 520));
      const sube = out3(tramo(t, CENITAL + 230 + (plano / (RX * T.esc)) * 170, 260));
      X = lerp(T.x + (dx / d) * plano, x, m); Y = lerp(T.y + (dy / d) * plano * T.s, y, m);
      R = lerp(1.5 * Math.max(1, sR / 190), r, m) * sube; A = lerp(0.9, a, m); meter(false);
    }
    volcar();
  }

  /* ================= 4 · Final: nube de puntos 3D que se convierte en la torre ================= */
  // el cierre acaba en el fondo de la portada, que depende del tema (--bg de variables.css)
  const enClaro = raiz.dataset.theme === 'light', FONDO = enClaro ? GRIS : GRAFITO;
  const capas: number[][] = Array.from({ length: 8 }, () => []);
  function final(τ: number, salida: number) {
    // el fondo cambia al color exacto de la portada con otra trama de puntos
    const ps = tramo(τ - SH, 760, 700);
    if (ps >= 1) { g.globalAlpha = salida; g.fillStyle = FONDO; g.fillRect(0, 0, W, H); rejilla(enClaro ? GRAFITO : WHITE, 0.07 * salida); g.globalAlpha = 1; }
    else if (ps > 0) {
      const s = movil ? 16 : 20;
      g.fillStyle = FONDO; g.globalAlpha = salida; g.beginPath();
      for (let r = 0, y = 0; y < H + s; r++, y += s * 0.866) for (let x = r % 2 ? s / 2 : 0; x < W + s; x += s) {
        const d = (x / W) * 0.5 + (1 - y / H) * 0.5, q = clamp((ps - d * 0.55) / 0.45) * s * 0.78;
        if (q > 0) { g.moveTo(x + q, y); g.arc(x, y, q, 0, TAU); }
      }
      g.fill(); g.globalAlpha = 1;
    }

    // mientras la bola no se deshace, los puntos son los de siempre; después salen en oleada hacia la torre
    if (τ < AGUANTE) { nace(τ + T_FIN); textoCierre(τ, salida); return; }
    for (const c of capas) c.length = 0;
    const torre: number[] = [];
    for (let i = 0; i < N; i++) {
      esfera(i, τ + T_FIN);
      const ola = (1 - clamp(((X - sx) / sR + 1) / 2)) * 390 + dly[i] * 0.33;
      const m = inOut(tramo(τ - AGUANTE - ola, 0, 650)), arco = Math.sin(m * Math.PI) * sR * 0.5;
      const x = lerp(X, tx[i], m) + arco * (0.55 + ret[i] * 0.45), y = lerp(Y, ty[i], m) - arco * (ret[i] - 0.5) * 0.5;
      if (m >= 0.6) { torre.push(x, y, i, m, R); continue; }
      const a = lerp(A, 1, m / 0.6), menta = C === 4 && m < 0.3;
      capas[(menta ? 4 : 0) + Math.min(3, Math.floor(a * 4))].push(x, y, lerp(R, RADIO * k, m * m));
    }
    // sobre fondo claro los puntos se oscurecen a la vez que cambia el fondo
    const punto = enClaro ? mezcla(WHITE, GRAFITO, ps * 1.4) : WHITE;
    capas.forEach((L, j) => {
      if (!L.length) return;
      g.globalAlpha = [0.2, 0.42, 0.68, 1][j % 4]; g.fillStyle = j >= 4 && !(enClaro && ps > 0.3) ? MINT : punto; g.beginPath();
      for (let n = 0; n < L.length; n += 3) { g.moveTo(L[n] + L[n + 2], L[n + 1]); g.arc(L[n], L[n + 1], L[n + 2], 0, TAU); }
      g.fill();
    });
    g.globalAlpha = 1;
    // la torre: círculo blanco y encima la sombra de cada punto, igual que en la portada
    const SOMBRA = getComputedStyle(document.querySelector('#tower') ?? raiz).getPropertyValue('--trama').trim() || GRAFITO;
    if (enClaro) {
      // en claro llegan oscuros y el blanco de cada punto crece por dentro
      g.fillStyle = GRAFITO; g.beginPath();
      for (let n = 0; n < torre.length; n += 5) {
        const r = lerp(torre[n + 4], RADIO * k, torre[n + 3] ** 2);
        g.moveTo(torre[n] + r, torre[n + 1]); g.arc(torre[n], torre[n + 1], r, 0, TAU);
      }
      g.fill();
    }
    for (const sombra of [false, true]) {
      g.fillStyle = sombra ? SOMBRA : WHITE; g.beginPath();
      for (let n = 0; n < torre.length; n += 5) {
        const i = torre[n + 2], m = torre[n + 3], v = m * m;
        const r = sombra ? puntos[i * 3 + 2] * k * v : lerp(torre[n + 4], RADIO * k, v) * (enClaro ? clamp((m - 0.6) / 0.4) : 1);
        if (r <= 0.05) continue;
        g.moveTo(torre[n] + r, torre[n + 1]); g.arc(torre[n], torre[n + 1], r, 0, TAU);
      }
      g.fill();
    }

    textoCierre(τ, salida);
  }
  /** texto de cierre, en el centro de la bola; se va justo antes de que la bola se deshaga */
  function textoCierre(τ: number, salida: number) {
    const ve = tramo(τ, 430, 300) * (1 - tramo(τ - AGUANTE + 180, 0, 400));
    if (salida > 0 && ve > 0) {
      const c = textos.cierre, fs = ajustar(c.reduce((a, b) => (a.length > b.length ? a : b)), Math.min(sR * 0.2, 80), sR * 1.55);
      // velo suave para que el texto se lea por encima de los puntos
      g.save(); g.translate(sx, sy); g.scale(1, 0.52);
      const velo = g.createRadialGradient(0, 0, 0, 0, 0, sR * 1.05);
      velo.addColorStop(0, 'rgba(18,21,25,.96)'); velo.addColorStop(0.55, 'rgba(18,21,25,.88)'); velo.addColorStop(1, 'rgba(18,21,25,0)');
      g.globalAlpha = ve * salida; g.fillStyle = velo; disco(g, 0, 0, sR * 1.05); g.fill(); g.restore();
      const y0 = sy - (c.length - 1) * fs * 0.52 + fs * 0.36;
      g.font = `400 12px ${MONO}`;
      const ruta = '~/alejandro/portfolio';
      teclea(ruta, sx - g.measureText(ruta.toUpperCase()).width / 2, y0 - fs - 14, 12, τ - 480, 350, MINT, ve * salida);
      g.globalAlpha = salida;
      c.forEach((l, i) => tramado(l, sx - letras(l, fs).w / 2, y0 + i * fs * 1.08, fs, tramo(τ, 460 + i * 90, 460), tramo(τ, AGUANTE - 260 + i * 40, 300), WHITE));
      g.globalAlpha = 1;
    }
  }

  function reloj(t: number, color: string, alfa: number) {
    if (alfa <= 0) return;
    const s = Math.floor(t / 1000), f = Math.floor(((t % 1000) / 1000) * 30);
    g.font = `400 10px ${MONO}`; g.fillStyle = color; g.globalAlpha = alfa * 0.6; g.textAlign = 'right';
    g.fillText(`TC 00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`, W - pad, H - 18);
    g.textAlign = 'left'; g.globalAlpha = 1;
  }

  /* ---------- un fotograma ---------- */
  let tonoAct = '';
  /** el botón y la marca del DOM se oscurecen sobre fondos claros */
  const ponTono = (tono: string) => { if (tono !== tonoAct) { tonoAct = tono; el.dataset.tono = tono; } };
  function dibujar(t: number) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const salida = 1 - out3(tramo(t, DUR, 600));
    if (t < DESARMA + 520) {                      // bienvenida y web
      const tapando = t >= CAMBIO && t < CAMBIO + TAPA;
      fondo(t < CAMBIO + TAPA ? 0 : 1);
      if (tapando) { bienvenida(t); tapar(t); }
      nube(t);
      if (t < CAMBIO) bienvenida(t); else { web(t); bloque(1, t - T_WEB); }
    }
    if (t >= DESARMA && t < VIAJE + LLEGA) { auto(t); bloque(2, t - T_AUTO); }
    if (t >= VIAJE + LLEGA && t < T_FIN + 460) { fondo(3); datos(t); }
    if (t >= T_DATA - 100 && t < T_FIN) bloque(3, t - T_DATA);
    if (t >= CENITAL) {
      // la tapa oscura sigue creciendo hasta ser el fondo del cierre
      const T = tapa(t), cr = inOut(tramo(t, T_FIN + 40, 400));
      if (t >= T_FIN + 460) { if (t < DUR) fondo(4); }
      else if (cr > 0) { g.save(); disco(g, T.x, T.y, lerp(RX * T.esc * 0.99, Math.hypot(W, H) / 2 + 4, cr)); g.clip(); fondo(4); g.restore(); }
      if (t < T_FIN) nace(t); else final(t - T_FIN, salida);
    }
    const aclarado = enClaro && t > T_FIN + AGUANTE + 420;   // el fondo del cierre ya es el de la portada clara
    const n = [CAMBIO + 380, DESARMA + 330, VIAJE + LLEGA * 0.93, T_FIN + 260].filter((x) => t >= x).length, esClaro = aclarado || TEMAS[n].claro;
    ponTono(esClaro ? 'claro' : 'oscuro');
    reloj(t, esClaro ? GRAFITO : WHITE, salida * tramo(t, 300, 300));
  }

  medir();
  addEventListener('resize', medir);
  el.style.setProperty('--dur', `${DUR}ms`);
  el.classList.add('corre');
  const inicio = performance.now();
  const bucle = (ahora: number) => {
    if (!vivo) return;
    const t = ahora - inicio;
    dibujar(t);
    if (t >= DUR) salir(true);
    requestAnimationFrame(bucle);
  };
  requestAnimationFrame(bucle);
}

if (intro) {
  if (raiz.classList.contains('intro-on')) arrancar(intro);
  else intro.remove();
}
