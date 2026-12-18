import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://alejandrotejero.github.io',
  trailingSlash: 'always',
  // "where" deja los estilos de cada componente con su especificidad normal
  scopedStyleStrategy: 'where',
  integrations: [sitemap({ i18n: { defaultLocale: 'en', locales: { en: 'en', es: 'es' } } })],
});
