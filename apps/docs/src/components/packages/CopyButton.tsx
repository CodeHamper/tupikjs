import { useState } from 'preact/hooks';
import { T } from '../shell/T.js';

export interface CopyButtonProps {
  /** Texto copiado para a área de transferência. */
  readonly text: string;
}

/** Copia `text` e confirma no próprio botão. Quem muda o texto deve remontar o botão (`key`) para zerar a confirmação. */
export function CopyButton({ text }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    const done = () => setCopied(true);
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done);
    else done();
  };
  return (
    <button type="button" class="btn btn-primary btn-sm btn-block" onClick={copy}>
      <svg class="icon icon-sm" aria-hidden="true">
        <use href={`/ui/assets/icons.svg#i-${copied ? 'check' : 'copy'}`} />
      </svg>
      {copied ? <T en="Copied" pt="Copiado" /> : <T en="Copy snippet" pt="Copiar trecho" />}
    </button>
  );
}
