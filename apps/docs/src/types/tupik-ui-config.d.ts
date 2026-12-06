// Tipos do ui.config.mjs do pacote @tupik/ui (o arquivo é JS, sem declaração própria).
declare module '@tupik/ui/config' {
  export interface UiConfig {
    breakpoints: Record<string, string>;
    spacing: string[];
    root: Record<string, string>;
    fontSizes: Record<string, [string, string]>;
    maxWidths: Record<string, string>;
    colors: {
      steps: number[];
      palettes: Record<string, unknown>;
    };
    brandPresets: Record<string, { h: number; c: number }>;
    themes: { light: Record<string, string>; dark: Record<string, string> };
  }
  const config: UiConfig;
  export default config;
}
