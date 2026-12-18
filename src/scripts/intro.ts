import torreUrl from '../assets/trama/torre.bin?url';
import { cargarPuntos } from './trama';

/*
 * Intro de la portada: 10 s dibujados en un canvas.
 * Todo es función del tiempo (t en ms), así que cada fotograma se puede repetir
 * y el tamaño de la ventana puede cambiar en cualquier momento.
 */

const raiz = document.documentElement;
const intro = document.querySelector<HTMLElement>('#intro');

/* ---------- guion (ms) ---------- */
const DUR = 10300;
const T_WIPE = 1250;  // el punto crece y lo tiñe todo
const T_WEB = 1650, T_AUTO = 3050, T_DATA = 4450, T_BRAND = 5850;
const T_FIN = 7200;   // nube de puntos → torre de la portada

/* ---------- la torre de la portada ---------- */
const RADIO = 7.6, TOR_W = 652, TOR_H = 790, TOR_X = 124, TOR_Y = 54;

/* ---------- paleta ---------- */
const ORANGE = '#ff6d5a', LIME = '#c4ff3a', SQL = '#0f6ccc', INK = '#0b1020', NAVY = '#0a1434', WHITE = '#f4f6fb', ICE = '#a9c4ff', MINT = '#5eead4', VIOLET = '#8b7bff', AZUL = '#3352ff', SOMBRA = '#111c4e';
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
  return `rgb(${p.map((v, i) => Math.round(lerp(v, q[i], clamp(x)))).join(',')})`;
};

type Ctx = CanvasRenderingContext2D;
interface Tema { acc2?: string; letra?: string; bg: [string, string, string]; fg: string; sub: string; acc: string; tira: string; tono: 'claro' | 'oscuro' }
const INICIO: Tema = { bg: ['#fcfaf5', '#f6f2ea', '#ece5d8'], fg: INK, sub: 'rgba(11,16,32,.7)', acc: INK, tira: INK, tono: 'claro' };
const SEL = '#0d99ff';  // azul de selección, como en una herramienta de diseño
const TEMAS: Tema[] = [
  { bg: ['#86f7e4', '#5eead4', '#2fc4ae'], fg: INK, sub: 'rgba(11,16,32,.78)', acc: INK, tira: INK, tono: 'claro' },             // web: menta
  { bg: ['#1b1b22', '#121217', '#0a0a0e'], fg: WHITE, sub: 'rgba(255,255,255,.68)', acc: ORANGE, tira: ORANGE, tono: 'oscuro' },  // automatización: n8n
  { bg: ['#1f8cee', '#0f6ccc', '#0a4f9c'], fg: WHITE, sub: 'rgba(235,244,255,.92)', acc: WHITE, tira: WHITE, tono: 'oscuro' },    // datos: azul SQL
  { bg: ['#d9ff6a', '#c4ff3a', '#a8e51c'], fg: INK, sub: 'rgba(11,16,32,.78)', acc: INK, tira: INK, tono: 'claro' },              // marca: lima
];
let TH: Tema = INICIO;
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

/* ---------- formas que se transforman unas en otras (radio según el ángulo) ---------- */
type Radial = (a: number) => number;
const CIRCULO: Radial = () => 1;
const FLOR: Radial = (a) => 0.86 + 0.16 * Math.cos(6 * a);
function morfo(g: Ctx, f1: Radial, f2: Radial, m: number, R: number, giro: number) {
  g.beginPath();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * TAU, r = lerp(f1(a), f2(a), m) * R;
    const x = Math.cos(a + giro) * r, y = Math.sin(a + giro) * r;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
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

  /* ---------- partículas del final ---------- */
  const N = puntos.length / 3;
  const ex = new Float32Array(N), ey = new Float32Array(N), ez = new Float32Array(N);   // esfera unidad
  const tx = new Float32Array(N), ty = new Float32Array(N);                             // torre en pantalla
  const ret = new Float32Array(N), dly = new Float32Array(N);
  const oro = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y);
    ex[i] = Math.cos(i * oro) * r; ey[i] = y; ez[i] = Math.sin(i * oro) * r;
    ret[i] = Math.random();
  }

  /* ---------- medidas ---------- */
  let W = 0, H = 0, dpr = 1, movil = true, pad = 40;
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
      wFs = Math.min(W * 0.2, 96);
    } else {
      vs = Math.min(W * 0.4, H * 0.62); vx = W * 0.7; vy = H * 0.44;
      txBase = H - Math.max(110, H * 0.17); txFs = Math.min(W * 0.088, H * 0.17, 150); txMax = W * 0.46;
      subFs = Math.min(21, Math.max(16, H * 0.022)); subW = Math.min(460, W * 0.36);
      wFs = Math.min(W * 0.14, H * 0.26, 230);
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
    sx = oX + (TOR_W * k) / 2; sy = oY + (TOR_H * k) / 2;
    sR = movil ? Math.min(W * 0.3, H * 0.17) : Math.min(W * 0.14, H * 0.24);
    medidas.clear();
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
  function rejilla(color: string, alfa: number, e: number) {
    const ed = pad - 19, ancho = (W - 2 * ed) / 4;
    g.strokeStyle = color; g.globalAlpha = alfa; g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i <= 4; i++) { const x = Math.round(ed + i * ancho) + 0.5; g.moveTo(x, 0); g.lineTo(x, H * e); }
    g.stroke(); g.globalAlpha = 1;
  }
  function fondo(th: Tema) {
    const l = g.createLinearGradient(0, 0, W * 0.3, H);
    l.addColorStop(0, th.bg[0]); l.addColorStop(0.55, th.bg[1]); l.addColorStop(1, th.bg[2]);
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    const r = g.createRadialGradient(vx, vy, 0, vx, vy, Math.max(W, H) * 0.7);
    r.addColorStop(0, 'rgba(255,255,255,.09)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
  }
  function fondoAzul(alfa = 1) {
    g.globalAlpha = alfa;
    const l = g.createLinearGradient(0, 0, W * 0.3, H);
    l.addColorStop(0, '#3e5cff'); l.addColorStop(0.55, '#2a43f0'); l.addColorStop(1, '#1a2bc4');
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    const r = g.createRadialGradient(vx, vy, 0, vx, vy, Math.max(W, H) * 0.7);
    r.addColorStop(0, 'rgba(255,255,255,.10)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
  /** esquinas de "visor" alrededor de cada dibujo, con su etiqueta técnica */
  function marco(τ: number, etiqueta: string, sale: number) {
    const e = out3(tramo(τ, 0, 420)), a = e * (1 - sale);
    if (a <= 0) return;
    const B = 200 * lerp(1.12, 1, e), L = 16;
    g.strokeStyle = TH.fg; g.globalAlpha = 0.55 * a; g.lineWidth = 1.5 / u;
    g.beginPath();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.moveTo(i * B, j * B - j * L); g.lineTo(i * B, j * B); g.lineTo(i * B - i * L, j * B);
    }
    g.stroke();
    g.font = `400 ${10 / u}px ${MONO}`; g.fillStyle = TH.fg;
    g.fillText(etiqueta.toUpperCase(), -B, -B - 9 / u);
    g.globalAlpha = 1;
  }
  /** rótulo, número y subtítulo de cada servicio */
  function bloque(τ: number, n: number, conSalida = true) {
    const e = textos.escenas[n];
    const fs = ajustar(e.titulo, txFs, txMax);
    const sale = conSalida ? τ - 1200 : -1;
    teclea(`0${n + 1} / 0${textos.escenas.length}`, txX, txBase - fs * 0.9 - 14, 12, τ - 60, 260, TH.acc, 1 - tramo(sale, 0, 150));
    rotulo(e.titulo, txX, txBase, fs, τ - 40, sale, TH.fg);
    subtitulo(e.sub, txX, txBase + Math.max(28, fs * 0.42), τ - 300, sale, TH.sub);
  }
  function enCaja(dibujo: () => void) {
    g.save(); g.translate(vx, vy); g.scale(u, u); dibujo(); g.restore();
  }
  function cursor(x: number, y: number, s: number) {
    g.save(); g.translate(x, y); g.scale(s * 1.25, s * 1.25);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 20); g.lineTo(5.5, 15); g.lineTo(9.5, 24); g.lineTo(13, 22.5); g.lineTo(9, 13.5); g.lineTo(16, 13); g.closePath();
    g.fillStyle = INK; g.fill(); g.strokeStyle = WHITE; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
    g.restore();
  }

  /* ================= 0 · Bienvenida: un lienzo de diseño; la bola cae en el centro y nace el rótulo ================= */
  const CAE = 100, TOCA = 380;   // la bola cae y toca el centro
  const COLORES = [MINT, ORANGE, SQL, LIME];   // uno por escena: se adelantan en la sombra y las pegatinas
  /** pegatina con el icono de cada servicio */
  function pegatina(tipo: number, x: number, y: number, S: number, giro: number, esc: number) {
    if (esc <= 0.01) return;
    g.save(); g.translate(x, y); g.rotate(giro); g.scale(esc, esc);
    rr(g, -S / 2 - S * 0.02, -S / 2 + S * 0.1, S * 1.14, S * 1.14, S * 0.3); g.fillStyle = 'rgba(11,16,32,.13)'; g.fill();
    rr(g, -S / 2 - S * 0.07, -S / 2 - S * 0.07, S * 1.14, S * 1.14, S * 0.3); g.fillStyle = '#ffffff'; g.fill();
    rr(g, -S / 2, -S / 2, S, S, S * 0.24); g.fillStyle = tipo === 1 ? '#2d2d38' : COLORES[tipo]; g.fill();
    const k = S / 48;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (tipo === 0) {        // ventana
      g.fillStyle = 'rgba(11,16,32,.82)'; rr(g, -15 * k, -2 * k, 30 * k, 5 * k, 2.5 * k); g.fill(); rr(g, -15 * k, 7 * k, 20 * k, 5 * k, 2.5 * k); g.fill();
      g.fillStyle = WHITE; for (let i = 0; i < 3; i++) { disco(g, (-14 + i * 6) * k, -12 * k, 2.2 * k); g.fill(); }
    } else if (tipo === 1) { // nodo de n8n
      g.strokeStyle = ORANGE; g.lineWidth = 2.5 * k; rr(g, -S / 2, -S / 2, S, S, S * 0.24); g.stroke();
      g.fillStyle = ORANGE; g.beginPath(); g.moveTo(5 * k, -15 * k); g.lineTo(-9 * k, 3 * k); g.lineTo(-1 * k, 3 * k); g.lineTo(-5 * k, 15 * k); g.lineTo(9 * k, -3 * k); g.lineTo(1 * k, -3 * k); g.closePath(); g.fill();
    } else if (tipo === 2) { // base de datos
      g.strokeStyle = WHITE; g.lineWidth = 2.6 * k; g.beginPath();
      g.ellipse(0, -9 * k, 12 * k, 4.5 * k, 0, 0, TAU); g.moveTo(-12 * k, -9 * k); g.lineTo(-12 * k, 9 * k); g.ellipse(0, 9 * k, 12 * k, 4.5 * k, 0, Math.PI, 0, true);
      g.lineTo(12 * k, -9 * k); g.moveTo(-12 * k, 0); g.ellipse(0, 0, 12 * k, 4.5 * k, 0, Math.PI, 0, true); g.stroke();
    } else {                 // asterisco de marca
      g.fillStyle = INK; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); rr(g, -2.6 * k, -14 * k, 5.2 * k, 28 * k, 2.6 * k); g.fill(); }
    }
    g.restore();
  }
  function bienvenida(t: number) {
    TH = INICIO; fondo(INICIO);
    // rejilla de puntos de lienzo de diseño
    const er = out3(tramo(t, 0, 500));
    if (er > 0) {
      const s0 = movil ? 22 : 26;
      g.fillStyle = `rgba(11,16,32,${0.16 * er})`; g.beginPath();
      for (let y = (H / 2) % s0; y < H; y += s0) for (let x = (W / 2) % s0; x < W; x += s0) { g.moveTo(x + 1.1, y); g.arc(x, y, 1.1, 0, TAU); }
      g.fill();
    }

    const palabra = textos.bienvenida.titulo, n = palabra.length, mid = (n - 1) / 2;
    const fs = ajustar(`${palabra}.`, wFs * 1.12, (W - 2 * pad) * 0.9, 800);
    const { xs, w } = letras(palabra, fs, 800);
    const x0 = (W - w) / 2 - fs * 0.06, y0 = H / 2 + fs * 0.34, r = fs * 0.09, rb = fs * 0.13;
    const paso = Math.min(45, 150 / Math.max(1, mid));
    const retr = (i: number) => TOCA + 70 + Math.abs(i - mid) * paso;
    const px = x0 + w + fs * 0.11 + r, py = y0 - r;
    const yc = y0 + fs * 0.16, cw = x0 + w / 2;          // línea de suelo: la bola cae aquí
    const tc = TOCA + mid * paso + 300;                  // la línea se recoge en el punto final
    const sorbe = in3(tramo(t, T_WIPE - 90, 220));   // las pegatinas se van hacia el punto antes del cambio

    // pegatinas de los servicios: salen despedidas con el impacto y flotan alrededor
    const S = movil ? Math.min(52, W * 0.13) : Math.max(34, Math.min(fs * 0.6, 78));
    const sitios: [number, number, number][] = movil
      ? [[-0.3, -2.7, -0.2], [0.34, -2.15, 0.16], [-0.26, 2.05, 0.12], [0.3, 2.75, -0.14]]
      : [[-0.4, -1.2, -0.2], [0.42, -1.05, 0.16], [-0.3, 0.95, 0.12], [0.36, 1.1, -0.14]];
    sitios.forEach(([fx, fy, giro], i) => {
      const a = TOCA + 40 + i * 45, e = back(tramo(t, a, 560), 1.7), m = outExpo(tramo(t, a, 520));
      if (e <= 0) return;
      const flota = Math.sin(t / 480 + i * 1.7) * S * 0.06;
      let x = cw + fx * w * m, y = lerp(yc, H / 2 + fy * fs, m) + flota;
      x = lerp(x, px, sorbe); y = lerp(y, py, sorbe);
      pegatina(i, x, y, S, giro * e + Math.sin(t / 700 + i) * 0.04, e * (1 - sorbe));
    });

    // onda y chispas de colores del impacto
    const pi = tramo(t, TOCA, 520);
    if (pi > 0 && pi < 1) {
      const e = out3(pi);
      const rx = rb + fs * 2.4 * e;
      g.strokeStyle = INK; g.globalAlpha = (1 - pi) * 0.6; g.lineWidth = lerp(4, 0.5, pi);
      g.beginPath(); g.ellipse(cw, yc, rx, rx * 0.3, 0, 0, TAU); g.stroke();
      g.globalAlpha = 1 - pi;
      for (let j = 0; j < 16; j++) {
        const a = -Math.PI * ((j + 0.5) / 16), d = rb + fs * (0.8 + (j % 3) * 0.4) * e;
        g.fillStyle = COLORES[j % 4]; disco(g, cw + Math.cos(a) * d * 1.3, yc + Math.sin(a) * d * 0.75 + fs * 0.6 * pi * pi, fs * 0.04 * (1 - pi)); g.fill();
      }
      g.globalAlpha = 1;
    }

    // el rótulo, en tinta y con la sombra en capas de los colores de las escenas
    g.save();
    g.beginPath(); g.rect(0, 0, W, yc - fs * 0.025); g.clip();   // las letras suben desde detrás de la línea
    g.font = `800 ${fs}px ${SANS}`; g.textAlign = 'center'; g.lineJoin = 'round';
    [...palabra].forEach((c, i) => {
      const e = back(tramo(t, retr(i), 460), 1.9);
      if (e <= 0) return;
      const adv = i + 1 < n ? xs[i + 1] - xs[i] : w - xs[i];
      const tilt = (i % 2 ? 0.05 : -0.045) + Math.sin(t / 340 + i * 1.3) * 0.012;
      const capa = outExpo(tramo(t, retr(i) + 140, 380));   // la sombra se despliega justo después
      g.save();
      g.translate(x0 + xs[i] + adv / 2, y0 - fs * 0.36 + (1 - e) * fs * 1.2); g.rotate(tilt * e); g.transform(1, 0, -0.14, 1, 0, 0);
      const o = Math.max(fs * 0.0095, 0.8) * capa;
      for (let k = 12; k >= 1; k--) { g.fillStyle = COLORES[Math.floor((k - 1) / 3)]; g.fillText(c, k * o, fs * 0.36 + k * o); }
      g.strokeStyle = INK; g.lineWidth = fs * 0.02; g.strokeText(c, 0, fs * 0.36);
      g.fillStyle = INK; g.fillText(c, 0, fs * 0.36);
      g.restore();
    });
    g.restore();

    // la bola cae sobre la línea de suelo y se aplasta
    if (t >= CAE && t < TOCA + 90) {
      const p = tramo(t, CAE, TOCA - CAE), est = t < TOCA ? 0.4 * p : 0, ap = t > TOCA ? tramo(t, TOCA, 90) : 0;
      const y = lerp(-rb * 3, yc - rb, p * p);
      g.save(); g.translate(cw, y + rb); g.scale(1 - est * 0.5 + ap * 1.4, 1 + est - ap * 0.75); g.translate(0, -rb);
      g.fillStyle = INK; disco(g, 0, 0, rb); g.fill(); g.restore();
    }
    // ...se convierte en una línea que se abre hacia los dos lados y luego se recoge en el punto final
    const abre = outExpo(tramo(t, TOCA + 40, 360)), cierra = inOut(tramo(t, tc, 320)), rp = r * 1.15;
    if (t >= TOCA + 40 && t < tc + 320) {
      const hw = lerp(rb * 1.6, w / 2 + fs * 0.12, abre);
      const L = lerp(cw - hw, px - rp, cierra), Rr = lerp(cw + hw, px + rp, cierra);
      const th = lerp(lerp(rb * 0.9, fs * 0.05, abre), rp * 2, cierra), yl = lerp(yc, py, cierra);
      rr(g, L, yl - th / 2, Rr - L, th, th / 2); g.fillStyle = INK; g.fill();
    }
    if (t >= tc + 320 && t < T_WIPE + 110) {
      const enc = t > T_WIPE ? 1 - 0.3 * in3(tramo(t, T_WIPE, 110)) : 1, rebote = 1 + 0.25 * Math.sin(tramo(t, tc + 320, 220) * Math.PI);
      g.fillStyle = INK; disco(g, px, py, rp * enc * rebote); g.fill();
    }

    // caja de selección, como si la palabra se acabara de diseñar
    const sa = TOCA + mid * paso + 330, es = out3(tramo(t, sa, 260)) * (1 - tramo(t, T_WIPE - 60, 120));
    if (es > 0) {
      const L = x0 - fs * 0.12, Rr = px + r * 1.2 + fs * 0.1, T = y0 - fs * 0.94, B = y0 + fs * 0.24;
      const cx = (L + Rr) / 2, cy = (T + B) / 2, hw = ((Rr - L) / 2) * lerp(0.92, 1, es), hh = ((B - T) / 2) * lerp(0.85, 1, es);
      g.globalAlpha = es; g.strokeStyle = SEL; g.lineWidth = 1.5;
      g.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);
      const eh = pop(t, sa + 120, 300, 2.6);
      if (eh > 0) {
        for (const [i, j] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]]) {
          const q = 7 * eh;
          g.fillStyle = '#ffffff'; g.fillRect(cx + i * hw - q / 2, cy + j * hh - q / 2, q, q);
          g.strokeRect(cx + i * hw - q / 2, cy + j * hh - q / 2, q, q);
        }
      }
      g.font = `500 10px ${MONO}`; g.fillStyle = SEL; g.fillText('Hero / Welcome', cx - hw, cy - hh - 8);
      const el = pop(t, sa + 170, 320, 2.2);
      if (el > 0) {
        const txt = `${Math.round(hw * 2)} × ${Math.round(hh * 2)}`;
        g.font = `600 10px ${MONO}`;
        const tw = g.measureText(txt).width + 14;
        g.save(); g.translate(cx, cy + hh + 16); g.scale(el, el);
        rr(g, -tw / 2, -9, tw, 18, 4); g.fillStyle = SEL; g.fill();
        g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.fillText(txt, 0, 3.5); g.textAlign = 'left';
        g.restore();
      }
      g.globalAlpha = 1;
    }

    // indicador de carga: un punto por servicio, se enciende cuando llega su pegatina
    const ec = tramo(t, 150, 200) * (1 - tramo(t, T_WIPE, 120));
    if (ec > 0) {
      g.globalAlpha = ec; g.font = `400 10px ${MONO}`; g.fillStyle = INK;
      const listo = t > TOCA + 40 + 3 * 45 + 420;
      const etq = listo ? 'READY' : 'LOADING';
      g.globalAlpha = ec * 0.7; g.fillText(etq, pad, H - 18); g.globalAlpha = ec;
      const x1 = pad + g.measureText(etq).width + 10;
      COLORES.forEach((c, i) => {
        const on = pop(t, TOCA + 40 + i * 45 + 280, 300, 2.6);
        g.strokeStyle = 'rgba(11,16,32,.35)'; g.lineWidth = 1; disco(g, x1 + i * 11, H - 21.5, 3.2); g.stroke();
        if (on > 0) { g.fillStyle = c; disco(g, x1 + i * 11, H - 21.5, 3.6 * on); g.fill(); }
      });
      g.globalAlpha = 1;
    }
    return { px, py, r: r * 1.15 };
  }

  /* ================= 1 · Diseño web: una ventana que se monta sola ================= */
  function web(τ: number) {
    const sale = in3(tramo(τ, 1200, 200));
    enCaja(() => {
      marco(τ, 'fig.01 — interface', sale);
      g.save();
      // ventana trasera: contorno, da profundidad
      const sb = pop(τ, 90, 520);
      if (sb > 0) {
        g.save(); g.translate(30 + Math.sin(τ / 380) * 4, -30); g.scale(sb, sb);
        rr(g, -150, -110, 300, 220, 18); g.strokeStyle = 'rgba(11,16,32,.4)'; g.lineWidth = 1.5 / u; g.stroke();
        g.restore();
      }
      const s0 = pop(τ, 0, 560);
      if (s0 > 0) {
        g.save(); g.rotate((1 - out3(tramo(τ, 0, 700))) * -0.14); g.scale(s0, s0);
        rr(g, -136, -92, 300, 220, 18); g.fillStyle = 'rgba(8,14,70,.3)'; g.fill();
        rr(g, -150, -110, 300, 220, 18); g.fillStyle = WHITE; g.fill();
        g.save(); g.clip(); g.fillStyle = '#dfe6ff'; g.fillRect(-150, -110, 300, 30); g.restore();
        [MINT, ICE, VIOLET].forEach((c, i) => { g.fillStyle = c; disco(g, -131 + i * 14, -95, 4.5 * pop(τ, 240 + i * 50, 360)); g.fill(); });
        rr(g, -62, -102, 150 * out3(tramo(τ, 300, 400)), 15, 7.5); g.fillStyle = WHITE; g.fill();
        g.fillStyle = AZUL; disco(g, -128, -66, 6 * pop(τ, 360)); g.fill();
        for (let i = 0; i < 3; i++) { rr(g, 58 + i * 28, -69, 20 * out3(tramo(τ, 380 + i * 45, 300)), 6, 3); g.fillStyle = '#b9c5f2'; g.fill(); }
        rr(g, -130, -46, 150 * outExpo(tramo(τ, 420, 450)), 15, 5); g.fillStyle = INK; g.fill();
        rr(g, -130, -24, 112 * outExpo(tramo(τ, 480, 450)), 15, 5); g.fill();
        const e3 = out3(tramo(τ, 540, 420));
        g.fillStyle = '#c3cdf3';
        rr(g, -130, 2, 128 * e3, 6, 3); g.fill(); rr(g, -130, 14, 96 * e3, 6, 3); g.fill();
        g.fillStyle = AZUL; disco(g, 72, -8, 42 * pop(τ, 520, 500)); g.fill();
        const sq = 46 * pop(τ, 600, 500);
        g.save(); g.translate(100, 26); g.rotate(0.25 + τ * 0.0005); rr(g, -sq / 2, -sq / 2, sq, sq, 9); g.fillStyle = VIOLET; g.fill(); g.restore();
        // botón: se aprieta con el clic y se vuelve menta
        const eb = pop(τ, 640, 420), aprieta = τ > 980 ? 1 - 0.12 * Math.sin(tramo(τ, 980, 170) * Math.PI) : 1;
        g.save(); g.translate(-89, 58); g.scale(eb * aprieta, eb * aprieta);
        rr(g, -41, -13, 82, 26, 13); g.fillStyle = mezcla(AZUL, INK, tramo(τ, 990, 120)); g.fill();
        rr(g, -24, -3, 48, 6, 3); g.fillStyle = mezcla(WHITE, MINT, tramo(τ, 990, 120)); g.fill();
        g.restore();
        // aviso de "publicado"
        const et = pop(τ, 1040, 420, 2.2);
        if (et > 0) {
          g.save(); g.translate(96, 104); g.scale(et, et);
          rr(g, -54, -16, 108, 32, 10); g.fillStyle = INK; g.fill();
          g.fillStyle = MINT; disco(g, -36, 0, 5); g.fill();
          g.font = `600 ${12}px ${MONO}`; g.fillStyle = WHITE; g.fillText('LIVE', -24, 4.5);
          g.restore();
        }
        g.restore();
      }
      // onda del clic
      const pr = tramo(τ, 975, 360);
      if (pr > 0 && pr < 1) {
        g.strokeStyle = INK; g.globalAlpha = 1 - pr; g.lineWidth = 2.5 / u;
        disco(g, -89 * s0, 58 * s0, 14 + 52 * out3(pr)); g.stroke(); g.globalAlpha = 1;
      }
      // cursor que llega en curva, hace clic y se queda
      if (τ > 600) {
        const p = inOut(tramo(τ, 620, 360)), cs = τ > 970 ? 1 - 0.2 * Math.sin(tramo(τ, 970, 150) * Math.PI) : 1;
        g.globalAlpha = tramo(τ, 600, 120);
        cursor(lerp(200, -82, p), lerp(200, 62, p) - Math.sin(p * Math.PI) * 70, cs / u * 0.9);
        g.globalAlpha = 1;
      }
      g.restore();
    });
    bloque(τ, 0);
  }

  /* ================= 2 · Automatización: un flujo estilo n8n que se ejecuta nodo a nodo ================= */
  const NODOS = [
    { x: -142, y: -26, t: 'Webhook', ic: 0, a: 440 },
    { x: -34, y: -26, t: 'AI Agent', ic: 1, a: 670 },
    { x: 96, y: -106, t: 'Send email', ic: 2, a: 890 },
    { x: 96, y: 54, t: 'Postgres', ic: 3, a: 890 },
  ];
  const ARISTAS: [number, number, number][] = [[0, 1, 440], [1, 2, 670], [1, 3, 670]];
  const bez = (a: number, b: number, p: number): [number, number] => {
    const A = NODOS[a], B = NODOS[b], x1 = A.x + 30, y1 = A.y, x2 = B.x - 30, y2 = B.y, c = (x2 - x1) * 0.5, q = 1 - p;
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
  function auto(τ: number) {
    const fuera = (i: number) => 1 - in3(tramo(τ, 1200 + i * 30, 180));
    enCaja(() => {
      marco(τ, 'fig.02 — workflow', tramo(τ, 1200, 200));
      // lienzo punteado
      const ep = out3(tramo(τ, 0, 500)) * fuera(5);
      if (ep > 0) {
        g.fillStyle = `rgba(255,255,255,${0.16 * ep})`; g.beginPath();
        for (let x = -168; x <= 168; x += 24) for (let y = -168; y <= 168; y += 24) { g.moveTo(x + 1.6, y); g.arc(x, y, 1.6, 0, TAU); }
        g.fill();
      }
      // conexiones
      g.lineCap = 'round';
      ARISTAS.forEach(([a, b, ini]) => {
        const A = NODOS[a], B = NODOS[b], f = fuera(b), c = (B.x - 30 - (A.x + 30)) * 0.5;
        const ee = out3(tramo(τ, 150 + b * 60, 360)) * f;
        if (ee > 0) {
          g.strokeStyle = `rgba(255,255,255,${0.3 * ee})`; g.lineWidth = 2.6;
          g.beginPath(); g.moveTo(A.x + 30, A.y); g.bezierCurveTo(A.x + 30 + c, A.y, B.x - 30 - c, B.y, B.x - 30, B.y); g.stroke();
        }
        const e = tramo(τ, ini, 220);
        if (e > 0 && f > 0) {
          g.strokeStyle = ORANGE; g.lineWidth = 3; g.beginPath();
          for (let j = 0; j <= 24; j++) { const [x, y] = bez(a, b, (j / 24) * e); j ? g.lineTo(x, y) : g.moveTo(x, y); }
          g.stroke();
          if (e < 1) { const [x, y] = bez(a, b, e); g.fillStyle = ORANGE; g.shadowColor = ORANGE; g.shadowBlur = 14; disco(g, x, y, 5.5); g.fill(); g.shadowBlur = 0; }
        }
      });
      // nodos
      NODOS.forEach((N, i) => {
        const s = pop(τ, i * 90, 460) * fuera(i);
        if (s <= 0) return;
        const on = τ >= N.a, ta = tramo(τ, N.a, 420);
        g.save(); g.translate(N.x, N.y); g.scale(s * (on ? 1 + 0.1 * Math.sin(Math.min(1, ta * 2.2) * Math.PI) : 1), s * (on ? 1 + 0.1 * Math.sin(Math.min(1, ta * 2.2) * Math.PI) : 1));
        g.beginPath(); g.roundRect(-30, -30, 60, 60, i === 0 ? [30, 14, 14, 30] : 14);
        g.fillStyle = '#2d2d38'; g.fill(); g.strokeStyle = on ? ORANGE : '#55556a'; g.lineWidth = on ? 3 : 2; g.stroke();
        // puertos
        g.fillStyle = on ? ORANGE : '#8a8aa0'; disco(g, 30, 0, 4.5); g.fill();
        if (i > 0) { disco(g, -30, 0, 4.5); g.fillStyle = '#2d2d38'; g.fill(); g.strokeStyle = on ? ORANGE : '#8a8aa0'; g.lineWidth = 2; g.stroke(); }
        icono(N.ic);
        g.font = `500 ${11 / u}px ${MONO}`; g.fillStyle = 'rgba(255,255,255,.82)'; g.textAlign = 'center'; g.fillText(N.t, 0, 32 + 15 / u); g.textAlign = 'left';
        // visto bueno
        const ck = pop(τ, N.a + 160, 360, 2.4);
        if (ck > 0) {
          g.save(); g.translate(26, -26); g.scale(ck, ck); g.fillStyle = '#34d17c'; disco(g, 0, 0, 9); g.fill();
          g.strokeStyle = WHITE; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-4, 0.5); g.lineTo(-1, 3.5); g.lineTo(4.5, -3); g.stroke(); g.restore();
        }
        g.restore();
      });
      // botón "Execute workflow" (dibujado en píxeles para que el texto se lea igual en cualquier pantalla)
      const eb = pop(τ, 120, 420, 2) * fuera(4);
      if (eb > 0) {
        const pr = τ > 330 ? 1 - 0.1 * Math.sin(tramo(τ, 330, 160) * Math.PI) : 1;
        g.save(); g.translate(0, 158); g.scale(1 / u, 1 / u);
        g.font = `600 12px ${MONO}`;
        const bw = g.measureText('Execute workflow').width + 52, bh = 34;
        const rp = tramo(τ, 330, 420);
        if (rp > 0 && rp < 1) { g.strokeStyle = ORANGE; g.globalAlpha = 1 - rp; g.lineWidth = 2; rr(g, -bw / 2 - 18 * rp, -bh / 2 - 18 * rp, bw + 36 * rp, bh + 36 * rp, 10 + 10 * rp); g.stroke(); g.globalAlpha = 1; }
        g.scale(eb * pr, eb * pr);
        rr(g, -bw / 2, -bh / 2, bw, bh, 10); g.fillStyle = ORANGE; g.fill();
        g.fillStyle = WHITE; g.beginPath(); g.moveTo(-bw / 2 + 18, -6); g.lineTo(-bw / 2 + 18, 6); g.lineTo(-bw / 2 + 28, 0); g.closePath(); g.fill();
        g.fillText('Execute workflow', -bw / 2 + 36, 4.5);
        g.restore();
      }
    });
    bloque(τ, 1);
  }

  /* ================= 3 · Datos: discos que caen, rebotan y se apilan ================= */
  function cilindro(x: number, y: number, rx: number, ry: number, h: number, ap: number) {
    g.save();
    g.translate(x, y + h + ry); g.scale(1 + ap * 0.22, 1 - ap * 0.22); g.translate(-x, -(y + h + ry));
    const lado = g.createLinearGradient(x - rx, 0, x + rx, 0);
    lado.addColorStop(0, '#8ea9ff'); lado.addColorStop(0.45, '#e4ebff'); lado.addColorStop(1, '#9fb6ff');
    g.beginPath(); g.moveTo(x - rx, y); g.lineTo(x - rx, y + h);
    g.ellipse(x, y + h, rx, ry, 0, Math.PI, 0, true); g.lineTo(x + rx, y);
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI, true); g.closePath();
    g.fillStyle = lado; g.fill();
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fillStyle = WHITE; g.fill();
    g.beginPath(); g.ellipse(x, y, rx * 0.6, ry * 0.6, 0, 0, TAU); g.strokeStyle = '#0f6ccc'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#0f6ccc';
    for (let i = 0; i < 3; i++) { rr(g, x + rx * 0.32 + i * 12, y + h * 0.55, 7, 5, 2.5); g.fill(); }
    g.restore();
  }
  function datos(τ: number) {
    const cae = (i: number) => in3(tramo(τ, 1200 + i * 28, 190)) * 700;
    enCaja(() => {
      marco(τ, 'fig.03 — storage', tramo(τ, 1200, 200));
      // engranaje: mantenimiento
      const eg = pop(τ, 700, 460);
      if (eg > 0) {
        g.save(); g.translate(-160, -128 + cae(5)); g.scale(eg, eg); g.rotate(τ * 0.004);
        g.beginPath();
        for (let i = 0; i <= 64; i++) { const a = (i / 64) * TAU, r = Math.cos(8 * a) > 0.25 ? 24 : 18; i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(r, 0); }
        g.closePath(); g.strokeStyle = WHITE; g.lineWidth = 2.5 / u; g.stroke();
        disco(g, 0, 0, 7); g.stroke();
        g.restore();
      }
      // tres discos que caen uno detrás de otro
      const pisos = [72, 22, -28];
      pisos.forEach((yt, i) => {
        const a = i * 170, p = tramo(τ, a, 360);
        if (p <= 0) return;
        let y: number, ap = 0;
        if (p < 1) { y = lerp(-560, yt, p * p); ap = -0.25 * p; }
        else { const tb = (τ - a - 360) / 1000; y = yt - 26 * Math.exp(-tb * 7) * Math.abs(Math.sin(tb * 16)); ap = Math.exp(-tb * 14); }
        cilindro(-72, y + cae(i), 80, 20, 36, ap);
      });
      // barras y contador
      const base = 120, alto = [110, 160, 80, 196];
      g.strokeStyle = 'rgba(244,246,251,.45)'; g.lineWidth = 1.5 / u;
      const ebase = out3(tramo(τ, 460, 300));
      g.beginPath(); g.moveTo(44, base + cae(6)); g.lineTo(44 + 136 * ebase, base + cae(6)); g.stroke();
      alto.forEach((h, i) => {
        const e = back(tramo(τ, 520 + i * 70, 480), 1.6), hh = h * e;
        rr(g, 50 + i * 32, base - hh + cae(6 + i), 22, hh, 5); g.fillStyle = i === 3 ? MINT : 'rgba(244,246,251,.92)'; g.fill();
      });
      const ec = tramo(τ, 520, 700), ac = out3(tramo(τ, 500, 300));
      if (ac > 0) {
        g.globalAlpha = ac;
        g.font = `400 ${10 / u}px ${MONO}`; g.fillStyle = ICE; g.fillText('ROWS SYNCED', 46, -150 + cae(7));
        g.font = `500 ${26 / u}px ${MONO}`; g.fillStyle = WHITE; g.fillText(Math.round(12480 * out3(ec)).toLocaleString('en-US'), 46, -118 + cae(7));
        g.font = `400 ${11 / u}px ${MONO}`; g.fillStyle = MINT; g.fillText(`● ${Math.round(lerp(48, 12, out3(ec)))} MS`, 46, -94 + cae(8));
        g.globalAlpha = 1;
      }
    });
    bloque(τ, 2);
  }

  /* ================= 4 · Branding: tipografía, forma y paleta que acaba llenando la pantalla ================= */
  const MUESTRAS = [MINT, ORANGE, SQL, INK];
  function marca(τ: number) {
    if (τ < 1330) {
      enCaja(() => {
        marco(τ, 'fig.04 — identity', 0);
        // "Aa" que cambia de grosor
        const peso = Math.round(lerp(250, 800, 0.5 - 0.5 * Math.cos(Math.max(0, τ - 300) / 230)));
        g.save(); g.beginPath(); g.rect(-200, -160, 260, 230); g.clip();
        g.font = `${peso} 168px ${SANS}`; g.fillStyle = INK;
        const wA = g.measureText('A').width;
        ['A', 'a'].forEach((c, i) => { const e = outExpo(tramo(τ, 60 + i * 60, 620)); g.fillText(c, -176 + (i ? wA - 6 : 0), 44 + (1 - e) * 200); });
        g.restore();
        g.font = `400 ${10 / u}px ${MONO}`; g.fillStyle = `rgba(11,16,32,${0.7 * out3(tramo(τ, 400, 300))})`;
        g.fillText(`INTER TIGHT · ${peso}`, -176, 72);
        // asterisco que gira
        const ea = pop(τ, 220, 460, 2.4);
        if (ea > 0) {
          g.save(); g.translate(128, -112); g.rotate(τ * 0.003); g.scale(ea, ea); g.fillStyle = INK;
          for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); rr(g, -5, -30, 10, 60, 5); g.fill(); }
          g.restore();
        }
        // forma que respira: círculo ↔ flor
        const eb = pop(τ, 300, 520);
        if (eb > 0) {
          g.save(); g.translate(112, 8);
          morfo(g, CIRCULO, FLOR, 0.5 - 0.5 * Math.cos(τ / 260), 50 * eb, τ * 0.001);
          g.fillStyle = VIOLET; g.fill(); g.restore();
        }
        // paleta
        MUESTRAS.forEach((c, i) => {
          const s = pop(τ, 380 + i * 60, 440, 2.2);
          if (s <= 0) return;
          const x = -157 + i * 86 + 28, y = 124;
          g.save(); g.translate(x, y); g.scale(s, s); rr(g, -28, -28, 56, 56, 14); g.fillStyle = c; g.fill(); g.restore();
          g.font = `400 ${9 / u}px ${MONO}`; g.fillStyle = `rgba(11,16,32,${0.75 * tramo(τ, 560 + i * 60, 200)})`;
          g.fillText(c.toUpperCase(), x - 28, y + 46);
        });
      });
      bloque(τ, 3, false);
    }
  }
  /** las muestras crecen hasta ser columnas que llenan la pantalla y luego se van hacia arriba */
  function columnas(τ: number) {
    // las muestras crecen hasta ser columnas que llenan la pantalla y luego se van hacia arriba
    MUESTRAS.forEach((c, i) => {
      const e = inOut(tramo(τ, 900 + i * 40, 300));
      if (e <= 0) return;
      const sx0 = vx + (-157 + i * 86) * u, sy0 = vy + 96 * u, s0 = 56 * u;
      const cw = W / 4;
      const x = lerp(sx0, i * cw - 1, e), y = lerp(sy0, 0, e), w = lerp(s0, cw + 2, e), h = lerp(s0, H, e);
      const arriba = inOut(tramo(τ, 1360 + i * 55, 380)) * H * 1.02;
      rr(g, x, y - arriba, w, h, lerp(14 * u, 0, e)); g.fillStyle = c; g.fill();
    });
  }

  /* ================= 5 · Final: nube de puntos 3D que se convierte en la torre ================= */
  const capas: number[][] = Array.from({ length: 8 }, () => []);
  function final(τ: number, salida: number) {
    // fondo: azul y una trama de puntos que lo cambia al azul noche de la portada
    const ps = tramo(τ, 760, 700);
    if (ps < 1) {
      fondoAzul(salida);
      rejilla(WHITE, 0.08 * salida, 1);
      if (ps > 0) {
        const s = movil ? 16 : 20;
        g.fillStyle = NAVY; g.globalAlpha = salida; g.beginPath();
        for (let r = 0, y = 0; y < H + s; r++, y += s * 0.866) {
          for (let x = r % 2 ? s / 2 : 0; x < W + s; x += s) {
            const d = (x / W) * 0.5 + (1 - y / H) * 0.5;
            const q = clamp((ps - d * 0.55) / 0.45);
            if (q > 0) { const rr2 = q * s * 0.78; g.moveTo(x + rr2, y); g.arc(x, y, rr2, 0, TAU); }
          }
        }
        g.fill(); g.globalAlpha = 1;
      }
    } else { g.globalAlpha = salida; g.fillStyle = NAVY; g.fillRect(0, 0, W, H); rejilla(ICE, 0.08 * salida, 1); g.globalAlpha = 1; }

    // texto de cierre
    if (salida > 0) {
      const c = textos.cierre, fs = ajustar(c.reduce((a, b) => (a.length > b.length ? a : b)), movil ? Math.min(W * 0.088, 36) : Math.min(W * 0.042, 64), movil ? W - 2 * pad : W * 0.4);
      const y0 = movil ? 104 + fs : H * 0.42;
      teclea('~/alejandro/portfolio', txX, y0 - fs - 12, 11, τ - 120, 520, MINT, salida * (1 - tramo(τ, 1640, 200)));
      g.globalAlpha = salida;
      // el texto se va hacia arriba justo antes de que entre el saludo de la portada
      c.forEach((l, i) => rotulo(l, txX, y0 + i * fs * 1.05, fs, τ - 220 - i * 90, τ - 1640 - i * 60, WHITE, 600, 22));
      g.globalAlpha = 1;
    }

    // partículas: estallan desde el centro, forman una esfera que gira y se colocan como la torre
    const ay = τ * 0.0011 + 0.6, ax = 0.38, ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
    for (const c of capas) c.length = 0;
    const torre: number[] = [];
    for (let i = 0; i < N; i++) {
      const b = back(tramo(τ - ret[i] * 140, 0, 620), 1.4);
      const m = inOut(tramo(τ - dly[i], 700, 560));
      if (b <= 0) continue;
      const x = ex[i] * sR * b, y = ey[i] * sR * b, z = ez[i] * sR * b;
      const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * cb - z1 * sb, z2 = y * sb + z1 * cb;
      const p = 900 / (900 + z2), prof = clamp((z2 / sR + 1) / 2);
      const arco = Math.sin(m * Math.PI) * sR * 0.35;
      const X = lerp(sx + x1 * p, tx[i], m) + arco * (ret[i] - 0.5), Y = lerp(sy + y1 * p, ty[i], m) - arco * 0.6;
      if (m > 0.02) { torre.push(X, Y, i, m); continue; }
      const a = 0.25 + 0.75 * (1 - prof), menta = i % 17 === 0;
      capas[(menta ? 4 : 0) + Math.min(3, Math.floor(((a - 0.25) / 0.75) * 4))].push(X, Y, (0.9 + 1.1 * (1 - prof)) * p);
    }
    capas.forEach((L, j) => {
      if (!L.length) return;
      g.globalAlpha = 0.3 + 0.7 * ((j % 4) / 3); g.fillStyle = j >= 4 ? MINT : WHITE; g.beginPath();
      for (let n = 0; n < L.length; n += 3) { g.moveTo(L[n] + L[n + 2], L[n + 1]); g.arc(L[n], L[n + 1], L[n + 2], 0, TAU); }
      g.fill();
    });
    g.globalAlpha = 1;
    // la torre: círculo blanco y encima la sombra de cada punto, igual que en la portada
    for (const sombra of [false, true]) {
      g.fillStyle = sombra ? SOMBRA : WHITE; g.beginPath();
      for (let n = 0; n < torre.length; n += 4) {
        const i = torre[n + 2], m = torre[n + 3], v = m * m;
        const r = sombra ? puntos[i * 3 + 2] * k * v : lerp(1.6, RADIO * k, v);
        if (r <= 0.05) continue;
        g.moveTo(torre[n] + r, torre[n + 1]); g.arc(torre[n], torre[n + 1], r, 0, TAU);
      }
      g.fill();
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
  const ESCENAS = [web, auto, datos, marca];
  const COMIENZO = [T_WEB, T_AUTO, T_DATA, T_BRAND];
  // n8n empieza a montarse mientras la ventana se abre
  const ADELANTO = [0, 250, 0, 0];
  function escena(i: number, t: number) {
    TH = TEMAS[i]; fondo(TH); rejilla(TH.fg, 0.08, 1);
    ESCENAS[i](t - COMIENZO[i] + ADELANTO[i]);
  }
  let tonoAct = '';
  /** el botón y la marca del DOM se oscurecen sobre fondos claros */
  const ponTono = (tono: string) => { if (tono !== tonoAct) { tonoAct = tono; el.dataset.tono = tono; } };

  /** web → automatización: la ventana del navegador se abre a pantalla completa y dentro está n8n */
  function abreVentana(t: number, p: number) {
    escena(0, t);
    const e = inOut(p);
    const x = lerp(vx - 150 * u, 0, e), y = lerp(vy - 110 * u, 0, e), w2 = lerp(300 * u, W, e), h2 = lerp(220 * u, H, e), rad = lerp(18 * u, 0, e);
    g.save(); rr(g, x, y, w2, h2, rad); g.clip();
    g.globalAlpha = clamp(p * 5); escena(1, t); g.globalAlpha = 1;
    // la barra del navegador viaja con el borde superior y se pierde por arriba
    const bh = 30 * u;
    g.fillStyle = '#dfe6ff'; g.fillRect(x, y - bh * e, w2, bh);
    [MINT, ICE, VIOLET].forEach((c, i) => { g.fillStyle = c; disco(g, x + (19 + i * 14) * u, y - bh * e + 15 * u, 4.5 * u); g.fill(); });
    g.restore();
  }
  /** automatización → datos: entran filas azules alternando lados, como una tabla que se carga */
  function filas(t: number, t0: number) {
    escena(1, t);
    const R = movil ? 10 : 7, hf = H / R, bordes: [number, number, number][] = [];
    g.save(); g.beginPath();
    for (let j = 0; j < R; j++) {
      const pj = inOut(tramo(t, t0 + j * 35, 340));
      if (pj <= 0) continue;
      const wj = W * pj, xj = j % 2 ? 0 : W - wj;
      g.rect(xj, j * hf, wj, hf + 1);
      if (pj < 1) bordes.push([j % 2 ? wj : W - wj, j * hf, pj]);
    }
    g.clip(); escena(2, t); g.restore();
    g.fillStyle = WHITE;
    for (const [x, y] of bordes) g.fillRect(x - 2, y, 4, hf);
    // líneas de tabla que se desvanecen
    const a = 1 - tramo(t, t0 + R * 35 + 100, 300);
    if (a > 0) {
      g.strokeStyle = `rgba(255,255,255,${0.35 * a})`; g.lineWidth = 1; g.beginPath();
      for (let j = 1; j < R; j++) { g.moveTo(0, Math.round(j * hf) + 0.5); g.lineTo(W, Math.round(j * hf) + 0.5); }
      g.stroke();
    }
  }
  /** datos → marca: la pantalla se parte en baldosas que giran de azul a lima */
  function mosaico(t: number, t0: number) {
    escena(2, t);
    const cols = movil ? 5 : 10, ts = W / cols, rows = Math.ceil(H / ts);
    const viejas: number[] = [], nuevas: number[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const f = tramo(t, t0 + (c + r) * 30, 260);
      if (f <= 0) continue;
      if (f < 1) { g.fillStyle = f < 0.5 ? '#06325f' : '#4d6b00'; g.fillRect(c * ts, r * ts, ts + 1, ts + 1); }
      if (f < 0.5) viejas.push(c, r, 1 - 2 * f); else nuevas.push(c, r, f < 1 ? 2 * f - 1 : 1);
    }
    for (let k = 0; k < viejas.length; k += 3) {
      const [c, r, s2] = [viejas[k], viejas[k + 1], viejas[k + 2]], cx = (c + 0.5) * ts;
      g.fillStyle = TEMAS[2].bg[1]; g.fillRect(cx - (ts * s2) / 2, r * ts, ts * s2, ts + 1);
      g.fillStyle = `rgba(0,0,0,${0.3 * (1 - s2)})`; g.fillRect(cx - (ts * s2) / 2, r * ts, ts * s2, ts + 1);
    }
    g.save(); g.beginPath();
    for (let k = 0; k < nuevas.length; k += 3) { const [c, r, s2] = [nuevas[k], nuevas[k + 1], nuevas[k + 2]], cx = (c + 0.5) * ts; g.rect(cx - (ts * s2) / 2 - 0.5, r * ts, ts * s2 + 1, ts + 1); }
    g.clip(); escena(3, t); g.restore();
    for (let k = 0; k < nuevas.length; k += 3) {
      const [c, r, s2] = [nuevas[k], nuevas[k + 1], nuevas[k + 2]];
      if (s2 >= 1) continue;
      const cx = (c + 0.5) * ts; g.fillStyle = `rgba(0,0,0,${0.25 * (1 - s2)})`; g.fillRect(cx - (ts * s2) / 2, r * ts, ts * s2, ts + 1);
    }
    // juntas entre baldosas, para que se lea como un mosaico
    g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.beginPath();
    for (let c = 1; c < cols; c++) { const x = Math.round(c * ts) + 0.5; g.moveTo(x, 0); g.lineTo(x, H); }
    for (let r = 1; r < rows; r++) { const y = Math.round(r * ts) + 0.5; g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
  }

  function mundo(t: number) {
    const salida = 1 - out3(tramo(t, DUR, 600));
    const T0 = [0, T_AUTO - 250, T_DATA - 300, T_BRAND - 330];
    const D = [0, 520, (movil ? 10 : 7) * 35 + 340, ((movil ? 5 : 10) + Math.ceil(H / (W / (movil ? 5 : 10)))) * 30 + 260];
    let cur = 0;
    T0.forEach((s0, k) => { if (k && t >= s0) cur = k; });
    const p = cur ? tramo(t, T0[cur], D[cur]) : 1;
    ponTono(t >= T_FIN ? 'oscuro' : TEMAS[p > 0.5 ? cur : cur - 1].tono);
    if (t < T_FIN) {
      if (p >= 1) escena(cur, t);
      else if (cur === 1) abreVentana(t, p);
      else if (cur === 2) filas(t, T0[2]);
      else mosaico(t, T0[3]);
    }
    if (t >= T_FIN) final(t - T_FIN, salida);
    if (t >= T_BRAND && t < T_BRAND + 1900) columnas(t - T_BRAND);
    TH = t >= T_FIN ? INICIO : TEMAS[cur];
    reloj(t, t >= T_FIN ? WHITE : TH.fg, salida * tramo(t, 300, 300));
  }
  function dibujar(t: number) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    if (t < T_WIPE + 470) {
      const p = bienvenida(t);
      reloj(t, INICIO.fg, tramo(t, 300, 300));
      if (t > T_WIPE + 110) {
        const e = inOut(tramo(t, T_WIPE + 110, 360));
        const R = lerp(p.r * 0.7, Math.hypot(Math.max(p.px, W - p.px), Math.max(p.py, H - p.py)) + 8, e);
        g.save(); g.beginPath(); g.arc(p.px, p.py, R, 0, TAU); g.clip(); mundo(t); g.restore();
        g.strokeStyle = INICIO.acc; g.lineWidth = 6 * (1 - e); g.globalAlpha = 1 - e;
        disco(g, p.px, p.py, R + 10); g.stroke(); g.globalAlpha = 1;
        ponTono(e > 0.55 ? TEMAS[0].tono : INICIO.tono);
      } else ponTono(INICIO.tono);
    } else mundo(t);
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
