import { calma, local, sesion } from './util';

const raiz = document.documentElement;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const barra = $('#bar'), tema = $('#theme'), idioma = $('#lang'), menu = $('#burger');

/* Tema: el nuevo se abre en círculo desde el botón */
const etiquetar = () => tema.setAttribute('aria-label', (raiz.dataset.theme === 'dark' ? tema.dataset.claro : tema.dataset.oscuro)!);
etiquetar();
tema.addEventListener('click', () => {
  const cambiar = () => {
    raiz.dataset.theme = raiz.dataset.theme === 'dark' ? 'light' : 'dark';
    local.guardar('theme', raiz.dataset.theme);
    etiquetar();
  };
  if (!document.startViewTransition || calma) return cambiar();
  const r = tema.getBoundingClientRect(), centro = `${r.left + r.width / 2}px ${r.top + r.height / 2}px`;
  document.startViewTransition(cambiar).ready.then(() => raiz.animate(
    { clipPath: [`circle(0 at ${centro})`, `circle(150vmax at ${centro})`] },
    { duration: 800, easing: 'cubic-bezier(.7,0,.2,1)', pseudoElement: '::view-transition-new(root)' },
  ));
});

/* Idioma: la otra versión se abre a la misma altura */
idioma.addEventListener('click', () => sesion.guardar('altura', String(scrollY)));
const altura = sesion.leer('altura');
if (altura !== null) {
  sesion.borrar('altura');
  document.querySelectorAll('.obs').forEach((e) => e.classList.add('in'));
  scrollTo({ top: Number(altura), behavior: 'instant' });
}

/* Menú móvil */
const abrir = (abierto: boolean) => {
  barra.classList.toggle('open', abierto);
  menu.setAttribute('aria-expanded', String(abierto));
};
menu.addEventListener('click', () => abrir(!barra.classList.contains('open')));
$('#nav').addEventListener('click', () => abrir(false));

/* Fondo de la barra y sección actual */
const enlaces = [...document.querySelectorAll<HTMLElement>('.nav a[data-n]')];
const enInicio = !barra.classList.contains('inner');
const alDesplazar = () => {
  barra.classList.toggle('solid', scrollY > 30);
  if (!enInicio) return;
  let actual = 'inicio';
  for (const id of ['sobre-mi', 'destacados', 'trayectoria', 'contacto']) {
    const s = document.getElementById(id);
    if (s && s.getBoundingClientRect().top < innerHeight * 0.5) actual = id;
  }
  if (innerHeight + scrollY >= raiz.scrollHeight - 4) actual = 'contacto';
  enlaces.forEach((a) => a.classList.toggle('on', a.dataset.n === (actual === 'destacados' ? 'proyectos' : actual)));
};
/* Accesos directos: aparecen en la barra cuando los botones de la portada ya no se ven */
const botones = document.getElementById('hero-links');
if (botones && 'IntersectionObserver' in window) {
  const iconos = barra.querySelectorAll<HTMLElement>('#soc a');
  new IntersectionObserver(([e]) => {
    const ver = !e.isIntersecting;
    barra.classList.toggle('links', ver);
    iconos.forEach((a) => (ver ? a.removeAttribute('tabindex') : a.setAttribute('tabindex', '-1')));
  }, { rootMargin: '-72px 0px 0px 0px' }).observe(botones);
}

addEventListener('scroll', alDesplazar, { passive: true });
addEventListener('resize', alDesplazar);
alDesplazar();
