import type { ImageMetadata } from 'astro';

const archivos = import.meta.glob<{ default: ImageMetadata }>('../assets/img/**/*.{png,jpg,jpeg,webp}', { eager: true });

/** Devuelve una imagen de src/assets/img a partir de la ruta escrita en los JSON. */
export function imagen(camino: string): ImageMetadata {
  const archivo = archivos[`../assets/img/${camino}`];
  if (!archivo) throw new Error(`No existe la imagen src/assets/img/${camino}`);
  return archivo.default;
}
