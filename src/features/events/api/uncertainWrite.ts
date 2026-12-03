/**
 * A create RPC whose answer never arrived (or arrived without the new id) may
 * still have committed: these RPCs carry no idempotency key, so sending them
 * again can create a duplicate. Callers must not report this as saved or as
 * failed, and must not retry it until the person has checked.
 */
export class UncertainWriteError extends Error {
  constructor() {
    super(
      "The connection dropped before the server confirmed this save, so it may have been saved."
    );
    this.name = "UncertainWriteError";
  }
}

/**
 * PostgREST answers every call it rejected with an error code. Status 0 (no
 * response) or a 5xx without a code (a gateway timeout) gives no verdict.
 */
export function isUncertainFailure(status: number, error: { code?: string }): boolean {
  return status === 0 || (status >= 500 && !error.code);
}
