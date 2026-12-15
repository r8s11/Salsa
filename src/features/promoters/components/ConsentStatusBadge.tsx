export type ConsentState = "opted_in" | "opted_out" | "unknown";

const STATE_TEXT: Record<ConsentState, string> = {
  opted_in: "Opted in",
  opted_out: "Opted out",
  unknown: "Consent not known",
};

export interface ChannelConsent {
  state: ConsentState | string;
  source?: string;
  date?: string;
}

export interface ConsentStatusBadgeProps {
  /** Each channel is separate; a missing channel is shown as not known, never as consent. */
  email?: ChannelConsent;
  sms?: ChannelConsent;
  variant?: "compact" | "detailed";
  /** The parent decides whether source and date may be shown. */
  canViewSource?: boolean;
}

function channel(label: string, consent: ChannelConsent | undefined, detailed: boolean, canViewSource: boolean) {
  const state = consent && consent.state in STATE_TEXT ? (consent.state as ConsentState) : "unknown";
  return (
    <span data-channel={label.toLowerCase()} data-state={state}>
      {label}: {STATE_TEXT[state]}
      {detailed && canViewSource && consent?.source && ` · from ${consent.source}`}
      {detailed && canViewSource && consent?.date && ` · ${consent.date}`}
      {detailed && !consent && " · nothing recorded"}
    </span>
  );
}

export function ConsentStatusBadge({ email, sms, variant = "compact", canViewSource = false }: ConsentStatusBadgeProps) {
  const detailed = variant === "detailed";
  return (
    <p aria-label="Marketing consent">
      {channel("Email", email, detailed, canViewSource)}
      {" · "}
      {channel("SMS", sms, detailed, canViewSource)}
    </p>
  );
}
export default ConsentStatusBadge;
