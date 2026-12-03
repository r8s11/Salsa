import { useId, useRef, useState, type FormEvent } from "react";
import Button from "../../../components/ui/Button";
import FormFieldError from "../../../shared/forms/FormFieldError";
import { fieldErrorProps } from "../../../shared/forms/fieldErrorProps";
import { newClientKey } from "../model";

const MAX = 2000;

/**
 * One message at a time. The idempotency key belongs to the draft: a retry of
 * the same text after a lost response cannot store it twice, and a new draft
 * gets a new key.
 */
export function InquiryReplyForm({ onSend }: { onSend: (body: string, clientKey: string) => Promise<unknown> }) {
  const id = useId();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const key = useRef<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [sent, setSent] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const text = body.trim();
    if (!text || text.length > MAX) {
      setError(text ? `Keep your message to ${MAX.toLocaleString("en-US")} characters.` : "Write a message before sending.");
      field.current?.focus();
      return;
    }
    key.current ??= newClientKey();
    setSending(true);
    setError(null);
    setSent("");
    try {
      await onSend(text, key.current);
      key.current = null;
      setBody("");
      setSent("Message sent.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "We couldn’t send your message. Please try again.");
      field.current?.focus();
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="inq-reply" onSubmit={(event) => void submit(event)} noValidate>
      <label htmlFor={`${id}-body`}>Your message</label>
      <textarea
        id={`${id}-body`}
        ref={field}
        name="body"
        rows={4}
        maxLength={MAX}
        value={body}
        {...fieldErrorProps(`${id}-error`, error, `${id}-hint`)}
        onChange={(event) => {
          setBody(event.target.value);
          setError(null);
          // Changed text is a new draft with its own key.
          key.current = null;
        }}
      />
      <span id={`${id}-hint`} className="inq-hint">Up to {MAX.toLocaleString("en-US")} characters. Replies stay on Salsa Segura.</span>
      <FormFieldError id={`${id}-error`} message={error} />
      <div className="inq-actions">
        <Button type="submit" loading={sending} loadingLabel="Sending…">Send message</Button>
        <span className="inq-hint" role="status">{sent}</span>
      </div>
    </form>
  );
}
