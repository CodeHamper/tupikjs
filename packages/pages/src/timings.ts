/** One measured phase of a build: `name` is `phase` or `phase.step`, and `ms` its duration. */
export interface PhaseTiming {
  readonly name: string;
  readonly ms: number;
}

interface OpenPhase {
  readonly name: string;
  readonly start: number;
}

/**
 * Times the phases of a build one after another. `stage(name)` ends the running phase and starts `name`; `stage()`
 * only ends it. A phase that runs twice (a retried prerender) adds up. `now` is the clock, injectable for tests.
 */
export class PhaseTimer {
  readonly #now: () => number;
  readonly #done: PhaseTiming[] = [];
  #open: OpenPhase | undefined;

  constructor(now: () => number = () => performance.now()) {
    this.#now = now;
  }

  stage(name?: string): void {
    this.#close();
    if (name !== undefined) this.#open = { name, start: this.#now() };
  }

  /** The phases measured so far, in the order they started; a running phase is ended first. */
  phases(): readonly PhaseTiming[] {
    this.#close();
    return this.#done;
  }

  #close(): void {
    if (this.#open === undefined) return;
    this.#done.push({ name: this.#open.name, ms: Math.max(0, this.#now() - this.#open.start) });
    this.#open = undefined;
  }
}

/** A duration for the log: milliseconds below a second, seconds with two decimals from there. */
export function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;
}

/**
 * One line for the build log: the total, then each phase, and the steps of a phase in parentheses. The steps of a
 * phase are the names after its dot, so `prerender.render` is the `render` step of `prerender`. Phases that repeat
 * are summed, and the groups keep the order in which they started.
 */
export function formatTimings(phases: readonly PhaseTiming[]): string {
  const groups = new Map<string, { ms: number; steps: Map<string, number> }>();
  let total = 0;
  for (const { name, ms } of phases) {
    const dot = name.indexOf('.');
    const group = dot === -1 ? name : name.slice(0, dot);
    const entry = groups.get(group) ?? { ms: 0, steps: new Map<string, number>() };
    entry.ms += ms;
    if (dot !== -1) {
      const step = name.slice(dot + 1);
      entry.steps.set(step, (entry.steps.get(step) ?? 0) + ms);
    }
    groups.set(group, entry);
    total += ms;
  }
  const items = [...groups].map(([group, { ms, steps }]) => {
    const parts = [...steps].map(([step, stepMs]) => `${step} ${formatMs(stepMs)}`);
    return `${group} ${formatMs(ms)}${parts.length === 0 ? '' : ` (${parts.join(', ')})`}`;
  });
  return `tupik-pages: timings (total ${formatMs(total)}): ${items.join(', ')}`;
}
