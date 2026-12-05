import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Button from "../../../components/ui/Button";
import "./inquiries.css";

export const REVOKE_WARNING =
  "Revocation takes effect on the next request. It cannot recall what the delegate has already seen.";

type Props = {
  mode: "assign" | "revoke" | null;
  /** How many conversations the action covers. */
  count: number;
  /** A reassignment names the current delegate so the owner knows who loses access. */
  currentDelegate?: string | null;
  pending: boolean;
  /** Shown inside the dialog, such as "No member has that username". */
  error: string | null;
  onAssign: (username: string) => void;
  onRevoke: () => void;
  onClose: () => void;
};

const plural = (count: number) => (count === 1 ? "1 conversation" : `${count} conversations`);

/**
 * A native modal <dialog>: the browser makes the page inert, contains focus,
 * closes on Esc and returns focus to the button that opened it.
 */
export function InquiryDelegationDialog(props: Props) {
  const { mode, pending, onClose } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (mode && !dialog.open) dialog.showModal();
    else if (!mode && dialog.open) dialog.close();
  }, [mode]);

  return (
    <dialog
      ref={ref}
      className="inq-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      onCancel={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      {mode && (
        <DelegationForm
          {...props}
          mode={mode}
          titleId={titleId}
          descriptionId={descriptionId}
          close={() => ref.current?.close()}
        />
      )}
    </dialog>
  );
}

/** Mounted per opening, so the username starts empty every time. */
function DelegationForm({
  mode,
  count,
  currentDelegate,
  pending,
  error,
  onAssign,
  onRevoke,
  titleId,
  descriptionId,
  close,
}: Props & {
  mode: "assign" | "revoke";
  titleId: string;
  descriptionId: string;
  close: () => void;
}) {
  const fieldId = useId();
  const [username, setUsername] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending) return;
    if (mode === "assign") onAssign(username.trim());
    else onRevoke();
  };
  return (
    <form className="inq-dialog__body" onSubmit={submit} noValidate>
      <h1 id={titleId}>
        {mode === "assign"
          ? currentDelegate
            ? `Reassign this conversation`
            : `Assign ${plural(count)}`
          : `Revoke access to ${plural(count)}`}
      </h1>
      {mode === "assign" ? (
        <>
          <div id={descriptionId} className="inq-dialog__copy">
            <p>
              The member you name will see only the selected{" "}
              {count === 1 ? "conversation" : "conversations"}: the request, the messages and the
              student’s name. Nothing else on your listing, and nothing that arrives later.
            </p>
            <p>They can reply, accept and decline. Only you can complete or cancel an inquiry.</p>
            {currentDelegate && <p>@{currentDelegate} will lose access on their next request.</p>}
          </div>
          <div className="inq-field">
            <label htmlFor={fieldId}>Member’s username</label>
            <input
              id={fieldId}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              required
              disabled={pending}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${fieldId}-error` : undefined}
            />
          </div>
        </>
      ) : (
        <p id={descriptionId} className="inq-dialog__copy">
          {REVOKE_WARNING}
        </p>
      )}
      {error && (
        <p id={`${fieldId}-error`} className="inq-error" role="alert">
          {error}
        </p>
      )}
      <div className="inq-actions inq-dialog__actions">
        {/* First in the row: the dialog's initial focus lands on the safe action when there is no field. */}
        <Button variant="secondary" disabled={pending} onClick={close}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant={mode === "revoke" ? "danger" : "primary"}
          loading={pending}
          disabled={mode === "assign" && username.trim() === ""}
        >
          {mode === "assign" ? "Assign" : "Revoke access"}
        </Button>
      </div>
    </form>
  );
}
