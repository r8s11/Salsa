export interface RegistrationErrorStateProps { message: string; onRetry?: () => void; }
export function RegistrationErrorState({ message, onRetry }: RegistrationErrorStateProps) {
  return <div role="alert"><p>{message}</p>{onRetry && <button type="button" onClick={onRetry}>Retry</button>}</div>;
}
export default RegistrationErrorState;
