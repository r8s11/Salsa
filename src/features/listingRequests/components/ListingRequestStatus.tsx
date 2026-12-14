import type { ReactNode } from "react";

type ListingRequestStatusProps = {
  children: ReactNode;
  /** Red alert copy; the live region becomes an alert unless `role` overrides it. */
  error?: boolean;
  /** Override the live region when one message carries both outcomes. */
  role?: "status" | "alert";
};

/** One line inside a listing-request panel: a note, or an error as an alert. */
export default function ListingRequestStatus({ children, error = false, role }: ListingRequestStatusProps) {
  return (
    <p className={error ? "lrq-status__alert" : "lrq-status__note"} role={role ?? (error ? "alert" : undefined)}>
      {children}
    </p>
  );
}
