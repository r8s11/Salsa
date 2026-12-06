import { useId, type ReactNode, type Ref } from "react";
import { Link } from "react-router-dom";
import { CircleCheck, ImageOff } from "lucide-react";
import MarginMark from "./MarginMark";
import { deskNight, isDeskDateOnly, type DeskCount, type DeskListing } from "./deskModel";
import { danceNightOf } from "../../features/itineraries/model/week";
import { PLATFORM_DEFAULT_TIME_ZONE } from "../../shared/utils/timezone";
import "temporal-polyfill/global";
import "./desk.css";

/* ── The measured week ────────────────────────────────────
   Seven divisions from today. A day with nothing set still
   occupies its division, so a thin week looks thin instead
   of collapsing into a tidy short list. */
export const DESK_DIVISIONS = 7;

export function Desk({ children }: { children: ReactNode }) {
  return <div className="desk">{children}</div>;
}

/* ── Standing rule ──────────────────────────────────────── */

export function DeskRule({
  date,
  dateline,
  counts,
  actions,
}: {
  date: string;
  dateline: string;
  counts: DeskCount[];
  actions?: ReactNode;
}) {
  return (
    <div className="desk__rule">
      <div>
        <h1 className="desk__date">{date}</h1>
        <span className="desk__dateline">{dateline}</span>
      </div>

      <ul className="desk__counts">
        {counts.map((count) => {
          const body = (
            <>
              <span className="desk__count-figure" data-settled={count.settled || undefined}>
                {count.value}
              </span>
              {count.label}
            </>
          );
          const className = `desk__count${count.tone ? ` desk__count--${count.tone}` : ""}`;
          return (
            <li key={count.id}>
              {count.to ? (
                <Link to={count.to} className={className}>
                  {body}
                </Link>
              ) : (
                <span className={className}>{body}</span>
              )}
            </li>
          );
        })}
      </ul>

      {actions}
    </div>
  );
}

/* ── Measures ───────────────────────────────────────────── */

export function DeskMeasures({ children }: { children: ReactNode }) {
  return <div className="desk__measures">{children}</div>;
}

export function DeskMeasure({
  title,
  note,
  noteTone,
  link,
  children,
}: {
  title: string;
  note?: string;
  /** A note that reports work takes the Unset colour; descriptive notes stay quiet. */
  noteTone?: "unset";
  link?: { to: string; label: string };
  children: ReactNode;
}) {
  // useId, not the title: two measures can share a title (host listings).
  const headingId = useId();
  return (
    <section className="desk__measure" aria-labelledby={headingId}>
      <div className="desk__measure-head">
        <h2 id={headingId} className="desk__measure-title">
          {title}
        </h2>
        {note && (
          <span
            className={`desk__measure-note${noteTone ? ` desk__measure-note--${noteTone}` : ""}`}
          >
            {note}
          </span>
        )}
        {link && (
          <Link className="desk__measure-link" to={link.to}>
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/* ── Listing row ────────────────────────────────────────── */

export function DeskEntry({
  listing,
  showThumb = false,
  open = false,
  leaving,
  arriving,
  /**
   * Inside the column the division head already states the day, so the
   * entry states its time. Everywhere else the entry carries the date.
   */
  stamp = "date",
  onOpen,
  titleButtonRef,
  children,
}: {
  listing: DeskListing;
  showThumb?: boolean;
  open?: boolean;
  leaving?: "set" | "killed";
  arriving?: boolean;
  stamp?: "date" | "time";
  onOpen?: () => void;
  titleButtonRef?: (node: HTMLButtonElement | null) => void;
  children?: ReactNode;
}) {
  const when = stamp === "time" ? formatEntryTime(listing.date, listing.timeZone) : formatEntryDate(listing.date, listing.timeZone);

  return (
    <li
      className={`desk__entry${showThumb ? " desk__entry--withthumb" : ""}${open ? " desk__entry--open" : ""}`}
      data-leaving={leaving}
      data-arriving={arriving || undefined}
    >
      <span className="desk__entry-mark">
        <MarginMark state={listing.state} labelled />
      </span>

      {showThumb &&
        (listing.flyerUrl ? (
          <img className="desk__entry-thumb" src={listing.flyerUrl} alt="" loading="lazy" />
        ) : (
          <span className="desk__entry-thumb desk__entry-thumb--empty" aria-hidden>
            <ImageOff size={16} />
          </span>
        ))}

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
    </li>
  );
}

/* ── The set column ─────────────────────────────────────── */

export function DeskColumn({
  listings,
  now,
  arrivingId,
}: {
  listings: DeskListing[];
  now: Date;
  arrivingId?: string | null;
}) {
  const divisions = buildDivisions(listings, now);

  return (
    <div className="desk__column">
      {divisions.map((division) => (
        <div
          key={division.dateLabel}
          className={`desk__division${division.isToday ? " desk__division--today" : ""}`}
        >
          <div className="desk__division-head">
            <span className="desk__division-day">{division.day}</span>
            <span className="desk__division-date">{division.dateLabel}</span>
            <span className="desk__division-rule" aria-hidden />
          </div>

          {division.listings.length === 0 ? (
            <p className="desk__division-empty">Nothing set.</p>
          ) : (
            <ul className="desk__list">
              {division.listings.map((listing) => (
                <DeskEntry
                  key={listing.id}
                  listing={listing}
                  stamp="time"
                  arriving={arrivingId === listing.id}
                />
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

interface Division {
  day: string;
  dateLabel: string;
  isToday: boolean;
  listings: DeskListing[];
}

function buildDivisions(listings: DeskListing[], now: Date): Division[] {
  const iso = now.toISOString();
  const zones = new Set(listings.map((listing) => listing.timeZone ?? PLATFORM_DEFAULT_TIME_ZONE));
  if (zones.size === 0) zones.add(PLATFORM_DEFAULT_TIME_ZONE);
  // On a multi-metro desk, two different dates can both be Tonight.
  const currentNights = Array.from(zones, (zone) => danceNightOf(iso, zone));
  const start = currentNights.reduce((earliest, night) => Temporal.PlainDate.compare(night, earliest) < 0 ? night : earliest);
  const divisions: Division[] = Array.from({ length: DESK_DIVISIONS }, (_, offset) => {
    const day = start.add({ days: offset });
    const isToday = currentNights.some((night) => night.equals(day));
    return {
      day: isToday ? "Tonight" : formatNight(day.toString(), { weekday: "long" }),
      dateLabel: formatNight(day.toString(), { month: "short", day: "numeric" }),
      isToday,
      listings: [],
    };
  });

  for (const listing of listings) {
    const night = deskNight(listing.date, listing.timeZone);
    if (!night) continue;
    divisions[start.until(night).days]?.listings.push(listing);
  }
  for (const division of divisions) {
    division.listings.sort((a, b) => Date.parse(a.date ?? "") - Date.parse(b.date ?? ""));
  }
  return divisions;
}

function formatNight(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

function formatEntryDate(iso: string | null, timeZone?: string): string {
  const night = deskNight(iso, timeZone);
  return night ? formatNight(night.toString(), { weekday: "short", month: "short", day: "numeric" }) : "Date not set";
}

function formatEntryTime(iso: string | null, timeZone = PLATFORM_DEFAULT_TIME_ZONE): string {
  const parsed = iso && !isDeskDateOnly(iso) ? Date.parse(iso) : NaN;
  return Number.isFinite(parsed)
    ? new Date(parsed).toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" })
    : "Time not set";
}

/* ── States ─────────────────────────────────────────────── */

export function DeskEmpty({
  children,
  focusRef,
  tabIndex,
}: {
  children: ReactNode;
  focusRef?: Ref<HTMLParagraphElement>;
  tabIndex?: number;
}) {
  return (
    <p ref={focusRef} className="desk__empty" tabIndex={tabIndex}>
      <CircleCheck size={18} className="desk__empty-figure" aria-hidden />
      {children}
    </p>
  );
}

export function DeskSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="desk__skeleton" />
      ))}
      {/* Last, so the bars keep their :nth-child widths. */}
      <span className="admin-visually-hidden">Loading…</span>
    </div>
  );
}

export function DeskError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="desk__error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="desk__action" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
