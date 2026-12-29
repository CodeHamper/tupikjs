import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';

const layoutCode = `import '@tupik/ui/css';
import './globals.css';
import type { ReactNode } from 'react';
import { TupikUiProvider } from '@tupik/ui-react';

// «before the first paint, so a saved dark theme does not flash|antes da primeira pintura, para o tema escuro salvo não piscar»
const theme = \`try{var t=localStorage.getItem('tupik-theme');if(t==='light'||t==='dark'||t==='auto')document.documentElement.dataset.theme=t}catch(e){}\`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="«en|pt-BR»" data-theme="auto" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>
        <TupikUiProvider>{children}</TupikUiProvider>
      </body>
    </html>
  );
}`;

const tailwindCode = `module.exports = {
  content: ['./app/**/*.{ts,tsx}'],
  corePlugins: { preflight: false, container: false },
};`;

const tailwindLayerCode = `@layer reset, tk;
@layer reset { @tailwind base; }
@tailwind components;
@tailwind utilities;`;

const tableCode = `'use client';
import { DataTable, type DataTableColumn } from '@tupik/ui-react';

export interface Invoice { id: number; customer: string; cents: number }

const columns: DataTableColumn<Invoice>[] = [
  { key: 'customer', header: '«Customer|Cliente»', sortable: true },
  {
    key: 'cents',
    header: '«Amount|Valor»',
    sortable: true,
    className: 'num',
    cell: (row) => «\`$\${(row.cents / 100).toFixed(2)}\`|(row.cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })»,
    sortValue: (row) => row.cents,
  },
];

export function InvoicesTable({ invoices }: { invoices: Invoice[] }) {
  return <DataTable caption="«Invoices|Cobranças»" columns={columns} rows={invoices} rowKey="id" pageSize={20} selectable responsive />;
}`;

const pageCode = `import { InvoicesTable } from './invoices-table';

export default async function Page() {
  const invoices = await listInvoices(); // «on the server|no servidor»
  return (
    <main className="container section">
      <h1>«Invoices|Cobranças»</h1>
      <InvoicesTable invoices={invoices} />
    </main>
  );
}`;

const remoteCode = `<DataTable
  remote
  caption="«Invoices|Cobranças»"
  columns={columns}
  rows={data.rows}
  rowKey="id"
  sort={query.sort}
  page={query.page}
  pageCount={data.pageCount}
  busy={loading}
  onSort={(sort) => setQuery({ sort, page: 1 })}
  onPage={({ page }) => setQuery({ ...query, page })}
/>`;

const modalCode = `const [open, setOpen] = useState(false);
const [deleting, setDeleting] = useState(false);

<Modal open={open} onClose={() => setOpen(false)} title="«Rename project|Renomear projeto»" autofocus="[name=name]">
  <RenameForm onSaved={() => setOpen(false)} />
</Modal>

<ConfirmDialog
  open={deleting}
  onClose={() => setDeleting(false)}
  onConfirm={remove}
  title="«Delete Boa Massa Bakery?|Excluir Padaria Boa Massa?»"
  description="«The 12 open invoices will be cancelled.|As 12 cobranças em aberto serão canceladas.»"
  confirmLabel="«Delete customer|Excluir cliente»"
  cancelLabel="«Cancel|Cancelar»"
/>`;

const stateCode = `<Tabs
  aria-label="«Customer|Cliente»"
  items={[
    { value: 'data', label: '«Data|Dados»', content: <CustomerData /> },
    { value: 'invoices', label: '«Invoices|Cobranças»', content: <Invoices /> },
  ]}
/>

<Menu
  label="«Actions|Ações»"
  align="end"
  items={[
    { label: '«Edit|Editar»', onSelect: () => setEditing(true) },
    { type: 'separator' },
    { label: '«Delete|Excluir»', danger: true, onSelect: () => setDeleting(true) },
  ]}
/>

<label className="label" htmlFor="city">«City|Cidade»</label>
<Combobox id="city" name="city" options={cities} value={city} onValueChange={setCity} />

<label className="label" htmlFor="due">«Due date|Vencimento»</label>
<DateField id="due" name="due" value={due} onValueChange={setDue} disabledDays={[0, 6]} />`;

const maskCode = `<label className="label" htmlFor="phone">«Phone|Telefone»</label>
<MaskedInput id="phone" name="phone" mask="phone" value={phone} onValueChange={setPhone} />
// «shows (11) 98765-4321, and phone is|mostra (11) 98765-4321, e phone é» '11987654321'`;

const preactCode = `export default {
  resolve: {
    alias: {
      'react/jsx-runtime': 'preact/jsx-runtime',
      'react-dom': 'preact/compat',
      react: 'preact/compat',
    },
    dedupe: ['preact'],
  },
};`;

const formCode = `const form = useRef<HTMLFormElement>(null);
const { setErrors, clearErrors } = useFormErrors(form);

async function save(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const response = await fetch('/customers', { method: 'POST', body: new FormData(event.currentTarget) });
  if (response.ok) {
    clearErrors();
    return toast('«Customer saved|Cliente salvo»', { tone: 'success' });
  }
  const errors = formErrorsFrom(await response.json().catch(() => null)); // «a 502 may answer with HTML|um 502 pode responder com HTML»
  if (errors) setErrors(errors);
  else toast('«Could not save|Não foi possível salvar»', { tone: 'danger' });
}`;

const eventsCode = `useTupikEvent('tk:copy', ({ text }) => track('copy', text.length));

const box = useRef<HTMLDivElement>(null);
useTupikEvent('tk:otp-complete', ({ value }) => verify(value), { target: box }); // «only from inside box|só de dentro de box»`;

/** /docs/ui-react/: o layout, o CSS ao lado do Tailwind, os scripts e cada peça do `@tupik/ui-react`. */
const uiReact: ContentGuide = {
  slug: 'ui-react',
  lead: l(
    'Put the Tupik UI in a React or Next.js application: one CSS import, one provider, and components for the parts that need state.',
    'Coloque o Tupik UI numa aplicação React ou Next.js: um import de CSS, um provider e componentes para as partes que precisam de estado.',
  ),
  sections: [
    section(
      l('Install', 'Instalar'),
      code('npm install @tupik/ui @tupik/ui-react', 'terminal'),
      p(
        'Buttons, cards, badges and fields are only classes: write them in your JSX as in the <a href="/ui/docs/">Tupik UI docs</a>. <code>@tupik/ui-react</code> covers what React and the scripts have to agree on. It copies no style and needs React 18.2 or later.',
        'Botões, cartões, selos e campos são só classes: escreva no seu JSX como na <a href="/ui/docs/">documentação do Tupik UI</a>. O <code>@tupik/ui-react</code> cobre o que o React e os scripts precisam combinar. Ele não copia estilos e pede React 18.2 ou mais novo.',
      ),
      note(
        'The package is in <code>0.x</code>: a minor release may change its API.',
        'O pacote está na <code>0.x</code>: uma versão minor pode mudar a API.',
      ),
      p(
        'It runs on Preact too, with <code>react</code> pointing to <code>preact/compat</code>. In Vite, <code>@preact/preset-vite</code> already does it; without it:',
        'Ele roda no Preact também, com <code>react</code> apontando para <code>preact/compat</code>. No Vite, o <code>@preact/preset-vite</code> já faz isso; sem ele:',
      ),
      code(preactCode, 'vite.config.js'),
    ),
    section(
      l('Next.js App Router', 'App Router do Next.js'),
      code(layoutCode, 'app/layout.tsx'),
      p(
        'The layout stays a Server Component: the package starts with <code>\'use client\'</code>. The inline script applies the theme that <code>data-theme-toggle</code> saved, and <code>suppressHydrationWarning</code> accepts that change. Under a content security policy, give the script your nonce. In Vite, import the CSS in the entry file and put the provider around the application.',
        'O layout continua um Server Component: o pacote começa com <code>\'use client\'</code>. O script inline aplica o tema que o <code>data-theme-toggle</code> salvou, e o <code>suppressHydrationWarning</code> aceita essa mudança. Com uma política de segurança de conteúdo, dê o seu nonce ao script. No Vite, importe o CSS no arquivo de entrada e ponha o provider em volta da aplicação.',
      ),
    ),
    section(
      l('CSS layers and Tailwind CSS v3', 'Camadas CSS e Tailwind CSS v3'),
      p(
        'Import <code>@tupik/ui/css</code>, or <code>@tupik/ui/css/base</code> and the groups you use. Everything in it is in cascade layers, in the order <code>tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities</code>. CSS outside any layer wins over all of them, whatever the import order, and Tailwind v3 writes its output outside layers.',
        'Importe <code>@tupik/ui/css</code>, ou <code>@tupik/ui/css/base</code> e os grupos que usar. Tudo nele está em camadas de cascata, na ordem <code>tk.tokens, tk.base, tk.layout, tk.components, tk.motion, tk.utilities</code>. CSS fora de camada ganha de todas elas, em qualquer ordem de import, e o Tailwind v3 escreve a saída fora de camadas.',
      ),
      list(
        l('Its utilities win over the components: <code>className="btn mt-[7px]"</code> works.', 'Os utilitários dele ganham dos componentes: <code>className="btn mt-[7px]"</code> funciona.'),
        l('Its reset (Preflight) wins too, and takes the background and the padding out of <code>.btn</code>. Turn it off: <code>tk.base</code> already has a reset. Turn off <code>container</code> as well, a class both have.', 'O reset dele (Preflight) também ganha, e tira o fundo e o espaço interno do <code>.btn</code>. Desligue: a <code>tk.base</code> já tem um reset. Desligue também o <code>container</code>, classe que os dois têm.'),
        l('Where both have a utility of the same name, the one of Tailwind applies. To avoid the overlap, import the groups without <code>utilities</code>, or give Tailwind a <code>prefix</code>.', 'Onde os dois têm um utilitário de mesmo nome, vale o do Tailwind. Para evitar a sobreposição, importe os grupos sem o <code>utilities</code>, ou dê um <code>prefix</code> ao Tailwind.'),
      ),
      code(tailwindCode, 'tailwind.config.js'),
      p(
        'If another part of the application needs Preflight, put it in a layer before <code>tk</code>. The first line has to be in the first CSS that loads:',
        'Se outra parte da aplicação precisa do Preflight, ponha-o numa camada antes de <code>tk</code>. A primeira linha precisa estar no primeiro CSS a carregar:',
      ),
      code(tailwindLayerCode, 'app/globals.css'),
    ),
    section(
      l('How the scripts load', 'Como os scripts carregam'),
      p(
        '<code>TupikUiProvider</code> imports <code>@tupik/ui/js</code> after hydration. It runs once per page, also with several providers and under <code>StrictMode</code>. The script of the data table is a separate one: <code>DataTable</code> imports it, so a page without a table does not download it.',
        'O <code>TupikUiProvider</code> importa o <code>@tupik/ui/js</code> depois da hidratação. Ele roda uma vez por página, também com vários providers e com <code>StrictMode</code>. O script da tabela de dados é outro: quem importa é a <code>DataTable</code>, então uma página sem tabela não o baixa.',
      ),
      p(
        'A script your application already loaded is not loaded again, if it was imported as a module or ran before hydration. Two <code>&lt;script&gt;</code> tags, or a tag that arrives later, are not detected.',
        'Um script que a sua aplicação já carregou não é carregado de novo, se foi importado como módulo ou rodou antes da hidratação. Duas tags <code>&lt;script&gt;</code>, ou uma tag que chega depois, não são detectadas.',
      ),
      table(
        l('Loading the scripts', 'Carregamento dos scripts'),
        [l('Export', 'Export'), l('What it does', 'O que faz')],
        [
          ['<code>TupikUiProvider</code>', l('Loads the base script; with <code>data</code>, the one of the table too.', 'Carrega o script base; com <code>data</code>, também o da tabela.')],
          ['<code>useTupikUiStatus()</code>', l('<code>{ ready, error }</code> of the nearest provider.', '<code>{ ready, error }</code> do provider mais próximo.')],
          ['<code>useTupikUI()</code>', l('<code>window.TupikUI</code>, or <code>null</code> until it is ready.', '<code>window.TupikUI</code>, ou <code>null</code> até ficar pronto.')],
          ['<code>useTupikUiScripts()</code>', l('Loads without a provider: <code>{ base?, data? }</code>.', 'Carrega sem provider: <code>{ base?, data? }</code>.')],
          ['<code>loadTupikUi()</code>, <code>loadTupikUiData()</code>', l('Promises, for code outside components.', 'Promises, para código fora de componentes.')],
        ],
      ),
      p(
        '<code>error</code> is the first failure among the scripts that were asked for, and stays until that script loads.',
        'O <code>error</code> é a primeira falha entre os scripts pedidos, e fica até esse script carregar.',
      ),
    ),
    section(
      l('A page with a table', 'Uma página com tabela'),
      p(
        'Functions do not cross from a Server Component to a client one. Fetch the rows on the server and keep the columns in a component with <code>\'use client\'</code>:',
        'Funções não passam de um Server Component para um de cliente. Busque as linhas no servidor e deixe as colunas num componente com <code>\'use client\'</code>:',
      ),
      code(tableCode, 'app/invoices/invoices-table.tsx'),
      code(pageCode, 'app/invoices/page.tsx'),
      p(
        'The rows, the first page, the selection and the links are in the HTML of the server. Sorting and selecting start when the script arrives.',
        'As linhas, a primeira página, a seleção e os links estão no HTML do servidor. Ordenar e selecionar começam quando o script chega.',
      ),
    ),
    section(
      l('DataTable, local and remote', 'DataTable, local e remota'),
      p(
        'A local table has every row, and the script sorts them on the page. With <code>remote</code>, <code>rows</code> is one page of your server: no row is moved in the browser, and the events ask for new ones.',
        'Uma tabela local tem todas as linhas, e o script as ordena na página. Com <code>remote</code>, <code>rows</code> é uma página do seu servidor: nenhuma linha muda de lugar no navegador, e os eventos pedem as novas.',
      ),
      code(remoteCode, 'invoices.tsx'),
      table(
        l('Props of DataTable', 'Props da DataTable'),
        [l('Prop', 'Prop'), l('Meaning', 'Significado')],
        [
          ['<code>columns</code>', l('<code>{ key, header, cell?, sortable?, sortValue?, align?, label?, className? }</code>. Without <code>cell</code>, <code>key</code> has to be a field with a text, a number, a boolean or an element: a <code>Date</code>, a list or an object needs a <code>cell</code>.', '<code>{ key, header, cell?, sortable?, sortValue?, align?, label?, className? }</code>. Sem <code>cell</code>, a <code>key</code> precisa ser um campo com texto, número, booleano ou elemento: um <code>Date</code>, uma lista ou um objeto precisa de <code>cell</code>.')],
          ['<code>rows</code>, <code>rowKey</code>', l('The rows, and the field or function that identifies one.', 'As linhas, e o campo ou a função que identifica uma.')],
          ['<code>caption</code>', l('Name for screen readers. Or <code>aria-label</code>, <code>aria-labelledby</code>.', 'Nome para leitores de tela. Ou <code>aria-label</code>, <code>aria-labelledby</code>.')],
          ['<code>density</code>, <code>stickyHeader</code>, <code>stickyColumn</code>, <code>responsive</code>', l('Layout, as in <a href="/ui/docs/data-display/#table-layout">the table of Tupik UI</a>.', 'Layout, como na <a href="/ui/docs/data-display/#table-layout">tabela do Tupik UI</a>.')],
          ['<code>empty</code>, <code>busy</code>, <code>footer</code>', l('No rows, loading, and what goes next to the pagination.', 'Sem linhas, carregando, e o que fica ao lado da paginação.')],
          ['<code>selectable</code>, <code>selectedKeys</code>, <code>defaultSelectedKeys</code>', l('Selection, controlled or not. <code>onSelectionChange({ keys })</code> reports it.', 'Seleção, controlada ou não. O <code>onSelectionChange({ keys })</code> avisa.')],
          ['<code>bulkActions</code>', l('Content of the bar that shows up with a selection; a function receives the keys.', 'Conteúdo da barra que aparece com uma seleção; uma função recebe as chaves.')],
          ['<code>onSort</code>, <code>onPage</code>', l('<code>{ column, direction }</code> and <code>{ page }</code>.', '<code>{ column, direction }</code> e <code>{ page }</code>.')],
          ['<code>pageSize</code>', l('Local only: rows in a page.', 'Só local: linhas por página.')],
          ['<code>page</code>, <code>pageCount</code>, <code>sort</code>', l('Remote only, controlled by you.', 'Só remota, controladas por você.')],
          ['<code>labels</code>, <code>pageHref</code>', l('Every text of the table, in English by default, and the address of a page.', 'Todos os textos da tabela, em inglês por padrão, e o endereço de uma página.')],
        ],
      ),
      list(
        l('The selection is what is in the table now. To select across remote pages, join the keys with yours and pass <code>selectedKeys</code>.', 'A seleção é o que está na tabela agora. Para selecionar entre páginas remotas, junte as chaves com as suas e passe <code>selectedKeys</code>.'),
        l('In a local table every row is in the page, and the ones of other pages are <code>hidden</code>. For thousands of rows, use <code>remote</code>.', 'Numa tabela local todas as linhas estão na página, e as das outras páginas ficam <code>hidden</code>. Para milhares de linhas, use <code>remote</code>.'),
        l('New <code>rows</code> in a sorted local table are sorted again, with no <code>tupik:sort</code> event, and a field with the focus in a cell keeps it, with the caret. If its row goes to another page, the field loses the focus and its <code>onBlur</code> runs. The sort goes through a click on the header button, and that click bubbles: an <code>onClick</code> on an element around the table hears it, and a menu open elsewhere closes. Keep the row objects between renders to avoid needless sorts.', '<code>rows</code> novas numa tabela local ordenada são ordenadas de novo, sem o evento <code>tupik:sort</code>, e um campo com o foco numa célula continua com ele, com o cursor no lugar. Se a linha dele vai para outra página, o campo perde o foco e o <code>onBlur</code> dele roda. A ordenação passa por um clique no botão do cabeçalho, e esse clique sobe: um <code>onClick</code> num elemento em volta da tabela o recebe, e um menu aberto em outro lugar fecha. Mantenha os objetos das linhas entre renders para evitar ordenações à toa.'),
      ),
    ),
    section(
      l('Modals', 'Modais'),
      code(modalCode, 'customer.tsx'),
      p(
        'A native <code>&lt;dialog class="modal"&gt;</code>, opened with <code>showModal()</code>. <code>onClose</code> runs when the person closes it with Esc, the backdrop or a <code>data-close</code> button, and receives the value of the button, or an empty text. If <code>open</code> stays <code>true</code>, the dialog opens again. <code>className="drawer"</code> or <code>"sheet"</code> changes the shape.',
        'Um <code>&lt;dialog class="modal"&gt;</code> nativo, aberto com <code>showModal()</code>. O <code>onClose</code> roda quando a pessoa fecha com Esc, no fundo ou num botão <code>data-close</code>, e recebe o valor do botão, ou um texto vazio. Se <code>open</code> continuar <code>true</code>, o diálogo abre de novo. <code>className="drawer"</code> ou <code>"sheet"</code> muda a forma.',
      ),
      p(
        'The ×, the <code>data-close</code> buttons and Esc work even if the script did not load. The backdrop needs it.',
        'O ×, os botões <code>data-close</code> e o Esc funcionam mesmo se o script não carregou. O fundo precisa dele.',
      ),
      p(
        'A <code>ConfirmDialog</code> starts with the focus on Cancel and stays open after <code>onConfirm</code>, so a request can run with <code>busy</code>. <code>busy</code> turns off only the main button: Cancel, Esc and the backdrop still call <code>onClose</code> while the request runs.',
        'Um <code>ConfirmDialog</code> começa com o foco em Cancelar e continua aberto depois do <code>onConfirm</code>, para uma requisição rodar com <code>busy</code>. O <code>busy</code> desliga só o botão principal: Cancelar, Esc e o fundo ainda chamam <code>onClose</code> com a requisição em curso.',
      ),
    ),
    section(
      l('Tabs, menu, combobox and date', 'Abas, menu, combobox e data'),
      code(stateCode, 'customer.tsx'),
      p(
        'In plain HTML the script drives these parts by writing on the elements. In a component tree that competes with the renderer, so here the state is of the component and the script leaves them alone: they need only the CSS. <code>Tabs</code>, <code>Combobox</code> and <code>DateField</code> take <code>value</code> with <code>onValueChange</code>, or <code>defaultValue</code> to keep the state themselves.',
        'No HTML puro, o script conduz essas partes escrevendo nos elementos. Numa árvore de componentes isso disputa com quem renderiza, então aqui o estado é do componente e o script não mexe: basta o CSS. <code>Tabs</code>, <code>Combobox</code> e <code>DateField</code> aceitam <code>value</code> com <code>onValueChange</code>, ou <code>defaultValue</code> para guardar o próprio estado.',
      ),
      list(
        l('<code>Tabs</code> mounts only the content of the open tab; <code>keepMounted</code> keeps the others. The arrows, Home and End select, and with <code>activation="manual"</code> they only move the focus.', '<code>Tabs</code> monta só o conteúdo da aba aberta; <code>keepMounted</code> mantém as outras. As setas, Home e End selecionam, e com <code>activation="manual"</code> só movem o foco.'),
        l('<code>Menu</code> closes and gives the focus back to its button before <code>onSelect</code> runs, so a <code>Modal</code> opened there gives it back to the same place.', '<code>Menu</code> fecha e devolve o foco ao botão antes de o <code>onSelect</code> rodar, então um <code>Modal</code> aberto ali o devolve ao mesmo lugar.'),
        l('In a <code>Combobox</code>, what is typed only filters: leaving without choosing puts the last choice back, and erasing the text chooses <code>null</code>. With <code>remote</code>, <code>onSearch</code> asks for the options and nothing is filtered.', 'Num <code>Combobox</code>, o que se digita só filtra: sair sem escolher devolve a última escolha, e apagar o texto escolhe <code>null</code>. Com <code>remote</code>, o <code>onSearch</code> pede as opções e nada é filtrado.'),
        l('<code>DateField</code> is <code>&lt;input type="date"&gt;</code> with the calendar of Tupik UI; the value is always <code>YYYY-MM-DD</code>. Without the popover API it is the field of the browser.', '<code>DateField</code> é o <code>&lt;input type="date"&gt;</code> com o calendário do Tupik UI; o valor é sempre <code>AAAA-MM-DD</code>. Sem a API de popover, é o campo do navegador.'),
      ),
    ),
    section(
      l('Masked fields', 'Campos com máscara'),
      code(maskCode, 'customer-form.tsx'),
      table(
        l('Masks', 'Máscaras'),
        [l('Mask', 'Máscara'), l('Shows', 'Mostra'), l('Value', 'Valor')],
        [
          ['<code>phone</code>', l('<code>(11) 98765-4321</code>, <code>(11) 3333-4444</code>', '<code>(11) 98765-4321</code>, <code>(11) 3333-4444</code>'), l('<code>11987654321</code>', '<code>11987654321</code>')],
          ['<code>cpf</code>', l('<code>123.456.789-09</code>', '<code>123.456.789-09</code>'), l('<code>12345678909</code>', '<code>12345678909</code>')],
          ['<code>cnpj</code>', l('<code>12.ABC.345/01DE-35</code>', '<code>12.ABC.345/01DE-35</code>'), l('<code>12ABC34501DE35</code>, with the letters of the numbers issued since July 2026', '<code>12ABC34501DE35</code>, com as letras dos números emitidos desde julho de 2026')],
          ['<code>cep</code>', l('<code>01310-100</code>', '<code>01310-100</code>'), l('<code>01310100</code>', '<code>01310100</code>')],
          ['<code>currency</code>', l('<code>1.234,56</code>', '<code>1.234,56</code>'), l('<code>123456</code>, in cents, never negative', '<code>123456</code>, em centavos, nunca negativo')],
        ],
      ),
      p(
        'A form sends the formatted text; <code>masks.cpf.clean(text)</code> takes the punctuation out. A mask does not check verification digits or whether the value is complete: validate that in your schema. <code>patternMask(\'AAA-0*00\')</code> and <code>currencyMask()</code> make others.',
        'Um formulário envia o texto formatado; <code>masks.cpf.clean(texto)</code> tira a pontuação. A máscara não confere dígito verificador nem se o valor está completo: valide isso no seu schema. <code>patternMask(\'AAA-0*00\')</code> e <code>currencyMask()</code> criam outras.',
      ),
    ),
    section(
      l('Form errors and toasts', 'Erros de formulário e avisos'),
      code(formCode, 'customer-form.tsx'),
      p(
        '<code>setErrors</code> takes an object, a <code>Map</code> or pairs of field name and message. <code>formErrorsFrom</code> reads <code>errors</code> from the body of a 400 or 422, as messages by field or as a list of issues, which is what a Tupik route answers. It returns <code>null</code> when there are none. A toast or an error set before the script is ready waits for it.',
        'O <code>setErrors</code> aceita um objeto, um <code>Map</code> ou pares de nome do campo e mensagem. O <code>formErrorsFrom</code> lê <code>errors</code> do corpo de um 400 ou 422, como mensagens por campo ou como lista de problemas, que é o que uma rota Tupik responde. Ele devolve <code>null</code> quando não há nenhum. Um aviso ou um erro que chega antes do script espera por ele.',
      ),
      note(
        '<code>formErrorsFrom</code> runs only in the browser: the package is <code>\'use client\'</code>, so a Server Action cannot call it. Return the body from the action and read it in the component.',
        'O <code>formErrorsFrom</code> roda só no navegador: o pacote é <code>\'use client\'</code>, então uma Server Action não pode chamá-lo. Devolva o corpo pela action e leia no componente.',
      ),
    ),
    section(
      l('Events', 'Eventos'),
      code(eventsCode, 'code.tsx'),
      p(
        'The name of the event gives the type of its <code>detail</code>. The hook listens on the document, uses the newest handler and stops with the component. Every name is in <code>TupikEventMap</code>.',
        'O nome do evento dá o tipo do <code>detail</code>. O hook ouve no documento, usa o handler mais novo e para junto com o componente. Todos os nomes estão em <code>TupikEventMap</code>.',
      ),
      note(
        'Fields that the script draws, such as the one-time code and tags, add elements of their own: do not change the children of that element from React. One that enters the page later is drawn at the first touch, or at once after <code>document.dispatchEvent(new Event(\'tk:init\'))</code>.',
        'Campos que o script desenha, como o de código de uso único e o de tags, acrescentam elementos próprios: não mude os filhos desse elemento pelo React. Um que entra depois na página é desenhado no primeiro toque, ou na hora com <code>document.dispatchEvent(new Event(\'tk:init\'))</code>.',
      ),
    ),
  ],
};

export const uiReactGuides: readonly ContentGuide[] = [uiReact];
