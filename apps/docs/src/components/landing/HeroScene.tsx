import { SCENE_CAPTION, SCENE_CARD, SCENE_LINES, type SceneLine } from '@site-data/hero-scene';
import { T } from '../shell/T.js';

/** Linha da cena: a rota ou uma requisição com o status que a regra devolveu. */
function SceneRow({ line }: { readonly line: SceneLine }) {
  return (
    <li class={`hero-scene__line hero-scene__line--${line.id}`} style={{ '--at': `${line.at}s` }}>
      <code class="hero-scene__code">{line.code}</code>
      {line.who && (
        <span class="hero-scene__who">
          <T en={line.who.en} pt={line.who.pt} />
        </span>
      )}
      {line.status && (
        <span class={`hero-scene__status hero-scene__status--${line.status.tone}`}>
          <strong>{line.status.code}</strong>
          <T en={line.status.label.en} pt={line.status.label.pt} />
        </span>
      )}
    </li>
  );
}

/**
 * Cena animada do herói da home: escreve a rota, mostra a requisição sem dono (404) e a do dono, e monta o cartão.
 * Só CSS (styles/hero-scene.css). Com reduced-motion a regra desliga e o quadro final fica parado.
 */
export function HeroScene() {
  return (
    <figure class="card hero-scene" data-hero-scene>
      <figcaption class="visually-hidden">
        <T en={SCENE_CAPTION.en} pt={SCENE_CAPTION.pt} />
      </figcaption>
      <div class="hero-scene__bar" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <ol class="hero-scene__lines" aria-hidden="true">
        {SCENE_LINES.map((line) => (
          <SceneRow line={line} key={`${line.id}-${line.at}`} />
        ))}
      </ol>
      <div class="hero-scene__card card" style={{ '--at': `${SCENE_CARD.at}s` }}>
        <div class="card-body">
          <p class="hero-scene__meta">
            <T en={SCENE_CARD.meta.en} pt={SCENE_CARD.meta.pt} />
          </p>
          <h3 class="hero-scene__title">
            <T en={SCENE_CARD.title.en} pt={SCENE_CARD.title.pt} />
          </h3>
          <p class="hero-scene__body">
            <T en={SCENE_CARD.body.en} pt={SCENE_CARD.body.pt} />
          </p>
        </div>
      </div>
    </figure>
  );
}
