import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { useInstructorTeaching } from "../../entities/hooks/useInstructorTeaching";
import type { TeachingCriteria } from "../../entities/model/teaching";
import { InstructorInquiryForm } from "./InstructorInquiryForm";
import "./inquiries.css";

/**
 * Book Instructor appears only while the listing's verified owner accepts
 * inquiries. Paused says so plainly; an unclaimed or never-opened listing
 * shows nothing here and keeps its claim control.
 */
export function InstructorBookButton({ slug, onOpen }: { slug: string; onOpen: () => void }) {
  const { data } = useInstructorTeaching(slug);
  if (data?.intake === "open") {
    return (
      <div className="inq-book__cta">
        <Button onClick={onOpen} aria-describedby="inq-book-note" aria-controls="inq-book">Book Instructor</Button>
        <p id="inq-book-note" className="inq-hint">This starts an inquiry. It does not reserve a time.</p>
      </div>
    );
  }
  if (data?.intake === "paused") return <p className="inq-hint">Not taking new inquiries right now.</p>;
  return null;
}

export function InstructorInquiryPanel({ slug, name }: { slug: string; name: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const location = useLocation();
  const state = location.state as { teaching?: TeachingCriteria } | null;
  const criteria = state?.teaching && typeof state.teaching === "object" ? state.teaching : undefined;

  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView?.({ block: "start", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  return (
    <section id="inq-book" className="inq-book" aria-labelledby="inq-book-title">
      <h2 id="inq-book-title" ref={heading} tabIndex={-1}>Ask {name} about lessons</h2>
      <InstructorInquiryForm slug={slug} instructorName={name} criteria={criteria} />
    </section>
  );
}
