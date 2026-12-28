import { calma, local } from './util';

/** Vista de proyectos: carrusel 3D (principal) o lista. Se recuerda la última elegida. */
const html = document.documentElement;
const botones = [...document.querySelectorAll<HTMLButtonElement>('[data-vista-btn]')];
const marcar = () => botones.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.vistaBtn || 'carrusel') === (html.dataset.vista || 'carrusel'))));
marcar();
botones.forEach((b) => b.addEventListener('click', () => {
  html.dataset.vista = b.dataset.vistaBtn || 'carrusel';
  local.guardar('vista-proyectos', html.dataset.vista);
  marcar();
  dispatchEvent(new Event('resize'));
}));

const raiz = document.querySelector<HTMLElement>('.carrusel');
if (raiz) iniciar(raiz);

function iniciar(raiz: HTMLElement) {
  const escena = raiz.querySelector<HTMLElement>('.escena')!;
  const fichas = [...raiz.querySelectorAll<HTMLElement>('.ficha')];
  const lienzo = raiz.querySelector<HTMLCanvasElement>('.esfera')!;
  const etiqueta = raiz.querySelector<HTMLElement>('.etiqueta')!;
  const cuenta = raiz.querySelector<HTMLElement>('.cuenta')!;
  const resumen = raiz.querySelector<HTMLElement>('.resumen')!;
  const n = fichas.length;
  const proyectos = Number(fichas[fichas.length - 1].dataset.p) + 1;
  const paso = 360 / n;
  const k = Math.PI / 180;
  // cuánto más grandes se dibujan las fichas para que salgan nítidas. Con más, las de los lados pierden líneas finas
  const DIBUJO = devicePixelRatio >= 1.5 ? 2 : 2.4;
  raiz.style.setProperty('--dibujo', String(DIBUJO));
  const LADO = Math.cos(paso * k); // coseno de la ficha vecina a la de delante

  let R = 300;            // radio del anillo en px
  let rot = calma ? 0 : 110; // giro actual (grados); arranca girado y entra rodando
  let meta = 0;           // giro al que se acerca
  let arrastra = false, movido = 0, inicioX = 0, ultimoX = 0, vel = 0, tUlt = 0, desde = 0;
  let giroEsfera = 0, visible = true, previo = performance.now(), frente = -1;

  const delante = () => ((Math.round(-rot / paso) % n) + n) % n;
  const irA = (i: number) => {
    // la vuelta más corta hasta la ficha i
    const base = -i * paso;
    meta = base + Math.round((meta - base) / 360) * 360;
  };
  const mover = (d: number) => { meta = Math.round(meta / paso) * paso + d * paso; };

  /* Medidas: dependen del ancho de la ficha, que cambia con la pantalla */
  const medir = () => {
    const w = fichas[0].offsetWidth / DIBUJO;
    if (!w) return;
    R = (w / 2) / Math.tan(Math.PI / n) * 1.05;
    escena.style.perspective = `${R * 3.4}px`;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const s = lienzo.clientWidth;
    lienzo.width = lienzo.height = Math.round(s * dpr);
  };
  new ResizeObserver(medir).observe(escena);
  addEventListener('resize', medir);

  /* Esfera de puntos del centro: la misma de la intro */
  const N = 560;
  const g = lienzo.getContext('2d')!;
  const dibujaEsfera = () => {
    const S = lienzo.width;
    if (!S) return;
    g.clearRect(0, 0, S, S);
    g.fillStyle = getComputedStyle(lienzo).color;
    const rad = S * 0.46;
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N;
      const r = Math.sqrt(1 - y * y);
      const th = i * 2.399963 + giroEsfera;
      const z = Math.sin(th) * r;
      g.globalAlpha = 0.25 + 0.75 * (z + 1) / 2;
      g.beginPath();
      g.arc(S / 2 + Math.cos(th) * r * rad, S / 2 - y * rad, S * (0.0045 + 0.0045 * (z + 1) / 2), 0, 6.2832);
      g.fill();
    }
    g.globalAlpha = 1;
  };

  const pinta = () => {
    for (let i = 0; i < n; i++) {
      const a = i * paso + rot;
      const c = Math.cos(a * k);
      const q = ((c + 1) / 2) ** 1.6;
      const f = fichas[i];
      // la de delante crece un poco, y solo cuando llega al centro
      const centro = Math.max(0, (c - LADO) / (1 - LADO));
      f.style.transform = `rotateY(${a}deg) translateZ(${R}px) scale(${(1 + 0.07 * centro * centro) / DIBUJO})`;
      f.style.opacity = String(0.16 + 0.84 * q);
      f.style.filter = c < 0 ? `brightness(${0.55 + 0.45 * (c + 1)})` : '';
      f.style.pointerEvents = c < 0.1 ? 'none' : '';
    }
    const d = delante();
    if (d !== frente) {
      frente = d;
      cuenta.innerHTML = `<b>${String((d % proyectos) + 1).padStart(2, '0')}</b><span></span>`;
      cuenta.lastElementChild!.textContent = fichas[d].dataset.nombre || '';
      resumen.textContent = fichas[d].dataset.resumen || '';
    }
  };

  const bucle = (ahora: number) => {
    const dt = Math.min(64, ahora - previo);
    previo = ahora;
    if (visible && !document.hidden) {
      if (!arrastra) rot += (meta - rot) * (calma ? 1 : 1 - Math.exp(-dt / 170));
      if (!calma) giroEsfera += dt * 0.00035 + (arrastra ? 0 : (meta - rot) * 0.0006);
      pinta();
      dibujaEsfera();
    }
    requestAnimationFrame(bucle);
  };

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(raiz);

  /* Arrastre con el ratón o el dedo; el desplazamiento vertical de la página sigue funcionando */
  escena.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arrastra = true; movido = 0; inicioX = ultimoX = e.clientX; desde = Math.round(meta / paso); vel = 0; tUlt = e.timeStamp;
    const ficha = (e.target as HTMLElement).closest<HTMLElement>('.ficha');
    (ficha ?? escena).setPointerCapture(e.pointerId);
  });
  escena.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      const f = (e.target as HTMLElement).closest<HTMLElement>('.ficha');
      const sobreFrente = !!f && Number(f.dataset.i) === delante() && !arrastra;
      etiqueta.textContent = sobreFrente ? raiz.dataset.ver! : raiz.dataset.arrastrar!;
      const r = escena.getBoundingClientRect();
      etiqueta.style.transform = `translate(${e.clientX - r.left + 16}px,${e.clientY - r.top + 18}px)`;
      etiqueta.classList.add('on');
    }
    if (!arrastra) return;
    const dx = e.clientX - ultimoX;
    ultimoX = e.clientX; movido += Math.abs(dx);
    const dg = (dx / (R * 1.25)) / k; // la ficha de delante sigue al puntero
    rot += dg; meta = rot;
    const dt = Math.max(1, e.timeStamp - tUlt); tUlt = e.timeStamp;
    vel = vel * 0.6 + (dg / dt) * 0.4;
  });
  const suelta = (e: PointerEvent) => {
    if (!arrastra) return;
    arrastra = false;
    let hasta = Math.round((rot + vel * 260) / paso);
    // Con el dedo, un gesto corto ya pasa de tarjeta, y siempre de una en una
    const recorrido = ultimoX - inicioX;
    if (e.pointerType === 'touch') hasta = desde + (Math.abs(recorrido) > 28 ? Math.sign(recorrido) : 0);
    meta = hasta * paso;
  };
  escena.addEventListener('pointerup', suelta);
  escena.addEventListener('pointercancel', suelta);
  escena.addEventListener('pointerleave', () => etiqueta.classList.remove('on'));

  /* Un clic solo abre la ficha de delante; las de los lados la traen al centro */
  escena.addEventListener('click', (e) => {
    const f = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.ficha')
      ?? (e.target as HTMLElement).closest<HTMLElement>('.ficha');
    if (!f) return;
    if (movido > 6) { e.preventDefault(); return; }
    const i = Number(f.dataset.i);
    if (i !== delante()) { e.preventDefault(); irA(i); }
  });

  escena.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    meta -= e.deltaX * 0.25; rot = meta;
  }, { passive: false });

  escena.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { mover(1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { mover(-1); e.preventDefault(); }
  });
  raiz.querySelectorAll<HTMLButtonElement>('.mando').forEach((b) =>
    b.addEventListener('click', () => mover(-Number(b.dataset.paso))));

  medir();
  pinta();
  requestAnimationFrame(bucle);
}
