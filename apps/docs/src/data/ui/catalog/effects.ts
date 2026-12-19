import { l } from '../../i18n';
import { t, type UiCatalogEntry } from './types';

/** Efeitos: vidro, bordas com gradiente e feixe, halo, fundos, texto com brilho e divisor com texto. */

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'background',
    name: l('Decorative background', 'Fundo decorativo'),
    text: l('A grid behind a hero, fading toward the edges so the title stays in focus.', 'Uma grade atrás de um herói, que some nas bordas para o título continuar em foco.'),
    covers: ['background'],
    section: 'backgrounds',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="bg-grid rounded-2xl p-10 text-center">
  <h3 class="card-title">${t(lang, 'Get paid on time', 'Receba em dia')}</h3>
  <p class="card-description mt-2">${t(lang, 'Reminders go out before the due date, with no manual work.', 'Os lembretes saem antes do vencimento, sem trabalho manual.')}</p>
  <button class="btn btn-primary mt-4" type="button">${t(lang, 'Create invoice', 'Criar cobrança')}</button>
</div>`,
  },
  {
    id: 'surface-glass',
    name: l('Glass surface', 'Superfície de vidro'),
    text: l('A translucent panel that shows the mesh behind it through a blur.', 'Um painel translúcido que deixa ver a malha de fundo através do desfoque.'),
    covers: ['surface-glass'],
    section: 'surfaces',
    layout: 'block',
    html: (lang) => `
<div class="bg-mesh rounded-2xl p-6">
  <div class="surface-glass rounded-xl p-5">
    <h3 class="card-title">${t(lang, 'Overdue balance', 'Saldo em atraso')}</h3>
    <p class="card-description">${t(lang, '$ 1,240.00 from 6 customers', 'R$ 1.240,00 de 6 clientes')}</p>
    <button class="btn btn-sm mt-3" type="button">${t(lang, 'Send reminders', 'Enviar lembretes')}</button>
  </div>
</div>`,
  },
  {
    id: 'border-gradient',
    name: l('Gradient border', 'Borda com gradiente'),
    text: l('The featured plan carries the color on its edge; the inside stays neutral.', 'O plano em destaque leva a cor na borda; o interior fica neutro.'),
    covers: ['border-gradient'],
    section: 'surfaces',
    layout: 'block',
    html: (lang) => `
<div class="card border-gradient card-body max-w-sm">
  <h3 class="card-title">${t(lang, 'Business', 'Negócio')}</h3>
  <p class="card-description">${t(lang, 'Up to 5 users and unlimited invoices.', 'Até 5 usuários e cobranças ilimitadas.')}</p>
  <p class="text-2xl font-semibold mt-3">${t(lang, '$ 39', 'R$ 39')} <span class="text-sm text-muted">${t(lang, 'per month', 'por mês')}</span></p>
</div>`,
  },
  {
    id: 'border-beam',
    name: l('Border beam', 'Feixe na borda'),
    text: l('A light trail that runs around one featured card, never a whole list.', 'Um rastro de luz que percorre um único cartão em destaque, nunca uma lista inteira.'),
    covers: ['border-beam'],
    section: 'surfaces',
    layout: 'block',
    html: (lang) => `
<div class="card border-beam card-body max-w-sm">
  <h3 class="card-title">${t(lang, 'Network', 'Rede')}</h3>
  <p class="card-description">${t(lang, 'Unlimited users, with priority support.', 'Usuários ilimitados, com suporte prioritário.')}</p>
  <button class="btn btn-primary btn-block mt-3" type="button">${t(lang, 'Choose this plan', 'Escolher este plano')}</button>
</div>`,
  },
  {
    id: 'glow',
    name: l('Glow', 'Halo'),
    text: l('A soft halo of brand color behind one badge, to call the eye to a new feature.', 'Um halo suave da cor da marca atrás de um selo, para chamar a atenção para um recurso novo.'),
    covers: ['glow'],
    section: 'backgrounds',
    layout: 'block',
    html: (lang) => `
<div class="card card-body max-w-sm" style="overflow: visible;">
  <span class="glow badge badge-brand">${t(lang, 'New', 'Novo')}</span>
  <h3 class="card-title mt-3">${t(lang, 'Automatic reminders', 'Lembretes automáticos')}</h3>
  <p class="card-description">${t(lang, 'Choose how many days before the due date each message goes out.', 'Escolha com quantos dias de antecedência cada mensagem é enviada.')}</p>
</div>`,
  },
  {
    id: 'text-shimmer',
    name: l('Text shimmer', 'Texto com brilho'),
    text: l('A slow shine across a few words of a headline. The text stays real text.', 'Um brilho lento sobre poucas palavras de um título. O texto continua sendo texto.'),
    covers: ['text-shimmer'],
    section: 'backgrounds',
    layout: 'block',
    html: (lang) => `
<div class="stack items-center text-center py-6">
  <h3 class="card-title">${t(lang, 'Invoicing that feels', 'Cobrança que parece')} <span class="text-shimmer">${t(lang, 'finished', 'pronta')}</span></h3>
  <p class="card-description">${t(lang, 'Send, track and collect from one screen.', 'Envie, acompanhe e receba em uma única tela.')}</p>
</div>`,
  },
  {
    id: 'divider-label',
    name: l('Labeled divider', 'Divisor com texto'),
    text: l('A line with a short word in the middle, between two sign-in options.', 'Uma linha com uma palavra curta no meio, entre duas opções de entrada.'),
    covers: ['divider-label'],
    section: 'controls',
    layout: 'block',
    html: (lang) => `
<div class="card card-body stack max-w-sm w-full">
  <h3 class="card-title">${t(lang, 'Sign in', 'Entrar')}</h3>
  <div class="field">
    <label class="label" for="cat-divider-label-email">${t(lang, 'Email', 'E-mail')}</label>
    <input class="input" id="cat-divider-label-email" type="email" autocomplete="email">
  </div>
  <button class="btn btn-primary btn-block" type="button">${t(lang, 'Continue', 'Continuar')}</button>
  <div class="divider-label" style="width: 100%;">${t(lang, 'or', 'ou')}</div>
  <button class="btn btn-block" type="button">${t(lang, 'Send me a sign-in link', 'Enviar um link de entrada')}</button>
</div>`,
  },
];

export default entries;
