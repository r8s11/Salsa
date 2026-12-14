import WorkspaceStatus from "./WorkspaceStatus";

/** One line of a workspace mutation's result, kept as a status even when it is an error. */
export default function WorkspaceMutationStatus({ message, error }: {
  message: string;
  error: boolean;
}) {
  return <WorkspaceStatus error={error} role="status">{message}</WorkspaceStatus>;
}
