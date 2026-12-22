export interface CodeSnippetProps {
  readonly code: string;
  readonly label: string;
  readonly class?: string;
}

/** Code block in the Tupik UI `code-block` style, with the copy button wired by `/ui/site.js`: it answers an empty `data-copy`, and a bare one would be rendered as `"true"`. */
export function CodeSnippet({ code, label, class: className }: CodeSnippetProps) {
  return (
    <div class={`code-block${className ? ` ${className}` : ''}`}>
      <div class="code-block-header">
        <span>{label}</span>
        <button
          class="btn btn-ghost btn-xs doc-copy"
          type="button"
          data-copy=""
          aria-label={`Copy ${label} code`}
          data-aria-en={`Copy ${label} code`}
          data-aria-pt={`Copiar código ${label}`}
        >
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="8" y="8" width="12" height="12" rx="2" />
            <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
          </svg>
          <span lang="en">Copy</span>
          <span lang="pt-BR">Copiar</span>
        </button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  );
}
