export interface EmailContentEditorProps {
  /** Initial subject value. */
  subject?: string;
  /** Initial body value. */
  body?: string;
  /** Initial preview text value (the email's preview text). */
  previewText?: string;
  /** Supplied personalization tokens, e.g. "first name". Safe to insert
   *  only when supplied; the component never invents tokens. */
  tokens?: string[];
  /** Called when the subject or body changes. */
  onSubjectChange?: (subject: string) => void;
  onBodyChange?: (body: string) => void;
  /** Called when the preview text changes. */
  onPreviewTextChange?: (previewText: string) => void;
  /** Character limits; undefined means the contract has no limit. */
  subjectLimit?: number;
  bodyLimit?: number;
  previewTextLimit?: number;
  loading?: boolean;
  error?: string | null;
}

export const EMAIL_CONTENT_RULES = {
  subjectMax: 100,
  bodyMax: 1000,
  previewTextMax: 150,
};

function fits(value: string, max?: number): boolean {
  return max === undefined || value.length <= max;
}

export function EmailContentEditor({
  subject = "",
  body = "",
  previewText = "",
  tokens = [],
  onSubjectChange,
  onBodyChange,
  onPreviewTextChange,
  subjectLimit,
  bodyLimit,
  previewTextLimit,
  loading = false,
  error = null,
}: EmailContentEditorProps) {
  if (loading) return <p role="status">Loading email content editor…</p>;
  if (error) return <p role="alert">{error}</p>;

  const subjectTooLong = !fits(subject, subjectLimit);
  const bodyTooLong = !fits(body, bodyLimit);
  const previewTooLong = !fits(previewText, previewTextLimit);
  const valid = !subjectTooLong && !bodyTooLong && !previewTooLong;

  return (
    <section aria-label="Email content editor">
      <h2>Email content</h2>
      <label>
        Subject
        <input
          type="text"
          value={subject}
          maxLength={subjectLimit}
          aria-invalid={subjectTooLong || undefined}
          onChange={(event) => onSubjectChange?.(event.target.value)}
        />
        {subjectTooLong ? " Too long." : null}
      </label>
      <label>
        Preview text
        <textarea
          value={previewText}
          maxLength={previewTextLimit}
          aria-invalid={previewTooLong || undefined}
          onChange={(event) => onPreviewTextChange?.(event.target.value)}
        />
        {previewTooLong ? " Too long." : null}
      </label>
      <label>
        Body
        <textarea
          value={body}
          maxLength={bodyLimit}
          aria-invalid={bodyTooLong || undefined}
          onChange={(event) => onBodyChange?.(event.target.value)}
        />
        {bodyTooLong ? " Too long." : null}
      </label>
      <p>Tokens supplied: {tokens.length === 0 ? "none" : tokens.join(", ")}</p>
      <p role="status">Character counts: subject {subject.length}{subjectLimit ? `/${subjectLimit}` : ""}, body {body.length}{bodyLimit ? `/${bodyLimit}` : ""}, preview {previewText.length}{previewTextLimit ? `/${previewTextLimit}` : ""}.</p>
      {!valid ? <p role="alert">Some values exceed their limits.</p> : null}
    </section>
  );
}

export default EmailContentEditor;
