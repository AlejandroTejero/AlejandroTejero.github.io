import { romper } from './romper';

document.querySelectorAll('[data-subir]').forEach((b) => b.addEventListener('click', () => scrollTo({ top: 0 })));

const pie = document.querySelector<HTMLElement>('#pie');
if (pie) {
  /* La página se levanta y deja ver el pie, pero solo si cabe entero (36 px quedan siempre bajo la página) */
  const ajustar = () => pie.classList.toggle('fija', pie.offsetHeight - 36 <= innerHeight);
  new ResizeObserver(ajustar).observe(pie);
  addEventListener('resize', ajustar);
  // Con el tabulador se puede llegar a un enlace todavía tapado: se baja hasta él
  pie.addEventListener('focusin', (e) => { if ((e.target as Element).matches(':focus-visible')) scrollTo({ top: document.documentElement.scrollHeight }); });

  /* El pie ya tiene el menú: la barra se aparta */
  const barra = document.querySelector('#bar')!, tope = document.querySelector('#contacto')!;
  const mirar = () => barra.classList.toggle('fuera', tope.getBoundingClientRect().top < 70);
  addEventListener('scroll', mirar, { passive: true });
  mirar();

  document.fonts.ready.then(() => romper(pie.querySelector<HTMLElement>('.firma')!));
}
