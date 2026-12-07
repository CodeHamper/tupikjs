import type { Line, LineKind } from './terminal.js';

const WIDTH = 880;
const HEADER = 40;
const PADDING = 20;
const LINE_HEIGHT = 19;
const FONT_SIZE = 13;
const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'DejaVu Sans Mono', monospace";

const COLORS: Readonly<Record<LineKind, string>> = {
  command: '#79c0ff',
  'status-2xx': '#7ee787',
  'status-3xx': '#79c0ff',
  'status-4xx': '#ff7b72',
  'status-5xx': '#ff7b72',
  header: '#8b949e',
  body: '#c9d1d9',
  dim: '#6e7681',
  audit: '#d2a8ff',
  note: '#8b949e',
  blank: '#c9d1d9',
};

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function renderSvg(title: string, lines: readonly Line[]): string {
  const height = HEADER + PADDING + Math.max(lines.length, 1) * LINE_HEIGHT + PADDING;
  const rows = lines.map((line, index) => {
    const y = HEADER + PADDING + index * LINE_HEIGHT + FONT_SIZE;
    return `  <text x="${PADDING}" y="${y}" fill="${COLORS[line.kind]}" xml:space="preserve">${escapeXml(line.text)}</text>`;
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" role="img">`,
    `  <title>${escapeXml(title)}</title>`,
    `  <desc>Terminal transcript of ${escapeXml(title)}</desc>`,
    `  <defs><clipPath id="window"><rect width="${WIDTH}" height="${height}" rx="10"/></clipPath></defs>`,
    `  <g clip-path="url(#window)" font-family="${FONT}" font-size="${FONT_SIZE}">`,
    `    <rect width="${WIDTH}" height="${height}" fill="#0d1117"/>`,
    `    <rect width="${WIDTH}" height="${HEADER}" fill="#161b22"/>`,
    '    <circle cx="20" cy="20" r="6" fill="#ff5f56"/>',
    '    <circle cx="40" cy="20" r="6" fill="#ffbd2e"/>',
    '    <circle cx="60" cy="20" r="6" fill="#27c93f"/>',
    `    <text x="${WIDTH / 2}" y="25" text-anchor="middle" fill="#8b949e">${escapeXml(title)}</text>`,
    ...rows,
    '  </g>',
    `  <rect width="${WIDTH}" height="${height}" rx="10" fill="none" stroke="#30363d"/>`,
    '</svg>',
    '',
  ].join('\n');
}
