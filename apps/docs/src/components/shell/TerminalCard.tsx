import type { Localized } from '@site-data/i18n';
import { T } from './T.js';

export interface TerminalCardProps {
  readonly command: string;
  readonly note?: Localized;
}

const COPY_SCRIPT = `(function(){var M={en:{done:'Command copied.',fail:'Could not copy; select the command manually.'},pt:{done:'Comando copiado.',fail:'Não foi possível copiar; selecione o comando manualmente.'}};if(document.documentElement.hasAttribute('data-terminal-copy-ready'))return;document.documentElement.setAttribute('data-terminal-copy-ready','');document.querySelectorAll('[data-copy-button]').forEach(function(button){var card=button.closest('.terminal');var source=card&&card.querySelector('[data-copy-source]');var status=card&&card.querySelector('[data-copy-status]');button.addEventListener('click',async function(){var pt=document.documentElement.dataset.lang==='pt-BR';var text=(source&&source.textContent)||'';var copy=pt?M.pt:M.en;try{await navigator.clipboard.writeText(text);button.dataset.state='done';if(status)status.textContent=copy.done;}catch(e){button.dataset.state='fail';if(status)status.textContent=copy.fail;}window.setTimeout(function(){delete button.dataset.state;if(status)status.textContent='';},2000);});});})();`;

/** Install command card, matching the design's terminal block. */
export function TerminalCard({ command, note }: TerminalCardProps) {
  return (
    <figure class="terminal">
      <figcaption class="terminal__label">
        <T en="Install" pt="Instalar" />
      </figcaption>
      <div class="terminal__body">
        <pre class="terminal__line">
          <code data-copy-source>{command}</code>
        </pre>
        <button
          class="terminal__copy"
          type="button"
          data-copy-button
          aria-label={`Copy command: ${command}`}
          data-aria-en={`Copy command: ${command}`}
          data-aria-pt={`Copiar comando: ${command}`}
        >
          <span class="terminal__copy-idle">
            <T en="copy" pt="copiar" />
          </span>
          <span class="terminal__copy-done">
            <T en="copied" pt="copiado" />
          </span>
          <span class="terminal__copy-fail">
            <T en="error" pt="erro" />
          </span>
        </button>
      </div>
      {note && (
        <p class="terminal__note">
          <T en={note.en} pt={note.pt} />
        </p>
      )}
      <p class="visually-hidden" role="status" aria-live="polite" data-copy-status />
      <script dangerouslySetInnerHTML={{ __html: COPY_SCRIPT }} />
    </figure>
  );
}
