import { errorMessage } from "../hooks/useEntityWorkspace";
import WorkspaceStatus from "./WorkspaceStatus";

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
  if (error) return <WorkspaceStatus error>{errorMessage(error)}</WorkspaceStatus>;
  return null;
}
