import type { Actor, Scene } from './scene.js';
import type { RequestStep } from './step.js';
import { isRequestStep } from './step.js';
import type { Line } from './terminal.js';
import { blank, clamp, command, limitLines, mask, prettyJson, statusKind } from './terminal.js';
import { auditLines } from './audit.js';

const VARIABLE = /\$([A-Za-z][A-Za-z0-9_]*)/g;
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

function substitute(text: string, vars: ReadonlyMap<string, string>): string {
  return text.replace(VARIABLE, (match, name: string) => vars.get(name) ?? match);
}

function resolveHeaders(
  step: RequestStep,
  body: string | undefined,
  vars: ReadonlyMap<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(step.headers ?? {})) {
    headers[name] = typeof value === 'string' ? substitute(value, vars) : value({ body, vars });
  }
  return headers;
}

function buildRequest(scene: Scene, step: RequestStep, actor: Actor): Request {
  const path = substitute(step.path, actor.vars);
  const body = step.body === undefined ? undefined : substitute(step.body, actor.vars);
  const headers = resolveHeaders(step, body, actor.vars);
  const init: RequestInit = { method: step.method };
  if (body !== undefined) init.body = body;
  if (Object.keys(headers).length > 0) init.headers = headers;
  return new Request(scene.baseUrl + path, init);
}

function shortBody(body: string): string {
  const single = mask(body).replace(/\n/g, ' ');
  return single.length > 100 ? `${single.slice(0, 99)}…` : single;
}

function describe(scene: Scene, step: RequestStep, actor: Actor): Line[] {
  const path = substitute(step.path, actor.vars);
  const body = step.body === undefined ? undefined : substitute(step.body, actor.vars);
  const headers = resolveHeaders(step, body, actor.vars);
  const parts = ['curl -s'];
  if (step.method !== 'GET') parts.push(`-X ${step.method}`);
  parts.push(`${scene.baseUrl.replace(/^https?:\/\//, '')}${path}`);
  for (const [name, value] of Object.entries(headers)) {
    if (name === 'cookie' || name === 'origin') continue;
    parts.push(`-H '${name}: ${value}'`);
  }
  if (actor.kind === 'browser' && !SAFE.has(step.method) && step.csrf !== false) {
    parts.push(`-H 'x-csrf-token: …'`);
  }
  if (body !== undefined) parts.push(`-d '${shortBody(body)}'`);
  return command(parts);
}

async function streamLines(response: Response, maximum: number): Promise<Line[]> {
  const reader = response.body?.getReader();
  if (reader === undefined) return [];
  const decoder = new TextDecoder();
  let text = '';
  while (text.split('\n').length <= maximum) {
    const chunk = await Promise.race([
      reader.read(),
      new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 50)),
    ]);
    if (chunk === 'timeout' || chunk.done) break;
    text += decoder.decode(chunk.value, { stream: true });
    if (text.split('\n\n').length >= 3) break;
  }
  await reader.cancel();
  const lines = text.split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines.slice(0, maximum).map((line) => ({ text: clamp(line), kind: 'body' as const }));
}

async function responseBody(step: RequestStep, response: Response): Promise<Line[]> {
  if (step.stream !== undefined) return streamLines(response, step.stream);
  const text = await response.text();
  if (text.trim() === '') return [];
  return limitLines(prettyJson(text), step.bodyLines ?? 12);
}

async function captureVariables(step: RequestStep, response: Response, actor: Actor): Promise<void> {
  if (step.capture === undefined) return;
  try {
    const data: unknown = await response.clone().json();
    if (typeof data !== 'object' || data === null) return;
    const record = data as Record<string, unknown>;
    for (const name of step.capture) {
      const value = record[name];
      if (typeof value === 'string') actor.vars.set(name, value);
    }
  } catch {
    // Not a JSON object: nothing to capture.
  }
}

export async function runScene(scene: Scene): Promise<Line[]> {
  const runtime = await scene.load();
  const lines: Line[] = [];
  if (scene.note !== undefined) lines.push({ text: `# ${scene.note}`, kind: 'note' }, blank());

  for (const step of runtime.steps) {
    if (!isRequestStep(step)) {
      await step.setup();
      continue;
    }
    const actor = runtime.actors[step.as ?? 'main'];
    if (actor === undefined) throw new Error(`unknown actor ${step.as ?? 'main'}`);
    const response = await actor.send(buildRequest(scene, step, actor), { csrf: step.csrf !== false });
    await captureVariables(step, response, actor);

    if (step.note !== undefined) lines.push({ text: clamp(`# ${step.note}`), kind: 'note' });
    lines.push(...describe(scene, step, actor));
    lines.push({ text: `HTTP ${response.status}`, kind: statusKind(response.status) });
    for (const name of step.show ?? ['content-type']) {
      const value = response.headers.get(name);
      if (value !== null) lines.push({ text: clamp(`${name}: ${value}`), kind: 'header' });
    }
    const body = await responseBody(step, response);
    if (body.length > 0) lines.push(blank(), ...body);
    lines.push(blank());
  }

  lines.push(...auditLines(scene.name, scene.module));
  return lines;
}
