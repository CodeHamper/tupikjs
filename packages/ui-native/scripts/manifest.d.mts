export interface ManifestProp {
  name: string;
  type: string;
  required: boolean;
  default?: string;
  description: string;
}
export interface ManifestComponent {
  name: string;
  summary: string;
  use: string;
  avoid: string;
  accessibility: string[];
  example: string;
  web?: string;
  import: string;
  inherits?: string;
  props: ManifestProp[];
}
export interface Manifest {
  format: number;
  name: string;
  version: string;
  values: Record<string, string[]>;
  components: ManifestComponent[];
}
export function buildManifest(): Promise<Manifest>;
export function propsMarkdown(manifest: Manifest): string;
export function cell(text: string): string;
