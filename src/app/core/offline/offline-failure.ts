import { HttpErrorResponse } from '@angular/common/http';

/**
 * Did this request fail because we never reached the server?
 *
 * ── Why this predicate has to exist ──
 *
 * Every write in the execution flow used to funnel `error:` straight into the
 * offline queue. That treats "the network is down" and "the server said no"
 * as the same event, and they are opposites. A 400, 403 or 422 is the server
 * ANSWERING — the request arrived, was understood, and was rejected. Queueing
 * it told the user "guardado, se sincronizará" for work that had already been
 * refused, and the queue then re-sent it, collected the identical 4xx, and
 * filed it as a terminal error nobody ever saw. The failure was reported as a
 * success and then buried.
 *
 * `status === 0` is the only code that means the transport itself failed:
 * no connection, DNS, a blocked CORS preflight, a cancelled request. Anything
 * else, 500 included, proves there was a server on the other end.
 */
export function isOfflineFailure(error: unknown): boolean {
  if (error instanceof HttpErrorResponse) return error.status === 0;
  // A non-HTTP rejection escaping the HttpClient pipeline is not evidence of
  // connectivity either way. Treat it as a real error: surfacing a bug beats
  // silently filing it as "pending sync".
  return false;
}
