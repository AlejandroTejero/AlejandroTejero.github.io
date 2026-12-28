import { calma } from './util';
import { romper } from './romper';

/** "Alejandro" se parte cerca del ratón, con suavidad: tiene que leerse siempre. */
const nombre = document.querySelector<HTMLElement>('.name>b');
if (nombre && !calma) {
  const ultima = nombre.querySelector<HTMLElement>('span:last-child i')!;
  // Empieza al terminar la entrada: hasta entonces cada letra sube dentro de su máscara
  const listo = () => { nombre.classList.add('libre'); romper(nombre); };
  Promise.all([document.fonts.ready, ...ultima.getAnimations().map((a) => a.finished)]).then(listo, listo);
}
