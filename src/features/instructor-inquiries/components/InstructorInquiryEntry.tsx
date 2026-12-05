import { useEffect, useRef, type RefObject } from "react";
import { useLocation } from "react-router-dom";
import Button from "../../../components/ui/Button";
import type { TeachingCriteria, TeachingIntake } from "../../entities/model/teaching";
import { InstructorInquiryForm } from "./InstructorInquiryForm";
import "./inquiries.css";

/**
 * Book Instructor appears beside the name only while the listing's verified
 * owner accepts inquiries. Paused says so plainly; an unclaimed or
 * never-opened listing shows nothing here and keeps its claim control.
 * `inert` renders it in a preview: visible, focusable nowhere, no form.
 */
export function InstructorBookButton({ onOpen, inert, intake, expanded, trigger }: {
  onOpen: () => void; inert: boolean; intake?: TeachingIntake;
  expanded: boolean; trigger: RefObject<HTMLButtonElement | null>;
}) {
  if (intake === "open") {
    return (
      <div className="inq-book__cta">
        <Button ref={trigger} onClick={inert ? undefined : onOpen} disabled={inert} aria-describedby="inq-book-note" aria-controls={expanded ? "inq-book" : undefined} aria-expanded={inert ? undefined : expanded}>Book Instructor</Button>
        <p id="inq-book-note" className="inq-hint">This starts an inquiry about lessons. It does not reserve a time.</p>
      </div>
    );
  }
  if (intake === "paused") return <p className="inq-hint">Not taking new requests right now.</p>;
  return null;
}

export function InstructorInquiryPanel({ slug, name, onDismiss }: { slug: string; name: string; onDismiss: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const location = useLocation();
  const state = location.state as { teaching?: TeachingCriteria } | null;
  const fromSearch = state?.teaching && typeof state.teaching === "object" ? state.teaching : undefined;

  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView?.({ block: "start", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  return (
    <section id="inq-book" className="inq-book" aria-labelledby="inq-book-title" onKeyDown={(event) => { if (event.key === "Escape") onDismiss(); }}>
      <div className="inq-book__head">
        <h2 id="inq-book-title" ref={heading} tabIndex={-1}>Ask {name} about lessons</h2>
        {onDismiss && (
          <button type="button" className="inq-book__close" onClick={onDismiss} aria-label="Close the inquiry">
            Close
          </button>
        )}
      </div>
      <InstructorInquiryForm slug={slug} instructorName={name} criteria={fromSearch} />
    </section>
  );
}
