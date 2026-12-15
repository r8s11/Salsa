export interface CheckoutFailureStateProps { message: string; onRetry?: () => void; }
export function CheckoutFailureState({ message, onRetry }: CheckoutFailureStateProps) { return <div role="alert"><p>{message}</p>{onRetry && <button onClick={onRetry}>Retry</button>}</div>; }
export default CheckoutFailureState;
