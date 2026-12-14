import type { ReactNode } from "react";

/** A form's refusal or validation problem, in the reader's words. */
export default function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p className="ws-form__alert" role="alert">
      {children}
    </p>
  );
}
