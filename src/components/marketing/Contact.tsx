import { useState, FormEvent, useRef } from "react";
import { publicErrorMessage } from "../../shared/forms/errorMessage";
import { Mail, Phone, Send } from "lucide-react";
import "./Contact.css";
import { ContactForm, type FormErrors } from "./ContactForm";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Contact() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    interest: "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FormErrors>({});

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const interestRef = useRef<HTMLSelectElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!form.name.trim()) next.name = "Please enter your name.";
    if (!form.email.trim()) {
      next.email = "Please enter your email.";
    } else if (!EMAIL_RE.test(form.email.trim())) {
      next.email = "Please enter a valid email address.";
    }
    if (!form.interest) next.interest = "Please choose what you're interested in.";
    if (!form.message.trim()) next.message = "Please enter a message.";
    return next;
  };

  const focusFirstInvalid = (fieldErrors: FormErrors) => {
    if (fieldErrors.name) nameRef.current?.focus();
    else if (fieldErrors.email) emailRef.current?.focus();
    else if (fieldErrors.interest) interestRef.current?.focus();
    else if (fieldErrors.message) messageRef.current?.focus();
  };

  const clearFieldError = (field: keyof FormErrors) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: null } : prev));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const fieldErrors = validate();
    if (Object.values(fieldErrors).some(Boolean)) {
      setErrors(fieldErrors);
      focusFirstInvalid(fieldErrors);
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY;

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: accessKey,
          name: form.name,
          email: form.email,
          interest: form.interest,
          message: form.message,
        }),
      });

      if (!response.ok) {
        throw new Error();
      }

      const result = await response.json();
      if (!result.success) {
        throw new Error();
      }

      setIsSubmitted(true);
      setTimeout(() => {
        setForm({ name: "", email: "", interest: "", message: "" });
        setIsSubmitted(false);
      }, 3000);
    } catch (err) {
      setError(
        publicErrorMessage(err, {
          fallback: "We couldn't send your message. Please try again in a moment.",
          networkFallback: "We couldn't send your message. Check your connection and try again.",
        })
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="contact" className="contact">
      <div className="container">
        <h1 className="section-title">Ready to Dance?</h1>
        <p className="contact-intro">
          Get in touch — say hello, share an event, or join the floor.
        </p>

        <div className="contact-grid">
          <div className="contact-form-card">
            <h2>
              <Send size={18} aria-hidden="true" className="contact-heading-icon" /> Send a Message
            </h2>
            {error && (
              <div role="alert" className="contact-error-banner">
                {error}
              </div>
            )}
            <ContactForm
              handleSubmit={handleSubmit}
              nameRef={nameRef}
              form={form}
              setForm={setForm}
              clearFieldError={clearFieldError}
              errors={errors}
              emailRef={emailRef}
              interestRef={interestRef}
              messageRef={messageRef}
              isSubmitting={isSubmitting}
              isSubmitted={isSubmitted}
            />
          </div>

          <div className="contact-info-cards">
            <div className="contact-card">
              <div className="contact-icon">
                <Mail size={28} aria-hidden="true" />
              </div>
              <h2>Email</h2>
              <a href="mailto:info@SalsaSegura.com" className="contact-card__email">
                info@SalsaSegura.com
              </a>
            </div>

            <div className="contact-card">
              <div className="contact-icon">
                <Phone size={28} aria-hidden="true" />
              </div>
              <h2>Phone</h2>
              <a href="tel:+19784440922">(978) 444-0922</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Contact;
