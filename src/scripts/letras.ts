import { calma } from './util';

/** La letra de "Alejandro" que está bajo el ratón se levanta un poco. */
const nombre = document.querySelector<HTMLElement>('.name>b');
if (nombre && !calma) {
  const letras = [...nombre.children] as HTMLElement[];
  const levantar = (activa?: HTMLElement) => letras.forEach((l) => l.classList.toggle('lift', l === activa));
  nombre.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    // offsetLeft ignora el transform: así la letra no parpadea al moverse
    const x = e.clientX - nombre.getBoundingClientRect().left + nombre.offsetLeft;
    levantar(letras.filter((l) => x >= l.offsetLeft).pop() ?? letras[0]);
  });
  nombre.addEventListener('pointerleave', () => levantar());
}
