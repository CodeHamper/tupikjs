import CopyLink from '../islands/CopyLink.js';
import { Icon } from './Icon.js';

interface ShareLinksProps {
  readonly url: string;
  readonly title: string;
}

/** Share the post on X, LinkedIn or by mail, plus a copy-link island for everything else. */
export function ShareLinks({ url, title }: ShareLinksProps) {
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);
  const links = [
    { label: 'Share on X', href: `https://x.com/intent/post?url=${encodedUrl}&text=${encodedTitle}` },
    { label: 'Share on LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
    { label: 'Send by mail', href: `mailto:?subject=${encodedTitle}&body=${encodedUrl}` },
  ];
  return (
    <section class="cluster cluster-between bl-share" aria-label="Share this post">
      <div class="cluster">
        {links.map((link) => (
          <a key={link.label} class="btn btn-ghost btn-sm" href={link.href} rel="noopener noreferrer" target={link.href.startsWith('mailto:') ? undefined : '_blank'}>
            {link.label}
            <Icon name="external-link" size="sm" />
          </a>
        ))}
      </div>
      <CopyLink />
    </section>
  );
}
