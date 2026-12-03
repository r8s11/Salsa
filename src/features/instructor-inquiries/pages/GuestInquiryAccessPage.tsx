import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import Button from "../../../components/ui/Button";
import FormFieldError from "../../../shared/forms/FormFieldError";
import { fieldErrorProps } from "../../../shared/forms/fieldErrorProps";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import {
  InquiryError,
  exchangeInquiryLink,
  requestInquiryReplacement,
} from "../api/inquiryApi";
import { storeSessionToken } from "../api/guestSession";
import "./GuestInquiryAccessPage.css";

type Phase = "ready" | "working" | "opened" | "invalid";

function newSessionToken(): string {
  const bytes = new Uint8Array(32);
  window.crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function ReplacementForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [sent, setSent] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (sent) confirmation.current?.focus();
  }, [sent]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sent) return;
    const value = email.trim();
    if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setInvalid(true);
      setError("Enter a valid email address.");
      input.current?.focus();
      return;
    }
    setInvalid(false);
    setError(null);
    try {
      await requestInquiryReplacement(value);
      setSent(true);
    } catch (failure) {
      setError(
        failure instanceof InquiryError
          ? failure.message
          : "We couldn’t request a new link. Please try again."
      );
    }
  }

  if (sent) {
    return (
      <div className="inquiry-access__confirmation" role="status">
        <p className="inquiry-access__eyebrow">New link requested</p>
        <h2 ref={confirmation} tabIndex={-1}>
          Check your email
        </h2>
        <p>
          If that address has an open inquiry, a new link is on its way. The link
          expires in 48 hours.
        </p>
        <p className="inquiry-access__muted">
          A new link does not reserve a lesson or a time.
        </p>
      </div>
    );
  }

  return (
    <form className="inquiry-access__form" onSubmit={submit} noValidate>
      <h2>Send me a new link</h2>
      <p>Enter the email address you used for the inquiry.</p>
      <label htmlFor="inquiry-replacement-email">Email address</label>
      <input
        id="inquiry-replacement-email"
        ref={input}
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
        value={email}
        {...fieldErrorProps("inquiry-replacement-error", invalid ? error : null)}
        onChange={(event) => {
          setEmail(event.target.value);
          setInvalid(false);
          setError(null);
        }}
      />
      <FormFieldError id="inquiry-replacement-error" message={invalid ? error : null} />
      {error && !invalid && (
        <p className="inquiry-access__error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block>
        Email me a new link
      </Button>
      <p className="inquiry-access__muted">
        For your privacy we always show the same confirmation.
      </p>
    </form>
  );
}

/**
 * A private inquiry link opens here. Loading the page never consumes the link:
 * the fragment token is removed from the address bar at once, and only Continue
 * posts the exchange. The returned session token is kept in sessionStorage.
 */
export default function GuestInquiryAccessPage() {
  const location = useLocation();
  const [linkToken, setLinkToken] = useState(
    () => new URLSearchParams(location.hash.replace(/^#/, "")).get("t")
  );
  const [phase, setPhase] = useState<Phase>(linkToken ? "ready" : "invalid");
  const [error, setError] = useState<string | null>(null);
  const opened = useRef<HTMLHeadingElement>(null);
  const inFlight = useRef(false);

  useDocumentMeta({
    title: "Open your inquiry · Salsa Segura",
    description: "Open a private instructor inquiry with the link from your email.",
    robots: "noindex, nofollow",
  });

  useLayoutEffect(() => {
    const previous = document.querySelector('meta[name="referrer"]');
    const previousContent = previous?.getAttribute("content") ?? null;
    const element = previous ?? document.createElement("meta");
    element.setAttribute("name", "referrer");
    element.setAttribute("content", "no-referrer");
    if (!previous) document.head.append(element);
    return () => {
      if (previous && previousContent !== null) element.setAttribute("content", previousContent);
      else element.remove();
    };
  }, []);

  useLayoutEffect(() => {
    const removeFragment = () => {
      if (!window.location.hash) return;
      const token = new URLSearchParams(window.location.hash.slice(1)).get("t");
      setLinkToken(token);
      setPhase(token ? "ready" : "invalid");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    };
    removeFragment();
    window.addEventListener("hashchange", removeFragment);
    return () => window.removeEventListener("hashchange", removeFragment);
  }, []);

  useLayoutEffect(() => {
    if (phase === "opened") opened.current?.focus();
  }, [phase]);

  async function openInquiry() {
    if (phase !== "ready" || !linkToken || inFlight.current) return;
    inFlight.current = true;
    setPhase("working");
    setError(null);
    const sessionToken = newSessionToken();
    try {
      const result = await exchangeInquiryLink(linkToken, sessionToken);
      storeSessionToken(result.inquiry_id, sessionToken);
      setPhase("opened");
    } catch (failure) {
      if (failure instanceof InquiryError && failure.code === "invalid") {
        setPhase("invalid");
      } else {
        setError(
          failure instanceof InquiryError
            ? failure.message
            : "We couldn’t open your inquiry. Please try again."
        );
        setPhase("ready");
      }
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <section className="inquiry-access" aria-labelledby="inquiry-access-title">
      <div className="inquiry-access__card">
        <p className="inquiry-access__eyebrow">Private instructor inquiry</p>
        <h1 id="inquiry-access-title">Open your inquiry</h1>
        {phase === "opened" ? (
          <div className="inquiry-access__confirmation" role="status">
            <h2 ref={opened} tabIndex={-1}>
              Your inquiry is open
            </h2>
            <p>Read and send replies on SalsaSegura in this tab.</p>
            <p className="inquiry-access__muted">
              An inquiry is not a reservation. The instructor confirms any lesson
              or time separately.
            </p>
          </div>
        ) : phase === "invalid" ? (
          <ReplacementForm />
        ) : (
          <div className="inquiry-access__ready">
            <p>
              This private link opens your conversation with the instructor. No
              account is needed.
            </p>
            <p className="inquiry-access__muted">
              The link works once. Continue only when you are ready to open it.
            </p>
            {error && (
              <p className="inquiry-access__error" role="alert">
                {error}
              </p>
            )}
            <Button block loading={phase === "working"} loadingLabel="Opening…" onClick={openInquiry}>
              Continue
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}