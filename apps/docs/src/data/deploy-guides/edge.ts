import { l } from '../i18n';
import { step, type DeployGuide } from './types';

const caddy = `example.com {
  reverse_proxy 127.0.0.1:3000
}`;

/** Guias de edge e de contêiner: Cloudflare, Vercel e Docker numa VPS. */
export const edgeGuides: readonly DeployGuide[] = [
  {
    id: 'cloudflare',
    title: l('Cloudflare Workers', 'Cloudflare Workers'),
    lead: l(
      'The API and site templates that declare Cloudflare ship with `wrangler.jsonc` already pointing at the Worker entry.',
      'Os templates de API e de site que declaram Cloudflare já vêm com `wrangler.jsonc` apontando para a entrada do Worker.',
    ),
    steps: [
      step(
        l('Start from the button', 'Comece pelo botão'),
        l(
          'The Deploy to Cloudflare button opens Cloudflare with the template repository selected. Connect GitHub and pick `templates/<slug>`.',
          'O botão Deploy to Cloudflare abre a Cloudflare com o repositório do template selecionado. Conecte o GitHub e escolha `templates/<slug>`.',
        ),
      ),
      step(
        l('Keep the bundled Wrangler config', 'Mantenha a configuração do Wrangler que vem junto'),
        l(
          'API templates run `src/index.ts`; site templates run `dist/server/server.mjs` and serve `dist/client` as Workers Assets.',
          'Templates de API rodam `src/index.ts`; templates de site rodam `dist/server/server.mjs` e servem `dist/client` como Workers Assets.',
        ),
      ),
      step(
        l('Build a site before deploy', 'Compile um site antes do deploy'),
        l(
          'The site build writes both folders. `npm run deploy` runs `npm run build:workers`, and then `wrangler deploy`.',
          'O build do site gera as duas pastas. `npm run deploy` roda `npm run build:workers` e depois `wrangler deploy`.',
        ),
        { label: 'templates/site-landing', body: 'npm run deploy' },
      ),
      step(
        l('Open the Worker URL', 'Abra a URL do Worker'),
        l(
          'Cloudflare gives the new Worker a `workers.dev` address. To use a custom domain, add it in the dashboard, under the Worker settings.',
          'A Cloudflare dá ao novo Worker um endereço `workers.dev`. Para usar um domínio próprio, adicione-o no painel, nas configurações do Worker.',
        ),
      ),
    ],
  },
  {
    id: 'vercel',
    title: l('Vercel', 'Vercel'),
    lead: l(
      'Only the Node.js API templates list Vercel. Each one has a `vercel.json` rewrite and an `api/index.ts` that exports the fetch handler of the app.',
      'Só os templates de API em Node.js listam a Vercel. Cada um tem um rewrite em `vercel.json` e um `api/index.ts` que exporta o handler fetch do app.',
    ),
    steps: [
      step(
        l('Start from the button', 'Comece pelo botão'),
        l(
          'Deploy with Vercel clones the template repository and opens the Vercel import flow with the `templates/<slug>` folder.',
          'Deploy with Vercel clona o repositório do template e abre o fluxo de importação da Vercel com a pasta `templates/<slug>`.',
        ),
      ),
      step(
        l('Keep the rewrite', 'Mantenha o rewrite'),
        l(
          '`vercel.json` sends every path to `/api`, and `api/index.ts` runs the Tupik app as a Vercel Function.',
          'O `vercel.json` manda todo caminho para `/api`, e `api/index.ts` roda o app Tupik como uma Vercel Function.',
        ),
      ),
      step(
        l('Fill the secrets Vercel asks for', 'Preencha os segredos que a Vercel pedir'),
        l(
          'When the card lists secrets, the link already carries their names in `env=`. Vercel asks for the values while importing the project.',
          'Quando o card lista segredos, o link já leva os nomes em `env=`. A Vercel pede os valores durante a importação do projeto.',
        ),
      ),
      step(
        l('Skip WebSockets', 'WebSocket fica de fora'),
        l(
          'Vercel Functions do not keep a WebSocket open. The realtime template therefore has no Vercel target and runs on Node.js, Docker, Railway, Render or Fly.io.',
          'Vercel Functions não mantêm um WebSocket aberto. Por isso o template de tempo real não tem destino Vercel e roda em Node.js, Docker, Railway, Render ou Fly.io.',
        ),
      ),
    ],
  },
  {
    id: 'docker',
    title: l('Docker on a VPS', 'Docker numa VPS'),
    lead: l(
      'Every non-Worker template has a multi-stage Dockerfile on Node 22. The app reads `PORT`, defaulting to 3000.',
      'Todo template fora do Workers tem um Dockerfile multi-stage em Node 22. O app lê `PORT`, com 3000 como padrão.',
    ),
    steps: [
      step(
        l('Build the image', 'Compile a imagem'),
        l('Run it inside the template folder, where the Dockerfile lives.', 'Rode dentro da pasta do template, onde está o Dockerfile.'),
        { label: 'templates/api-node', body: 'docker build -t tupik-app .' },
      ),
      step(
        l('Run the container', 'Rode o contêiner'),
        l(
          'Publish port 3000. To use another port, set `PORT` and publish the same number.',
          'Publique a porta 3000. Para usar outra porta, defina `PORT` e publique o mesmo número.',
        ),
        { label: 'terminal', body: 'docker run --rm -p 3000:3000 tupik-app' },
      ),
      step(
        l('Put Caddy in front for HTTPS', 'Coloque o Caddy na frente para HTTPS'),
        l(
          'Caddy obtains and renews the certificate and proxies to the container port. Replace `example.com` with your domain.',
          'O Caddy obtém e renova o certificado e faz proxy para a porta do contêiner. Troque `example.com` pelo seu domínio.',
        ),
        { label: 'Caddyfile', body: caddy },
      ),
      step(
        l('Pass secrets through the environment', 'Passe segredos pelo ambiente'),
        l(
          'Secrets from `template.json` (such as `GITHUB_WEBHOOK_SECRET`) go in an env file, never in the image.',
          'Segredos do `template.json` (como `GITHUB_WEBHOOK_SECRET`) ficam num arquivo de ambiente, nunca na imagem.',
        ),
        { label: 'terminal', body: 'docker run --rm --env-file .env -p 3000:3000 tupik-app' },
      ),
      step(
        l('Keep it running', 'Mantenha rodando'),
        l(
          'Use a restart policy for the long-running copy. The `--rm` above is for a local test.',
          'Use uma política de reinício para a cópia de produção. O `--rm` acima é para teste local.',
        ),
        { label: 'terminal', body: 'docker run -d --restart unless-stopped -p 3000:3000 tupik-app' },
      ),
    ],
  },
];
