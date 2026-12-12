import { useRef, useState } from "react";

/** Only call after the server accepts the decision. */
export function useReviewFeedback() {
  const panelRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState("");

  function announceDecision(message: string) {
    setAnnouncement(message);
    panelRef.current?.focus();
  }

  return { panelRef, announcement, announceDecision };
}
