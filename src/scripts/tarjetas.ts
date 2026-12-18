import { calma } from './util';

/** Cada tarjeta encoge y se oscurece cuando la siguiente se le pone encima. */
const tarjetas = [...document.querySelectorAll<HTMLElement>('.card')];
const apilar = () => tarjetas.forEach((c, i) => {
  const siguiente = tarjetas[i + 1];
  if (!siguiente) return;
  const hueco = siguiente.getBoundingClientRect().top - c.getBoundingClientRect().top;
  const x = innerWidth > 900 ? Math.min(1, Math.max(0, 1 - hueco / c.offsetHeight)) : 0;
  c.style.transform = x ? `scale(${1 - x * 0.05})` : '';
  c.style.filter = x ? `brightness(${1 - x * 0.25})` : '';
});
if (!calma) {
  addEventListener('scroll', apilar, { passive: true });
  addEventListener('resize', apilar);
  apilar();
}
