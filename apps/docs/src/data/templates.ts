import { l, type Localized } from './i18n';
import { REPO_URL } from './site';

/** Os templates de `templates/<slug>/template.json`, lidos no build: a vitrine segue o repositório sozinha. */

export type TemplateKind = 'api' | 'realtime' | 'ai' | 'site';
export type TemplateRuntime = 'node' | 'bun' | 'workers';
export type DeployTarget = 'cloudflare' | 'vercel' | 'docker' | 'railway' | 'render' | 'fly';

/** O contrato de `templates/<slug>/template.json` (gerado por `scripts/templates/sync.mjs`). */
export interface TemplateManifest {
  readonly slug: string;
  readonly title: Localized;
  readonly summary: Localized;
  readonly kind: TemplateKind;
  readonly runtime: TemplateRuntime;
  readonly tags: readonly string[];
  readonly create: string;
  readonly deploy: readonly DeployTarget[];
  readonly source: string;
  readonly image: string | null;
  /** Endereço da prévia publicada, quando o template tem uma. */
  readonly demo: string | null;
  readonly env: readonly string[];
}

/** Um template pronto para a vitrine: o manifesto com a imagem já resolvida pelo build. */
export interface Template extends Omit<TemplateManifest, 'image'> {
  readonly image: string | undefined;
}

const manifests = import.meta.glob<TemplateManifest>('../../../../templates/*/template.json', {
  eager: true,
  import: 'default',
});

/** Caminho de origem de cada imagem, relativo à raiz do repositório (lido pelo build em `template-media.ts`). */
const imageSources: Record<string, string> = {};
for (const manifest of Object.values(manifests)) {
  if (manifest.image !== null) imageSources[manifest.slug] = manifest.image;
}
export const templateImageSources: Readonly<Record<string, string>> = imageSources;

function mediaUrl(manifest: TemplateManifest): string | undefined {
  if (manifest.image === null) return undefined;
  const ext = manifest.image.slice(manifest.image.lastIndexOf('.'));
  return `/examples/media/${manifest.slug}${ext}`;
}

const KIND_ORDER: Readonly<Record<TemplateKind, number>> = { api: 0, realtime: 1, ai: 2, site: 3 };
const RUNTIME_ORDER: Readonly<Record<TemplateRuntime, number>> = { node: 0, bun: 1, workers: 2 };

/** Um card por manifesto, em ordem estável: tipo, runtime e slug. */
export const templates: readonly Template[] = Object.values(manifests)
  .map((manifest) => ({ ...manifest, image: mediaUrl(manifest) }))
  .sort(
    (a, b) =>
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      RUNTIME_ORDER[a.runtime] - RUNTIME_ORDER[b.runtime] ||
      a.slug.localeCompare(b.slug),
  );

export const KIND_LABELS: Readonly<Record<TemplateKind, Localized>> = {
  api: l('API', 'API'),
  realtime: l('Realtime', 'Tempo real'),
  ai: l('AI (MCP)', 'IA (MCP)'),
  site: l('Site', 'Site'),
};

/** Ícone da sprite para cada tipo de template. */
export const KIND_ICONS: Readonly<Record<TemplateKind, string>> = {
  api: 'server',
  realtime: 'zap',
  ai: 'sparkle',
  site: 'layout',
};

export const RUNTIME_LABELS: Readonly<Record<TemplateRuntime, Localized>> = {
  node: l('Node.js', 'Node.js'),
  bun: l('Bun', 'Bun'),
  workers: l('Workers', 'Workers'),
};

/** Os destinos na ordem em que os cards os mostram. */
export const DEPLOY_TARGETS: readonly {
  readonly id: DeployTarget;
  readonly label: Localized;
  readonly external: boolean;
}[] = [
  { id: 'cloudflare', label: l('Deploy to Cloudflare', 'Deploy na Cloudflare'), external: true },
  { id: 'vercel', label: l('Deploy with Vercel', 'Deploy na Vercel'), external: true },
  { id: 'docker', label: l('Docker / VPS', 'Docker / VPS'), external: false },
  { id: 'railway', label: l('Railway', 'Railway'), external: false },
  { id: 'render', label: l('Render', 'Render'), external: false },
  { id: 'fly', label: l('Fly.io', 'Fly.io'), external: false },
];

/** Os destinos que o manifesto declara, na ordem de `DEPLOY_TARGETS`. */
export function targetsOf(template: Template): (typeof DEPLOY_TARGETS)[number][] {
  return DEPLOY_TARGETS.filter((target) => template.deploy.includes(target.id));
}

/** Link de deploy do card: o botão da plataforma ou a âncora do guia nesta página. */
export function deployHref(target: DeployTarget, template: Template): string {
  const repository = `${REPO_URL}/tree/main/${template.source}`;
  if (target === 'cloudflare') return `https://deploy.workers.cloudflare.com/?url=${repository}`;
  if (target === 'vercel') {
    const env = template.env.length > 0 ? `&env=${template.env.join(',')}` : '';
    return `https://vercel.com/new/clone?repository-url=${repository}${env}`;
  }
  return `#deploy-${target}`;
}

/** Link para o código do template no repositório público. */
export function sourceHref(template: Template): string {
  return `${REPO_URL}/tree/main/${template.source}`;
}
