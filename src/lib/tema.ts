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
 * CSS de la página de un proyecto: su paleta oscura y su versión clara, según el botón de tema.
 * Las terminales (--term*) se quedan oscuras en los dos modos, con los colores de la paleta oscura.
 */
export const paletaProyecto = (oscuro: Tema, claro: Tema) => {
  const term = [
    `--term:color-mix(in srgb,${oscuro.fondo} 70%,#000)`, `--term-text:${oscuro.texto}`,
    `--term-muted:${oscuro.suave}`, `--term-mark:${oscuro.acento}`,
    `--term-bg:${oscuro.fondo}`, `--term-panel:${oscuro.panel}`, `--term-line:${oscuro.linea}`,
  ].join(';');
  return `:root,:root[data-theme=dark]{${variables(oscuro)};${term};color-scheme:dark}`
    + `:root[data-theme=light]{${variables(claro)};${term};color-scheme:light}`;
};
