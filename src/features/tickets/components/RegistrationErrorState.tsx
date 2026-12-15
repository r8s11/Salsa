import { useEffect, useRef } from "react";

export type RegistrationErrorCategory =
  | "validation"
  | "ticket-unavailable"
  | "registration-closed"
  | "capacity-reached"
  | "network"
  | "submission";

const COPY: Record<RegistrationErrorCategory, string> = {
  validation: "Some answers need attention. Check the highlighted fields.",
  "ticket-unavailable": "That ticket is no longer offered. Choose another one.",
  "registration-closed": "Registration for this event is closed.",
  "capacity-reached": "This event is full. Join the waitlist if one is offered.",
  network: "We could not reach the server. Check your connection and try again.",
  submission: "Your registration did not go through. Your answers are kept, so you can try again.",
};

export interface RegistrationErrorStateProps {
  /** Category from the parent; a raw message is never shown. */
  category?: RegistrationErrorCategory;
  /** Short parent-supplied context, shown as plain text. */
  message?: string;
  onRetry?: () => void;
  onBack?: () => void;
  focusOnMount?: boolean;
}

export function RegistrationErrorState({
  category = "submission",
  message,
  onRetry,
  onBack,
  focusOnMount = true,
}: RegistrationErrorStateProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusOnMount) ref.current?.focus();
  }, [focusOnMount]);
  const copy = category in COPY ? COPY[category] : COPY.submission;
  return (
    <div ref={ref} role="alert" tabIndex={-1} aria-live="assertive">
      <p>{copy}</p>
      {message && <p>{message}</p>}
      {(onRetry || onBack) && (
        <div>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
          {onBack && (
            <button type="button" onClick={onBack}>
              Go back
            </button>
          )}
        </div>
      )}
    </div>
  );
}
export default RegistrationErrorState;
