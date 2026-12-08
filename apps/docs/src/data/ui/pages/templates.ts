import { l, type Localized } from '../../i18n';
import type { UiDocPage } from '../types';

/** Vitrine dos cinco templates completos, em inglês e em português. Prévia = página real, reduzida. */
const templates: readonly { file: string; title: Localized; description: Localized }[] = [
  {
    file: 'landing.html',
    title: l('Landing page', 'Landing page'),
    description: l('Banner, hero, features bento, pricing, testimonials, FAQ and footer.', 'Banner, herói, recursos em bento, preços, depoimentos, dúvidas e rodapé.'),
  },
  {
    file: 'dashboard.html',
    title: l('Dashboard', 'Painel'),
    description: l('App shell with sidebar, top bar, stats, a chart, activity and a table.', 'Casca do app com barra lateral, barra superior, indicadores, gráfico, atividade e tabela.'),
  },
  {
    file: 'login.html',
    title: l('Sign in', 'Entrar'),
    description: l('Split layout with a brand panel, a sign-in form and social options.', 'Layout dividido com painel da marca, formulário de entrada e opções sociais.'),
  },
  {
    file: 'settings.html',
    title: l('Settings', 'Configurações'),
    description: l('Tabs, long forms, notification switches and a danger zone.', 'Abas, formulários longos, interruptores de avisos e área de risco.'),
  },
  {
    file: 'blog-post.html',
    title: l('Blog post', 'Artigo de blog'),
    description: l('Article with prose, quotes, code, a sticky table of contents and a newsletter.', 'Artigo com texto corrido, citações, código, índice lateral e boletim.'),
  },
  {
    file: 'verify.html',
    title: l('Verify', 'Verificação'),
    description: l('Code screen next to the sign-in: code slots, a resend timer and a link to change the e-mail.', 'Tela do código ao lado do login: casas do código, contagem para reenviar e link para trocar o e-mail.'),
  },
  {
    file: 'account.html',
    title: l('Account', 'Conta'),
    description: l('Profile, security with sessions and password, and notification settings.', 'Perfil, segurança com sessões e senha, e configurações de avisos.'),
  },
  {
    file: 'inbox.html',
    title: l('Inbox', 'Caixa de entrada'),
    description: l('Messages and notifications, with the conversation list above the thread on small screens.', 'Mensagens e notificações, com a lista de conversas acima da conversa em telas pequenas.'),
  },
];

const card = (lang: 'en' | 'pt-BR'): string =>
  templates
    .map((t) => {
      const path = lang === 'en' ? `/ui/templates/${t.file}` : `/ui/templates/pt-BR/${t.file}`;
      const title = lang === 'en' ? t.title.en : t.title.pt;
      const description = lang === 'en' ? t.description.en : t.description.pt;
      const open = lang === 'en' ? 'Open in English' : 'Abrir em português';
      const other = lang === 'en' ? `/ui/templates/pt-BR/${t.file}` : `/ui/templates/${t.file}`;
      const otherLabel = lang === 'en' ? 'Português' : 'English';
      return `<article class="card template-card card-interactive">
  <div class="card-media"><iframe src="${path}" title="${title}" loading="lazy" tabindex="-1" scrolling="no"></iframe></div>
  <div class="card-body stack stack-sm">
    <h3 class="title">${title}</h3>
    <p class="text-sm text-muted">${description}</p>
    <div class="cluster">
      <a class="btn btn-sm btn-primary" href="${path}">${open}</a>
      <a class="btn btn-sm" href="${other}">${otherLabel}</a>
    </div>
  </div>
</article>`;
    })
    .join('\n');

const page: UiDocPage = {
  slug: 'templates',
  group: 'patterns',
  order: 4,
  title: l('Templates', 'Templates'),
  description: l(
    'Eight complete pages (landing, dashboard, sign in, verify, settings, account, inbox, blog post) in English and Portuguese.',
    'Oito páginas completas (landing, painel, entrar, verificação, configurações, conta, caixa de entrada, artigo) em inglês e português.',
  ),
  sections: [
    {
      id: 'gallery',
      title: l('Gallery', 'Galeria'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A template is a full page: copy it, replace the text and the images, and keep the classes. Each card opens the real page in a new view. Previews are scaled down.',
            'Um template é uma página completa: copie, troque o texto e as imagens e mantenha as classes. Cada cartão abre a página real. As prévias são reduzidas.',
          ),
        },
        {
          kind: 'html',
          html: l(`<div class="grid gap-6 md:grid-cols-2">${card('en')}</div>`, `<div class="grid gap-6 md:grid-cols-2">${card('pt-BR')}</div>`),
        },
      ],
    },
    {
      id: 'links',
      title: l('Stylesheet and paths', 'Folha de estilo e caminhos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The templates load \`/ui/assets/ui.css\`, \`/ui/assets/blocks.css\` and \`/ui/assets/ui.js\`, the same files the site uses (\`blocks.css\` carries the marketing patterns from \`@tupik/ui-blocks\`). That works on tupik.org and on any copy served from \`/ui/templates/\`.

            To use a template in your own project, point those lines to the package or to the CDN:

            - **CDN**: \`https://tupik.org/ui/assets/ui.css\`, \`https://tupik.org/ui/assets/blocks.css\` and \`https://tupik.org/ui/assets/ui.js\`.
            - **Package**: install \`@tupik/ui\` and \`@tupik/ui-blocks\`, then use \`node_modules/@tupik/ui/dist/ui.css\`, \`node_modules/@tupik/ui-blocks/dist/blocks.css\` and \`node_modules/@tupik/ui/dist/ui.js\` (relative to the HTML file).

            Keep the \`lang\` attribute of \`<html>\` in the language of your page.
            `,
            `
            Os templates carregam \`/ui/assets/ui.css\`, \`/ui/assets/blocks.css\` e \`/ui/assets/ui.js\`, os mesmos arquivos que o site usa (\`blocks.css\` traz os padrões de marketing do \`@tupik/ui-blocks\`). Isso funciona em tupik.org e em qualquer cópia servida a partir de \`/ui/templates/\`.

            Para usar um template no seu projeto, aponte essas linhas para o pacote ou para o CDN:

            - **CDN**: \`https://tupik.org/ui/assets/ui.css\`, \`https://tupik.org/ui/assets/blocks.css\` e \`https://tupik.org/ui/assets/ui.js\`.
            - **Pacote**: instale \`@tupik/ui\` e \`@tupik/ui-blocks\` e use \`node_modules/@tupik/ui/dist/ui.css\`, \`node_modules/@tupik/ui-blocks/dist/blocks.css\` e \`node_modules/@tupik/ui/dist/ui.js\` (relativo ao arquivo HTML).

            Mantenha o atributo \`lang\` do \`<html>\` no idioma da sua página.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
