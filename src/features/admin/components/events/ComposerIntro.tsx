import type { Dispatch, RefObject, SetStateAction } from "react";
import { ArrowLeft, CalendarDays, FilePlus2, ImageUp } from "lucide-react";

type EntryMethod = "flyer" | "series" | "blank";

/** Composer header plus the three ways to start a new event. */
export default function ComposerIntro({
  _eventId,
  heading,
  requestCancel,
  locked,
  entry,
  setEntry,
  artworkRef,
  seriesRef,
}: {
  _eventId: string | undefined;
  heading: string | undefined;
  requestCancel: () => void;
  locked: boolean;
  entry: EntryMethod;
  setEntry: Dispatch<SetStateAction<EntryMethod>>;
  artworkRef: RefObject<HTMLDivElement | null>;
  seriesRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <>
        <div className="admin-form__header">
          <button
            type="button"
            className="admin-btn admin-btn--ghost admin-event-editor__back"
            onClick={requestCancel}
            disabled={locked}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Events
          </button>
          <h1>{_eventId ? heading : "Event composer"}</h1>
          <p>Create the listing, connect its people and place, then publish here.</p>
        </div>
        {!_eventId && (
          <div className="composer-entry" role="group" aria-label="Start your event">
            {(
              [
                ["flyer", ImageUp, "Upload Flyer", "Read details from your artwork"],
                [
                  "series",
                  CalendarDays,
                  "Create from Series",
                  "Reuse a night’s details and artwork",
                ],
                ["blank", FilePlus2, "Start Blank", "Enter a new event yourself"],
              ] as const
            ).map(([method, Icon, title, description]) => (
              <button
                key={method}
                type="button"
                aria-label={title}
                aria-pressed={entry === method}
                disabled={locked}
                onClick={() => {
                  setEntry(method);
                  if (method === "flyer") {
                    artworkRef.current?.scrollIntoView?.({ block: "center" });
                    artworkRef.current
                      ?.querySelector<HTMLInputElement>('input[type="file"]')
                      ?.click();
                  }
                  if (method === "series") {
                    seriesRef.current?.scrollIntoView?.({ block: "center" });
                    seriesRef.current?.querySelector<HTMLInputElement>("input")?.focus();
                  }
                }}
              >
                <Icon size={20} aria-hidden="true" />
                <span>
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
              </button>
            ))}
          </div>
        )}
    </>
  );
}
