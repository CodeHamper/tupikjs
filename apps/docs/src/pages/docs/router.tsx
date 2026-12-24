import { l } from '@site-data/i18n';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P, Points } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { RouterPerformanceSection } from '../../components/framework-docs/router-performance.js';

const usage = `import { RadixRouter } from '@tupik/core';

const router = new RadixRouter<string>({ cacheSize: 1024 });
router.insert('GET', '/users', 'list');
router.insert('GET', '/users/:id', 'detail');

const state = router.createState();
if (router.matchInto('GET', '/users/42', state)) {
  console.log(state.value); // 'detail'
  console.log(state.param('id')); // '42'
}`;

const wildcard = `router.insert('GET', '/static/*path', 'files');
router.insert('GET', '/static/logo.svg', 'logo');

router.match('GET', '/static/logo.svg')?.value; // 'logo' («static wins|estático vence»)
router.match('GET', '/static/css/site.css')?.params; // { path: 'css/site.css' }
router.match('GET', '/static')?.params; // { path: '' }
router.match('GET', '/static/..%2Fetc')?.params; // { path: '..%2Fetc' } («%2F stays encoded|%2F continua codificado»)`;

const head = `router.insert('GET', '/health', 'ok');

// «When no HEAD route matches the path, HEAD uses the GET tree.|Quando nenhuma rota HEAD casa com o caminho, HEAD usa a árvore de GET.»
router.match('HEAD', '/health')?.value; // 'ok'

// «In the app, HEAD keeps status and headers, without a body.|No app, a resposta de HEAD mantém status e headers, sem corpo.»`;

export default defineFrameworkDocPage({
  slug: 'router',
  lead: l(
    'The Radix Tree router keeps one tree per method and matches paths without allocating on the hot path.',
    'O roteador Radix Tree guarda uma árvore por método e casa caminhos sem alocar no hot path.',
  ),
  children: (
    <>
      <h2>
        <T en="Usage" pt="Uso" />
      </h2>
      <Points
        en={
          <>
            <li>
              <code>insert(method, path, value)</code> registers static routes, parameters and wildcards.
            </li>
            <li>
              <code>matchInto(method, path, state)</code> reuses the state from <code>createState()</code>: zero
              allocations per lookup.
            </li>
            <li>
              <code>match(method, path)</code> is the convenience variant that allocates a{' '}
              <code>{'{ value, params }'}</code>.
            </li>
            <li>
              A CLOCK second-chance cache (<code>cacheSize</code>, default 1024) speeds up repeated paths.
            </li>
          </>
        }
        pt={
          <>
            <li>
              <code>insert(method, path, value)</code> registra rotas estáticas, parâmetros e wildcards.
            </li>
            <li>
              <code>matchInto(method, path, state)</code> reusa o estado criado por <code>createState()</code>: zero
              alocação por lookup.
            </li>
            <li>
              <code>match(method, path)</code> é a variante de conveniência que aloca um{' '}
              <code>{'{ value, params }'}</code>.
            </li>
            <li>
              Um cache CLOCK de segunda chance (<code>cacheSize</code>, padrão 1024) acelera caminhos repetidos.
            </li>
          </>
        }
      />
      <CodeBlock code={usage} label="router.ts" />

      <h2>
        <T en="Parameters" pt="Parâmetros" />
      </h2>
      <P
        en={
          <>
            <code>:name</code> segments capture a whole segment; <code>state.param('id')</code> returns the decoded
            value and <code>state.params()</code> builds the full object. Duplicate or conflicting names at the same
            position throw on <code>insert</code>. So do the reserved names <code>__proto__</code>,{' '}
            <code>constructor</code> and <code>prototype</code>, for parameters and wildcards.
          </>
        }
        pt={
          <>
            Segmentos <code>:nome</code> capturam um segmento inteiro; <code>state.param('id')</code> devolve o valor
            decodificado e <code>state.params()</code> monta o objeto completo. Nomes duplicados ou conflitantes na
            mesma posição fazem o <code>insert</code> lançar um erro. O mesmo vale para os nomes reservados{' '}
            <code>__proto__</code>, <code>constructor</code> e <code>prototype</code>, em parâmetros e wildcards.
          </>
        }
      />

      <h2>Wildcards</h2>
      <P
        en={
          <>
            <code>*name</code> (or just <code>*</code>) captures the rest of the path, and also matches the bare prefix
            with an empty value. Encoded slashes stay as <code>%2F</code> in the value (use{' '}
            <code>state.rawParam()</code> for the raw capture). Priority: static &gt; parameter &gt; wildcard.
          </>
        }
        pt={
          <>
            <code>*nome</code> (ou só <code>*</code>) captura o restante do caminho e também casa com o prefixo
            sozinho, com valor vazio. Barras codificadas ficam como <code>%2F</code> no valor (use{' '}
            <code>state.rawParam()</code> para a captura crua). Prioridade: estático &gt; parâmetro &gt; wildcard.
          </>
        }
      />
      <CodeBlock code={wildcard} label="wildcard.ts" />

      <h2>HEAD fallback</h2>
      <CodeBlock code={head} label="head.ts" />

      <RouterPerformanceSection />
    </>
  ),
});
