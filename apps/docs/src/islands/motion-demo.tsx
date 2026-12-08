import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import { T } from '../components/shell/T.js';

const SPRITE = '/ui/assets/icons.svg';

/** Cada ícone leva o efeito de `@tupik/ui-motion` que o anima quando o botão pai recebe o ponteiro ou o foco. */
const ACTIONS = [
  { icon: 'bell', effect: 'motion-icon-ring', en: 'Notify', pt: 'Avisar' },
  { icon: 'refresh', effect: 'motion-icon-spin', en: 'Sync', pt: 'Sincronizar' },
  { icon: 'download', effect: 'motion-icon-bounce', en: 'Export', pt: 'Exportar' },
  { icon: 'arrow-right', effect: 'motion-icon-nudge', en: 'Continue', pt: 'Continuar' },
] as const;

/** Cartões do grupo `.motion-focus`: passar o ponteiro num apaga os outros e levanta o escolhido. */
const CARDS = [
  { en: 'Fast', pt: 'Rápido', enText: 'Sections that ship with the markup.', ptText: 'Seções que chegam prontas na marcação.' },
  { en: 'Typed', pt: 'Tipado', enText: 'Attributes and classes, no animation code.', ptText: 'Atributos e classes, sem código de animação.' },
  { en: 'Quiet', pt: 'Discreto', enText: 'Reduced motion turns every effect off.', ptText: 'O movimento reduzido desliga todo efeito.' },
] as const;

const TYPED = {
  en: 'Typed by CSS, one character at a time.',
  pt: 'Digitado em CSS, um caractere por vez.',
};

/** Demonstração do @tupik/ui-motion: só CSS (`motion.css` já vem na página), disparado pelo ponteiro, pelo foco e pelo botão de repetir. */
function MotionDemo() {
  const [run, setRun] = useState(0);
  return (
    <div class="pkg-demo motion-demo">
      <div class="motion-demo__row">
        <h3 class="motion-demo__label text-sm text-muted">
          <T en="Icons react to hover and focus" pt="Ícones reagem ao ponteiro e ao foco" />
        </h3>
        <div class="motion-demo__actions">
          {ACTIONS.map((action) => (
            <button type="button" class="btn motion-demo__action" key={action.icon}>
              <svg class={`icon ${action.effect}`} aria-hidden="true">
                <use href={`${SPRITE}#i-${action.icon}`} />
              </svg>
              <T en={action.en} pt={action.pt} />
            </button>
          ))}
        </div>
      </div>

      <div class="motion-focus motion-demo__cards">
        {CARDS.map((card) => (
          <article class="card motion-lift" key={card.en}>
            <div class="card-body motion-demo__card">
              <h3 class="motion-demo__card-title">
                <T en={card.en} pt={card.pt} />
              </h3>
              <p class="text-sm text-muted">
                <T en={card.enText} pt={card.ptText} />
              </p>
            </div>
          </article>
        ))}
      </div>

      <div class="motion-demo__row">
        <div class="motion-demo__replay-head">
          <h3 class="motion-demo__label text-sm text-muted">
            <T en="Typing, replayed on demand" pt="Digitação, repetida sob demanda" />
          </h3>
          <button type="button" class="btn btn-sm" onClick={() => setRun((count) => count + 1)}>
            <svg class="icon icon-sm" aria-hidden="true">
              <use href={`${SPRITE}#i-refresh`} />
            </svg>
            <T en="Replay" pt="Repetir" />
          </button>
        </div>
        {/* Uma linha por idioma, como o <T>: cada uma digita no próprio tamanho. A chave muda a cada repetição e reinicia a animação. */}
        <p lang="en" key={`en-${run}`} class="motion-typewriter motion-demo__type" style={`--motion-chars: ${TYPED.en.length}`}>
          {TYPED.en}
        </p>
        <p lang="pt-BR" key={`pt-${run}`} class="motion-typewriter motion-demo__type" style={`--motion-chars: ${TYPED.pt.length}`}>
          {TYPED.pt}
        </p>
      </div>
    </div>
  );
}

export default island('motion-demo', MotionDemo, { hydrate: 'visible' });
