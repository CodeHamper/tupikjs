// Configuração do Tupik UI.
// Tudo que o build gera (tokens, paletas, utilitários e variantes) sai daqui.
// Mude um valor, rode `npm run build` e o dist/ sai atualizado.

export default {
  // Pontos de quebra (mobile first). Usados pelos prefixos sm:, md:, lg:, xl:.
  breakpoints: {
    sm: '40rem', // 640px
    md: '48rem', // 768px
    lg: '64rem', // 1024px
    xl: '80rem', // 1280px
  },

  // Escala de espaço: o número vezes --tk-spacing (0.25rem por padrão).
  // p-4 = 1rem, gap-6 = 1.5rem, mt-12 = 3rem.
  spacing: ['0', 'px', '0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4', '5', '6', '7', '8', '9', '10', '11', '12', '14', '16', '20', '24', '28', '32', '40', '48'],

  // Tokens soltos no :root. Viram --tk-<nome>.
  root: {
    // Marca: troque só o matiz (0 a 360) e a saturação para mudar a identidade inteira.
    'brand-h': '228',
    'brand-c': '0.16',
    'accent-h': '80',
    'accent-c': '0.16',
    'neutral-h': '250',
    'neutral-c': '0.014',

    // Densidade: tudo que usa a escala de espaço multiplica este valor.
    spacing: '0.25rem',
    // Personalidade das bordas: 0 = reto, 1 = padrão, 1.5 = arredondado.
    'radius-scale': '1',

    'font-sans': '"Archivo", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    'font-display': 'var(--tk-font-sans)',
    'font-serif': 'ui-serif, Georgia, Cambria, "Times New Roman", serif',
    'font-mono': '"IBM Plex Mono", ui-monospace, SFMono-Regular, "Cascadia Code", Menlo, Consolas, monospace',

    'radius-xs': 'calc(0.125rem * var(--tk-radius-scale))',
    'radius-sm': 'calc(0.25rem * var(--tk-radius-scale))',
    'radius-md': 'calc(0.375rem * var(--tk-radius-scale))',
    'radius-lg': 'calc(0.5rem * var(--tk-radius-scale))',
    'radius-xl': 'calc(0.75rem * var(--tk-radius-scale))',
    'radius-2xl': 'calc(1rem * var(--tk-radius-scale))',
    'radius-3xl': 'calc(1.5rem * var(--tk-radius-scale))',
    'radius-full': '9999px',
    'radius-control': 'var(--tk-radius-lg)',
    'radius-card': 'var(--tk-radius-xl)',

    // Sombras em camadas: contato (1-2px), luz ambiente (difusa) e chave (mais alta e fraca).
    'shadow-xs': '0 1px 1px 0 var(--tk-shadow-color), 0 1px 2px 0 var(--tk-shadow-color)',
    'shadow-sm': '0 1px 2px 0 var(--tk-shadow-color), 0 2px 6px -2px var(--tk-shadow-color)',
    'shadow-md': '0 1px 2px var(--tk-shadow-color), 0 8px 20px -6px var(--tk-shadow-color), 0 3px 6px -3px var(--tk-shadow-color)',
    'shadow-lg': '0 2px 4px var(--tk-shadow-color), 0 18px 36px -12px var(--tk-shadow-color-strong), 0 6px 12px -6px var(--tk-shadow-color)',
    'shadow-xl': '0 3px 6px var(--tk-shadow-color), 0 32px 64px -18px var(--tk-shadow-color-strong), 0 10px 20px -10px var(--tk-shadow-color)',
    // Luz de borda: realce de 1px no topo de superfícies elevadas (light: branco; dark: fio de luz).
    'shadow-inset': 'inset 0 1px 0 0 var(--tk-highlight)',

    'ease-out': 'cubic-bezier(0.22, 1, 0.36, 1)',
    'ease-in-out': 'cubic-bezier(0.65, 0, 0.35, 1)',
    'ease-spring': 'cubic-bezier(0.34, 1.32, 0.64, 1)',
    duration: '160ms',
    'duration-slow': '320ms',

    container: '72rem',
    measure: '68ch',
  },

  // Escala tipográfica: [tamanho, altura de linha].
  fontSizes: {
    xs: ['0.75rem', '1rem'],
    sm: ['0.875rem', '1.25rem'],
    base: ['1rem', '1.5rem'],
    lg: ['1.125rem', '1.75rem'],
    xl: ['1.25rem', '1.75rem'],
    '2xl': ['1.5rem', '2rem'],
    '3xl': ['1.875rem', '2.25rem'],
    '4xl': ['2.25rem', '2.5rem'],
    '5xl': ['3rem', '1.1'],
    '6xl': ['3.75rem', '1.05'],
    '7xl': ['4.5rem', '1'],
  },

  maxWidths: {
    xs: '20rem', sm: '24rem', md: '28rem', lg: '32rem', xl: '36rem', '2xl': '42rem',
    '3xl': '48rem', '4xl': '56rem', '5xl': '64rem', '6xl': '72rem', '7xl': '80rem',
    prose: 'var(--tk-measure)', full: '100%', none: 'none',
  },

  colors: {
    steps: [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950],
    // Luminosidade (OKLCH) e fator de croma de cada degrau.
    chromaticL: [0.971, 0.936, 0.885, 0.808, 0.718, 0.637, 0.556, 0.482, 0.413, 0.356, 0.262],
    chromaticC: [0.13, 0.26, 0.45, 0.7, 0.9, 1, 1, 0.9, 0.75, 0.6, 0.45],
    neutralL: [0.985, 0.967, 0.928, 0.872, 0.707, 0.551, 0.446, 0.373, 0.279, 0.208, 0.145],
    neutralC: [0.3, 0.5, 0.8, 1, 1.2, 1.4, 1.4, 1.3, 1.2, 1, 0.8],
    // h/c como string = token ajustável em tempo de execução; número = fixo.
    palettes: {
      neutral: { kind: 'neutral', h: 'var(--tk-neutral-h)', c: 'var(--tk-neutral-c)' },
      brand: { h: 'var(--tk-brand-h)', c: 'var(--tk-brand-c)' },
      accent: { h: 'var(--tk-accent-h)', c: 'var(--tk-accent-c)' },
      success: { h: 152, c: 0.15 },
      warning: { h: 72, c: 0.16 },
      danger: { h: 25, c: 0.2 },
      info: { h: 238, c: 0.14 },
    },
  },

  // Marcas prontas: <html data-brand="violet">. Só trocam matiz e croma.
  brandPresets: {
    signal: { h: 228, c: 0.16 },
    violet: { h: 292, c: 0.2 },
    emerald: { h: 162, c: 0.14 },
    rose: { h: 12, c: 0.19 },
    ember: { h: 42, c: 0.17 },
    graphite: { h: 260, c: 0.03 },
  },

  // Tokens semânticos por tema. Componentes só usam estes.
  // No tema claro, primary e border-strong sobem um degrau pelo contraste:
  // brand-600 fica em ~4,1:1 sobre o papel (abaixo do AA para texto) e
  // neutral-300 em ~1,5:1 (abaixo dos 3:1 de fronteira de controle).
  themes: {
    light: {
      canvas: 'var(--tk-neutral-50)',
      surface: 'oklch(1 0 0)',
      'surface-2': 'var(--tk-neutral-100)',
      'surface-3': 'var(--tk-neutral-200)',
      border: 'var(--tk-neutral-200)',
      'border-strong': 'var(--tk-neutral-500)',
      fg: 'var(--tk-neutral-950)',
      'fg-muted': 'var(--tk-neutral-600)',
      'fg-subtle': 'color-mix(in oklch, var(--tk-neutral-500) 70%, var(--tk-neutral-600))',
      primary: 'var(--tk-brand-700)',
      'primary-hover': 'var(--tk-brand-800)',
      'primary-soft': 'var(--tk-brand-50)',
      'primary-soft-fg': 'var(--tk-brand-700)',
      'on-primary': 'oklch(1 0 0)',
      'on-danger': 'oklch(1 0 0)',
      ring: 'var(--tk-brand-600)',
      inverse: 'var(--tk-neutral-950)',
      'on-inverse': 'var(--tk-neutral-50)',
      success: 'var(--tk-success-600)',
      'success-soft': 'var(--tk-success-50)',
      'success-fg': 'var(--tk-success-800)',
      warning: 'var(--tk-warning-500)',
      'warning-soft': 'var(--tk-warning-50)',
      'warning-fg': 'var(--tk-warning-800)',
      danger: 'var(--tk-danger-600)',
      'danger-soft': 'var(--tk-danger-50)',
      'danger-fg': 'var(--tk-danger-700)',
      info: 'var(--tk-info-600)',
      'info-soft': 'var(--tk-info-50)',
      'info-fg': 'var(--tk-info-800)',
      // Realce de código: o <pre> usa o fundo invertido (escuro no tema claro), então os tons são claros.
      'code-keyword': 'var(--tk-brand-300)',
      'code-string': 'var(--tk-success-300)',
      'code-number': 'var(--tk-warning-300)',
      'code-comment': 'var(--tk-neutral-400)',
      'code-type': 'var(--tk-info-300)',
      'code-function': 'var(--tk-accent-300)',
      'code-macro': 'var(--tk-danger-300)',
      'code-attribute': 'var(--tk-info-200)',
      overlay: 'oklch(0.2 0.02 var(--tk-neutral-h) / 0.45)',
      'shadow-color': 'oklch(0.25 0.03 var(--tk-neutral-h) / 0.07)',
      'shadow-color-strong': 'oklch(0.25 0.03 var(--tk-neutral-h) / 0.13)',
      highlight: 'oklch(1 0 0 / 0.9)',
    },
    dark: {
      // Tinta profunda (matiz 250): o fundo quase preto-azulado, e cada superfície sobe um degrau.
      canvas: 'oklch(0.15 0.028 var(--tk-neutral-h))',
      surface: 'oklch(0.195 0.03 var(--tk-neutral-h))',
      'surface-2': 'oklch(0.235 0.032 var(--tk-neutral-h))',
      'surface-3': 'oklch(0.275 0.034 var(--tk-neutral-h))',
      // Divisórias em branco com pouca opacidade. A borda de controle (botão, campo, caixa) é um cinza sólido:
      // com opacidade ela fica abaixo de 3:1 sobre a superfície e o controle some.
      border: 'oklch(1 0 0 / 0.08)',
      'border-strong': 'var(--tk-neutral-500)',
      fg: 'var(--tk-neutral-50)',
      'fg-muted': 'var(--tk-neutral-400)',
      // neutral-500 puro dava 4,1:1 no canvas e 3,8:1 nas superfícies; a mistura passa 4,5:1 nos dois e segue abaixo do fg-muted.
      'fg-subtle': 'color-mix(in oklch, var(--tk-neutral-400) 55%, var(--tk-neutral-500))',
      primary: 'var(--tk-brand-400)',
      'primary-hover': 'var(--tk-brand-300)',
      'primary-soft': 'color-mix(in oklch, var(--tk-brand-400) 16%, transparent)',
      'primary-soft-fg': 'var(--tk-brand-300)',
      'on-primary': 'var(--tk-neutral-950)',
      'on-danger': 'var(--tk-neutral-950)',
      ring: 'var(--tk-brand-400)',
      inverse: 'var(--tk-neutral-50)',
      'on-inverse': 'var(--tk-neutral-950)',
      success: 'var(--tk-success-400)',
      'success-soft': 'color-mix(in oklch, var(--tk-success-400) 15%, transparent)',
      'success-fg': 'var(--tk-success-300)',
      warning: 'var(--tk-warning-300)',
      'warning-soft': 'color-mix(in oklch, var(--tk-warning-300) 15%, transparent)',
      'warning-fg': 'var(--tk-warning-300)',
      danger: 'var(--tk-danger-400)',
      'danger-soft': 'color-mix(in oklch, var(--tk-danger-400) 16%, transparent)',
      'danger-fg': 'var(--tk-danger-300)',
      info: 'var(--tk-info-400)',
      'info-soft': 'color-mix(in oklch, var(--tk-info-400) 15%, transparent)',
      'info-fg': 'var(--tk-info-300)',
      // No tema escuro o <pre> fica claro: tons escuros para o realce.
      'code-keyword': 'var(--tk-brand-700)',
      'code-string': 'var(--tk-success-700)',
      'code-number': 'var(--tk-warning-700)',
      'code-comment': 'var(--tk-neutral-600)',
      'code-type': 'var(--tk-info-700)',
      'code-function': 'var(--tk-accent-700)',
      'code-macro': 'var(--tk-danger-700)',
      'code-attribute': 'var(--tk-info-800)',
      overlay: 'oklch(0.08 0.01 var(--tk-neutral-h) / 0.65)',
      'shadow-color': 'oklch(0.05 0.02 var(--tk-neutral-h) / 0.35)',
      'shadow-color-strong': 'oklch(0.05 0.02 var(--tk-neutral-h) / 0.55)',
      highlight: 'oklch(1 0 0 / 0.07)',
    },
  },
};
