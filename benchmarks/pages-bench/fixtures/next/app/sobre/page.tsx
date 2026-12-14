import type { Metadata } from 'next';
import { getPage } from '../../lib/content';

const about = getPage('sobre');

export const metadata: Metadata = { title: about.data.title, description: about.data.excerpt };

export default function AboutPage() {
  return (
    <>
      <h1>{about.data.title}</h1>
      <div dangerouslySetInnerHTML={{ __html: about.html }} />
    </>
  );
}
