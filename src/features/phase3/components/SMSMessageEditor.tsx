export interface SMSMessageEditorProps {
  /** Controlled message text. */
  message?: string;
  /** Channel constraints supplied by the parent (e.g. "SMS"). */
  channel?: string | null;
  /** Opt-out / footer requirements supplied by the parent; omit when none. */
  footer?: string | null;
  /** Called when the message changes. */
  onMessageChange?: (message: string) => void;
  /** Called when the footer changes. */
  onFooterChange?: (footer: string) => void;
  /** Whether the message is required. */
  required?: boolean;
  /** Local character count; provider billing segment rules must be supplied separately. */
  maxLength?: number;
  loading?: boolean;
  error?: string | null;
}

export function SMSMessageEditor({
  message = "",
  channel,
  footer,
  onMessageChange,
  onFooterChange,
  required = false,
  maxLength,
  loading = false,
  error = null,
}: SMSMessageEditorProps) {
  if (loading) return <p role="status">Loading SMS message editor…</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <section aria-label="SMS message editor">
      <h2>SMS message</h2>
      {channel ? <p>Channel: {channel}</p> : null}
      <label>
        Message{required ? " *" : null}
        <textarea
          value={message}
          maxLength={maxLength}
          aria-required={required || undefined}
          onChange={(event) => onMessageChange?.(event.target.value)}
        />
        <span>
          Character count: {message.length}{maxLength ? `/${maxLength}` : ""} (local count; not a provider billing segment).
        </span>
      </label>
      {footer !== null ? (
        <label>
          Opt-out / footer
          <textarea
            value={footer}
            onChange={(event) => onFooterChange?.(event.target.value)}
          />
        </label>
      ) : null}
      {!required && message.length === 0 ? <p role="status">Message is optional.</p> : null}
    </section>
  );
}

export default SMSMessageEditor;
