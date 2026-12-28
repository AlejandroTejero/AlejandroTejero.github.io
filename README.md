# Portfolio de Alejandro Tejero

Web estática hecha con [Astro](https://astro.build). Necesita Node 22.23 o superior.

```bash
npm install
npm run dev      # http://localhost:4321, se actualiza al guardar
npm run check    # revisa tipos
npm run build    # genera dist/
npm run preview  # sirve dist/ en local
```

El inglés está en `/` y el español en `/es/`.

## Dónde se cambia cada cosa

| Quiero cambiar… | Archivo |
|---|---|
| Textos de la interfaz | `src/i18n/es.json` y `en.json` |
| Bio, foto, email, enlaces y CV | `src/data/perfil.json` (los PDF en `public/cv/`) |
| Trayectoria | `src/data/timeline.json` |
| Proyectos | `src/data/proyectos.json` (imágenes en `src/assets/img/`, vídeos en `public/video/`) |
| Repositorios de la carrera | `src/data/repositorios.json` |
| Cursos | `src/data/cursos.json` |
| CV interactivo | `src/data/cv.json` |
| Colores, tipografía y márgenes | `src/styles/variables.css` |
| Aspecto de una sección | El `<style>` de su archivo en `src/components/` |
| Animaciones | `src/scripts/` |

`htmlOriginal/index.html` es el prototipo del que salió esta web. No se publica.
