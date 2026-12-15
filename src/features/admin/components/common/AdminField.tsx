import { Children, cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

interface AdminFieldProps {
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
 * One labelled row of an admin form: label, control, optional helper and error.
 * The error is an alert, so it is announced when it appears. The helper and error
 * carry the ids `${htmlFor}-helper` and `${htmlFor}-error`; when the field holds
 * a single control, those ids are merged into its aria-describedby (keeping any
 * ids the caller already set) and aria-invalid is set on error unless the caller
 * already declared it. With several children the control is left untouched and
 * the caller wires the attributes by hand.
 */
export default function AdminField({ htmlFor, label, helper, error, children }: AdminFieldProps) {
  const describedBy = [
    ...(helper ? [`${htmlFor}-helper`] : []),
    ...(error ? [`${htmlFor}-error`] : []),
  ];
  let control = children;
  if (describedBy.length && Children.count(children) === 1 && isValidElement(children)) {
    const childProps = children.props as Record<string, unknown>;
    const existing = typeof childProps["aria-describedby"] === "string"
      ? childProps["aria-describedby"].split(/\s+/).filter(Boolean)
      : [];
    control = cloneElement(children as ReactElement<Record<string, unknown>>, {
      "aria-describedby": [...new Set([...existing, ...describedBy])].join(" "),
      ...(error && childProps["aria-invalid"] === undefined ? { "aria-invalid": true } : {}),
    });
  }
  return (
    <div className="admin-field">
      <label htmlFor={htmlFor}>{label}</label>
      {control}
      {helper && <p id={`${htmlFor}-helper`} className="admin-field__helper">{helper}</p>}
      {error && <p id={`${htmlFor}-error`} className="admin-field__error" role="alert">{error}</p>}
    </div>
  );
}
