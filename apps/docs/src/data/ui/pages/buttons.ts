import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/**
 * Página de referência do formato (vale para todo data/ui/pages/*.ts):
 * - texto sempre com l(en, pt); o inglês é o idioma padrão do site;
 * - exemplo com texto visível usa html: l(`...en...`, `...pt...`); exemplo sem texto pode ser string;
 * - só classes que existem no dist/classes.txt dos pacotes; sem cor fixa e sem travessão em texto.
 */
const page: UiDocPage = {
  slug: 'buttons',
  group: 'components',
  order: 1,
  title: l('Buttons', 'Botões'),
  description: l(
    'Actions with a clear hierarchy: one primary per area, everything else secondary or ghost.',
    'Ações com hierarquia clara: uma primária por área, as demais secundárias ou fantasmas.',
  ),
  sections: [
    {
      id: 'variants',
      title: l('Variants', 'Variantes'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Every button starts with \`btn\`. The variant sets the weight of the action, not its color.

            | Class | When to use |
            | --- | --- |
            | \`btn-primary\` | The main action of the area. **One per section, card or modal.** |
            | \`btn\` (default) | Secondary actions next to the primary one: Cancel, Export. |
            | \`btn-secondary\` | Borderless secondary, for toolbars. |
            | \`btn-soft\` | A light accent in the brand color that does not compete with the primary. |
            | \`btn-ghost\` | Tertiary actions and icon buttons in bars. |
            | \`btn-danger\` | Destructive action, ideally inside a confirmation modal. |
            | \`btn-inverse\` | Maximum contrast on light backgrounds (final call to action, banners). |
            | \`btn-link\` | An action that looks like a link, inside text or a card footer. |
            `,
            `
            Todo botão começa com \`btn\`. A variante define o peso da ação, não a cor do botão.

            | Classe | Quando usar |
            | --- | --- |
            | \`btn-primary\` | A ação principal da área. **Uma por seção, cartão ou modal.** |
            | \`btn\` (padrão) | Ações secundárias ao lado da primária: Cancelar, Exportar. |
            | \`btn-secondary\` | Secundária sem borda, para barras de ferramentas. |
            | \`btn-soft\` | Destaque leve na cor da marca, sem competir com a primária. |
            | \`btn-ghost\` | Ações terciárias e botões de ícone em barras. |
            | \`btn-danger\` | Ação destrutiva, de preferência dentro de um modal de confirmação. |
            | \`btn-inverse\` | Contraste máximo sobre fundo claro (chamada final, banners). |
            | \`btn-link\` | Ação com aparência de link, dentro de texto ou no rodapé de um cartão. |
            `,
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-primary">Save changes</button>
<button class="btn">Cancel</button>
<button class="btn btn-secondary">Duplicate</button>
<button class="btn btn-soft">Invite team</button>
<button class="btn btn-ghost">View history</button>
<button class="btn btn-danger">Delete</button>
<button class="btn btn-inverse">Talk to sales</button>
<button class="btn btn-link">Learn more</button>`,
            `
<button class="btn btn-primary">Salvar alterações</button>
<button class="btn">Cancelar</button>
<button class="btn btn-secondary">Duplicar</button>
<button class="btn btn-soft">Convidar equipe</button>
<button class="btn btn-ghost">Ver histórico</button>
<button class="btn btn-danger">Excluir</button>
<button class="btn btn-inverse">Falar com vendas</button>
<button class="btn btn-link">Saiba mais</button>`,
          ),
        },
      ],
    },
    {
      id: 'sizes',
      title: l('Sizes', 'Tamanhos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Five heights: `btn-xs` (28px), `btn-sm` (32px), default (40px), `btn-lg` (48px) and `btn-xl` (56px). A page hero uses `btn-lg`; tables and toolbars use `btn-sm`.',
            'Cinco alturas: `btn-xs` (28px), `btn-sm` (32px), padrão (40px), `btn-lg` (48px) e `btn-xl` (56px). O herói da página usa `btn-lg`; tabelas e barras de ferramentas usam `btn-sm`.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-primary btn-xs">Extra small</button>
<button class="btn btn-primary btn-sm">Small</button>
<button class="btn btn-primary">Default</button>
<button class="btn btn-primary btn-lg">Large</button>
<button class="btn btn-primary btn-xl">Extra large</button>`,
            `
<button class="btn btn-primary btn-xs">Extra pequeno</button>
<button class="btn btn-primary btn-sm">Pequeno</button>
<button class="btn btn-primary">Padrão</button>
<button class="btn btn-primary btn-lg">Grande</button>
<button class="btn btn-primary btn-xl">Extra grande</button>`,
          ),
        },
      ],
    },
    {
      id: 'icons',
      title: l('With an icon', 'Com ícone'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Put the `<svg class="icon">` before or after the text. The button adjusts its size and spacing. An icon-only button takes `btn-icon` and **always** an `aria-label`.',
            'Coloque o `<svg class="icon">` antes ou depois do texto. O botão ajusta o tamanho e o espaçamento. Um botão só com ícone recebe `btn-icon` e **sempre** um `aria-label`.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-primary">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
  New invoice
</button>
<a class="btn" href="#">
  View report
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
</a>
<button class="btn btn-ghost btn-icon" aria-label="Copy link">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
</button>`,
            `
<button class="btn btn-primary">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
  Nova cobrança
</button>
<a class="btn" href="#">
  Ver relatório
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
</a>
<button class="btn btn-ghost btn-icon" aria-label="Copiar link">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
</button>`,
          ),
        },
      ],
    },
    {
      id: 'states',
      title: l('States', 'Estados'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Disabled with `disabled` (or `aria-disabled="true"` on links). Loading with `aria-busy="true"`: the text hides, the spinner shows and the width stays the same.',
            'Desabilitado com `disabled` (ou `aria-disabled="true"` em links). Carregando com `aria-busy="true"`: o texto some, aparece um indicador de carregamento e a largura não muda.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-primary" disabled>Disabled</button>
<button class="btn btn-primary" aria-busy="true">Saving</button>
<button class="btn" aria-busy="true">Sending</button>`,
            `
<button class="btn btn-primary" disabled>Desabilitado</button>
<button class="btn btn-primary" aria-busy="true">Salvando</button>
<button class="btn" aria-busy="true">Enviando</button>`,
          ),
        },
      ],
    },
    {
      id: 'shape-width',
      title: l('Shape and width', 'Forma e largura'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`btn-pill` rounds fully; `btn-block` takes the full width (narrow forms, pricing cards, phones).',
            '`btn-pill` deixa as bordas totalmente arredondadas; `btn-block` ocupa toda a largura (formulários estreitos, cartões de preço, celulares).',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-primary btn-pill">Get started</button>
<button class="btn btn-pill">See plans</button>
<button class="btn btn-primary btn-block">Sign in</button>`,
            `
<button class="btn btn-primary btn-pill">Começar agora</button>
<button class="btn btn-pill">Ver planos</button>
<button class="btn btn-primary btn-block">Entrar</button>`,
          ),
        },
      ],
    },
    {
      id: 'group',
      title: l('Segmented group', 'Grupo segmentado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Buttons joined together to pick one option among a few. Mark the active one with `aria-pressed="true"`.',
            'Botões unidos para escolher uma opção entre poucas. Marque a ativa com `aria-pressed="true"`.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<div class="btn-group" role="group" aria-label="Period">
  <button class="btn btn-sm" aria-pressed="false">7 days</button>
  <button class="btn btn-sm" aria-pressed="true">30 days</button>
  <button class="btn btn-sm" aria-pressed="false">12 months</button>
</div>`,
            `
<div class="btn-group" role="group" aria-label="Período">
  <button class="btn btn-sm" aria-pressed="false">7 dias</button>
  <button class="btn btn-sm" aria-pressed="true">30 dias</button>
  <button class="btn btn-sm" aria-pressed="false">12 meses</button>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Button text is verb + object: "Save changes", "Create invoice". Avoid "OK", a bare "Submit" and "Click here".
            - One \`btn-primary\` per area. If two actions look primary, one of them is secondary.
            - In groups the primary goes on the right (forms, modals) or on the left (hero, where it is read first).
            - A link that navigates is \`<a class="btn">\`; an action on the page is a \`<button>\`.
            - Do not recolor buttons with utilities (\`bg-*\`). If you need another color, change the brand (see Customize).
            `,
            `
            - Texto do botão é verbo + objeto: "Salvar alterações", "Criar cobrança". Evite "OK", "Enviar" sozinho e "Clique aqui".
            - Uma \`btn-primary\` por área. Se duas ações parecem primárias, uma delas é secundária.
            - Em grupos, a primária fica à direita (formulários, modais) ou à esquerda (herói, onde é lida primeiro).
            - Um link que navega usa \`<a class="btn">\`; uma ação na página usa \`<button>\`.
            - Não troque a cor do botão com utilitários (\`bg-*\`). Se precisar de outra cor, altere a marca (veja Personalizar).
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
