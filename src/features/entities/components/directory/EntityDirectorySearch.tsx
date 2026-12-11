import { LayoutGrid } from "lucide-react";
import { ENTITY_GLYPHS } from "../../model/entityGlyphs";
import { useState, type FormEvent } from "react";
import { useMetros } from "../../../metros/hooks/useMetros";
import { NYC_SUBLOCATIONS } from "../../../metros/model/sublocation";
import type { DirectorySearch } from "../../hooks/useEntityDirectory";
import { ENTITY_LABELS, PUBLIC_ENTITY_KINDS, type PublicEntityKind } from "../../model";
import { useDanceStyleOptions } from "../../../workspaces/hooks/useDanceStyleOptions";
import {
  AUDIENCE_LABELS,
  LEVEL_LABELS,
  SERVICE_LABELS,
  SPECIALTY_LABELS,
  TEACHING_LEVELS,
  TEACHING_SERVICES,
  LANGUAGE_OPTIONS,
  type TeachingAudience,
  type TeachingCriteria,
  type TeachingLevel,
  type TeachingService,
} from "../../model/teaching";

import { metroTimeZone } from "../../../../shared/utils/timezone";

/** The IANA zone the chosen city is searched in (device zone when no city is set). */
function searchZone(city: string | null | undefined): string {
  return metroTimeZone(city ?? null) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
/** The most-searched types; the rest sit behind "More types" so they don't fill a phone screen. */
const PRIMARY_KINDS: (PublicEntityKind | "")[] = ["", "school", "venue", "instructor", "artist", "dj"];
const MORE_KINDS = PUBLIC_ENTITY_KINDS.filter((entityKind) => !PRIMARY_KINDS.includes(entityKind));

type Props = {
  kind?: PublicEntityKind;
  /** Restores the fields when the form remounts after a search changed outside it. */
  initial?: DirectorySearch;
  onSearch: (search: DirectorySearch) => void;
  browseKind?: PublicEntityKind | undefined;
  onKindChange?: (kind: PublicEntityKind | undefined) => void;
};

export function EntityDirectorySearch({ kind, initial, onSearch, browseKind, onKindChange }: Props) {
  const [draftQuery, setDraftQuery] = useState(initial?.query ?? "");
  const [draftCity, setDraftCity] = useState(initial?.city ?? "");
  const [draftBorough, setDraftBorough] = useState(initial?.borough ?? "");
  const [searchKind, setSearchKind] = useState<PublicEntityKind | "">(kind ?? initial?.kind ?? "");
  const draftKind = browseKind ?? searchKind;
  const [teaching, setTeaching] = useState<TeachingCriteria>(initial?.teaching ?? {});
  const setCriterion = <K extends keyof TeachingCriteria>(key: K, value: TeachingCriteria[K]) =>
    setTeaching((current) => ({ ...current, [key]: value || undefined }));
  const styles = useDanceStyleOptions();
  const { metros } = useMetros();
  // Any metro can be chosen for any kind. A search that finds nothing there
  // reports an honest empty state instead of silently changing the city.
  const cityOptions = metros;
  const city = draftCity;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch({
      query: draftQuery.trim(), city, borough: draftKind === "school" && city === "new-york-city" ? draftBorough : "", kind: draftKind || undefined,
      ...(kind === "instructor" ? { teaching: { ...teaching, time: teaching.date ? teaching.time : undefined } } : {}),
    });
  }

  function chip(value: PublicEntityKind | "") {
    const label = value ? ENTITY_LABELS[value] : "All kinds";
    const Glyph = value ? ENTITY_GLYPHS[value] : LayoutGrid;
    return (
      <label key={value} className="ss-chip" title={label}>
        <input
          type="radio"
          name="entity-kind"
          value={value}
          checked={draftKind === value}
          onChange={() => (onKindChange ? onKindChange(value === "" ? undefined : value) : setSearchKind(value))}
        />
        <Glyph size={16} aria-hidden="true" />
        <span>{label}</span>
      </label>
    );
  }

  return (
    <form className={kind ? "entity-directory__search" : "entity-directory__search entity-directory__search--typed"} role="search" onSubmit={submit}>
      <label className="entity-directory__query">
        <span>Search</span>
        <input
          type="search"
          aria-label="Search"
          value={draftQuery}
          onChange={(event) => setDraftQuery(event.target.value)}
          placeholder={kind ? "Name, school or specialty" : "Search schools, venues, and artists…"}
        />
      </label>
      <label>
        <span>Metropolitan area</span>
        <select aria-label="Metropolitan area" aria-description={kind ? undefined : "Applies when you press Search."} value={city} onChange={(event) => { setDraftCity(event.target.value); setDraftBorough(""); }}>
          <option value="">All cities</option>
          {cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
        </select>
      </label>
      {(kind === "school" || (!kind && draftKind === "school")) && city === "new-york-city" && (
        <label>
          <span>NYC borough</span>
          <select aria-label="NYC borough" value={draftBorough} onChange={(event) => setDraftBorough(event.target.value)}>
            <option value="">All NYC boroughs</option>
            {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
          </select>
        </label>
      )}
      {kind === "instructor" && (
        <fieldset className="entity-directory__lesson">
          <legend>Lesson fit</legend>
          <label>
            <span>Lesson</span>
            <select name="service" value={teaching.service ?? ""} onChange={(event) => setCriterion("service", event.target.value as TeachingService)}>
              <option value="">Any lesson</option>
              {TEACHING_SERVICES.map((service) => <option key={service} value={service}>{SERVICE_LABELS[service]}</option>)}
            </select>
          </label>
          <label>
            <span>Style</span>
            <select name="style" value={teaching.style ?? ""} onChange={(event) => setCriterion("style", event.target.value)}>
              <option value="">Any style</option>
              {(styles.data ?? []).map((style) => <option key={style.id} value={style.slug}>{style.name}</option>)}
            </select>
          </label>
          <label>
            <span>Level</span>
            <select name="level" value={teaching.level ?? ""} onChange={(event) => setCriterion("level", event.target.value as TeachingLevel)}>
              <option value="">Any level</option>
              {TEACHING_LEVELS.map((level) => <option key={level} value={level}>{LEVEL_LABELS[level]}</option>)}
            </select>
          </label>
          <label>
            <span>Specialty</span>
            <select name="specialty" value={teaching.specialty ?? ""} onChange={(event) => setCriterion("specialty", event.target.value)}>
              <option value="">Any specialty</option>
              {Object.entries(SPECIALTY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Language</span>
            <select name="language" value={teaching.language ?? ""} onChange={(event) => setCriterion("language", event.target.value)}>
              <option value="">Any language</option>
              {LANGUAGE_OPTIONS.map((language) => (
                <option key={language.code} value={language.code}>{language.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Private or group</span>
            <select name="lesson" value={teaching.audience ?? ""} onChange={(event) => setCriterion("audience", event.target.value as TeachingAudience)}>
              <option value="">Either</option>
              <option value="private">{AUDIENCE_LABELS.private}</option>
              <option value="group">{AUDIENCE_LABELS.group}</option>
            </select>
          </label>
          <label>
            <span>Format</span>
            <select name="format" value={teaching.delivery ?? ""} onChange={(event) => setCriterion("delivery", event.target.value as TeachingCriteria["delivery"])}>
              <option value="">Any format</option>
              <option value="in_person">In person</option>
              <option value="virtual">Virtual</option>
            </select>
          </label>
          <label>
            <span>Date</span>
            <input type="date" name="date" value={teaching.date ?? ""} onChange={(event) => setCriterion("date", event.target.value)} />
          </label>
          <label>
            <span>Time</span>
            <input type="time" name="time" value={teaching.time ?? ""} disabled={!teaching.date} aria-describedby="lesson-time-hint"
              onChange={(event) => setCriterion("time", event.target.value)} />
            <small id="lesson-time-hint">Pick a date first. Matched against usual hours, not booked slots.</small>
            <span className="entity-directory__zone">Searched in {searchZone(city)}</span>
          </label>
          <label className="entity-directory__check">
            <input type="checkbox" name="accepting" checked={teaching.accepting ?? false} onChange={(event) => setCriterion("accepting", event.target.checked)} />
            <span>Accepting new inquiries</span>
          </label>
        </fieldset>
      )}
      <button type="submit" className="ui-button ui-button--primary">Search</button>
      {!kind && (
        <fieldset className="ss-kinds">
          <legend className="ss-sr">Type</legend>
          {PRIMARY_KINDS.map(chip)}
          {/* The selected type stays visible inside the disclosure. */}
          <details className="ss-more" open={MORE_KINDS.includes(draftKind as PublicEntityKind) || undefined}>
            <summary className="ss-chip">More types</summary>
            {MORE_KINDS.map(chip)}
          </details>
        </fieldset>
      )}
    </form>
  );
}
