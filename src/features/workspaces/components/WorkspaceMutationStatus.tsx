export default function WorkspaceMutationStatus({ message, error }: {
  message: string;
  error: boolean;
}) {
  return <p className={error ? "ws-status ws-status--error" : "ws-status"} role="status">{message}</p>;
}
