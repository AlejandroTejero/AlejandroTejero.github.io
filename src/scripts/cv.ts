import { calma } from './util';

/** CV interactivo: la miniatura crece hasta abrirse y cada tecnología marca dónde se ha usado. */
const $ = <T extends HTMLElement>(s: string, en: ParentNode = document) => en.querySelector<T>(s)!;
const $$ = <T extends HTMLElement>(s: string, en: ParentNode = document) => [...en.querySelectorAll<T>(s)];

const grande = document.querySelector<HTMLDialogElement>('#cv-grande')!;
const mini = $('#cv-mini'), rollo = $('.rollo', grande), hoja = $('[data-hoja]', grande), cuenta = $('.cuenta', grande);
const chips = $$('[data-filtro]', grande);
const textos = JSON.parse(grande.dataset.cuenta!) as { puesto: string[]; proyecto: string[]; carrera: string };
const comportamiento: ScrollBehavior = calma ? 'instant' : 'smooth';

/* Filtro */
let elegida = '';
function filtrar(k: string, ir = comportamiento) {
  elegida = k;
  const n: Record<string, number> = {};
  chips.forEach((c) => {
    const si = c.dataset.filtro === k;
    c.setAttribute('aria-pressed', String(si));
    // En el móvil la barra se desplaza: que la elegida quede a la vista
    if (si) c.parentElement!.scrollTo({ left: c.offsetLeft - c.parentElement!.offsetLeft - 40, behavior: ir });
  });
  hoja.classList.toggle('filtrando', !!k);
  $$('.it', hoja).forEach((i) => {
    const si = !!k && i.dataset.k!.split('|').includes(k);
    i.classList.toggle('hit', si);
    if (si) n[i.dataset.s!] = (n[i.dataset.s!] ?? 0) + 1;
  });
  $$('.tec', hoja).forEach((e) => e.classList.toggle('on', !!k && e.dataset.k === k));
  const contar = (v: number | undefined, [uno, varios]: string[]) => (v ? `${v} ${v > 1 ? varios : uno}` : '');
  const partes = [contar(n.puesto, textos.puesto), contar(n.proyecto, textos.proyecto), n.carrera ? textos.carrera : ''].filter(Boolean);
  cuenta.textContent = k ? `${chips.find((c) => c.dataset.filtro === k)!.textContent} → ${partes.join(' · ')}` : '';
  const primera = hoja.querySelector('.it.hit');
  if (primera) rollo.scrollTo({ top: rollo.scrollTop + primera.getBoundingClientRect().top - rollo.getBoundingClientRect().top - 40, behavior: ir });
}
const alternar = (k: string) => filtrar(k === elegida ? '' : k);
chips.forEach((c) => c.addEventListener('click', () => alternar(c.dataset.filtro!)));
$$('button.tec', hoja).forEach((b) => b.addEventListener('click', () => alternar(b.dataset.k!)));

/* Abrir y cerrar */
const raiz = document.documentElement;
let cerrando = false;
const desdeMini = () => {
  const a = mini.getBoundingClientRect(), b = grande.getBoundingClientRect();
  return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width},${a.height / b.height}) rotate(-6deg)`;
};
function abrir(k = '') {
  if (grande.open) return;
  const barra = innerWidth - raiz.clientWidth;
  raiz.style.overflow = 'hidden';
  if (barra) document.body.style.paddingRight = `${barra}px`;
  grande.showModal();
  rollo.scrollTo({ top: 0, behavior: 'instant' });
  filtrar(k, 'instant');
  if (!calma) grande.animate([{ transform: desdeMini(), opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: 'cubic-bezier(.22,1,.36,1)' });
}
async function cerrar() {
  if (cerrando || !grande.open) return;
  cerrando = true;
  ocultar();
  if (!calma) await grande.animate([{ transform: 'none', opacity: 1 }, { transform: desdeMini(), opacity: 0 }], { duration: 340, easing: 'cubic-bezier(.5,0,.2,1)' }).finished;
  grande.close();
  cerrando = false;
}
$$('[data-abrir-cv]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.abrirCv)));
$('.cerrar', grande).addEventListener('click', cerrar);
grande.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
grande.addEventListener('close', () => { raiz.style.overflow = ''; document.body.style.paddingRight = ''; });
grande.addEventListener('click', (e) => {
  if (e.target === grande) cerrar();
  // Al ir a un proyecto, el CV se quita para que se vea el telón
  else if ((e.target as Element).closest('a.ver') && !e.metaKey && !e.ctrlKey && !e.shiftKey) cerrar();
});

/* Vista previa de los proyectos: solo con ratón */
const previa = $('.previa', grande), foto = previa.querySelector('img')!;
const raton = matchMedia('(hover:hover) and (pointer:fine)');
function ocultar() { previa.classList.remove('on'); }
$$('[data-captura]', hoja).forEach((z) => {
  z.addEventListener('pointermove', (e) => {
    if (!raton.matches || cerrando) return;
    if (foto.getAttribute('src') !== z.dataset.captura) foto.src = z.dataset.captura!;
    // Se coloca respecto al diálogo, sin salirse por abajo ni por la derecha
    const c = grande.getBoundingClientRect(), w = 300, h = w / 1.6;
    const x = Math.min(e.clientX + 22, c.right - w - 12) - c.left;
    const y = (e.clientY + h + 30 > c.bottom ? e.clientY - h - 18 : e.clientY + 20) - c.top;
    previa.style.translate = `${x}px ${y}px`;
    previa.classList.add('on');
  });
  z.addEventListener('pointerleave', ocultar);
});
rollo.addEventListener('scroll', ocultar, { passive: true });
