/**
 * The three labels `instructor_trust_labels` returns, each from exactly one
 * source: profile control (an approved owner), verified affiliation (a confirmed
 * current school appointment) and a credential (the instructor's own statement).
 * A missing key means the source has nothing to show, never a weaker claim.
 * Verified participation is not part of this shape; session 126 owns it.
 */
export const TRUST_LABEL_KINDS = ["control", "affiliation", "credential"] as const;
export type TrustLabelKind = (typeof TRUST_LABEL_KINDS)[number];

/** `state` names the source; the wording lives with the projection. */
export type TrustLabel = {
  state: "owned" | "confirmed" | "stated";
  label: string;
  explanation: string;
  /** Confirmed appointments or listed entries; absent when the source is control. */
  count?: number;
};

export type InstructorTrustLabels = {
  slug: string;
} & Record<TrustLabelKind, TrustLabel | null>;

/** The labels in a stable order, skipping the ones this profile cannot show. */
export function presentTrustLabels(labels: InstructorTrustLabels | null | undefined): { kind: TrustLabelKind; label: TrustLabel }[] {
  if (!labels) return [];
  return TRUST_LABEL_KINDS.flatMap((kind) => (labels[kind] ? [{ kind, label: labels[kind]! }] : []));
}
