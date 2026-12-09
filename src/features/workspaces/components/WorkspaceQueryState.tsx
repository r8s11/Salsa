import { errorMessage } from "../hooks/useEntityWorkspace";

export interface WorkspaceQueryStateProps {
  pending: boolean;
  error: unknown;
  pendingLabel: string;
}

/** Shared loading / failure state for a workspace page data read. */
export default function WorkspaceQueryState({
  pending,
  error,
  pendingLabel,
}: WorkspaceQueryStateProps) {
  if (pending) return <p className="ws-note" role="status">{pendingLabel}</p>;
  if (error) return <p className="ws-status ws-status--error" role="alert">{errorMessage(error)}</p>;
  return null;
}
