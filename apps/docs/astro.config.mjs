import { defineConfig } from 'astro/config';

export default defineConfig({
  build: {
    // O teste do site lê o CSS emitido em dist/_astro; não embutir no HTML.
    inlineStylesheets: 'never',
  },
});
