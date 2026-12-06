import type { APIRoute } from 'astro';
import { uiLlmsTxt } from '../../lib/ui-page-markdown';

export const GET: APIRoute = () => new Response(uiLlmsTxt(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
