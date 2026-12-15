export interface CheckoutProcessingStateProps {
  message?: string;
  /** Parent-supplied hint, shown only while the flow says so. */
  statusMessage?: string;
  elapsedSeconds?: number;
  /** Show the "do not refresh" instruction only when the flow warrants it. */
  warnAgainstRefresh?: boolean;
  slowAfterSeconds?: number;
}

export function CheckoutProcessingState({
  message = "Confirming your payment…",
  statusMessage,
  elapsedSeconds,
  warnAgainstRefresh = false,
  slowAfterSeconds = 30,
}: CheckoutProcessingStateProps) {
  const slow = elapsedSeconds !== undefined && elapsedSeconds >= slowAfterSeconds;
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <p>{message}</p>
      <p>This can take a few seconds. Nothing here decides the result.</p>
      {statusMessage && <p>{statusMessage}</p>}
      {elapsedSeconds !== undefined && <p>{elapsedSeconds}s elapsed</p>}
      {slow && !statusMessage && <p>Still working. The payment provider is taking longer than usual.</p>}
      {warnAgainstRefresh && <p>Please keep this page open until we show the result.</p>}
    </div>
  );
}
export default CheckoutProcessingState;
