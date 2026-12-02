import type { ExecutionContextLike } from '@tupik/core';

export type { ExecutionContextLike } from '@tupik/core';

type Awaitable<T> = T | Promise<T>;

/**
 * Structural subset of `@tupik/core` apps accepted by the edge adapter.
 * `env`/`executionCtx` are forwarded to `ctx.runtime` (Cloudflare Workers).
 */
export interface EdgeApp {
  fetch(request: Request, env?: unknown, executionCtx?: ExecutionContextLike): Promise<Response>;
}

/** WinterCG-style Fetch handler; Workers pass `env` and `ctx` as extra arguments. */
export type EdgeHandler<TEnv = unknown> = (
  request: Request,
  env?: TEnv,
  executionCtx?: ExecutionContextLike,
) => Promise<Response>;

/** Cron Trigger controller passed to `scheduled` (structural subset of Cloudflare's `ScheduledController`). */
export interface ScheduledControllerLike {
  readonly cron: string;
  readonly scheduledTime: number;
  noRetry(): void;
}

/** One queue message (structural subset of Cloudflare's `Message`). */
export interface MessageLike<TBody = unknown> {
  readonly id: string;
  readonly body: TBody;
  readonly attempts: number;
  readonly timestamp: Date;
  ack(): void;
  retry(options?: { delaySeconds?: number }): void;
}

/** A batch delivered to `queue` (structural subset of Cloudflare's `MessageBatch`). */
export interface MessageBatchLike<TBody = unknown> {
  readonly queue: string;
  readonly messages: readonly MessageLike<TBody>[];
  ackAll(): void;
  retryAll(options?: { delaySeconds?: number }): void;
}

/** Inbound email for Email Routing (structural subset of Cloudflare's `ForwardableEmailMessage`). */
export interface ForwardableEmailMessageLike {
  readonly from: string;
  readonly to: string;
  readonly headers: Headers;
  readonly raw: ReadableStream<Uint8Array>;
  readonly rawSize: number;
  setReject(reason: string): void;
  forward(rcptTo: string, headers?: Headers): Promise<unknown>;
}

export type ScheduledHandler<TEnv> = (controller: ScheduledControllerLike, env: TEnv, ctx: ExecutionContextLike) => Awaitable<void>;
export type EmailHandler<TEnv> = (message: ForwardableEmailMessageLike, env: TEnv, ctx: ExecutionContextLike) => Awaitable<void>;

// Declared as methods so the body type is checked bivariantly: the producer declares the body,
// so a consumer typed for `MessageBatchLike<Job>` fits the platform's `MessageBatchLike<unknown>`.
interface QueueBatchMethod<TEnv, TBody> {
  handle(batch: MessageBatchLike<TBody>, env: TEnv, ctx: ExecutionContextLike): Awaitable<void>;
}

/** Whole-batch consumer: you ack or retry the messages yourself. */
export type QueueBatchHandler<TEnv, TBody = unknown> = QueueBatchMethod<TEnv, TBody>['handle'];

/** Where a per-message failure happened, without the message body. */
export interface QueueFailure {
  readonly queue: string;
  readonly messageId: string;
  readonly attempts: number;
}

/**
 * Per-message consumer: each message is acked when `message` resolves and retried when it throws,
 * so one bad message never makes the platform redeliver the whole batch.
 */
export interface QueueConsumer<TEnv, TBody = unknown> {
  message(body: TBody, message: MessageLike<TBody>, env: TEnv, ctx: ExecutionContextLike): Awaitable<void>;
  /** Delay before a failed message is delivered again. Default: the queue's own retry delay. */
  readonly retryDelaySeconds?: number;
  /** Called for each failed message. Default: `console.error` with the error name and message id only. */
  onError?(error: unknown, failure: QueueFailure): void;
}

/** Handlers for the Worker events other than `fetch`. */
export interface EdgeWorkerHandlers<TEnv> {
  readonly scheduled?: ScheduledHandler<TEnv>;
  readonly queue?: QueueBatchHandler<TEnv> | QueueConsumer<TEnv>;
  readonly email?: EmailHandler<TEnv>;
}

/** Worker module export: `fetch` plus the event handlers that were given. */
export interface EdgeWorker<TEnv> {
  readonly fetch: EdgeHandler<TEnv>;
  readonly scheduled?: ScheduledHandler<TEnv>;
  readonly queue?: QueueBatchHandler<TEnv>;
  readonly email?: EmailHandler<TEnv>;
}
