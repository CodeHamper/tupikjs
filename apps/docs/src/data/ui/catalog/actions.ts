import { l } from '../../i18n';
import { icon, icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Ações: botões, grupos, copiar e fechar. Arquivo de referência do formato dos itens do catálogo. */

const arrowIcon = icon('<path d="M5 12h14M13 6l6 6-6 6"/>');
const copyIcon = icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>');
const closeIcon = icon('<path d="M6 6l12 12M18 6 6 18"/>');

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'button',
    name: l('Button', 'Botão'),
    text: l('Eight variants that state the weight of the action, not its color.', 'Oito variantes que indicam o peso da ação, não a cor.'),
    covers: ['button'],
    section: 'variants',
    size: 'wide',
    html: (lang) => `
<button class="btn btn-primary" type="button">${t(lang, 'Save changes', 'Salvar alterações')}</button>
<button class="btn" type="button">${t(lang, 'Cancel', 'Cancelar')}</button>
<button class="btn btn-secondary" type="button">${t(lang, 'Duplicate', 'Duplicar')}</button>
<button class="btn btn-soft" type="button">${t(lang, 'Invite team', 'Convidar equipe')}</button>
<button class="btn btn-ghost" type="button">${t(lang, 'View history', 'Ver histórico')}</button>
<button class="btn btn-danger" type="button">${t(lang, 'Delete', 'Excluir')}</button>
<button class="btn btn-inverse" type="button">${t(lang, 'Talk to sales', 'Falar com vendas')}</button>
<button class="btn btn-link" type="button">${t(lang, 'Learn more', 'Saiba mais')}</button>
<button class="btn btn-link btn-danger" type="button">${t(lang, 'Delete draft', 'Excluir rascunho')}</button>`,
  },
  {
    id: 'button-sizes',
    name: l('Button sizes and icons', 'Tamanhos e ícones do botão'),
    text: l('Five heights, an icon before or after the text, and icon-only buttons with a label.', 'Cinco alturas, ícone antes ou depois do texto e botões só de ícone, com rótulo.'),
    covers: ['button'],
    section: 'sizes',
    size: 'wide',
    html: (lang) => `
<button class="btn btn-primary btn-xs" type="button">${t(lang, 'Extra small', 'Extra pequeno')}</button>
<button class="btn btn-primary btn-sm" type="button">${t(lang, 'Small', 'Pequeno')}</button>
<button class="btn btn-primary" type="button">${icons.plus}${t(lang, 'New invoice', 'Nova cobrança')}</button>
<button class="btn btn-lg" type="button">${t(lang, 'View report', 'Ver relatório')}${arrowIcon}</button>
<button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Download', 'Baixar')}">${icons.download}</button>
<button class="btn btn-primary btn-pill" type="button">${t(lang, 'Get started', 'Começar agora')}</button>`,
  },
  {
    id: 'button-states',
    name: l('Button states', 'Estados do botão'),
    text: l('Disabled, loading with the same width, and pressed for toggles.', 'Desabilitado, carregando sem mudar a largura e pressionado para alternar.'),
    covers: ['button'],
    section: 'states',
    states: ['disabled', 'aria-disabled', 'aria-busy', 'aria-pressed'],
    html: (lang) => `
<button class="btn btn-primary" type="button" disabled>${t(lang, 'Disabled', 'Desabilitado')}</button>
<a class="btn" role="link" aria-disabled="true">${t(lang, 'Unavailable', 'Indisponível')}</a>
<button class="btn btn-primary" type="button" aria-busy="true">${t(lang, 'Saving', 'Salvando')}</button>
<button class="btn" type="button" aria-pressed="true">${t(lang, 'Following', 'Seguindo')}</button>`,
  },
  {
    id: 'button-group',
    name: l('Button group', 'Grupo de botões'),
    text: l('Buttons joined together to pick one option among a few.', 'Botões unidos para escolher uma opção entre algumas.'),
    covers: ['button-group'],
    section: 'group',
    html: (lang) => `
<div class="btn-group" role="group" aria-label="${t(lang, 'Period', 'Período')}">
  <button class="btn btn-sm" type="button" aria-pressed="false">${t(lang, '7 days', '7 dias')}</button>
  <button class="btn btn-sm" type="button" aria-pressed="true">${t(lang, '30 days', '30 dias')}</button>
  <button class="btn btn-sm" type="button" aria-pressed="false">${t(lang, '12 months', '12 meses')}</button>
</div>`,
  },
  {
    id: 'segmented',
    name: l('Segmented control', 'Controle segmentado'),
    text: l('A single choice in pill form, made of radio inputs and no script.', 'Escolha única em forma de pílula, feita com radios e sem script.'),
    covers: ['segmented'],
    section: 'controls',
    html: (lang) => `
<div class="segmented" role="radiogroup" aria-label="${t(lang, 'Billing', 'Cobrança')}">
  <label><input type="radio" name="cat-segmented-${lang}" checked><span>${t(lang, 'Monthly', 'Mensal')}</span></label>
  <label><input type="radio" name="cat-segmented-${lang}"><span>${t(lang, 'Yearly', 'Anual')}</span></label>
</div>`,
  },
  {
    id: 'copy-button',
    name: l('Copy button', 'Botão de copiar'),
    text: l('Copies a fixed text or the content of another element and confirms it for two seconds.', 'Copia um texto fixo ou o conteúdo de outro elemento e mostra a confirmação por dois segundos.'),
    covers: ['copy-button'],
    html: (lang) => `
<code id="cat-copy-command">npm install @tupik/ui</code>
<button class="btn btn-sm" type="button" data-copy="#cat-copy-command" data-copied-label="${t(lang, 'Command copied', 'Comando copiado')}">${t(lang, 'Copy command', 'Copiar comando')}</button>
<button class="btn btn-ghost btn-icon btn-sm" type="button" data-copy-text="https://tupik.org/ui/" aria-label="${t(lang, 'Copy link', 'Copiar link')}" data-copied-label="${t(lang, 'Link copied', 'Link copiado')}">${copyIcon}</button>`,
  },
  {
    id: 'close',
    name: l('Close button', 'Botão de fechar'),
    text: l('The small dismiss control used by alerts, toasts, banners and modals.', 'O controle pequeno de dispensar, usado por alertas, toasts, banners e modais.'),
    covers: ['close'],
    section: 'alert-actions',
    html: (lang) => `
<button class="close" type="button" aria-label="${t(lang, 'Close', 'Fechar')}">${closeIcon}</button>
<div class="alert alert-info" role="status">
  ${icons.info}
  <div>
    <p class="alert-title">${t(lang, 'Backup finished', 'Backup concluído')}</p>
    <p class="alert-body">${t(lang, 'This notice closes when you dismiss it.', 'Este aviso fecha quando você dispensa.')}</p>
  </div>
  <button class="close" type="button" data-dismiss aria-label="${t(lang, 'Dismiss notice', 'Dispensar aviso')}">${closeIcon}</button>
</div>`,
  },
];

export default entries;
