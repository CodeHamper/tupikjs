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
- **Estados**: onde há dados, desenhe vazio (`empty`), carregando (`skeleton`, `aria-busy="true"`) e erro (`alert-danger`, `aria-invalid="true"` + `field-error`).
- **Estado por atributo, não por classe**: `aria-current="page"`, `aria-selected`, `aria-pressed`, `aria-invalid`, `aria-busy`, `disabled`, `data-trend="up|down"`.
- **Responsivo**: escreva para 375px e acrescente `sm:`, `md:`, `lg:`, `xl:`. Tabelas dentro de `table-wrap`. Nada pode rolar na horizontal.
- **Tema**: tudo precisa funcionar com `data-theme="dark"`; isso acontece sozinho se as regras de cor forem seguidas.
- **Efeitos** (`effects.css`, página Efeitos da doc): vidro (`surface-glass`), borda com gradiente (`border-gradient`), feixe na borda (`border-beam`), fundos (`bg-grid`, `bg-dots`, `bg-mesh`, `bg-noise`, `glow`), escolha em pílula (`segmented`), texto com linha (`divider-label`), texto com brilho (`text-shimmer`) e brilho no botão (`btn-shine`). No máximo um efeito chamativo por área; `border-beam` só em um item em destaque; nunca em cada item de uma lista de cartões.
- **Movimento**: entradas ao rolar são do `@tupik/ui-motion` (`data-motion`); o `@tupik/ui` não observa elementos nem persegue o ponteiro. Toda animação e toda transição de entrada tem bloco `prefers-reduced-motion`. Estado (selecionado, aberto, erro) aparece também sem a animação. Entradas de janelas (`dialog`, `drawer`, `popover`, `dropdown-menu`, `toast`) usam `@starting-style`; sem suporte, o elemento só aparece.

## 4. Acessibilidade mínima

- `<html lang="pt-BR">`, um `h1`, títulos em ordem, `<main id="conteudo">` e `<a class="skip-link" href="#conteudo">`.
- `label` com `for`/`id` em todo campo; placeholder não é rótulo; erro com `aria-describedby`.
- Botão só de ícone com `aria-label`; ícone decorativo com `aria-hidden="true"`.
- Abas com `role="tablist|tab|tabpanel"`, `aria-controls`, `aria-selected`; modal com `<dialog class="modal">`.

## 5. Esqueleto de página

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
        <div class="section-header">
          <span class="eyebrow">Assunto</span>
          <h1 class="headline">Título que diz o benefício</h1>
          <p class="lead">Uma ou duas frases de apoio.</p>
        </div>
        <!-- conteúdo: componentes + primitivas -->
      </div>
    </section>
  </main>
  <script src="https://tupik.org/ui/assets/ui.js" defer></script>
</body>
</html>
```

## 6. Checklist antes de entregar

1. Partiu de qual template? Quais componentes usou?
2. Todas as classes existem em `dist/classes.txt` (zero inventadas).
3. Nenhuma cor fora dos tokens; nenhum `style` além de variáveis documentadas (`--gap`, `--min`, `--value`, `--v`, `--ratio`, `--split`, `--size`).
4. Uma ação primária por área; hierarquia legível de longe.
5. 375px e 1280px sem rolagem horizontal; tema escuro funcionando.
6. Estados vazio, carregando e erro onde há dados; foco visível por teclado.
7. Textos reais em português.
