import { calma } from './util';

/** Historial de la trayectoria: dibuja las ramas junto a los commits y las va revelando con el scroll. */
const log = document.querySelector<HTMLElement>('#git-log')!;
const svg = log.querySelector('svg')!;
const git = log.closest<HTMLElement>('.git')!;
const commits = [...log.querySelectorAll<HTMLElement>('.commit')];
const orden = ['main', 'proyectos', 'trabajo'];
const color: Record<string, string> = { main: 'var(--main)', proyectos: 'var(--proy)', trabajo: 'var(--mark)' };
const rama = (c: HTMLElement) => c.dataset.r!;

let alto = 0;
let puntos: { y: number; el: SVGCircleElement }[] = [];
let solo = '';

/** Rehace el dibujo. El orden de los commits es el de git log: el más nuevo, arriba. */
function dibujar() {
  const carril = parseFloat(getComputedStyle(git).getPropertyValue('--carril'));
  const x = (r: string) => 9 + orden.indexOf(r) * carril;
  const y = commits.map((c) => c.offsetTop + (c.classList.contains('merge') ? 22 : 27));
  const M = x('main');
  alto = log.offsetHeight;
  const trazos = orden.map((r) => {
    const suyos = commits.flatMap((c, i) => (rama(c) === r ? [i] : []));
    const primero = suyos[0], ultimo = suyos[suyos.length - 1];
    if (r === 'main') return `<path data-t="main" d="M${M} ${y[ultimo]}V${y[primero]}" stroke="${color.main}"/>`;
    // sale de main justo debajo de su primer commit…
    let d = `M${M} ${y[ultimo] + 58}C${M} ${y[ultimo] + 26} ${x(r)} ${y[ultimo] + 34} ${x(r)} ${y[ultimo]}V${y[primero]}`;
    // …y vuelve a main si hay un merge
    const union = commits.findIndex((c) => c.dataset.une === r);
    if (union >= 0) d += `C${x(r)} ${y[primero] - 40} ${M} ${y[union] + 48} ${M} ${y[union]}`;
    return `<path data-t="${r}" d="${d}" stroke="${color[r]}"/>`;
  });
  svg.setAttribute('width', String(x('trabajo') + 12));
  svg.setAttribute('height', String(alto));
  svg.innerHTML = trazos.join('') + commits.map((c, i) => {
    const merge = c.classList.contains('merge');
    return `<circle data-t="${rama(c)}" cx="${x(rama(c))}" cy="${y[i]}" r="${c.classList.contains('abierto') ? 9 : 6.5}" fill="${merge ? 'var(--bg)' : color[rama(c)]}" stroke="${color[rama(c)]}"/>`;
  }).join('');
  puntos = [...svg.querySelectorAll('circle')].map((el, i) => ({ y: y[i], el }));
  resaltar();
  avanzar();
}

/** La línea llega hasta el 78 % de la pantalla; lo que queda por debajo aún no se ve. */
function avanzar() {
  const hasta = calma ? alto : innerHeight * 0.78 - log.getBoundingClientRect().top;
  svg.style.clipPath = `inset(-12px -12px ${Math.max(-12, alto - hasta)}px -12px)`;
  puntos.forEach((p, i) => commits[i].classList.toggle('visto', p.y <= hasta));
}

function resaltar() {
  commits.forEach((c) => c.classList.toggle('fuera', !!solo && rama(c) !== solo && c.dataset.une !== solo));
  svg.querySelectorAll<SVGElement>('[data-t]').forEach((e) => { e.style.opacity = solo && e.dataset.t !== solo ? '.22' : ''; });
}

commits.forEach((c) => {
  const boton = c.querySelector('button');
  boton?.addEventListener('click', () => {
    boton.setAttribute('aria-expanded', String(c.classList.toggle('abierto')));
    dibujar();
  });
});
const botones = [...git.querySelectorAll<HTMLElement>('[data-solo]')];
botones.forEach((b) => b.addEventListener('click', () => {
  solo = solo === b.dataset.solo ? '' : b.dataset.solo!;
  botones.forEach((o) => o.setAttribute('aria-pressed', String(o.dataset.solo === solo)));
  resaltar();
}));

// Al abrir un commit la lista crece poco a poco: el dibujo la sigue
new ResizeObserver(dibujar).observe(log);
let espera = false;
addEventListener('scroll', () => {
  if (espera) return;
  espera = true;
  requestAnimationFrame(() => { espera = false; avanzar(); });
}, { passive: true });
