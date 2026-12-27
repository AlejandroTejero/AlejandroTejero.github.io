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
    '--term:#090a0c', '--term-text:#eef0f4', '--term-muted:#9a9fab', `--term-mark:${oscuro.acento}`,
    '--term-bg:#0e1013', '--term-panel:#171a1f', '--term-line:rgba(255,255,255,.12)',
  ].join(';');
  return `:root,:root[data-theme=dark]{${acento(oscuro.acento)};${term};color-scheme:dark}`
    + `:root[data-theme=light]{${acento(claro.acento)};${term};color-scheme:light}`;
};
