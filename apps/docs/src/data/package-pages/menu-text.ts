import { l, type Localized } from '../i18n';

/**
 * Descrição curta de cada pacote no menu "Pacotes" do cabeçalho: uma linha, sem corte com reticências.
 * A tagline da landing é longa demais para o painel; esta é a versão de menu (até MENU_TEXT_MAX caracteres).
 */
export const MENU_TEXT_MAX = 44;

export const menuTexts: Readonly<Record<string, Localized>> = {
  '@tupik/core': l('Router, modules and the app engine', 'Roteador, módulos e o motor do app'),
  '@tupik/schema': l('Standard Schema validation', 'Validação com Standard Schema'),
  '@tupik/client': l('Typed RPC client, SSE and WebSocket', 'Cliente RPC tipado, SSE e WebSocket'),
  '@tupik/mobile': l('Session, streams and links for mobile', 'Sessão, streams e links para mobile'),
  '@tupik/mobile-updates': l('Self-hosted over-the-air updates', 'Atualizações OTA no seu servidor'),
  '@tupik/middleware': l('29 middlewares, from CORS to JWT', '29 middlewares, do CORS ao JWT'),
  '@tupik/postgres': l('Shared stores in PostgreSQL', 'Stores compartilhados em PostgreSQL'),
  '@tupik/redis': l('Shared limits and sessions in Redis', 'Limites e sessões no Redis'),
  '@tupik/openapi': l('OpenAPI 3.1 from your routes', 'OpenAPI 3.1 a partir das rotas'),
  '@tupik/mcp': l('Your routes as MCP tools', 'Suas rotas como ferramentas MCP'),
  '@tupik/env': l('Typed environment, secrets kept out', 'Ambiente tipado, segredos fora dos logs'),
  '@tupik/password': l('Argon2id hashing in WebAssembly', 'Hash Argon2id em WebAssembly'),
  '@tupik/infra': l('Storage, logging and tracing', 'Armazenamento, log e tracing'),
  '@tupik/testing': l('In-process tests and fuzzing', 'Testes no processo e fuzzing'),
  '@tupik/lint': l('Static checks for API leaks', 'Análise estática de vazamentos'),
  'create-tupik': l('Scaffold a new Tupik app', 'Cria um app Tupik novo'),
  '@tupik/node': l('Node.js HTTP driver', 'Driver HTTP para Node.js'),
  '@tupik/bun': l('Serve with Bun.serve', 'Serve com o Bun.serve'),
  '@tupik/edge': l('Workers, Deno and Fastly', 'Workers, Deno e Fastly'),
  '@tupik/hono': l('Mount Tupik inside Hono', 'Monta o Tupik dentro do Hono'),
  '@tupik/uws': l('Serve on uWebSockets.js', 'Serve no uWebSockets.js'),
  '@tupik/pages': l('File routes, islands and prerender', 'Rotas por arquivo, ilhas e prerender'),
  '@tupik/ui': l('Tokens, components and themes', 'Tokens, componentes e temas'),
  '@tupik/ui-icons': l('Stroke icons as one SVG sprite', 'Ícones de traço num sprite SVG'),
  '@tupik/ui-motion': l('Motion as attributes and classes', 'Movimento por atributos e classes'),
  '@tupik/ui-react': l('Components and hooks for React', 'Componentes e hooks para React'),
  '@tupik/ui-native': l('Theme and components for React Native', 'Tema e componentes para React Native'),
  '@tupik/ui-blocks': l('Ready sections and full pages', 'Seções prontas e páginas inteiras'),
  '@tupik/ui-charts': l('Charts drawn from an HTML table', 'Gráficos a partir de uma tabela HTML'),
};

/** Título da landing de um pacote: o nome e o que ele faz, na linha curta do menu. */
export function packageTitle(name: string): Localized {
  const text = menuTexts[name];
  return text ? l(`${name}: ${text.en} · Tupik`, `${name}: ${text.pt} · Tupik`) : l(`${name} · Tupik`, `${name} · Tupik`);
}
