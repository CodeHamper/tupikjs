import { l } from '../i18n';
import type { PackageLanding } from './types';
import { REPO_URL } from '../site';

const usage = `'use client';

const columns: DataTableColumn<Invoice>[] = [
  { key: 'customer', header: '«Customer|Cliente»', sortable: true },
  { key: 'cents', header: '«Amount|Valor»', sortable: true, cell: (row) => money(row.cents) },
];

export function Invoices({ rows }: { rows: Invoice[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <DataTable columns={columns} rows={rows} rowKey="id" pageSize={20} selectable />
      <Modal open={open} onClose={() => setOpen(false)} title="«New invoice|Nova cobrança»">
        <InvoiceForm onSaved={() => toast('«Invoice sent|Cobrança enviada»', { tone: 'success' })} />
      </Modal>
    </>
  );
}`;

export const uiReact: PackageLanding = {
  slug: 'ui-react',
  name: '@tupik/ui-react',
  icon: 'code',
  tagline: l('Tupik UI in React and Next.js, with typed components and hooks.', 'Tupik UI em React e Next.js, com componentes e hooks tipados.'),
  title: l('The Tupik UI you know, ', 'O Tupik UI que você conhece, '),
  accent: l('at home in React.', 'à vontade no React.'),
  lead: l(
    'Modals, toasts, form errors and data tables as typed components and hooks. They use the CSS and the scripts of `@tupik/ui` as they are, so a React page and an HTML page look and behave the same.',
    'Modais, avisos, erros de formulário e tabelas de dados como componentes e hooks tipados. Eles usam o CSS e os scripts do `@tupik/ui` como são, então uma página React e uma página HTML têm a mesma aparência e o mesmo comportamento.',
  ),
  description: l(
    'React layer of Tupik UI: script loading, modals, toasts, form errors, events and a typed data table for React 18.2 or later and the Next.js App Router.',
    'Camada React do Tupik UI: carregamento dos scripts, modais, avisos, erros de formulário, eventos e tabela de dados tipada para React 18.2 ou mais novo e o App Router do Next.js.',
  ),
  install: 'npm install @tupik/ui @tupik/ui-react',
  docs: { label: l('Read the guide', 'Ler o guia'), href: '/docs/ui-react/' },
  links: [
    { label: l('API reference', 'Referência da API'), href: '/docs/api/#ui-react' },
    { label: l('README', 'README'), href: `${REPO_URL}/tree/main/packages/ui-react#readme` },
  ],
  facts: [
    { value: l('0', '0'), label: l('styles copied from @tupik/ui', 'estilos copiados do @tupik/ui') },
    { value: l('1', '1'), label: l('load of each script per page', 'carga de cada script por página') },
    { value: l('18.2+', '18.2+'), label: l('versions of React', 'versões do React') },
    { value: l('2', '2'), label: l('modes of data table: local and remote', 'modos de tabela de dados: local e remoto') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What it does', 'O que ele faz'),
      title: l('Where React and the scripts have to agree', 'Onde o React e os scripts precisam concordar'),
    },
    items: [
      {
        id: 'data-table',
        icon: 'table',
        wide: true,
        title: l('A typed data table', 'Uma tabela de dados tipada'),
        text: l(
          'Columns are checked against the row. Sort, selection, bulk actions, pages and the blocks of a phone come from the markup of `@tupik/ui`. With `remote`, the table only says what was asked and your server answers with the rows.',
          'As colunas são conferidas contra a linha. Ordenação, seleção, ações em lote, páginas e os blocos do celular vêm da marcação do `@tupik/ui`. Com `remote`, a tabela só diz o que foi pedido e o seu servidor responde com as linhas.',
        ),
      },
      {
        id: 'scripts',
        icon: 'download',
        title: l('Scripts loaded once', 'Scripts carregados uma vez'),
        text: l('After hydration, under `StrictMode` too. The script of the table is downloaded only where there is a table.', 'Depois da hidratação, também com `StrictMode`. O script da tabela só é baixado onde há uma tabela.'),
      },
      {
        id: 'server',
        icon: 'server',
        title: l('Ready for the App Router', 'Pronto para o App Router'),
        text: l("The module starts with `'use client'`, and the server renders the complete table, with rows and links.", "O módulo começa com `'use client'`, e o servidor renderiza a tabela completa, com linhas e links."),
      },
      {
        id: 'modal',
        icon: 'layers',
        title: l('Modals driven by state', 'Modais guiados pelo estado'),
        text: l('`open` and `onClose` over a native `<dialog>`. Esc, the backdrop and the way back of the focus already work.', '`open` e `onClose` sobre um `<dialog>` nativo. Esc, o clique no fundo e a volta do foco já funcionam.'),
      },
      {
        id: 'state',
        icon: 'sliders',
        title: l('Tabs, menus and fields in your tree', 'Abas, menus e campos na sua árvore'),
        text: l('`Tabs`, `Menu`, `Combobox`, `DateField` and `MaskedInput` keep their state in the component, in React and in Preact.', '`Tabs`, `Menu`, `Combobox`, `DateField` e `MaskedInput` guardam o estado no componente, no React e no Preact.'),
      },
      {
        id: 'errors',
        icon: 'alert-circle',
        title: l('Errors next to the field', 'Erros ao lado do campo'),
        text: l('`formErrorsFrom` reads the body of a 400 or 422, and `useFormErrors` marks the fields and moves the focus.', '`formErrorsFrom` lê o corpo de um 400 ou 422, e `useFormErrors` marca os campos e move o foco.'),
      },
      {
        id: 'events',
        icon: 'activity',
        title: l('Typed events', 'Eventos tipados'),
        text: l('`useTupikEvent` knows the `detail` of each event and stops listening with the component.', '`useTupikEvent` conhece o `detail` de cada evento e para de ouvir junto com o componente.'),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('A page of invoices', 'Uma página de cobranças'),
    },
    points: [
      l('Buttons, cards and fields stay as classes in your JSX.', 'Botões, cartões e campos continuam como classes no seu JSX.'),
      l('A column needs a `cell`, or it does not compile, when its `key` is not a field of the row or is a date, a list or an object.', 'Uma coluna precisa de `cell`, ou não compila, quando a `key` não é um campo da linha ou é uma data, uma lista ou um objeto.'),
      l('Works next to Tailwind CSS v3, with its reset turned off.', 'Funciona ao lado do Tailwind CSS v3, com o reset dele desligado.'),
    ],
    code: usage,
    label: 'invoices.tsx',
  },
  cta: {
    title: l('Put it in the layout', 'Coloque no layout'),
    lead: l('One CSS import and one provider. The guide has the whole file.', 'Um import de CSS e um provider. O guia tem o arquivo inteiro.'),
  },
};
