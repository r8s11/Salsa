import { Link } from "react-router-dom";
import "./workspace.css";

type PostingStartProps = {
  /** The listing or organizer the event belongs to. */
  identity: string;
  /** What kind of listing it is, e.g. "School". */
  kindLabel: string;
  /** Where the listing is, when it is known. */
  city?: string | null;
  /** The scoped composer: a blank form owned by this identity. */
  blank?: string;
  /** The flyer-first page, when one exists for this identity. */
  poster?: string;
  /** Bulk poster import, for callers allowed to use it. */
  bulk?: string;
};

/**
 * One posting entry: whose event it is, where it is, and the ways to start it
 * that this identity actually has. A role never gets a start that would file
 * the event under someone else's name.
 */
export default function PostingStart({ identity, kindLabel, city, blank, poster, bulk }: PostingStartProps) {
  return (
    <div className="ws-posting">
      <p className="ws-posting__who">
        {kindLabel} · {identity}
        {city ? ` · ${city}` : ""}
      </p>
      <div className="desk__actions">
        {blank && (
          <Link to={blank} className="desk__action desk__action--set">
            Start from a blank form
          </Link>
        )}
        {poster && (
          <Link to={poster} className="desk__action">
            Start with a poster
          </Link>
        )}
        {bulk && (
          <Link to={bulk} className="desk__action">
            Bulk import posters
          </Link>
        )}
      </div>
    </div>
  );
}