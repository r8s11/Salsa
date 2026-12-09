import type { ReactNode } from "react";
import "./EventPageStatus.css";

interface EventPageStatusProps {
  /** "alert" announces a failure; "status" announces a wait. */
  tone?: "status" | "alert";
  /** Retry action, when the state has one. */
  action?: ReactNode;
  children: ReactNode;
}

/** Page-level waiting and failure state for the event routes. */
export default function EventPageStatus({
  tone = "status",
  action,
  children,
}: EventPageStatusProps) {
  return (
    <div className="event-page--status" role={tone}>
      {children}
      {action}
    </div>
  );
}
