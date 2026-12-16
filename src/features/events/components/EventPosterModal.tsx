import { X } from "lucide-react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import type { FlyerPagerState } from "./event-modal/useFlyerPager";
import type { DatabaseEvent } from "../model/types";

export interface EventPosterModalProps {
  setPosterOpen: Dispatch<SetStateAction<boolean>>;
  posterCloseRef: RefObject<HTMLButtonElement | null>;
  flyerPager: FlyerPagerState;
  event: DatabaseEvent;
}

export function EventPosterModal({
  setPosterOpen,
  posterCloseRef,
  flyerPager,
  event,
}: EventPosterModalProps) {
  return (
    <div
      className="event-page__lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Event poster"
      onClick={() => setPosterOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setPosterOpen(false);
        // One control sits inside, so Tab stays on it.
        else if (e.key === "Tab") {
          e.preventDefault();
          posterCloseRef.current?.focus();
        }
      }}
    >
      <div className="event-page__lightbox-card" onClick={(e) => e.stopPropagation()}>
        <div className="event-page__lightbox-bar">
          <span className="event-page__aside-label">Event poster</span>
          <button
            type="button"
            className="event-page__lightbox-close"
            aria-label="Close poster"
            ref={posterCloseRef}
            onClick={() => setPosterOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <img
          className="event-page__lightbox-img"
          src={flyerPager.url}
          alt={`${event.title} poster`}
        />
      </div>
    </div>
  );
}
