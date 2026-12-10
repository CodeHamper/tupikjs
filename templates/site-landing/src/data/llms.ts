import { SITE } from '../config.js';
import { FEATURES } from './features.js';

/** llms.txt: a plain summary for AI tools, written at build time from the same data as the page. */
export function llmsTxt(): string {
  const features = FEATURES.map((feature) => `- ${feature.title}: ${feature.description}`).join('\n');
  return `# ${SITE.name}\n\n> ${SITE.tagline}\n\n## Features\n\n${features}\n\n## Pages\n\n- ${SITE.origin}/: landing page with pricing and FAQ\n- ${SITE.origin}/sign-in: sign in\n`;
}
