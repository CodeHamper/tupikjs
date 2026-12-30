import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import { createMcpServer, JSON_RPC_ERRORS } from '../index.js';
import type { McpServer, McpServerOptions } from '../index.js';

const VERSION = '2026-07-28';
const PREFIX = 'io.modelcontextprotocol/';

function app() {
  const tool = (name: string) => ({ access: 'public' as const, tags: ['mcp'], handler: () => ({ name }) });
  return createApp().register(
    createModule('/items').get('/a', tool('a')).get('/b', tool('b')).get('/c', tool('c')).get('/d', tool('d')).get('/e', tool('e')),
  );
}

function server(options: McpServerOptions = {}): McpServer {
  return createMcpServer(app(), options);
}

interface ListReply {
  readonly status: number;
  readonly result?: { tools?: { name: string }[]; nextCursor?: string; ttlMs?: number; cacheScope?: string };
  readonly error?: { code: number; message: string };
}

type Mode = 'stateful' | 'stateless';

async function list(target: McpServer, mode: Mode, params: Record<string, unknown> = {}): Promise<ListReply> {
  const headers: Record<string, string> = mode === 'stateless' ? { 'mcp-protocol-version': VERSION, 'mcp-method': 'tools/list' } : {};
  const sent = mode === 'stateless'
    ? { ...params, _meta: { [`${PREFIX}protocolVersion`]: VERSION, [`${PREFIX}clientCapabilities`]: {} } }
    : params;
  const response = await target.fetch(new Request('http://mcp.local/mcp', {
    method: 'POST',
    headers,
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: sent }),
  }));
  const body = await response.json() as Omit<ListReply, 'status'>;
  return { status: response.status, ...body };
}

const MODES: readonly Mode[] = ['stateful', 'stateless'];

describe.each(MODES)('createMcpServer — tools/list pagination (%s)', (mode) => {
  it('walks every tool exactly once in pages of toolsPageSize', async () => {
    const paged = server({ toolsPageSize: 2 });
    const pages: string[][] = [];
    let cursor: string | undefined;
    do {
      const reply = await list(paged, mode, cursor === undefined ? {} : { cursor });
      expect(reply.error).toBeUndefined();
      pages.push((reply.result?.tools ?? []).map((tool) => tool.name));
      cursor = reply.result?.nextCursor;
      if (mode === 'stateless') expect(reply.result).toMatchObject({ ttlMs: 300_000, cacheScope: 'private' });
    } while (cursor !== undefined && pages.length < 10);
    expect(pages.map((page) => page.length)).toEqual([2, 2, 1]);
    const names = pages.flat();
    expect(names).toEqual(paged.tools.map((tool) => tool.name));
    expect(new Set(names).size).toBe(5);
  });

  it('leaves nextCursor out of the last page, also when the list divides evenly', async () => {
    const even = await list(server({ toolsPageSize: 5 }), mode);
    expect(even.result?.tools).toHaveLength(5);
    expect(even.result !== undefined && 'nextCursor' in even.result).toBe(false);
    const large = await list(server({ toolsPageSize: 100 }), mode);
    expect(large.result?.tools).toHaveLength(5);
    expect(large.result !== undefined && 'nextCursor' in large.result).toBe(false);
  });

  it('returns every tool and no nextCursor when toolsPageSize is not set, ignoring any cursor', async () => {
    const plain = server();
    for (const params of [{}, { cursor: 'whatever' }]) {
      const reply = await list(plain, mode, params);
      expect(reply.result?.tools).toEqual(plain.tools);
      expect(reply.result !== undefined && 'nextCursor' in reply.result).toBe(false);
    }
  });

  it.each([
    ['malformed', '!!not base64!!'],
    ['truncated base64', 'Q'],
    ['not a string', 2],
    ['null', null],
    ['out of range', 'NQ'],
    ['zero (the first page has no cursor)', 'MA'],
    ['negative', 'LTE'],
    ['non-canonical encoding', 'Mg=='],
    ['non-canonical trailing bits (decodes to "2", does not round-trip)', 'Mh'],
    ['leading zero ("01")', 'MDE'],
    ['leading zero ("02")', 'MDI'],
    ['not a number', 'YWJj'],
  ])('refuses a %s cursor with invalidParams', async (_label, cursor) => {
    const reply = await list(server({ toolsPageSize: 2 }), mode, { cursor });
    expect(reply.status).toBe(200);
    expect(reply.result).toBeUndefined();
    expect(reply.error?.code).toBe(JSON_RPC_ERRORS.invalidParams);
    expect(reply.error?.message).toMatch(/cursor/);
  });
});

describe('createMcpServer — toolsPageSize validation', () => {
  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])('throws RangeError for %s', (toolsPageSize) => {
    expect(() => server({ toolsPageSize })).toThrow(RangeError);
    expect(() => server({ toolsPageSize })).toThrow(/toolsPageSize/);
  });

  it('accepts Number.MAX_SAFE_INTEGER and returns every tool without nextCursor', async () => {
    const huge = server({ toolsPageSize: Number.MAX_SAFE_INTEGER });
    const reply = await list(huge, 'stateful');
    expect(reply.error).toBeUndefined();
    expect(reply.result?.tools).toEqual(huge.tools);
    expect(reply.result !== undefined && 'nextCursor' in reply.result).toBe(false);
  });

  it('accepts a page size of 1', async () => {
    const reply = await list(server({ toolsPageSize: 1 }), 'stateful');
    expect(reply.result?.tools).toHaveLength(1);
    expect(typeof reply.result?.nextCursor).toBe('string');
  });
});
