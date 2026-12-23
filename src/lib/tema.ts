/** Paleta propia de cada proyecto (campo "tema" de proyectos.json). */
export interface Tema {
  fondo: string; texto: string; suave: string; acento: string;
  panel: string; linea: string; degradado: string;
}

/**
 * Traduce un tema a las variables de color de la web (--bg, --text, --mark…).
 * Así cualquier componente que ya use esas variables se tiñe sin tocarlo.
 */
export const variables = (t: Tema) => [
  `--bg:${t.fondo}`, `--bg2:${t.panel}`, `--text:${t.texto}`, `--muted:${t.suave}`,
  `--line:${t.linea}`, `--soft:color-mix(in srgb,${t.texto} 8%,transparent)`,
  `--mark:${t.acento}`, `--ac:${t.acento}`, `--panel:${t.degradado}`,
].join(';');

/**
 * CSS de la página de un proyecto: el fondo y los textos son los de toda la web, en oscuro y en claro.
 * Del proyecto solo se usa su color de acento (--mark), para detalles: la nota, las gráficas, los pasos…
 * Las terminales (--term*) son oscuras en los dos modos.
 */
export const paletaProyecto = (oscuro: Tema, claro: Tema) => {
  const acento = (color: string) => `--mark:${color};--ac:${color}`;
  const term = [
    '--term:#060c22', '--term-text:#e6ebfb', '--term-muted:#97a3d1', `--term-mark:${oscuro.acento}`,
    '--term-bg:#0a1434', '--term-panel:#0e1a42', '--term-line:rgba(150,170,240,.16)',
  ].join(';');
  return `:root,:root[data-theme=dark]{${acento(oscuro.acento)};${term};color-scheme:dark}`
    + `:root[data-theme=light]{${acento(claro.acento)};${term};color-scheme:light}`;
};
