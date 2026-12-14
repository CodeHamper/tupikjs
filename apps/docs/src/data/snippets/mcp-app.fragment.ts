import { classify, createApp, createModule } from '@tupik/core';
import { createMcpServer } from '@tupik/mcp';
import * as s from '@tupik/schema/builders';
import { auth, db } from './services';

type Doctor = { id: string };
declare module '@tupik/core' {
  interface TupikRegister {
    principal: Doctor;
  }
}

const Patient = classify(
  s.object({ id: s.string(), name: s.string(), email: s.string(), diagnosis: s.string() }),
  { email: 'pii', diagnosis: 'health' },
);

const clinic = createModule()
  .get('/patients/:id', {
    access: { owner: async (ctx) => (await db.patient(ctx.params.id))?.doctorId },
    tags: ['mcp'], // «opt-in: only tagged routes become tools|opt-in: só rotas marcadas viram ferramentas»
    schema: { params: s.object({ id: s.string() }), response: { 200: Patient } },
    handler: (ctx) => db.patient(ctx.params.id),
  })
  .get('/appointments', {
    access: 'authenticated',
    tags: ['mcp'],
    handler: (ctx) => db.appointments(ctx.principal.id),
  })
  .delete('/patients/:id', {
    // «no tag: agents never see this route|sem marca: agentes nunca veem esta rota»
    access: (ctx) => ctx.principal.id === 'admin',
    handler: (ctx) => ctx.status(204).text(''),
  });

const app = createApp({ authenticate: (ctx) => auth.doctorFromBearer(ctx.req.headers.get('authorization')) }).register(clinic);

const mcp = createMcpServer(app, {
  name: 'clinic',
  version: '1.0.0',
  instructions: 'Read appointments and patient records of the signed-in doctor.',
  allowDataClasses: ['pii'], // «names and e-mails may go; diagnosis stays out|nome e e-mail podem ir; diagnóstico fica fora»
  allowedOrigins: ['https://agent.example.com'],
});

export default {
  fetch: (request: Request) => (new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request)),
};
