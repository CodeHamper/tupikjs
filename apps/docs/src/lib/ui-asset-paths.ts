/**
 * Endereços públicos dos arquivos de UI servidos pelo próprio site, sem ler disco: o cabeçalho, os exemplos em
 * iframe e as ilhas (que rodam no navegador) importam daqui. O site carrega as versões minificadas; os arquivos
 * sem minificar continuam no mesmo endereço para quem já aponta para eles.
 */
export const ASSET_BASE = '/ui/assets';

/**
 * Folhas de estilo dos pacotes de UI, na ordem das camadas: núcleo, blocos, movimento e gráficos. O site usa os
 * pacotes publicados no npm; blocks.css e charts.css passam para o .min quando a versão que os publica chegar lá.
 */
export const UI_STYLESHEETS: readonly string[] = ['ui.min.css', 'blocks.css', 'motion.min.css', 'charts.css'].map(
  (file) => `${ASSET_BASE}/${file}`,
);
