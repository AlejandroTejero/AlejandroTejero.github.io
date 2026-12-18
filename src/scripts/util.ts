/** true si el visitante ha pedido reducir animaciones. */
export const calma = matchMedia('(prefers-reduced-motion:reduce)').matches;

/** Desaceleración suave entre 0 y 1. */
export const suave = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 4);

/** sessionStorage y localStorage pueden estar bloqueados: nunca deben romper la página. */
const seguro = (almacen: () => Storage) => ({
  leer(clave: string) { try { return almacen().getItem(clave); } catch { return null; } },
  guardar(clave: string, valor: string) { try { almacen().setItem(clave, valor); } catch {} },
  borrar(clave: string) { try { almacen().removeItem(clave); } catch {} },
});
export const local = seguro(() => localStorage);
export const sesion = seguro(() => sessionStorage);
