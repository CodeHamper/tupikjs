import { l } from '../i18n';
import { versionOf } from '../packages';
import { list, note, p, section, table, type Cell, type ContentGuide, type GuideSection } from '../guide-blocks';
import { runtimeParity, type ParityResult } from './runtime-parity.generated';

/** Linha de versão atual de um pacote 0.x (`0.8.x`), lida do repositório para o texto não envelhecer. */
const lineOf = (name: string) => `${versionOf(name).split('.').slice(0, 2).join('.')}.x`;
const PAGES_LINE = lineOf('@tupik/pages');
const UI_LINE = lineOf('@tupik/ui');

/**
 * Política pública de suporte e estabilidade. Fonte das regras: docs/RELEASING.md (1.x e mecânica de release),
 * SECURITY.md, as seções "Versioning and stability" dos READMEs de @tupik/pages e @tupik/ui, e os READMEs de
 * @tupik/bun e @tupik/edge (o que foi verificado em cada runtime). Atualize junto quando um deles mudar.
 */

const BUMP_HEAD = [l('Bump', 'Versão'), l('What it may change', 'O que pode mudar'), l('Examples', 'Exemplos')];

const core = section(
  l('Core packages: semver on 1.x', 'Pacotes do core: semver na 1.x'),
  p(
    'The 17 core packages (<code>@tupik/core</code>, <code>@tupik/schema</code>, the runtime adapters, <code>@tupik/client</code>, <code>@tupik/openapi</code>, <code>@tupik/middleware</code>, <code>@tupik/testing</code> and the others, plus <code>create-tupik</code>) are stable since 1.0.0 and share one version number. A caret range such as <code>^1.0.0</code> accepts every 1.x release, so a minor or a patch never breaks a program that compiled and ran before it.',
    'Os 17 pacotes do core (<code>@tupik/core</code>, <code>@tupik/schema</code>, os adaptadores de runtime, <code>@tupik/client</code>, <code>@tupik/openapi</code>, <code>@tupik/middleware</code>, <code>@tupik/testing</code> e os demais, mais o <code>create-tupik</code>) são estáveis desde a 1.0.0 e compartilham um único número de versão. Um range com circunflexo como <code>^1.0.0</code> aceita toda versão 1.x, então um minor ou um patch nunca quebra um programa que compilava e rodava antes dele.',
  ),
  table(l('What each kind of 1.x release may change', 'O que cada tipo de versão 1.x pode mudar'), BUMP_HEAD, [
    [
      l('<strong>patch</strong> <code>1.y.Z</code>', '<strong>patch</strong> <code>1.y.Z</code>'),
      l('Nothing observable in the runtime API or in the public types of a correct program.', 'Nada observável na API de runtime nem nos tipos públicos de um programa correto.'),
      l('Bug and security fixes, speed, docs, packaging metadata.', 'Correções de bug e de segurança, velocidade, docs, metadados de pacote.'),
    ],
    [
      l('<strong>minor</strong> <code>1.Y.0</code>', '<strong>minor</strong> <code>1.Y.0</code>'),
      l('Backwards compatible additions.', 'Adições retrocompatíveis.'),
      l('A new export, middleware or package; a new option with a safe default.', 'Um export, middleware ou pacote novo; uma opção nova com padrão seguro.'),
    ],
    [
      l('<strong>major</strong> <code>X.0.0</code>', '<strong>major</strong> <code>X.0.0</code>'),
      l('Any break, at runtime or in the types.', 'Qualquer quebra, em runtime ou nos tipos.'),
      l('A type change that turns compiling code into a compile error.', 'Uma mudança de tipo que faz código que compilava deixar de compilar.'),
    ],
  ]),
  list(
    l(
      '<strong>Type-level breaks are breaks.</strong> A change that stops a correct program from compiling is a major, even when the runtime behaviour is the same.',
      '<strong>Quebra de tipo é quebra.</strong> Uma mudança que impede um programa correto de compilar é major, mesmo quando o comportamento em runtime é o mesmo.',
    ),
    l(
      '<strong>The architecture rules are part of the contract.</strong> <code>@tupik/core</code> keeps zero dependencies and no <code>node:*</code> import, there are no decorators or <code>reflect-metadata</code>, and every package is ESM only.',
      '<strong>As regras de arquitetura fazem parte do contrato.</strong> O <code>@tupik/core</code> continua sem dependências e sem import <code>node:*</code>, não há decorators nem <code>reflect-metadata</code>, e todo pacote é só ESM.',
    ),
    l(
      '<strong>Route contracts are checked in CI.</strong> A breaking diff in the routes of the repository fixtures fails the build unless the release is a major.',
      '<strong>Os contratos de rota são conferidos no CI.</strong> Uma diferença que quebra as rotas das fixtures do repositório falha o build, a menos que a versão seja major.',
    ),
    l(
      '<strong>Security fixes land in the latest 1.x minor.</strong> Upgrade within the major to get them; versions before 1.0 are not patched. See <a href="https://github.com/CodeHamper/tupikjs/blob/main/SECURITY.md">SECURITY.md</a>.',
      '<strong>Correções de segurança saem no minor 1.x mais recente.</strong> Atualize dentro da major para recebê-las; versões anteriores à 1.0 não recebem correção. Veja o <a href="https://github.com/CodeHamper/tupikjs/blob/main/SECURITY.md">SECURITY.md</a>.',
    ),
  ),
);

const WINDOW_HEAD = [
  l('Line', 'Linha'),
  l('First release', 'Primeira versão'),
  l('Gets fixes until', 'Recebe correções até'),
  l('Where the fixes land', 'Onde saem as correções'),
];

/** Datas de publicação no npm. A mesma tabela está em docs/RELEASING.md ("Support windows"): mude as duas juntas. */
const windows = section(
  l('Support window of each version line', 'Janela de suporte de cada linha de versão'),
  p(
    'Dates are the day, in UTC, the first version of the line was published on npm. A window with no date is still open.',
    'As datas são o dia, em UTC, em que a primeira versão da linha foi publicada no npm. Uma janela sem data continua aberta.',
  ),
  table(l('Support window of each version line', 'Janela de suporte de cada linha de versão'), WINDOW_HEAD, [
    [
      l('Core before 1.0', 'Core antes da 1.0'),
      l('Not published on npm', 'Não publicado no npm'),
      l('2026-12-02 (ended with 1.0.0)', '2026-12-02 (terminou com a 1.0.0)'),
      l('Nowhere: move to 1.x.', 'Em lugar nenhum: passe para a 1.x.'),
    ],
    [
      l('<strong>Core 1.x</strong> (current)', '<strong>Core 1.x</strong> (atual)'),
      '2026-12-02',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 1.x minor. The window of a minor ends when the next one is released.', 'O minor 1.x mais recente. A janela de um minor termina quando o seguinte é lançado.'),
    ],
    [
      l('Core 2.x', 'Core 2.x'),
      l('No date set', 'Sem data definida'),
      '-',
      l('Does not exist yet.', 'Ainda não existe.'),
    ],
    [
      '<code>@tupik/pages</code> 0.x',
      '2026-12-06',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      'Tupik UI 0.x',
      '2026-12-06',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      '<code>@tupik/ui-native</code> 0.x',
      '2026-12-22',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      '<code>@tupik/postgres</code> 0.x',
      '2026-12-23',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      '<code>@tupik/redis</code> 0.x',
      '2026-12-24',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      '<code>@tupik/mobile</code> 0.x',
      '2026-12-26',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      '<code>@tupik/mobile-updates</code> 0.x',
      '2026-12-26',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
    [
      '<code>@tupik/ui-react</code> 0.x',
      '2026-12-27',
      l('No end date set', 'Sem data de fim definida'),
      l('The latest 0.x minor.', 'O minor 0.x mais recente.'),
    ],
  ]),
  note(
    'There is no LTS line: no older minor gets fixes on its own. How long 1.x gets fixes after a 2.0.0 is not decided; this table gets the date when it is.',
    'Não há linha LTS: nenhum minor antigo recebe correções à parte. Por quanto tempo a 1.x recebe correções depois de uma 2.0.0 ainda não foi decidido; esta tabela recebe a data quando for.',
  ),
);

const zeroX = section(
  l('Packages still on 0.x', 'Pacotes ainda na 0.x'),
  p(
    `Two groups are still on 0.x and move on their own version lines: <code>@tupik/pages</code> (${PAGES_LINE} today) and the five Tupik UI packages, <code>@tupik/ui</code>, <code>@tupik/ui-motion</code>, <code>@tupik/ui-charts</code>, <code>@tupik/ui-icons</code> and <code>@tupik/ui-blocks</code> (${UI_LINE} today, in lockstep). <code>@tupik/ui-native</code>, <code>@tupik/ui-react</code>, <code>@tupik/postgres</code>, <code>@tupik/redis</code>, <code>@tupik/mobile</code> and <code>@tupik/mobile-updates</code> are also on 0.x, each on a line of its own. A release of one line does not bump the others.`,
    `Dois grupos ainda estão na 0.x e seguem linhas de versão próprias: o <code>@tupik/pages</code> (${PAGES_LINE} hoje) e os cinco pacotes do Tupik UI, <code>@tupik/ui</code>, <code>@tupik/ui-motion</code>, <code>@tupik/ui-charts</code>, <code>@tupik/ui-icons</code> e <code>@tupik/ui-blocks</code> (${UI_LINE} hoje, na mesma versão). O <code>@tupik/ui-native</code>, o <code>@tupik/ui-react</code>, o <code>@tupik/postgres</code>, o <code>@tupik/redis</code>, o <code>@tupik/mobile</code> e o <code>@tupik/mobile-updates</code> também estão na 0.x, cada um na sua própria linha. Uma versão de uma linha não muda a das outras.`,
  ),
  list(
    l(
      '<strong>A minor (0.7 to 0.8) may break.</strong> It may change behaviour and types, and remove what an earlier minor announced as deprecated.',
      '<strong>Um minor (0.7 para 0.8) pode quebrar.</strong> Pode mudar comportamento e tipos, e remover o que um minor anterior anunciou como obsoleto.',
    ),
    l(
      '<strong>A patch (0.7.0 to 0.7.1) never breaks</strong> a documented API, class, token or script.',
      '<strong>Um patch (0.7.0 para 0.7.1) nunca quebra</strong> uma API, classe, token ou script documentado.',
    ),
    l(
      '<strong>Removals are announced one minor ahead.</strong> The release before the removal notes the deprecation in the CHANGELOG, and the next minor removes it.',
      '<strong>Remoções são anunciadas um minor antes.</strong> A versão anterior à remoção registra a obsolescência no CHANGELOG, e o minor seguinte remove.',
    ),
    l(
      '<strong>1.0 comes with stable entry points.</strong> For Pages, when <code>createPages</code>, <code>definePage</code> and <code>defineCollection</code> are stable; for UI, when its public components and tokens are. From then on they follow the 1.x rules above.',
      '<strong>A 1.0 vem com os pontos de entrada estáveis.</strong> No Pages, quando <code>createPages</code>, <code>definePage</code> e <code>defineCollection</code> estiverem estáveis; no UI, quando os componentes e tokens públicos estiverem. A partir daí valem as regras da 1.x acima.',
    ),
  ),
  p(
    'How a break is announced: every change to a package carries a changeset, and the release writes it to the <code>CHANGELOG.md</code> next to the package (for example <a href="https://github.com/CodeHamper/tupikjs/blob/main/packages/pages/CHANGELOG.md">packages/pages/CHANGELOG.md</a>). Read the entries of a new minor before you upgrade. On 0.x a caret range only follows patches (<code>^0.7.0</code> accepts 0.7.x, not 0.8.0), so moving to the next minor is always a change you make on purpose.',
    'Como uma quebra é anunciada: toda mudança num pacote leva um changeset, e o release o grava no <code>CHANGELOG.md</code> ao lado do pacote (por exemplo <a href="https://github.com/CodeHamper/tupikjs/blob/main/packages/pages/CHANGELOG.md">packages/pages/CHANGELOG.md</a>). Leia as entradas de um minor novo antes de atualizar. Na 0.x um range com circunflexo só segue patches (<code>^0.7.0</code> aceita 0.7.x, não 0.8.0), então passar para o minor seguinte é sempre uma mudança feita de propósito.',
  ),
  note(
    'There is no separate experimental flag. What can still change is what ships in a 0.x package. Code that is not in a published package (unreleased <code>main</code>, the benchmarks, the files a template copies into your project) carries no compatibility promise; once copied, template files are your code.',
    'Não existe uma marcação separada de experimental. O que ainda pode mudar é o que sai num pacote 0.x. Código que não está num pacote publicado (o <code>main</code> ainda não lançado, os benchmarks, os arquivos que um template copia para o seu projeto) não tem promessa de compatibilidade; depois de copiados, os arquivos do template são código seu.',
  ),
);

const RUNTIME_HEAD = [l('Runtime', 'Runtime'), l('Package', 'Pacote'), l('How it is verified today', 'Como é verificado hoje')];

const runtimes = section(
  l('Runtimes', 'Runtimes'),
  p(
    'The same app runs on every runtime below. The levels differ in how each one is checked, and this table says only what is checked today.',
    'O mesmo app roda em todos os runtimes abaixo. Os níveis diferem em como cada um é conferido, e esta tabela diz só o que é conferido hoje.',
  ),
  table(l('Runtimes and how each one is verified', 'Runtimes e como cada um é verificado'), RUNTIME_HEAD, [
    [
      l('Node.js 22.12+ and 24', 'Node.js 22.12+ e 24'),
      '<code>@tupik/node</code>',
      l('Supported. The whole test suite, with coverage thresholds, and the example apps run in CI on Node 22 and 24 for every push, and the <code>api-node</code> template answers the smoke cases below. 22.12 is the floor of <code>engines</code>.', 'Suportado. A suíte de testes inteira, com limites de cobertura, roda no CI em Node 22 e 24 a cada push, assim como os apps de exemplo. O template <code>api-node</code> responde aos casos de smoke abaixo. 22.12 é o piso do <code>engines</code>.'),
    ],
    [
      'Bun',
      '<code>@tupik/bun</code>',
      l('Supported. On every push, CI starts the <code>api-bun</code> template with <code>bun run</code> and sends it the smoke cases below. That job is not a required check yet.', 'Suportado. A cada push, o CI sobe o template <code>api-bun</code> com <code>bun run</code> e envia os casos de smoke abaixo. Esse job ainda não é obrigatório.'),
    ],
    [
      'Cloudflare Workers',
      '<code>@tupik/edge</code>',
      l('Supported. Runs in production. On every push, CI starts the <code>api-workers</code> template on workerd, the Workers runtime, with <code>wrangler dev --local</code> and sends it the smoke cases below; that job is not a required check yet. The deployed platform itself is checked by hand.', 'Suportado. Roda em produção. A cada push, o CI sobe o template <code>api-workers</code> no workerd, o runtime do Workers, com <code>wrangler dev --local</code> e envia os casos de smoke abaixo; esse job ainda não é obrigatório. A plataforma publicada em si é conferida à mão.'),
    ],
    [
      'Deno',
      '<code>@tupik/edge</code>',
      l('Compatible. Verified on Deno 2.9.6 by a smoke script run by hand (<code>pnpm --filter @tupik/edge smoke:deno</code>), not in CI.', 'Compatível. Verificado no Deno 2.9.6 por um script de smoke rodado à mão (<code>pnpm --filter @tupik/edge smoke:deno</code>), fora do CI.'),
    ],
    [
      'Fastly Compute',
      '<code>@tupik/edge</code>',
      l('Compatible. Verified locally on Viceroy 0.23.0 by a smoke script run by hand (<code>pnpm --filter @tupik/edge smoke:fastly</code>), not in CI.', 'Compatível. Verificado localmente no Viceroy 0.23.0 por um script de smoke rodado à mão (<code>pnpm --filter @tupik/edge smoke:fastly</code>), fora do CI.'),
    ],
    [
      l('Other fetch-based runtimes', 'Outros runtimes baseados em fetch'),
      '<code>@tupik/edge</code>',
      l('Not verified, so not supported. They may work; no release checks them.', 'Não verificados, portanto não suportados. Podem funcionar; nenhuma release os verifica.'),
    ],
  ]),
  p(
    '<code>@tupik/pages</code> builds for three targets: <code>node</code> (the default, a Node.js server), <code>workers</code> (one bundle for Cloudflare Workers) and <code>static</code> (every page prerendered, no server; <code>dist/client</code> is the whole site and runs on any static host). The package tests run in CI on Node; the site templates are installed and built in CI with the default target.',
    'O <code>@tupik/pages</code> gera build para três alvos: <code>node</code> (o padrão, um servidor Node.js), <code>workers</code> (um bundle para o Cloudflare Workers) e <code>static</code> (toda página pré-renderizada, sem servidor; <code>dist/client</code> é o site inteiro e roda em qualquer host estático). Os testes do pacote rodam no CI em Node; os templates de site são instalados e construídos no CI com o alvo padrão.',
  ),
);

const PARITY_TEXT: Record<ParityResult, { en: string; pt: string }> = {
  ok: { en: 'ok', pt: 'ok' },
  failed: { en: 'failed', pt: 'falhou' },
  untested: { en: 'not tested', pt: 'não testado' },
};

/** One result cell; the text of both languages sits inside one marker so each cell is counted once. */
function parityCell(result: ParityResult): Cell {
  const text = PARITY_TEXT[result];
  return `<span data-parity="${result}"><span lang="en">${text.en}</span><span lang="pt-BR">${text.pt}</span></span>`;
}

/** Tabela gerada de scripts/templates/smoke-results.json por scripts/templates/smoke-table.mjs; nada aqui é digitado à mão. */
const parity = section(
  l('Runtime parity', 'Paridade entre runtimes'),
  p(
    `The same smoke cases, sent to the API templates running on each runtime, as last recorded on ${runtimeParity.recordedOn}. The table is generated from the committed results (<code>scripts/templates/smoke-results.json</code>); a runtime with no smoke run shows <em>not tested</em>.`,
    `Os mesmos casos de smoke, enviados aos templates de API rodando em cada runtime, como registrados por último em ${runtimeParity.recordedOn}. A tabela é gerada dos resultados versionados (<code>scripts/templates/smoke-results.json</code>); um runtime sem execução de smoke aparece como <em>não testado</em>.`,
  ),
  table(
    l('Smoke cases per runtime', 'Casos de smoke por runtime'),
    [l('Runtime', 'Runtime'), ...runtimeParity.cases.map((item) => l(item.label.en, item.label.pt))],
    runtimeParity.runtimes.map((runtime): readonly Cell[] => [
      runtime.template === null
        ? runtime.name
        : `${runtime.name}<br><small>${runtime.version ?? ''} · <code>${runtime.template}</code></small>`,
      ...runtime.results.map(parityCell),
    ]),
  ),
);

const releases = section(
  l('Releases and where to report', 'Versões e onde reportar'),
  list(
    l(
      '<strong>Releases go through Changesets.</strong> Every pull request that changes a package adds a changeset, and CI refuses one without it. Merged changesets pile up in a "Version Packages" pull request that bumps the versions and writes the changelogs; merging it is the release, published from CI with npm provenance. Nothing is published from a workstation.',
      '<strong>As versões passam pelo Changesets.</strong> Todo pull request que muda um pacote adiciona um changeset, e o CI recusa um pull request sem ele. Os changesets aceitos se acumulam num pull request "Version Packages" que atualiza as versões e escreve os changelogs; o merge dele é o release, publicado pelo CI com proveniência no npm. Nada é publicado de uma máquina local.',
    ),
    l(
      '<strong>Bugs and feature requests:</strong> <a href="https://github.com/CodeHamper/tupikjs/issues">GitHub issues</a>, with the package, its version and the smallest app that shows the problem.',
      '<strong>Bugs e pedidos de recurso:</strong> <a href="https://github.com/CodeHamper/tupikjs/issues">issues no GitHub</a>, com o pacote, a versão e o menor app que mostra o problema.',
    ),
    l(
      '<strong>Vulnerabilities:</strong> privately, through <a href="https://github.com/CodeHamper/tupikjs/security/advisories/new">GitHub Security Advisories</a>, never in a public issue.',
      '<strong>Vulnerabilidades:</strong> em privado, pelo <a href="https://github.com/CodeHamper/tupikjs/security/advisories/new">GitHub Security Advisories</a>, nunca numa issue pública.',
    ),
  ),
);

/** Seções da página de suporte, na ordem da página. */
const sections: readonly GuideSection[] = [core, windows, zeroX, runtimes, parity, releases];

export const supportGuide: ContentGuide = {
  slug: 'support',
  lead: l(
    'What each Tupik version promises: semver for the 1.x core, the rules for the packages still on 0.x, which runtimes are checked and how, and where to report a problem.',
    'O que cada versão do Tupik promete: semver para o core 1.x, as regras dos pacotes ainda na 0.x, quais runtimes são conferidos e como, e onde reportar um problema.',
  ),
  sections,
};
