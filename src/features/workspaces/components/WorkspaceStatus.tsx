import type { ReactNode } from "react";

type WorkspaceStatusProps = {
  children: ReactNode;
  /** Red error text; the live region becomes an alert unless `role` overrides it. */
  error?: boolean;
  /** Override the live region when one message carries both outcomes. */
  role?: "status" | "alert";
};

/** One line of workspace feedback: what just happened, or what went wrong. */
export default function WorkspaceStatus({ children, error = false, role }: WorkspaceStatusProps) {
  return (
    <p className={error ? "ws-status ws-status--error" : "ws-status"} role={role ?? (error ? "alert" : "status")}>
      {children}
    </p>
  );
}
