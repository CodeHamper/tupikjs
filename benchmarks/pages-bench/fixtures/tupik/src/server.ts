import './site.css';
import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import assets from 'virtual:tupik-pages/assets';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  assets,
  title: 'Pages Bench',
  lang: 'en',
});

const app = createApp().register(pages);

export default { fetch: (request: Request): Promise<Response> => app.fetch(request) };
