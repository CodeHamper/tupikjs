import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import { OG_SIZE, type OgCard } from '../data/og';
import { SITE_URL, VERSION } from '../data/site';

/** Nó aceito pelo satori: o mesmo formato de um elemento React, sem depender de React. */
interface OgNode {
  type: 'div' | 'span' | 'img';
  props: { style?: Record<string, string | number>; src?: string; width?: number; height?: number; children?: OgChild | OgChild[] };
}
type OgChild = OgNode | string;

/** Paleta espelhada de src/styles/tokens.css (o satori não lê CSS). */
const palette = {
  ink: '#060b14',
  inkRaised: '#0b1422',
  line: '#22344d',
  paper: '#eaf2ff',
  muted: '#91a6c0',
  signal: '#38d9ff',
  signalDeep: '#0a6f96',
} as const;

/** Lê um arquivo relativo à raiz do pacote do site (o build roda com cwd em apps/docs). */
const fromPackage = (...parts: string[]): Buffer => readFileSync(join(process.cwd(), ...parts));

let assets: { fonts: Parameters<typeof satori>[1]['fonts']; mascot: string } | undefined;

/** Fontes (woff do @fontsource, o satori não lê woff2) e mascote, carregados uma vez por build. */
function loadAssets(): NonNullable<typeof assets> {
  assets ??= {
    fonts: [
      { name: 'Archivo', weight: 400, style: 'normal', data: fromPackage('node_modules/@fontsource/archivo/files/archivo-latin-400-normal.woff') },
      { name: 'Archivo', weight: 700, style: 'normal', data: fromPackage('node_modules/@fontsource/archivo/files/archivo-latin-700-normal.woff') },
      { name: 'IBM Plex Mono', weight: 400, style: 'normal', data: fromPackage('node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff') },
    ],
    mascot: `data:image/svg+xml;base64,${fromPackage('public/mascot-tupi.svg').toString('base64')}`,
  };
  return assets;
}

const el = (type: OgNode['type'], style: Record<string, string | number>, children?: OgChild | OgChild[]): OgNode => ({
  type,
  props: children === undefined ? { style } : { style, children },
});

/** Corta o texto na última palavra que cabe em `max` caracteres (duas linhas do subtítulo). */
function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, text.lastIndexOf(' ', max)).replace(/[,:;.]$/, '')}…`;
}

const mono = { fontFamily: 'IBM Plex Mono', fontWeight: 400 } as const;

/** Árvore do card: marca no topo, eyebrow + título + subtítulo no meio, linha de sinal e domínio no rodapé. */
function cardTree(card: OgCard, mascot: string): OgNode {
  const titleSize = card.title.length > 40 ? 64 : card.title.length > 20 ? 72 : 88;
  return el(
    'div',
    {
      ...OG_SIZE,
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '56px 72px',
      backgroundColor: palette.ink,
      backgroundImage: `linear-gradient(to right, ${palette.line}55 1px, transparent 1px), linear-gradient(to bottom, ${palette.line}55 1px, transparent 1px)`,
      backgroundSize: '64px 64px',
      color: palette.paper,
      fontFamily: 'Archivo',
    },
    [
      el('div', { display: 'flex', alignItems: 'center', gap: 20 }, [
        { type: 'img', props: { src: mascot, width: 88, height: 88, style: { borderRadius: 16, border: `2px solid ${palette.signalDeep}` } } },
        el('div', { display: 'flex', fontSize: 46, fontWeight: 700, letterSpacing: -1 }, [
          'tupik',
          el('span', { color: palette.signal }, '_'),
        ]),
        el(
          'div',
          { ...mono, display: 'flex', marginLeft: 8, padding: '4px 16px', fontSize: 22, color: palette.muted, backgroundColor: palette.inkRaised, border: `1px solid ${palette.line}`, borderRadius: 999 },
          `v${VERSION}`,
        ),
      ]),
      el('div', { display: 'flex', flexDirection: 'column', justifyContent: 'center', flexGrow: 1, width: '100%', gap: 22 }, [
        el('div', { ...mono, display: 'flex', fontSize: 28, color: palette.signal }, card.eyebrow),
        el('div', { display: 'flex', fontSize: titleSize, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }, card.title),
        el('div', { display: 'flex', fontSize: 30, lineHeight: 1.4, color: palette.muted }, clamp(card.subtitle, 140)),
      ]),
      el('div', { display: 'flex', flexDirection: 'column', flexShrink: 0, width: '100%', gap: 20 }, [
        el('div', { display: 'flex', width: '100%', height: 3, backgroundImage: `linear-gradient(90deg, ${palette.signal}, ${palette.signalDeep} 70%, transparent)` }),
        el('div', { ...mono, display: 'flex', justifyContent: 'space-between', fontSize: 24, color: palette.muted }, [
          el('span', {}, card.label),
          el('span', { color: palette.paper }, SITE_URL.replace(/^https:\/\//, '')),
        ]),
      ]),
    ],
  );
}

/** Gera o PNG 1200x630 de um card (satori → SVG, resvg → PNG). */
export async function renderOgImage(card: OgCard): Promise<Uint8Array<ArrayBuffer>> {
  const { fonts, mascot } = loadAssets();
  const svg = await satori(cardTree(card, mascot), { ...OG_SIZE, fonts });
  // Cópia em ArrayBuffer próprio: o Buffer do resvg não é aceito como BodyInit pelos tipos do Response.
  return new Uint8Array(new Resvg(svg, { fitTo: { mode: 'width', value: OG_SIZE.width } }).render().asPng());
}
