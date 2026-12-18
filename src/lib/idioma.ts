import es from '../i18n/es.json';
import en from '../i18n/en.json';

export type Idioma = 'es' | 'en';

const textos = { es, en };
export const t = (idioma: Idioma) => textos[idioma];

/** El inglés vive en la raíz y el español bajo /es. Recibe la ruta sin idioma: "/proyectos/". */
export const ruta = (idioma: Idioma, camino = '/') => (idioma === 'es' ? '/es' + camino : camino);

/** Para getStaticPaths de las páginas [...idioma]. */
export const idiomas = [
  { params: { idioma: undefined }, props: { idioma: 'en' as Idioma } },
  { params: { idioma: 'es' }, props: { idioma: 'es' as Idioma } },
];
