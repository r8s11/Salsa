import type { ReactNode } from "react";

interface AdminEntityFieldProps {
  /** The control's id; the label points at it. */
  htmlFor: string;
  label: ReactNode;
  /** Helper line under the control, explaining what the value is used for. */
  helper?: ReactNode;
  children: ReactNode;
}

/** One labelled row of an entity form: label, control, optional helper. */
export default function AdminEntityField({ htmlFor, label, helper, children }: AdminEntityFieldProps) {
  return (
    <div className="admin-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {helper && <p className="admin-form__helper">{helper}</p>}
    </div>
  );
}
