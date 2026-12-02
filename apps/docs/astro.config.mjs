import { defineConfig } from 'astro/config';

export default defineConfig({
  // Astro 7 defaults to JSX whitespace rules, which glue text to an inline tag on the next line
  // ("→<code>preHandler</code>"). `true` keeps the lossless compression of Astro 6.
  compressHTML: true,
  build: {
    // O teste do site lê o CSS emitido em dist/_astro; não embutir no HTML.
    inlineStylesheets: 'never',
  },
});
