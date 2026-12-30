# AGENTS.md: como gerar interfaces com Tupik UI

Instruções para agentes de IA (e pessoas) que criam telas com Tupik UI.
Copie este arquivo para a raiz do seu projeto, ou cole o conteúdo nas instruções do seu editor.
Documentação completa: https://tupik.org/ui/ (índice para agentes: https://tupik.org/ui/llms.txt).

## 1. Antes de escrever

1. Identifique o tipo de tela e **parta do template mais próximo** (`templates/` do pacote `@tupik/ui-blocks` ou https://tupik.org/ui/docs/templates/):
   landing.html (marketing, preços), dashboard.html (painel, listas, tabelas), settings.html (formulários longos, abas),
   login.html (entrar, cadastro), blog-post.html (artigo, documentação, termos).
2. Leia a página da doc de cada componente que vai usar (versão Markdown: `https://tupik.org/ui/docs/<pagina>.md`).
3. Toda classe usada precisa existir em `dist/classes.txt`. **Não invente classe.**

## 2. Ordem de preferência

1. **Componente** (`btn`, `card`, `table`, `stat`, `modal`, `tabs`, `alert`, `app-shell`...): traz cor, espaço, estados e acessibilidade. Padrões de marketing (`hero`, `price-card`, `footer`...) vivem só no `@tupik/ui-blocks` (`blocks.css` depois do `ui.css`), com classes em `node_modules/@tupik/ui-blocks/dist/classes.txt`.
2. **Primitiva de layout**: `container`, `section`, `stack`, `cluster`, `grid-auto`, `split`, `with-sidebar`, `cover`.
3. **Utilitário** para o ajuste fino: `mt-8`, `md:grid-cols-3`, `text-muted`, `hidden lg:block`.
4. CSS novo só se nada acima resolver: dentro de `@layer tk.components { }` e usando apenas tokens `var(--tk-*)`.

## 3. Regras de design (obrigatórias)

- **Uma `btn-primary` por área** (seção, card, modal). Demais ações: `btn`, `btn-ghost`, `btn-link`.
- **Cores só por tokens semânticos**: `text-fg`, `text-muted`, `text-subtle`, `bg-canvas`, `bg-surface`, `bg-surface-2`, `bg-primary`, `bg-primary-soft`, `border-subtle`, `border-strong`, `text-success|warning|danger|info`.
  Nunca hex, rgb, hsl nem `style` de cor. Paleta (`bg-brand-100`) só para detalhe decorativo.
- **Orçamento de cor**: neutros + uma cor de marca + status. Gradiente em no máximo um elemento por página.
- **Hierarquia** (padrões do `@tupik/ui-blocks`): `eyebrow` > `display` (herói) / `headline` (seção) / `title` (bloco) > `lead` > texto. No máximo três tamanhos por bloco.
- **Espaço**: só a escala (`p-4`, `gap-6`...). Mais espaço entre seções (`section`) do que dentro delas (`stack`). Prefira `gap` a margens.
- **Alinhamento**: à esquerda por padrão. Centralize só herói curto, cabeçalho de seção (`section-header-center`, do `@tupik/ui-blocks`) e chamada final.
- **Conteúdo real**: textos específicos em português, números com formato brasileiro (R$ 1.200,00; 12/03/2026). Nada de lorem ipsum, "Título aqui", números redondos inventados ou emoji como ícone.
- **Ícones**: SVG de traço com `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">`, nomes e caminhos no pacote `@tupik/ui-icons` (sprite em https://tupik.org/ui/assets/icons.svg, galeria em https://tupik.org/ui/docs/icons/).
- **Estados**: onde há dados, desenhe vazio (`empty`), carregando (`skeleton`, `aria-busy="true"`) e erro (`alert-danger`, `aria-invalid="true"` + `field-error`; os marcadores `[data-field-error]`/`[data-error-for]` do `enhanceForms` já recebem o mesmo estilo).
- **Estado por atributo, não por classe**: `aria-current="page"`, `aria-selected`, `aria-pressed`, `aria-invalid`, `aria-busy`, `disabled`, `data-trend="up|down"`.
- **Conversa com assistente** (página Conversa e assistente da doc): `<div role="log" aria-label="…"><ol class="chat">…</ol></div>` (o `role="log"` no invólucro, nunca no `<ol>`) com `message` e `data-role="user|assistant|system"`; resposta chegando com `aria-busy="true"`, falha com `data-state="error"`, espera com `typing`. Etapas do assistente em `tool-call` com `data-state="running|done|error"` e o estado escrito em `tool-call-status`. Afirmação com `citation` apontando para uma `source` da lista `sources`. Caixa de escrever: `<form class="composer" data-composer>` com `composer-input`, rótulo no textarea e um só botão primário.
- **Estado ao vivo**: `status` com `data-status` e texto (nunca o ponto sozinho); trilha sem quantidade conhecida usa `progress progress-indeterminate` sem `aria-valuenow`; valor conferido usa `data-valid="true"` + `field-success`; ação indisponível num menu fica visível com `aria-disabled="true"`.
- **Carregamento**: forma conhecida (lista, tabela, cartão) usa `skeleton`; quantidade conhecida usa `progress`; o resto usa `loading` com `role="status"` e texto visível (`loading-inline` na linha; `loading-overlay` dentro de `loading-region` para atualizar o que já está na tela, com `inert` no conteúdo e `aria-busy="true"` na região). Troca de página ou de tela: uma `loading-bar` só, com `role="progressbar"`, `aria-label`, sem `aria-valuenow`, e `hidden` quando parada. `spinner` sozinho só dentro de outro componente. Nunca cubra a página inteira.
- **Copiar**: `<button type="button" data-copy="#id">` (ou `data-copy-text`); não escreva script próprio para isso.
- **Responsivo**: escreva para 375px e acrescente `sm:`, `md:`, `lg:`, `xl:`. Tabelas dentro de `table-wrap`. Nada pode rolar na horizontal.
- **Scripts**: `@tupik/ui/js` (`ui.js`) traz os comportamentos gerais; `@tupik/ui/js/data` (`data.min.js`) traz só a tabela de dados, `@tupik/ui/js/mask` (`mask.min.js`) traz só as máscaras de campo (`input[data-mask]`) e `@tupik/ui/js/qr` (`qr.min.js`) traz só o gerador de código QR (`TupikUI.qr`); todos funcionam com ou sem o `ui.js` (e um sem o outro). Carregue o de dados apenas em páginas com `table[data-tk-table]`, o de máscaras apenas em páginas com campos mascarados e o de QR apenas onde houver código QR. As fontes legíveis são `@tupik/ui/js/readable`, `@tupik/ui/js/data/readable`, `@tupik/ui/js/mask/readable` e `@tupik/ui/js/qr/readable`.
- **Código QR**: `TupikUI.qr.svg(texto, { label })` devolve um `<svg>` pronto (com `role="img"`, `aria-label` e `<title>`); no servidor, `TupikUI.qr.svgMarkup(texto)` devolve o mesmo SVG como texto, já escapado. Opções: `ecc` (`'L'`, `'M'` padrão, `'Q'`, `'H'`), `scale` (px por módulo, padrão 4), `margin` (zona de silêncio em módulos, padrão 4), `color` (`#000`), `background` (`#fff`; `'transparent'` tira o fundo) e `label` (padrão: o próprio texto, com caracteres de controle trocados por espaço; um `label` explícito com controle é recusado). Só `undefined` vale o padrão: `null` em qualquer opção lança `TypeError`. Mantenha módulo escuro sobre fundo claro, também no tema escuro: código invertido falha em muitos leitores. Não monte o SVG à mão nem use `innerHTML` com o texto.
- **Embutido em outra página**: se o Tupik UI vai dentro de um site que não é seu (widget, região de um painel), troque `@tupik/ui/css/base` por `@tupik/ui/css/base/scoped` e ponha `class="tk-scope"` no elemento que envolve a região. O reset, a tipografia e o layout (`container`, `stack`...) valem só dentro dele; `data-theme` e `data-brand` podem ir no próprio `.tk-scope`. As classes de layout valem nos descendentes, não no próprio `.tk-scope` (`<div class="tk-scope stack">` não vira pilha: ponha a `stack` num elemento de dentro). O `color-scheme` também fica só na região: os tokens dessa entrada trocam o `color-scheme` de `:root`, `[data-theme]` e `[data-brand]` por `--tk-color-scheme`, e só `.tk-scope` (e os temas dentro dele) o aplica, então o `<meta name="color-scheme">` da página continua valendo fora dela. Os grupos de componentes e os utilitários continuam iguais (são por classe).
- **Tema**: tudo precisa funcionar com `data-theme="dark"`; isso acontece sozinho se as regras de cor forem seguidas.
- **Efeitos** (`effects.css`, página Efeitos da doc): vidro (`surface-glass`), borda com gradiente (`border-gradient`), feixe na borda (`border-beam`), fundos (`bg-grid`, `bg-dots`, `bg-mesh`, `bg-noise`, `glow`), escolha em pílula (`segmented`), texto com linha (`divider-label`), texto com brilho (`text-shimmer`) e brilho no botão (`btn-shine`). No máximo um efeito chamativo por área; `border-beam` só em um item em destaque; nunca em cada item de uma lista de cartões.
- **Movimento**: entradas ao rolar são do `@tupik/ui-motion` (`data-motion`); o `@tupik/ui` não observa elementos nem persegue o ponteiro. Toda animação e toda transição de entrada tem bloco `prefers-reduced-motion`. Estado (selecionado, aberto, erro) aparece também sem a animação. Entradas de janelas (`dialog`, `drawer`, `popover`, `dropdown-menu`, `toast`) usam `@starting-style`; sem suporte, o elemento só aparece.

- **Qual sobreposição**: decisão curta em `modal`; detalhe de um item em `modal drawer`; menu do app no celular em `modal drawer drawer-start`; filtros e escolhas curtas no celular em `modal sheet`; buscar página ou ação em `modal command`; explicação ao lado do botão em `popover`. Nunca uma dentro da outra (o calendário do campo de data pode).
- **Hierarquia e painéis**: três níveis ou mais em `tree` (escreva só `<ul>`/`<li>`, sem ARIA: o `ui.js` põe); lista e detalhe com largura ajustável em `resizable`; itens que se pode pular em `carousel`, nunca com avanço automático.

## 4. Acessibilidade mínima

- `<html lang="pt-BR">`, um `h1`, títulos em ordem, `<main id="conteudo">` e `<a class="skip-link" href="#conteudo">`.
- `label` com `for`/`id` em todo campo; placeholder não é rótulo; erro com `aria-describedby`.
- Botão só de ícone com `aria-label`; ícone decorativo com `aria-hidden="true"`.
- Abas com `role="tablist|tab|tabpanel"`, `aria-controls`, `aria-selected`; modal com `<dialog class="modal">`.
- **Foco no modal**: o `ui.js` põe o foco dentro ao abrir (`data-open` ou `showModal()`) e o devolve a quem abriu ao fechar; não escreva isso à mão. Marque o campo principal com `data-autofocus`; sem ele vale o primeiro controle que não fecha (num grupo de rádios, o marcado). Confirmação que apaga algo leva `data-confirm` no `<dialog>`: o foco começa em Cancelar, o primeiro `data-close` que não seja `btn-primary`, `btn-danger` nem marcado com `data-confirm`; o botão que apaga leva sempre uma dessas marcas. Feche o diálogo antes de tirá-lo da página.
- **Erro de formulário**: o app chama `window.TupikUI.setErrors(form, { campo: 'mensagem' })` depois de um 400/422 ou da própria validação, e `window.TupikUI.clearErrors(form)` quando dá certo; nada roda sozinho. O script marca `aria-invalid`, liga a mensagem (`<p data-error-for="campo"></p>` depois do campo) e move o foco. Para listar tudo no topo: `<div class="alert alert-danger block" data-error-summary hidden>`; sem ele, a mensagem de um nome sem campo não aparece. `errors` pode ser objeto, `Map` ou pares `[nome, mensagem]`, com um texto ou um array de textos por campo; uma lista de objetos precisa ser convertida. Com `enhanceForms` do `@tupik/pages`, não use os dois no mesmo formulário.

## 5. Campos especiais (copiar assim)

Cada um é um campo nativo que funciona sem JS; o `ui.js` desenha o resto. Sempre com rótulo e botões `type="button"`.

```html
<!-- Código de uso único: text + inputmode, nunca type="number". Evento tk:otp-complete {value}. -->
<label class="label" for="codigo">Código</label>
<div class="otp" data-otp><input id="codigo" class="input otp-input" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>

<!-- Número com botões: no limite o botão ganha aria-disabled. -->
<label class="label" for="qtd">Quantidade</label>
<div class="stepper" data-stepper>
  <button type="button" class="stepper-button" data-step="-1" aria-label="Menos">−</button>
  <input id="qtd" class="input" type="number" min="1" max="10" value="1">
  <button type="button" class="stepper-button" data-step="1" aria-label="Mais">+</button>
</div>

<!-- Faixa dupla: cada input com rótulo; <output for> mostra o valor. -->
<div class="range-dual" data-range-dual style="--from: 20%; --to: 70%">
  <input id="de" type="range" class="range" min="0" max="100" value="20" aria-label="Preço mínimo">
  <input id="ate" type="range" class="range" min="0" max="100" value="70" aria-label="Preço máximo">
</div>
<output for="de"></output> a <output for="ate"></output>

<!-- Senha com mostrar/ocultar. -->
<label class="label" for="senha">Senha</label>
<div class="password">
  <input id="senha" class="input" type="password" autocomplete="current-password">
  <button type="button" class="password-toggle" data-password-toggle aria-pressed="false" aria-label="Mostrar senha"></button>
</div>

<!-- Estrelas para votar: rádios num fieldset. -->
<fieldset><legend>Sua nota</legend>
  <div class="rating">
    <input type="radio" id="n1" name="nota" value="1"><label for="n1"><span class="sr-only">1 estrela</span></label>
    <!-- … até 5 -->
  </div>
</fieldset>

<!-- Tags: data-max="0" não aceita nenhuma; evento tk:tags {values}. -->
<div class="tag-input" data-tag-input data-name="tags" data-max="5"><input aria-label="Tags, separe com vírgula"></div>

<!-- Envio de arquivos: soltar troca a seleção; fora do accept sai em tk:files-rejected {names}. -->
<label class="dropzone" data-dropzone data-file-list="anexos">
  <input type="file" class="sr-only" accept=".pdf,image/*" multiple>
  <span class="dropzone-title">Solte os arquivos aqui</span>
  <span class="dropzone-action">ou escolha no computador</span>
</label>
<ul id="anexos" class="file-list"></ul>

<!-- Data: o input nativo guarda AAAA-MM-DD; o script desenha o calendário. Não escreva o .calendar à mão. -->
<label class="label" for="entrega">Data da entrega</label>
<div class="date-field" data-date-field data-disabled-days="0,6"><input id="entrega" class="input" type="date" min="2026-12-07"></div>

<!-- Combobox que filtra enquanto se digita; sem data-combobox-filter, quem filtra é a aplicação. -->
<label class="label" for="cidade">Cidade</label>
<div data-combobox data-combobox-filter>
  <input id="cidade" class="input" role="combobox" aria-expanded="false" aria-controls="cidades" aria-autocomplete="list" autocomplete="off">
  <div id="cidades" role="listbox" aria-label="Cidades" hidden><div role="option">Recife</div><div role="option">São Paulo</div></div>
</div>

<!-- Campo com máscara: precisa de @tupik/ui/js/mask (mask.min.js), com ou sem ui.js; carregue só em páginas com campos mascarados.
     Use type text/tel/search, nunca number; inputmode e autocomplete são seus. Valores: cpf, cnpj, cep, phone, money
     ou padrão com 0 (dígito), A (letra) e separadores (00000-000, AA-0000). Formata o valor existente ao carregar e
     ignora caracteres inválidos; o formulário envia o texto formatado. money não põe R$: use .input-addon. Sem
     validação de comprimento nem de dígito verificador. Campos inseridos depois: dispare tk:init para formatar o valor
     que já veio no HTML. -->
<label class="label" for="cpf">CPF</label>
<input class="input" id="cpf" type="text" inputmode="numeric" maxlength="14" data-mask="cpf">

<label class="label" for="total">Valor</label>
<div class="input-group">
  <span class="input-addon">R$</span>
  <input class="input" id="total" type="text" inputmode="numeric" data-mask="money">
</div>
```

## 6. Componentes de aplicação (copiar assim)

```html
<!-- Paleta de comandos. Destino é <a>, ação é <button>, os dois com role="option". Atalho sempre com mod ou alt. Evento tk:command {value, item}. -->
<button type="button" class="btn" data-open="paleta" data-hotkey="mod+k">Buscar <kbd>Ctrl K</kbd></button>
<dialog class="modal command" id="paleta" data-command aria-label="Paleta de comandos">
  <div class="command-search">
    <input class="command-input" type="text" role="combobox" aria-expanded="true" aria-controls="paleta-lista" aria-label="Buscar páginas e ações" autocomplete="off">
    <button type="button" class="close" data-close aria-label="Fechar">×</button>
  </div>
  <div class="command-list" id="paleta-lista" role="listbox" aria-label="Resultados">
    <div role="group" aria-labelledby="paleta-ir">
      <p class="command-group" id="paleta-ir">Ir para</p>
      <a class="command-item" role="option" href="/clientes">Clientes</a>
      <button type="button" class="command-item" role="option" data-value="nova" data-keywords="fatura">Nova cobrança</button>
    </div>
  </div>
  <p class="command-empty" hidden>Nada encontrado.</p>
</dialog>

<!-- Folha inferior: mesma estrutura do modal. -->
<dialog class="modal sheet" id="filtros" aria-labelledby="filtros-t">…modal-header, modal-body, modal-footer…</dialog>

<!-- Árvore: .tree-item é a primeira coisa de cada <li>. Eventos tk:tree-select {value} e tk:tree-toggle {value, expanded}. -->
<ul class="tree" data-tree aria-label="Arquivos">
  <li data-value="contratos" data-expanded="false">
    <span class="tree-item">Contratos</span>
    <ul><li data-value="padaria"><span class="tree-item">padaria.pdf</span></li></ul>
  </li>
</ul>

<!-- Painéis: --pane é o tamanho do primeiro. Evento tk:resize {value}. -->
<div class="resizable" data-resizable data-min="25" data-max="65" style="--pane: 38%">
  <div class="resizable-pane" id="lista">…</div>
  <div class="resizable-handle" role="separator" aria-controls="lista" aria-label="Redimensionar a lista"></div>
  <div class="resizable-pane">…</div>
</div>

<!-- Carrossel: --slide é a largura de cada item. -->
<section class="carousel" data-carousel aria-label="Fotos" style="--slide: 85%">
  <ul class="carousel-track" tabindex="0" aria-label="Fotos"><li>…</li><li>…</li></ul>
  <div class="carousel-controls">
    <p class="carousel-status" aria-live="polite"></p>
    <button type="button" class="btn btn-icon" data-carousel-step="-1" aria-label="Foto anterior">‹</button>
    <button type="button" class="btn btn-icon" data-carousel-step="1" aria-label="Próxima foto">›</button>
  </div>
</section>
```

```html
<!-- Carregamento: região, linha, atualização de um conteúdo e barra da página. -->
<div class="loading" role="status">Carregando cobranças…</div>
<p class="loading loading-inline" role="status">Salvando…</p>
<div class="loading-region" aria-busy="true">
  <div inert>…conteúdo atual…</div>
  <div class="loading loading-overlay" role="status">Atualizando…</div>
</div>
<div class="loading-bar" role="progressbar" aria-label="Carregando a página" hidden></div>
```

```html
<!-- Tabela de dados: precisa de @tupik/ui/js/data (data.min.js com defer). Clique em .th-sort: crescente, decrescente, ordem original.
     Eventos na tabela: tupik:sort {column, direction}, tupik:selection {keys} e tupik:page {page}. Com data-tk-table="remote" o script
     não move linhas nem navega: a aplicação responde aos eventos. A página atual fica em data-page na .pagination; se a aplicação
     redesenhar os links, marque a atual com aria-current="page". Não use th[data-sortable] (é do ui.js) na mesma tabela.
     Data escrita para pessoas leva data-value em ISO. data-label é o nome da coluna no celular (data-responsive). -->
<div class="table-bulk-bar" data-tk-for="cobrancas" hidden><strong data-selected-count>0</strong> selecionadas <button class="btn btn-sm" type="button">Enviar lembrete</button></div>
<div class="table-wrap">
  <table class="table" id="cobrancas" data-tk-table data-responsive data-live-ascending="Ordenado por {column}, crescente" data-live-descending="Ordenado por {column}, decrescente" data-live-none="Ordem original">
    <caption class="sr-only">Cobranças de março</caption>
    <thead><tr>
      <th scope="col"><input class="checkbox" type="checkbox" data-tk-select aria-label="Selecionar todas"></th>
      <th scope="col"><button class="th-sort" type="button" data-sort="cliente">Cliente</button></th>
      <th scope="col"><button class="th-sort" type="button" data-sort="vencimento">Vencimento</button></th>
    </tr></thead>
    <tbody>
      <tr data-key="1042">
        <td><input class="checkbox" type="checkbox" data-tk-select aria-label="Selecionar Studio Lume"></td>
        <td data-label="Cliente">Studio Lume</td>
        <td data-label="Vencimento" data-value="2026-03-10">10/03/2026</td>
      </tr>
    </tbody>
  </table>
</div>
<nav class="pagination" data-tk-for="cobrancas" aria-label="Páginas">
  <a class="page-link" data-page="prev" aria-disabled="true" href="?page=1">Anterior</a>
  <a class="page-link" aria-current="page" href="?page=1">1</a>
  <a class="page-link" href="?page=2">2</a>
  <a class="page-link" data-page="next" href="?page=2">Próxima</a>
</nav>
```

## 7. Esqueleto de página

Só com classes do `@tupik/ui`. Numa página de marketing, carregue também o `blocks.css` (`@tupik/ui-blocks`) depois do `ui.css` e troque o
topo por `section-header` com `eyebrow`, `headline` e `lead`.

```html
<!doctype html>
<html lang="pt-BR" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Título · Produto</title>
  <link rel="stylesheet" href="https://tupik.org/ui/assets/ui.css">
</head>
<body>
  <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
  <main id="conteudo">
    <section class="section">
      <div class="container">
        <div class="stack">
          <h1 class="text-4xl font-bold text-balance">Título que diz o benefício</h1>
          <p class="text-lg text-muted">Uma ou duas frases de apoio.</p>
        </div>
        <!-- conteúdo: componentes + primitivas -->
      </div>
    </section>
  </main>
  <script src="https://tupik.org/ui/assets/ui.js" defer></script>
</body>
</html>
```

## 8. Checklist antes de entregar

1. Partiu de qual template? Quais componentes usou?
2. Todas as classes existem em `dist/classes.txt` (zero inventadas).
3. Nenhuma cor fora dos tokens; nenhum `style` além de variáveis documentadas (`--gap`, `--min`, `--value`, `--v`, `--ratio`, `--split`, `--size`, `--from`, `--to`, `--pane`, `--slide`, `--modal-w`).
4. Uma ação primária por área; hierarquia legível de longe.
5. 375px e 1280px sem rolagem horizontal; tema escuro funcionando.
6. Estados vazio, carregando e erro onde há dados; foco visível por teclado.
7. Textos reais em português.
