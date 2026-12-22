// Generated from packages/ui/ui.config.mjs by `pnpm --filter @tupik/ui-native generate`. Do not edit.

export const colors = {
  light: {
    canvas: '#f8fafd',
    surface: '#ffffff',
    surface2: '#f1f5f9',
    surface3: '#e2e8ef',
    border: '#e2e8ef',
    borderStrong: '#69737d',
    fg: '#070b0f',
    fgMuted: '#4c555f',
    fgSubtle: '#616a74',
    primary: '#006a9d',
    primaryHover: '#00557e',
    primarySoft: '#e8f9ff',
    primarySoftFg: '#006a9d',
    onPrimary: '#ffffff',
    onDanger: '#ffffff',
    ring: '#0082bc',
    inverse: '#070b0f',
    onInverse: '#f8fafd',
    success: '#008b44',
    successSoft: '#ecfaef',
    successFg: '#005c2a',
    warning: '#c57700',
    warningSoft: '#fff4e7',
    warningFg: '#723c00',
    danger: '#cf2930',
    dangerSoft: '#ffefed',
    dangerFg: '#ad1a23',
    info: '#007cbb',
    infoSoft: '#ebf8ff',
    infoFg: '#00517d',
    overlay: '#0f171f73',
    primaryBorder: '#006a9d33',
    dangerHover: '#ae2127',
    successBorder: '#008b4438',
    warningBorder: '#c5770059',
    dangerBorder: '#cf293038',
    infoBorder: '#007cbb38'
  },
  dark: {
    canvas: '#030c16',
    surface: '#0a1622',
    surface2: '#121f2d',
    surface3: '#1b2938',
    border: '#ffffff14',
    borderStrong: '#69737d',
    fg: '#f8fafd',
    fgMuted: '#99a2ab',
    fgSubtle: '#838c96',
    primary: '#00b4ea',
    primaryHover: '#69cef9',
    primarySoft: '#00b4ea29',
    primarySoftFg: '#69cef9',
    onPrimary: '#070b0f',
    onDanger: '#070b0f',
    ring: '#00b4ea',
    inverse: '#f8fafd',
    onInverse: '#070b0f',
    success: '#5abc79',
    successSoft: '#5abc7926',
    successFg: '#8bd49f',
    warning: '#edb46b',
    warningSoft: '#edb46b26',
    warningFg: '#edb46b',
    danger: '#ff6e68',
    dangerSoft: '#ff6e6829',
    dangerFg: '#ff9a92',
    info: '#4aaee9',
    infoSoft: '#4aaee926',
    infoFg: '#82caf8',
    overlay: '#010203a6',
    primaryBorder: '#00b4ea33',
    dangerHover: '#d95c57',
    successBorder: '#5abc7938',
    warningBorder: '#edb46b59',
    dangerBorder: '#ff6e6838',
    infoBorder: '#4aaee938'
  }
} as const;

export const brandColors = {
  signal: {
    light: {
      primary: '#006a9d',
      primaryHover: '#00557e',
      primarySoft: '#e8f9ff',
      primarySoftFg: '#006a9d',
      ring: '#0082bc',
      primaryBorder: '#006a9d33'
    },
    dark: {
      primary: '#00b4ea',
      primaryHover: '#69cef9',
      primarySoft: '#00b4ea29',
      primarySoftFg: '#69cef9',
      ring: '#00b4ea',
      primaryBorder: '#00b4ea33'
    }
  },
  violet: {
    light: {
      primary: '#6440b9',
      primaryHover: '#503494',
      primarySoft: '#f5f3ff',
      primarySoftFg: '#6440b9',
      ring: '#7a52dc',
      primaryBorder: '#6440b933'
    },
    dark: {
      primary: '#a88bff',
      primaryHover: '#c2afff',
      primarySoft: '#a88bff29',
      primarySoftFg: '#c2afff',
      ring: '#a88bff',
      primaryBorder: '#a88bff33'
    }
  },
  emerald: {
    light: {
      primary: '#007347',
      primaryHover: '#005c39',
      primarySoft: '#ebfaf2',
      primarySoftFg: '#007347',
      ring: '#008b59',
      primaryBorder: '#00734733'
    },
    dark: {
      primary: '#4bbc8c',
      primaryHover: '#83d4ad',
      primarySoft: '#4bbc8c29',
      primarySoftFg: '#83d4ad',
      ring: '#4bbc8c',
      primaryBorder: '#4bbc8c33'
    }
  },
  rose: {
    light: {
      primary: '#a81f44',
      primaryHover: '#871b36',
      primarySoft: '#ffeff1',
      primarySoftFg: '#a81f44',
      ring: '#c92e55',
      primaryBorder: '#a81f4433'
    },
    dark: {
      primary: '#fb7087',
      primaryHover: '#ff9ba9',
      primarySoft: '#fb708729',
      primarySoftFg: '#ff9ba9',
      ring: '#fb7087',
      primaryBorder: '#fb708733'
    }
  },
  ember: {
    light: {
      primary: '#a13600',
      primaryHover: '#812b00',
      primarySoft: '#fff1ea',
      primarySoftFg: '#a13600',
      ring: '#c04600',
      primaryBorder: '#a1360033'
    },
    dark: {
      primary: '#f27f51',
      primaryHover: '#ffa682',
      primarySoft: '#f27f5129',
      primarySoftFg: '#ffa682',
      ring: '#f27f51',
      primaryBorder: '#f27f5133'
    }
  },
  graphite: {
    light: {
      primary: '#555f6e',
      primaryHover: '#444c58',
      primarySoft: '#f4f5f8',
      primarySoftFg: '#555f6e',
      ring: '#697485',
      primaryBorder: '#555f6e33'
    },
    dark: {
      primary: '#9aa5b5',
      primaryHover: '#b9c1ce',
      primarySoft: '#9aa5b529',
      primarySoftFg: '#b9c1ce',
      ring: '#9aa5b5',
      primaryBorder: '#9aa5b533'
    }
  }
} as const;

export const shadows = {
  light: {
    xs: '0 1px 1px 0 #16233012, 0 1px 2px 0 #16233012',
    sm: '0 1px 2px 0 #16233012, 0 2px 6px -2px #16233012',
    md: '0 1px 2px #16233012, 0 8px 20px -6px #16233012, 0 3px 6px -3px #16233012',
    lg: '0 2px 4px #16233012, 0 18px 36px -12px #16233021, 0 6px 12px -6px #16233012',
    xl: '0 3px 6px #16233012, 0 32px 64px -18px #16233021, 0 10px 20px -10px #16233012'
  },
  dark: {
    xs: '0 1px 1px 0 #00000259, 0 1px 2px 0 #00000259',
    sm: '0 1px 2px 0 #00000259, 0 2px 6px -2px #00000259',
    md: '0 1px 2px #00000259, 0 8px 20px -6px #00000259, 0 3px 6px -3px #00000259',
    lg: '0 2px 4px #00000259, 0 18px 36px -12px #0000028c, 0 6px 12px -6px #00000259',
    xl: '0 3px 6px #00000259, 0 32px 64px -18px #0000028c, 0 10px 20px -10px #00000259'
  }
} as const;

export const space = {
  '0': 0,
  '1': 4,
  '2': 8,
  '3': 12,
  '4': 16,
  '5': 20,
  '6': 24,
  '7': 28,
  '8': 32,
  '9': 36,
  '10': 40,
  '11': 44,
  '12': 48,
  '14': 56,
  '16': 64,
  '20': 80,
  '24': 96,
  '28': 112,
  '32': 128,
  '40': 160,
  '48': 192,
  px: 1,
  '0.5': 2,
  '1.5': 6,
  '2.5': 10,
  '3.5': 14
} as const;

export const radius = {
  xs: 2,
  sm: 4,
  md: 6,
  lg: 8,
  xl: 12,
  '2xl': 16,
  '3xl': 24,
  full: 9999,
  control: 8,
  card: 12
} as const;

export const fontSizes = {
  xs: {
    fontSize: 12,
    lineHeight: 16
  },
  sm: {
    fontSize: 14,
    lineHeight: 20
  },
  base: {
    fontSize: 16,
    lineHeight: 24
  },
  lg: {
    fontSize: 18,
    lineHeight: 28
  },
  xl: {
    fontSize: 20,
    lineHeight: 28
  },
  '2xl': {
    fontSize: 24,
    lineHeight: 32
  },
  '3xl': {
    fontSize: 30,
    lineHeight: 36
  },
  '4xl': {
    fontSize: 36,
    lineHeight: 40
  },
  '5xl': {
    fontSize: 48,
    lineHeight: 52.8
  },
  '6xl': {
    fontSize: 60,
    lineHeight: 63
  },
  '7xl': {
    fontSize: 72,
    lineHeight: 72
  }
} as const;

export const motion = {
  duration: 160,
  durationSlow: 320,
  easeOut: [
    0.22,
    1,
    0.36,
    1
  ],
  easeInOut: [
    0.65,
    0,
    0.35,
    1
  ]
} as const;
