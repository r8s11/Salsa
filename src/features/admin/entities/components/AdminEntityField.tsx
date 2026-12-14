import type { ReactNode } from "react";

interface AdminEntityFieldProps {
  /** The control's id; the label points at it. */
  htmlFor: string;
  label: ReactNode;
  /** Helper line under the control, explaining what the value is used for. */
  helper?: ReactNode;
  /** Message shown under the control when the value is rejected. */
  error?: ReactNode;
  children: ReactNode;
}

/**
 * One labelled row of an entity form: label, control, optional helper and error.
 * The error is an alert, so it is announced when it appears; the describedby on the
 * control points at its id, so focus on the control reads it again.
 */
export default function AdminEntityField({ htmlFor, label, helper, error, children }: AdminEntityFieldProps) {
  return (
    <div className="admin-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {helper && <p className="admin-form__helper">{helper}</p>}
      {error && <p id={`${htmlFor}-error`} className="admin-field__error" role="alert">{error}</p>}
    </div>
  );
}
