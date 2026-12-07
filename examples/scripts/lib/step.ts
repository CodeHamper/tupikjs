export interface HeaderContext {
  readonly body: string | undefined;
  readonly vars: ReadonlyMap<string, string>;
}

export type HeaderValue = string | ((context: HeaderContext) => string);

/** One request in a scene. Paths and header values may contain `$variables` captured earlier. */
export interface RequestStep {
  /** Printed as a `# comment` line above the command: what this request shows. */
  readonly note?: string;
  readonly method: string;
  readonly path: string;
  readonly headers?: Readonly<Record<string, HeaderValue>>;
  readonly body?: string;
  /** Actor used for this step. Defaults to `main`. */
  readonly as?: string;
  /** Send the browser CSRF header and cookies. Defaults to true. */
  readonly csrf?: boolean;
  /** Top-level JSON fields captured into the actor variables. */
  readonly capture?: readonly string[];
  /** Read this many lines from a streaming response and close it. */
  readonly stream?: number;
  /** Maximum response body lines before the `…` marker. Defaults to 12. */
  readonly bodyLines?: number;
  /** Response headers to print. Defaults to `content-type`. */
  readonly show?: readonly string[];
}

/** Steps that wire data between printed requests and never appear in the transcript. */
export interface SetupStep {
  readonly setup: () => Promise<void>;
}

export type Step = RequestStep | SetupStep;

export const isRequestStep = (step: Step): step is RequestStep => 'method' in step;
