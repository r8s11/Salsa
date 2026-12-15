import { LayoutGrid, MapPin } from "lucide-react";
import { GlassSearch, type GlassSearchLayer } from "../../../../components/liquid-glass/glass-search";
import { ENTITY_GLYPHS } from "../../model/entityGlyphs";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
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
import { zoneLabel } from "../../model/teaching";
import { DirectoryChoice, DirectorySelect } from "./EntityDirectoryState";
import { LiquidMetalBorder } from "../../../../components/ui/LiquidMetalBorder";

/** Today in the browser's own calendar, as the `YYYY-MM-DD` a date input compares. */
function todayValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** The IANA zone the chosen city is searched in (device zone when no city is set). */
function searchZone(city: string | null | undefined): string {
  return metroTimeZone(city ?? null) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}
/** The most-searched types; the rest sit behind "More types" so they don't fill a phone screen. */
const PRIMARY_KINDS: (PublicEntityKind | "")[] = ["", "school", "venue", "instructor", "artist", "dj"];
const MORE_KINDS = PUBLIC_ENTITY_KINDS.filter((entityKind) => !PRIMARY_KINDS.includes(entityKind));
const kindLabel = (value: PublicEntityKind | "") => (value ? ENTITY_LABELS[value] : "All kinds");
const kindGlyph = (value: PublicEntityKind | "") => (value ? ENTITY_GLYPHS[value] : LayoutGrid);
/**
 * The field's layers: entity type and metro. `kinds` is what this page can show,
 * so a typed directory offers only its own kind.
 */
function searchLayers(metros: { slug: string; name: string; stateRegion?: string | null; countryCode?: string | null }[], kinds: readonly PublicEntityKind[]): GlassSearchLayer[] {
  return [
    {
      value: "kind",
      label: "Type",
      icon: <LayoutGrid size={16} aria-hidden="true" />,
      // Each result carries the glyph the chips use for its kind.
      items: kinds.map((entityKind) => {
        const Glyph = ENTITY_GLYPHS[entityKind];
        return { value: entityKind, label: ENTITY_LABELS[entityKind], icon: <Glyph size={16} aria-hidden="true" /> };
      }),
    },
    {
      value: "city",
      label: "City",
      icon: <MapPin size={16} aria-hidden="true" />,
      // Many metros share a name (Portland, Washington…): the region tells them apart, the slug is a last resort.
      items: metros.map((metro) => ({
        value: metro.slug,
        label: metro.name,
        description: [metro.stateRegion, metro.countryCode].filter(Boolean).join(", ") || metro.slug,
        keywords: [metro.slug],
      })),
    },
  ];
}

/**
 * How far the draft has moved from the search it was seeded with: what "Clear filters"
 * would change. A field only counts once it differs, so the remembered city alone
 * does not advertise a filter on a fresh page.
 */
function draftCount(initial: DirectorySearch | undefined, draft: { query: string; city: string; borough: string; kind: string; teaching: TeachingCriteria }): number {
  const changed = (value: string, before: string | undefined) => (value !== (before ?? "") ? 1 : 0);
  const teaching = Object.entries(draft.teaching).filter(([key, value]) => Boolean(value) && value !== initial?.teaching?.[key as keyof TeachingCriteria]).length;
  return changed(draft.query, initial?.query) + changed(draft.city, initial?.city) + changed(draft.borough, initial?.borough) + changed(draft.kind, initial?.kind) + teaching;
}

type Props = {
  kind?: PublicEntityKind;
  /** Restores the fields when the form remounts after a search changed outside it. */
  initial?: DirectorySearch;
  onSearch: (search: DirectorySearch) => void;
  browseKind?: PublicEntityKind | undefined;
  onKindChange?: (kind: PublicEntityKind | undefined) => void;
  /** A search is already submitted (URL-held), so there is no hub to browse. */
  searchActive?: boolean;
};

export function EntityDirectorySearch({ kind, initial, onSearch, browseKind, onKindChange, searchActive }: Props) {
  const [draftQuery, setDraftQuery] = useState(initial?.query ?? "");
  // Seed for the glass field, restored on the form's remount after a search; cleared by "Clear filters".
  const [querySeed, setQuerySeed] = useState(initial?.query ?? "");
  const [queryFocused, setQueryFocused] = useState(false);
  // The glass field owns its text per keystroke; the form only needs the query at submit
  // and for the filter count, so sync it debounced instead of re-rendering every filter
  // on each key. The ref always holds the latest text and submit reads it, never stale.
  const queryRef = useRef(initial?.query ?? "");
  const queryTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(queryTimer.current), []);
  const syncDraftQuery = (value: string) => {
    queryRef.current = value;
    window.clearTimeout(queryTimer.current);
    queryTimer.current = window.setTimeout(() => setDraftQuery(value), 200);
  };
  const [draftCity, setDraftCity] = useState(initial?.city ?? "");
  const [draftBorough, setDraftBorough] = useState(initial?.borough ?? "");
  const [searchKind, setSearchKind] = useState<PublicEntityKind | "">(kind ?? initial?.kind ?? "");
  const draftKind = browseKind ?? searchKind;
  // A search already submitted (results/sections showing) has no hub to browse: kind applies by submitting.
  // The page owns this (the remembered metro always seeds `initial.city`, so it can't be derived here).
  const submitted = Boolean(searchActive);
  const [teaching, setTeaching] = useState<TeachingCriteria>(initial?.teaching ?? {});
  const [extraOpen, setExtraOpen] = useState(false);
  const [lessonOpen, setLessonOpen] = useState(false);
  // Bumped by "Clear filters": the glass field owns its text, so it is remounted to empty it.
  const [resetKey, setResetKey] = useState(0);
  const setCriterion = <K extends keyof TeachingCriteria>(key: K, value: TeachingCriteria[K]) =>
    setTeaching((current) => ({ ...current, [key]: value || undefined }));
  const styles = useDanceStyleOptions();
  const { metros } = useMetros();
  // Any metro can be chosen for any kind. A search that finds nothing there
  // reports an honest empty state instead of silently changing the city.
  const cityOptions = metros;
  const city = draftCity;
  // The date and format fields can contradict a lesson choice, so the conflict is named, not silently searched.
  const criteriaConflict =
    (teaching.service === "virtual_lesson" && teaching.delivery === "in_person") ||
    (teaching.audience === "private" && teaching.delivery === "virtual");
  const timeHintId = useId();
  const conflictHintId = useId();
  const draftTotal = draftCount(initial, { query: draftQuery, city: draftCity, borough: draftBorough, kind: draftKind, teaching });
  const lessonCount = Object.values(teaching).filter((value) => (Array.isArray(value) ? value.length > 0 : Boolean(value))).length;
  // Rebuilt only when its inputs change: the field re-ranks its layers on a new array.
  const layers = useMemo(() => searchLayers(metros, kind ? [kind] : PUBLIC_ENTITY_KINDS), [metros, kind]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch({
      query: queryRef.current.trim(), city, borough: draftKind === "school" && city === "new-york-city" ? draftBorough : "", kind: draftKind || undefined,
      ...(kind === "instructor" ? { teaching: { ...teaching, time: teaching.date ? teaching.time : undefined } } : {}),
    });
  }

  // Kind is instant either way: on the hub it focuses the shelf (browseKind, no submit);
  // once a search is submitted there is no hub, so picking a kind submits with the same payload as Search.
  function chooseKind(value: PublicEntityKind | "") {
    if (onKindChange && !submitted) {
      onKindChange(value === "" ? undefined : value);
      return;
    }
    setSearchKind(value);
    onSearch({
      query: queryRef.current.trim(), city, borough: value === "school" && city === "new-york-city" ? draftBorough : "", kind: value || undefined,
      ...(kind === "instructor" ? { teaching: { ...teaching, time: teaching.date ? teaching.time : undefined } } : {}),
    });
  }

  function clearDraft() {
    queryRef.current = "";
    window.clearTimeout(queryTimer.current);
    setDraftQuery("");
    setDraftCity("");
    setDraftBorough("");
    setTeaching({});
    setResetKey((key) => key + 1);
    setQuerySeed("");
    if (onKindChange) onKindChange(undefined);
    else setSearchKind("");
    setLessonOpen(false);
  }

  // The same state, drawn twice: the chips below and the field's Type layer.
  // One selection is visible in both, whichever sets it.
  function chip(value: PublicEntityKind | "") {
    const label = kindLabel(value);
    const Glyph = kindGlyph(value);
    return (
      <label key={value} className="ss-chip" title={label}>
        <input
          type="radio"
          name="entity-kind"
          value={value}
          checked={draftKind === value}
          onChange={() => chooseKind(value)}
        />
        <Glyph size={16} aria-hidden="true" />
        <span>{label}</span>
      </label>
    );
  }

  // Column roles are explicit: the CSS places the query, city, borough,
  // button and type chips by class instead of by child position.
  return (
    <form className={kind ? "entity-directory__search" : "entity-directory__search entity-directory__search--typed"} aria-label={kind ? "Search this directory" : "Search the directory"} onSubmit={submit}>
      {/* GlassSearch is the query field and the quick filter in one: text goes to the
          form's query, and choosing a Type or City result sets that filter. */}
      <div
        className="entity-directory__query-field"
        onFocus={() => setQueryFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setQueryFocused(false);
        }}
      >
        <GlassSearch
          key={resetKey}
          className="entity-directory__query w-full"
          label="Search"
          // Typed pages cover people and places, not only schools: the field searches names.
          placeholder={kind ? "Name or school" : "Search schools, venues, and artists…"}
          layers={layers}
          layersAfter={0}
          defaultQuery={querySeed}
          onQueryChange={syncDraftQuery}
          onAction={(item, layer) => {
            if (layer.value === "kind") {
              chooseKind(item.value as PublicEntityKind);
            } else {
              setDraftCity(item.value);
              setDraftBorough("");
            }
          }}
        />
        <LiquidMetalBorder active={queryFocused} />
      </div>
      <DirectorySelect className="entity-directory__city" label="City" value={city} all="All cities" ariaDescription="Applies when you press Search."
        onChange={(value) => { setDraftCity(value); setDraftBorough(""); }}>
        {cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
      </DirectorySelect>
      {(kind === "school" || (!kind && draftKind === "school")) && city === "new-york-city" && (
        <DirectorySelect className="entity-directory__borough" label="NYC borough" value={draftBorough} all="All NYC boroughs" onChange={setDraftBorough}>
          {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
        </DirectorySelect>
      )}
      {kind === "instructor" && (
        <details className="entity-directory__lesson" open={lessonOpen || lessonCount > 0} onToggle={(event) => setLessonOpen(event.currentTarget.open)}>
          {/* Every set field narrows the list (AND), which readers otherwise take for OR. */}
          <summary>Lesson fit{lessonCount > 0 ? ` (${lessonCount} set)` : ""}</summary>
          <p className="entity-directory__lesson-note">Each choice narrows the list. Pick only what matters.</p>
          <DirectorySelect label="Lesson" name="service" value={teaching.service ?? ""} all="Any lesson" onChange={(value) => setCriterion("service", (value || undefined) as TeachingService | undefined)}>
            {TEACHING_SERVICES.map((service) => <option key={service} value={service}>{SERVICE_LABELS[service]}</option>)}
          </DirectorySelect>
          <DirectorySelect label="Style" name="style" value={teaching.style ?? ""} all="Any style" onChange={(value) => setCriterion("style", value)}>
            {styles.isPending && <option value="" disabled>Loading styles…</option>}
            {styles.isError && <option value="" disabled>Styles unavailable</option>}
            {(styles.data ?? []).map((style) => <option key={style.id} value={style.slug}>{style.name}</option>)}
          </DirectorySelect>
          <DirectorySelect label="Level" name="level" value={teaching.level ?? ""} all="Any level" onChange={(value) => setCriterion("level", value as TeachingLevel || undefined)}>
            {TEACHING_LEVELS.map((level) => <option key={level} value={level}>{LEVEL_LABELS[level]}</option>)}
          </DirectorySelect>
          <DirectorySelect label="Specialty" name="specialty" value={teaching.specialty ?? ""} all="Any specialty" onChange={(value) => setCriterion("specialty", value)}>
            {/* An instructor is always an instructor: that specialty would only contradict the directory. */}
            {Object.entries(SPECIALTY_LABELS).filter(([key]) => key !== "instructor").map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </DirectorySelect>
          <DirectorySelect label="Language" name="language" value={teaching.language ?? ""} all="Any language" onChange={(value) => setCriterion("language", value)}>
            {LANGUAGE_OPTIONS.map((language) => (
              <option key={language.code} value={language.code}>{language.name}</option>
            ))}
          </DirectorySelect>
          <DirectorySelect label="Private or group" name="lesson" value={teaching.audience ?? ""} all="Either" onChange={(value) => setCriterion("audience", value as TeachingAudience || undefined)}>
            <option value="private">{AUDIENCE_LABELS.private}</option>
            <option value="group">{AUDIENCE_LABELS.group}</option>
          </DirectorySelect>
          <DirectorySelect label="Format" name="format" value={teaching.delivery ?? ""} all="Any format" onChange={(value) => setCriterion("delivery", value as TeachingCriteria["delivery"] || undefined)}>
            {/* A virtual lesson cannot be attended in person, and a private one is not virtual-only: the impossible option is disabled, not silently searched. */}
            <option value="in_person" disabled={teaching.service === "virtual_lesson" || teaching.audience === "private"}>In person</option>
            <option value="virtual">Virtual</option>
          </DirectorySelect>
          {criteriaConflict && (
            <p id={conflictHintId} className="entity-directory__lesson-warning" role="status">
              A virtual lesson can't also be in person: pick one, or clear one of them.
            </p>
          )}
          <label>
            <span>Date</span>
            <input type="date" name="date" min={todayValue()} value={teaching.date ?? ""} onChange={(event) => setCriterion("date", event.target.value)} />
          </label>
          <DirectorySelect label="Time" name="time" value={teaching.time ?? ""} all="Any time" disabled={!teaching.date}
            onChange={(value) => setCriterion("time", value)}
            hintId={timeHintId}
            hint={teaching.date
              ? <>Matched against usual hours, not booked slots. Searched in {zoneLabel(searchZone(city))}.</>
              : <>Pick a date first.</>}>
            {/* Whole hours first, then the half hours: the common choice is one short scan away. */}
            {Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`).map((time) => (
              <option key={time} value={time}>{time}</option>
            ))}
            <optgroup label="Half hour">
              {Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:30`).map((time) => (
                <option key={time} value={time}>{time}</option>
              ))}
            </optgroup>
          </DirectorySelect>
          <DirectoryChoice type="checkbox" name="accepting" className="entity-directory__check" checked={teaching.accepting ?? false} onChange={(checked) => setCriterion("accepting", checked)}>
            <span>Accepting new inquiries</span>
          </DirectoryChoice>
        </details>
      )}
      {!kind && (
        <fieldset className="ss-kinds">
          <legend className="ss-sr">Type</legend>
          {PRIMARY_KINDS.map(chip)}
          {/* The summary names the chosen type, so a closed disclosure still says what is filtered. */}
          {/* Open state is managed so a selection opens the list and the user's click can still close it. */}
          <details className="ss-more" open={extraOpen || MORE_KINDS.includes(draftKind as PublicEntityKind)} onToggle={(event) => setExtraOpen(event.currentTarget.open)}>
            <summary className="ss-chip">
              <LayoutGrid size={16} aria-hidden="true" />
              <span>{MORE_KINDS.includes(draftKind as PublicEntityKind) ? kindLabel(draftKind as PublicEntityKind) : "More types"}</span>
            </summary>
            {MORE_KINDS.map(chip)}
          </details>
        </fieldset>
      )}
      {/* Last in DOM order so keyboard and screen-reader users reach Search after every filter. */}
      <button type="submit" className="entity-directory__submit ui-button ui-button--primary">Search</button>
      <p className="entity-directory__draft-hint">City and lesson filters apply when you press Search.</p>
      {draftTotal > 0 && (
        <button type="button" className="entity-directory__clear ui-button ui-button--ghost" onClick={clearDraft}>
          Clear filters ({draftTotal})
        </button>
      )}
    </form>
  );
}
