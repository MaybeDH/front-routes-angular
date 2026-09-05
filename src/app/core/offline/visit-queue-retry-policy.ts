/**
 * Framework-free retry/backoff decision logic for the offline queue. Only
 * called after a failed send attempt (the caller handles success directly).
 * Mirrored in plain JS by src/sw-additions/visit-queue-sync.js — keep both in sync by hand.
 */

export type SendFailure = { kind: 'http-error'; status: number } | { kind: 'network-error' };

export type RetryDecision =
  | { nextStatus: 'error'; retryCount: number }
  | { nextStatus: 'pending'; retryCount: number; backoffMs: number };

function isNonRetryableClientError(failure: SendFailure): boolean {
  return (
    failure.kind === 'http-error' &&
    failure.status >= 400 &&
    failure.status < 500 &&
    failure.status !== 408 &&
    failure.status !== 429
  );
}

export function computeBackoffDelay(retryCount: number): number {
  const base = Math.min(1000 * 2 ** retryCount, 30_000);
  const jitter = (Math.random() - 0.5) * 0.4 * base;
  return base + jitter;
}

export function classifyOutcome(
  failure: SendFailure,
  retryCount: number,
  maxRetries: number,
): RetryDecision {
  const nextRetry = retryCount + 1;

  if (isNonRetryableClientError(failure)) {
    return { nextStatus: 'error', retryCount: nextRetry };
  }

  if (nextRetry >= maxRetries) {
    return { nextStatus: 'error', retryCount: nextRetry };
  }

  return {
    nextStatus: 'pending',
    retryCount: nextRetry,
    backoffMs: computeBackoffDelay(nextRetry),
  };
}
