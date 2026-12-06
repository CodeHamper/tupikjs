import type { APIRoute } from 'astro';
import { uiLlmsFull } from '../../lib/ui-page-markdown';

export const GET: APIRoute = () => new Response(uiLlmsFull(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
