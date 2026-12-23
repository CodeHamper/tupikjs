import { T } from '../shell/T.js';

/** Interactive Radix tree diagram: type a path and watch the segments resolve. */
export function RadixHero() {
  return (
    <div class="radix-hero" data-radix-hero>
      <figure class="hero__art">
        <svg class="router-diagram" viewBox="0 0 660 380" role="presentation" aria-hidden="true" focusable="false">
          <path class="router-diagram__link" data-edge="health" d="M124 182 C152 182 152 58 180 58" />
          <path class="router-diagram__link is-on" data-edge="users" d="M124 190 H180" />
          <path class="router-diagram__link" data-edge="*path" d="M124 198 C152 198 152 322 180 322" />
          <path class="router-diagram__link is-on" data-edge=":id" d="M330 190 H368" />
          <path class="router-diagram__link is-on" data-edge="posts" d="M480 190 H512" />

          <g class="radix-seg is-on" data-seg="/">
            <g class="router-diagram__input" transform="translate(4 130) scale(0.75)">
              <rect class="router-diagram__mascot-bg" width="160" height="160" rx="20" />
              <polygon class="router-diagram__mascot-bolt" points="94,18 42,88 76,88 64,142 118,70 84,70" />
              <polygon class="router-diagram__mascot-inner" points="91,27 52,82 81,82 71,129 109,76 80,76" />
              <ellipse class="router-diagram__mascot-eye" cx="73" cy="76" rx="7" ry="9" />
              <ellipse class="router-diagram__mascot-eye" cx="93" cy="76" rx="7" ry="9" />
              <circle class="router-diagram__mascot-glint" cx="71" cy="73" r="2.5" />
              <circle class="router-diagram__mascot-glint" cx="91" cy="73" r="2.5" />
              <path class="router-diagram__mascot-spark" d="M30 52 L42 52 M118 106 L130 106 M26 112 L36 118" />
            </g>
            <text class="radix-seg__root" x="64" y="278">
              GET /
            </text>
          </g>

          <g class="radix-seg" data-seg="health">
            <rect class="router-diagram__route" x="180" y="36" width="150" height="44" rx="8" />
            <text class="router-diagram__route-text" x="255" y="67">
              /health
            </text>
          </g>

          <g class="radix-seg is-on" data-seg="users">
            <rect class="router-diagram__route" x="180" y="168" width="150" height="44" rx="8" />
            <text class="radix-seg__label" x="255" y="197">
              users
            </text>
          </g>

          <g class="radix-seg" data-seg="*path">
            <rect class="router-diagram__route" x="180" y="300" width="150" height="44" rx="8" />
            <text class="router-diagram__route-text" x="255" y="331">
              *path
            </text>
          </g>

          <g class="radix-seg is-on" data-seg=":id">
            <rect class="router-diagram__route" x="368" y="168" width="112" height="44" rx="8" />
            <text class="radix-seg__label" x="424" y="197">
              :id
            </text>
            <text class="radix-seg__route" x="424" y="244">
              /users/:id
            </text>
          </g>

          <g class="radix-seg is-on" data-seg="posts">
            <rect class="router-diagram__route" x="512" y="168" width="132" height="44" rx="8" />
            <text class="radix-seg__label" x="578" y="197">
              posts
            </text>
            <text class="radix-seg__route" x="578" y="244">
              /users/:id/posts
            </text>
          </g>

          <path class="router-diagram__trace" d="M124 190 H180 M330 190 H368 M480 190 H512" />
        </svg>
        <figcaption class="hero__caption">
          <span class="hero__caption-text">
            <T
              en="The Radix router tree behind every route: /users/:id/posts resolves segment by segment. Edit the path to try it."
              pt="A árvore do roteador Radix por trás de cada rota resolve /users/:id/posts segmento a segmento. Edite o caminho para testar."
            />
          </span>
          <span class="visually-hidden">
            <T
              en="Diagram: the Tupik mascot sends a request into the Radix router tree, which resolves /health as a static route, /users/:id as a parametric route and any other path through the *path wildcard. The default path /users/:id/posts highlights the users, :id and posts segments."
              pt="Diagrama: o mascote do Tupik envia uma requisição para a árvore do roteador Radix, que resolve /health como rota estática, /users/:id como rota paramétrica e qualquer outro caminho pelo curinga *path. O caminho padrão /users/:id/posts destaca os segmentos users, :id e posts."
            />
          </span>
        </figcaption>
      </figure>

      <div class="radix-hero__controls">
        <label class="radix-hero__label" for="radix-hero-path">
          <T en="Try a path" pt="Teste um caminho" />
        </label>
        <input
          class="radix-hero__input"
          id="radix-hero-path"
          data-radix-input
          type="text"
          value="/users/:id/posts"
          autocomplete="off"
          autocapitalize="none"
          spellcheck={false}
          aria-describedby="radix-hero-output"
        />
        <p class="radix-hero__output" id="radix-hero-output" data-radix-output role="status" aria-live="polite">
          <T
            en="Segments: users → :id → posts (3). Destination: /users/:id/posts."
            pt="Segmentos: users → :id → posts (3). Destino: /users/:id/posts."
          />
        </p>
      </div>

      <script dangerouslySetInnerHTML={{ __html: RADIX_SCRIPT }} />
    </div>
  );
}

const RADIX_SCRIPT = `(function(){var root=document.querySelector('[data-radix-hero]');if(!root)return;var input=root.querySelector('[data-radix-input]');var output=root.querySelector('[data-radix-output]');var segs=root.querySelectorAll('[data-seg]');var edges=root.querySelectorAll('[data-edge]');var messages={en:{segments:'Segments',destination:'Destination',fallback:'wildcard fallback'},pt:{segments:'Segmentos',destination:'Destino',fallback:'curinga *path'}};function resolve(raw){var path=String(raw||'').trim().split(/[?#]/)[0];var parts=path.split('/').filter(Boolean);var segments;var fallback=false;if(parts.length===1&&parts[0]==='health'){segments=['health'];}else if(parts[0]==='users'&&parts.length===2){segments=['users',':id'];}else if(parts[0]==='users'&&parts.length===3&&parts[2]==='posts'){segments=['users',':id','posts'];}else if(parts[0]==='users'&&parts.length>3&&parts[2]==='posts'){segments=['users',':id','posts','*path'];fallback=true;}else if(parts[0]==='users'&&parts.length>=3&&parts[2]!=='posts'){segments=['users',':id','*path'];fallback=true;}else if(parts[0]==='users'){segments=['users','*path'];fallback=true;}else{segments=['*path'];fallback=true;}return{segments:segments,destination:'/'+segments.join('/'),fallback:fallback};}function setOn(node,on){node.classList.toggle('is-on',on);}function apply(raw){var result=resolve(raw);var lang=document.documentElement.dataset.lang==='pt-BR'?'pt':'en';var m=messages[lang];output.textContent=m.segments+': '+result.segments.join(' → ')+' ('+result.segments.length+'). '+m.destination+': '+result.destination+(result.fallback?' ('+m.fallback+')':'')+'.';var reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;segs.forEach(function(node){setOn(node,node.dataset.seg==='/');});edges.forEach(function(node){setOn(node,false);});var step=reduced?0:140;result.segments.forEach(function(seg,index){var delay=index*step;setTimeout(function(){var node=root.querySelector('[data-seg="'+seg+'"]');if(node)setOn(node,true);var edge=root.querySelector('[data-edge="'+seg+'"]');if(edge)setOn(edge,true);},delay);});}if(input){input.addEventListener('input',function(){apply(input.value);});}apply(input?input.value:'/users/:id/posts');new MutationObserver(function(){apply(input?input.value:'/users/:id/posts');}).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']});})();`;
