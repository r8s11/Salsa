import { useId } from "react";

export interface AttendeeDetails {
  name: string;
  email: string;
}

export interface AttendeeDetailsFormProps {
  value: AttendeeDetails;
  onChange: (value: AttendeeDetails) => void;
  errors?: Partial<AttendeeDetails>;
  /** Account mode prefills and can lock the email; guest mode collects it. */
  mode?: "guest" | "account";
  accountEmail?: string | null;
  disabled?: boolean;
}

export function AttendeeDetailsForm({
  value,
  onChange,
  errors,
  mode = "guest",
  accountEmail = null,
  disabled = false,
}: AttendeeDetailsFormProps) {
  const id = useId();
  const nameId = `${id}-name`;
  const emailId = `${id}-email`;
  const emailLocked = mode === "account" && !!accountEmail;
  const email = emailLocked ? accountEmail : value.email;
  return (
    <div>
      {mode === "account" ? (
        <p>You are registering as {accountEmail ?? "your account"}.</p>
      ) : (
        <p>No account needed. We use your email only to send your confirmation and its cancellation link.</p>
      )}
      <label htmlFor={nameId}>Name</label>
      <input
        id={nameId}
        autoComplete="name"
        value={value.name}
        disabled={disabled}
        aria-invalid={!!errors?.name}
        aria-describedby={errors?.name ? `${nameId}-error` : undefined}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      {errors?.name && (
        <p id={`${nameId}-error`} role="alert">
          {errors.name}
        </p>
      )}
      <label htmlFor={emailId}>Email</label>
      <input
        id={emailId}
        type="email"
        inputMode="email"
        autoComplete="email"
        value={email ?? ""}
        readOnly={emailLocked}
        disabled={disabled}
        aria-invalid={!!errors?.email}
        aria-describedby={errors?.email ? `${emailId}-error` : undefined}
        onChange={(e) => onChange({ ...value, email: e.target.value })}
      />
      {emailLocked && <p>This is the email on your account.</p>}
      {errors?.email && (
        <p id={`${emailId}-error`} role="alert">
          {errors.email}
        </p>
      )}
    </div>
  );
}
export default AttendeeDetailsForm;
