import { Component, h } from 'preact';
import type { ComponentChildren, ComponentType } from 'preact';

interface BoundaryProps {
  readonly resetKey?: unknown;
  readonly children?: ComponentChildren;
}

interface BoundaryState {
  /** The error on show, in an object because anything can be thrown, `undefined` too. */
  readonly failure?: { readonly error: unknown } | undefined;
  readonly resetKey?: unknown;
}

/**
 * Calls a collector of errors. One that throws must not take the place of the error it was given, nor of the fallback:
 * what it throws becomes a rejection nobody handles, which the browser prints and `reportErrors` sends.
 */
export function callCollector(collect: () => void): void {
  try {
    collect();
  } catch (error) {
    void Promise.reject(error);
  }
}

/** What `ErrorBoundary` and the boundary the Router puts around a screen have in common. */
export abstract class Boundary<Props extends BoundaryProps> extends Component<Props, BoundaryState> {
  override state: BoundaryState = { resetKey: this.props.resetKey };

  static override getDerivedStateFromProps(props: BoundaryProps, state: BoundaryState): BoundaryState | null {
    return Object.is(props.resetKey, state.resetKey) ? null : { resetKey: props.resetKey, failure: undefined };
  }

  /** Clears the error and renders the children again, from their first state. */
  readonly reset = (): void => this.setState({ failure: undefined });

  override componentDidCatch(error: unknown): void {
    // The fallback itself broke. Without a state change here, Preact takes the error to the next boundary above.
    if (this.state.failure !== undefined) return;
    if (this.caught(error)) this.setState({ failure: { error } });
  }

  override render(): ComponentChildren {
    const { failure } = this.state;
    return failure === undefined ? this.props.children : this.fallback(failure.error);
  }

  /** Told of every error; `false` leaves it to the next boundary above. */
  protected abstract caught(error: unknown): boolean;
  protected abstract fallback(error: unknown): ComponentChildren;
}

/** What the `fallback` of an `ErrorBoundary` receives. */
export interface ErrorFallbackProps {
  /** What was thrown, which may be anything. */
  readonly error: unknown;
  /** Clears the error and renders the children again, from their first state. */
  readonly reset: () => void;
}

export interface ErrorBoundaryProps {
  /** Shown in place of the children after one of them throws. */
  readonly fallback: ComponentType<ErrorFallbackProps>;
  /** The hook for a collector of errors: called once per error caught. */
  readonly onError?: (error: unknown, info: { readonly phase: 'render' }) => void;
  /** A change of this value clears the error, as `reset` does. */
  readonly resetKey?: unknown;
  readonly children?: ComponentChildren;
}

/**
 * Shows `fallback` when a component below it throws while it renders or in its lifecycle, effects included. An error
 * of an event handler, a timer or a promise is not caught: Preact does not see it. An error of the fallback goes to
 * the next boundary above. It works anywhere in a Preact tree, inside a `<Router>` or not.
 */
export class ErrorBoundary extends Boundary<ErrorBoundaryProps> {
  protected override caught(error: unknown): boolean {
    const { onError } = this.props;
    if (onError !== undefined) callCollector(() => onError(error, { phase: 'render' }));
    return true;
  }

  protected override fallback(error: unknown): ComponentChildren {
    return h(this.props.fallback, { error, reset: this.reset });
  }
}
