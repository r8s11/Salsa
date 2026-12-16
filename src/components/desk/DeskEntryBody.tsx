import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import type { DeskListing } from "./deskModel";

export interface DeskEntryBodyProps {
  onOpen: (() => void) | undefined;
  open: boolean;
  titleButtonRef: ((node: HTMLButtonElement | null) => void) | undefined;
  listing: DeskListing;
  when: string;
  children: ReactNode;
}

export function DeskEntryBody({
  onOpen,
  open,
  titleButtonRef,
  listing,
  when,
  children,
}: DeskEntryBodyProps) {
  return (
    <div className="desk__entry-body">
      <h3 className="desk__entry-title">
        {onOpen ? (
          <button
            type="button"
            className="desk__entry-open"
            onClick={onOpen}
            aria-expanded={open}
            ref={titleButtonRef}
          >
            {listing.title}
          </button>
        ) : listing.to ? (
          // A classed link: the admin shell's unclassed-anchor rule would
          // paint every title in brand rose, the Tonight state colour.
          <Link className="desk__entry-link" to={listing.to}>
            {listing.title}
          </Link>
        ) : (
          listing.title
        )}
      </h3>

      {/* A missing venue is stated once, by its flag, not twice. */}
      <p className="desk__entry-meta">
        <b>{when}</b>
        {listing.venue && (
          <>
            <span className="desk__entry-sep" aria-hidden>
              ·
            </span>
            {listing.venue}
          </>
        )}
      </p>

      {listing.flags && listing.flags.length > 0 && (
        <p className="desk__entry-flags">{listing.flags.join(" · ")}</p>
      )}

      {children}
    </div>
  );
}
