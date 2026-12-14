import { definePage } from '@tupik/pages';
import { sitePages } from '../content.js';

const about = sitePages.get('sobre');
if (about === undefined) throw new Error('content/pages/sobre.md is missing');

export default definePage({
  access: 'public',
  prerender: true,
  title: about.data.title,
  head: { description: about.data.excerpt },
  component: () => (
    <>
      <h1>{about.data.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: about.html }} />
    </>
  ),
});
