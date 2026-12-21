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
