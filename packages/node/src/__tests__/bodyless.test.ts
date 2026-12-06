import { describe, expect, it } from 'vitest';
import { NodeRequest, requestHasBody } from '../index.js';

const bytes = (text: string): ReadableStream<Uint8Array> =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });

describe('bodyless methods (node and uWS share the rule)', () => {
  it('reports no body for GET, HEAD and OPTIONS whatever the headers say', () => {
    expect(requestHasBody('GET', { 'content-length': '5' })).toBe(false);
    expect(requestHasBody('HEAD', { 'transfer-encoding': 'chunked' })).toBe(false);
    expect(requestHasBody('OPTIONS', { 'content-length': '5' })).toBe(false);
    expect(requestHasBody('POST', { 'content-length': '5' })).toBe(true);
    expect(requestHasBody('POST', { 'content-length': '0' })).toBe(false);
    expect(requestHasBody('POST', { 'transfer-encoding': 'chunked' })).toBe(true);
    expect(requestHasBody('POST', {})).toBe(false);
  });

  it('converts a bodyless NodeRequest to a native Request instead of throwing', async () => {
    const request = new NodeRequest('GET', 'http://localhost/x', { 'content-length': '5' }, bytes('hello')).toRequest();
    expect(request.method).toBe('GET');
    expect(request.body).toBeNull();
    const head = new NodeRequest('HEAD', 'http://localhost/x', {}, bytes('hello')).toRequest();
    expect(head.method).toBe('HEAD');
  });
});
