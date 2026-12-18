import { calma, sesion } from './util';

/** Al cambiar de página, un telón azul sube, tapa la pantalla y se retira en la siguiente. */
const telon = document.querySelector<HTMLElement>('#curtain')!;
const raiz = document.documentElement;
const limpiar = () => { sesion.borrar('telon'); raiz.classList.remove('cubierta'); };

if (raiz.classList.contains('cubierta')) {
  limpiar();
  if (!calma) telon.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: 520, easing: 'cubic-bezier(.7,0,.2,1)' });
}

document.addEventListener('click', async (e) => {
  const enlace = (e.target as Element).closest('a');
  if (!enlace || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (enlace.target || enlace.origin !== location.origin || enlace.id === 'lang' || enlace.pathname.endsWith('.pdf')) return;
  if (enlace.pathname === location.pathname) {
    // "Inicio" estando ya en la portada: subir sin recargar
    if (!enlace.hash) { e.preventDefault(); history.pushState(null, '', enlace.href); scrollTo({ top: 0 }); }
    return;
  }
  if (calma) return;
  e.preventDefault();
  sesion.guardar('telon', '1');
  // El estado final va en style, no en la animación, para poder quitarlo al volver atrás
  const subida = telon.animate([{ transform: 'translateY(101%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.7,0,.2,1)' });
  telon.style.transform = 'none';
  await subida.finished;
  location.href = enlace.href;
});

// Al volver con el botón "atrás" la página puede venir congelada con el telón echado
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  limpiar();
  telon.style.transform = '';
});
