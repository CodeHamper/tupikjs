import { describe, expect, it } from 'vitest';
import { app, mcp } from '../src/app.js';

interface ToolResult {
  isError: boolean;
  content: { type: string; text: string }[];
  structuredContent?: unknown;
  _meta?: Record<string, unknown>;
}

let nextId = 1;

/** One JSON-RPC call to the MCP endpoint, as an MCP client signed in as `doctor` would send it. */
async function rpc<T>(method: string, params: unknown, doctor?: string): Promise<T> {
  const response = await mcp.fetch(new Request('http://clinic.local/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(doctor === undefined ? {} : { authorization: `Bearer ${doctor}` }) },
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params }),
  }));
  return ((await response.json()) as { result: T }).result;
}

const getPatient = (id: string, doctor?: string): Promise<ToolResult> =>
  rpc('tools/call', { name: 'getPatientsById', arguments: { params: { id } } }, doctor);

describe('MCP server', () => {
  it('lists only the routes tagged mcp', async () => {
    const { tools } = await rpc<{ tools: { name: string }[] }>('tools/list', {});
    expect(tools.map((tool) => tool.name)).toEqual(['getPatients', 'getPatientsById']);
  });

  it('keeps the access rules of the route', async () => {
    expect((await getPatient('p1')).content[0]?.text).toContain('UNAUTHORIZED');
    expect((await getPatient('p1', 'dr-lima')).content[0]?.text).toContain('NOT_FOUND');
  });

  it('removes pii and health fields before they reach the model', async () => {
    const result = await getPatient('p1', 'dr-costa');
    expect(result.structuredContent).toEqual({ id: 'p1', name: 'Ana' });
    expect(result._meta).toEqual({ 'tupik/removed': ['diagnosis (health)', 'email (pii)'] });
    expect(JSON.stringify(result)).not.toMatch(/asthma|ana@example\.com/);
  });

  it('strips lists too', async () => {
    const result = await rpc<ToolResult>('tools/call', { name: 'getPatients', arguments: {} }, 'dr-costa');
    expect(JSON.parse(result.content[0]?.text ?? 'null')).toEqual([
      { id: 'p1', name: 'Ana' },
      { id: 'p2', name: 'Caio' },
    ]);
  });

  it('still serves the full record to the doctor over the REST API', async () => {
    const response = await app.fetch(new Request('http://clinic.local/patients/p1', { headers: { authorization: 'Bearer dr-costa' } }));
    expect(await response.json()).toMatchObject({ diagnosis: 'asthma' });
  });
});
