import { calma } from './util';

/** Proyectos de la portada en móvil: al llegar la siguiente tarjeta, las de debajo encogen y se apagan un poco. */
const tarjetas = [...document.querySelectorAll<HTMLElement>('#destacados .col')];
const apila = matchMedia('(max-width:600px) and (min-height:600px),(max-width:900px) and (min-height:860px)');
let pendiente = 0;

function colocar() {
  pendiente = 0;
  const activo = apila.matches && !calma;
  // Cuánto tapa cada tarjeta a la anterior: 0 cuando aún está debajo, 1 cuando ya ha llegado a su sitio
  const llegada = tarjetas.map((t, i) => {
    if (!activo || !i) return 0;
    const falta = t.getBoundingClientRect().top - parseFloat(getComputedStyle(t).top);
    return Math.max(0, Math.min(1, 1 - falta / (t.offsetHeight * 0.9)));
  });
  tarjetas.forEach((t, i) => {
    const encima = llegada.slice(i + 1).reduce((a, b) => a + b, 0);
    t.style.scale = encima ? String(1 - encima * 0.035) : '';
    t.style.setProperty('--tapa', String(Math.min(1, encima)));
  });
}
const pedir = () => { pendiente ||= requestAnimationFrame(colocar); };

addEventListener('scroll', () => { if (apila.matches) pedir(); }, { passive: true });
apila.addEventListener('change', pedir);
pedir();
