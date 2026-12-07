import { T } from './T.js';
import { hasBilingual, highlight, pickLang } from '@site-lib/highlight';

export interface CodeBlockProps {
  readonly code: string;
  readonly label?: string;
}

interface Version {
  readonly lang: string | undefined;
  readonly html: string;
}

function versions(code: string): readonly Version[] {
  if (!hasBilingual(code)) return [{ lang: undefined, html: highlight(code) }];
  return [
    { lang: 'en', html: highlight(pickLang(code, 'en')) },
    { lang: 'pt-BR', html: highlight(pickLang(code, 'pt')) },
  ];
}

/** Code block with syntax highlight and a copy button handled by the global page script. */
export function CodeBlock({ code, label = 'app.ts' }: CodeBlockProps) {
  return (
    <figure class="code-block">
      <figcaption class="code-block__label">
        <span>{label}</span>
        <button
          class="code-block__copy"
          type="button"
          data-code-copy
          aria-label="Copy code"
          data-aria-en="Copy code"
          data-aria-pt="Copiar código"
          data-pagefind-ignore
          hidden
        >
          <span class="code-block__copy-idle">
            <T en="copy" pt="copiar" />
          </span>
          <span class="code-block__copy-done">
            <T en="copied" pt="copiado" />
          </span>
          <span class="code-block__copy-fail">
            <T en="error" pt="erro" />
          </span>
        </button>
      </figcaption>
      {versions(code).map((version) => (
        <pre lang={version.lang} tabIndex={0} key={version.lang ?? 'single'}>
          <code dangerouslySetInnerHTML={{ __html: version.html }} />
        </pre>
      ))}
      <p class="visually-hidden" role="status" aria-live="polite" data-code-copy-status data-pagefind-ignore />
    </figure>
  );
}
