import { fieldErrorProps } from "../../shared/forms/fieldErrorProps";
import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import FormFieldError from "../../shared/forms/FormFieldError";
import Button from "../ui/Button";

export interface FormErrors {
  name?: string | null;
  email?: string | null;
  interest?: string | null;
  message?: string | null;
}

export type ContactFormState = { name: string; email: string; interest: string; message: string };

export interface ContactFormProps {
  handleSubmit: (e: FormEvent<Element>) => Promise<void>;
  nameRef: RefObject<HTMLInputElement | null>;
  form: ContactFormState;
  setForm: Dispatch<SetStateAction<ContactFormState>>;
  clearFieldError: (field: keyof FormErrors) => void;
  errors: FormErrors;
  emailRef: RefObject<HTMLInputElement | null>;
  interestRef: RefObject<HTMLSelectElement | null>;
  messageRef: RefObject<HTMLTextAreaElement | null>;
  isSubmitting: boolean;
  isSubmitted: boolean;
}

export function ContactForm({
  handleSubmit,
  nameRef,
  form,
  setForm,
  clearFieldError,
  errors,
  emailRef,
  interestRef,
  messageRef,
  isSubmitting,
  isSubmitted,
}: ContactFormProps) {
  return (
    <form onSubmit={handleSubmit} className="contact-form" noValidate>
      <p className="contact-required-legend">* Required</p>
      <div className="form-group">
        <label htmlFor="name">Name *</label>
        <input
          id="name"
          ref={nameRef}
          value={form.name}
          onChange={(e) => {
            setForm({ ...form, name: e.target.value });
            clearFieldError("name");
          }}
          type="text"
          placeholder="Your name"
          required
          {...fieldErrorProps("contact-name-error", errors.name)}
        />
        <FormFieldError id="contact-name-error" message={errors.name} />
      </div>
      <div className="form-group">
        <label htmlFor="email">Email *</label>
        <input
          id="email"
          ref={emailRef}
          value={form.email}
          onChange={(e) => {
            setForm({ ...form, email: e.target.value });
            clearFieldError("email");
          }}
          type="email"
          placeholder="your@email.com"
          required
          {...fieldErrorProps("contact-email-error", errors.email)}
        />
        <FormFieldError id="contact-email-error" message={errors.email} />
      </div>
      <div className="form-group">
        <label htmlFor="interest">I'm interested in... *</label>
        <select
          id="interest"
          ref={interestRef}
          value={form.interest}
          onChange={(e) => {
            setForm({ ...form, interest: e.target.value });
            clearFieldError("interest");
          }}
          required
          {...fieldErrorProps("contact-interest-error", errors.interest)}
        >
          <option value="">Select an option</option>
          <option value="corporate">Corporate Events</option>
          <option value="popup">Pop-up Classes</option>
          <option value="event">Hosting An Event</option>
          <option value="other">Other</option>
        </select>
        <FormFieldError id="contact-interest-error" message={errors.interest} />
      </div>
      <div className="form-group">
        <label htmlFor="message">Message *</label>
        <textarea
          id="message"
          ref={messageRef}
          value={form.message}
          onChange={(e) => {
            setForm({ ...form, message: e.target.value });
            clearFieldError("message");
          }}
          placeholder=""
          rows={4}
          required
          {...fieldErrorProps("contact-message-error", errors.message)}
        ></textarea>
        <FormFieldError id="contact-message-error" message={errors.message} />
      </div>
      <Button type="submit" block loading={isSubmitting} loadingLabel="Sending...">
        {isSubmitted ? "Message Sent! ✓" : "Send Message"}
      </Button>
    </form>
  );
}
