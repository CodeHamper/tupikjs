import { l } from '../i18n';
import { step, type DeployGuide } from './types';

/** Guias das plataformas que constroem o Dockerfile: Railway, Render e Fly.io. */
export const selfHostedGuides: readonly DeployGuide[] = [
  {
    id: 'railway',
    title: l('Railway', 'Railway'),
    lead: l(
      'Railway builds the template Dockerfile and injects `PORT`. You do not need any extra file.',
      'A Railway compila o Dockerfile do template e injeta `PORT`. Nenhum arquivo extra é necessário.',
    ),
    steps: [
      step(
        l('Create the project', 'Crie o projeto'),
        l('New Project, then Deploy from GitHub repo. Pick the Tupik repository.', 'Novo projeto, depois Deploy from GitHub repo. Escolha o repositório do Tupik.'),
      ),
      step(
        l('Point at the template folder', 'Aponte para a pasta do template'),
        l(
          'In the service settings, set Root Directory to the card folder, for example `templates/api-node`. Railway finds the Dockerfile there.',
          'Nas configurações do serviço, defina Root Directory para a pasta do card, por exemplo `templates/api-node`. A Railway encontra o Dockerfile ali.',
        ),
      ),
      step(
        l('Add the secrets', 'Adicione os segredos'),
        l(
          'Open Variables and add every name the card lists. Railway passes them to the container on the next deploy.',
          'Abra Variables e adicione cada nome listado no card. A Railway os passa ao contêiner no próximo deploy.',
        ),
      ),
      step(
        l('Generate the domain', 'Gere o domínio'),
        l(
          'Under Settings, Networking, generate a Railway domain or attach your own. The app listens on the injected `PORT`.',
          'Em Settings, Networking, gere um domínio da Railway ou anexe o seu. O app escuta na porta `PORT` injetada.',
        ),
      ),
    ],
  },
  {
    id: 'render',
    title: l('Render', 'Render'),
    lead: l(
      'The templates carry `render.yaml`, a Web Service with the Docker runtime and a free plan.',
      'Os templates trazem `render.yaml`, um Web Service com runtime Docker e plano gratuito.',
    ),
    steps: [
      step(
        l('Create a Web Service', 'Crie um Web Service'),
        l('In the Render dashboard, choose New, then Web Service, and connect the Tupik repository.', 'No painel da Render, escolha New, depois Web Service, e conecte o repositório do Tupik.'),
      ),
      step(
        l('Set the root and runtime', 'Defina a raiz e o runtime'),
        l(
          'Use the card folder as Root Directory and Docker as the runtime. `render.yaml` carries the same definition if you prefer a Blueprint.',
          'Use a pasta do card como Root Directory e Docker como runtime. O `render.yaml` traz a mesma definição se você preferir um Blueprint.',
        ),
      ),
      step(
        l('Add the environment', 'Adicione o ambiente'),
        l(
          'Add every secret the card lists as an environment variable. Render restarts the service when they change.',
          'Adicione cada segredo listado no card como variável de ambiente. A Render reinicia o serviço quando eles mudam.',
        ),
      ),
      step(
        l('Deploy', 'Faça o deploy'),
        l(
          'Render builds the Dockerfile and serves the app on an `onrender.com` address. The app reads the `PORT` Render provides.',
          'A Render compila o Dockerfile e serve o app num endereço `onrender.com`. O app lê a porta `PORT` que a Render fornece.',
        ),
      ),
    ],
  },
  {
    id: 'fly',
    title: l('Fly.io', 'Fly.io'),
    lead: l(
      'Each template has a `fly.toml` with the app name and internal port 3000. `fly launch` can reuse it.',
      'Cada template tem um `fly.toml` com o nome do app e a porta interna 3000. O `fly launch` pode reaproveitá-lo.',
    ),
    steps: [
      step(
        l('Launch from the template folder', 'Inicie da pasta do template'),
        l(
          'Run `fly launch` inside the folder. Keep the generated `fly.toml` if Fly offers to reuse it.',
          'Rode `fly launch` dentro da pasta. Mantenha o `fly.toml` gerado se o Fly oferecer para reaproveitá-lo.',
        ),
        { label: 'templates/api-node', body: 'fly launch' },
      ),
      step(
        l('Deploy', 'Faça o deploy'),
        l(
          'The config builds the Dockerfile, forces HTTPS, stops idle machines, and keeps one running.',
          'A configuração compila o Dockerfile, força HTTPS, para as máquinas ociosas e mantém uma delas rodando.',
        ),
        { label: 'terminal', body: 'fly deploy' },
      ),
      step(
        l('Set the secrets', 'Defina os segredos'),
        l(
          'For a template with secrets, set each one with `fly secrets set`; Fly restarts the machines with the new environment.',
          'Para um template com segredos, defina cada um com `fly secrets set`; o Fly reinicia as máquinas com o novo ambiente.',
        ),
        { label: 'terminal', body: 'fly secrets set NAME=value' },
      ),
      step(
        l('Open the app', 'Abra o app'),
        l('`fly open` takes you to the deployed address.', '`fly open` leva você ao endereço publicado.'),
        { label: 'terminal', body: 'fly open' },
      ),
    ],
  },
];
