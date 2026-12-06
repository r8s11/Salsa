import type { RefObject } from "react";
import ComposerEntitySelect, { type ComposerEntity } from "./ComposerEntitySelect";

/** The optional event series picker and the device-storage warning. */
export default function ComposerSeries({
  seriesRef,
  selectedSeries,
  seriesId,
  city,
  locked,
  onSelectSeries,
  storageError,
}: {
  seriesRef: RefObject<HTMLDivElement | null>;
  selectedSeries: ComposerEntity | null;
  seriesId: string | null | undefined;
  city: string;
  locked: boolean;
  onSelectSeries: (entity: ComposerEntity | null) => Promise<void> | void;
  storageError: string | null;
}) {
  return (
    <>
      <div className="composer-series" ref={seriesRef}>
        <ComposerEntitySelect
          kind="series"
          label="Event series"
          value={selectedSeries ?? (seriesId ? { id: seriesId, name: "Loading series…" } : null)}
          city={city}
          disabled={locked}
          onSelect={(entity) => void onSelectSeries(entity)}
        />
        <p>Optional. Reuse details and artwork; every occurrence needs its own date.</p>
      </div>
      {storageError && (
        <p className="admin-banner admin-banner--error" role="alert">
          {storageError}
        </p>
      )}
    </>
  );
}
