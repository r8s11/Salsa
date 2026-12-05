import { LEVEL_LABELS, TEACHING_LEVELS, type TeachingLevel } from "../../../entities/model/teaching";
import type { DanceStyleOption } from "../../api/danceStylesRepo";
import type { ProfileNeighborhoodOption } from "../../model";
import { slugLabel, toggleValue } from "./profileChoiceUtils";

/**
 * Reusable selectors for instructor profile vocabularies: grouped styles,
 * student levels, languages, and metro-then-neighborhood places. Each is a
 * fieldset with a legend, so directory filters can share them.
 */

type ChoiceProps<T> = { value: T[]; onChange: (next: T[]) => void; legend?: string; error?: string; errorId?: string };

function ChoiceError({ id, error }: { id?: string; error?: string }) {
  return error ? <p id={id} className="ws-field__error">{error}</p> : null;
}

/** Top-level styles alone; a style with substyles gets its own group under its name. */
export function StyleChoices({ styles, value, onChange, legend = "Styles", error, errorId }: ChoiceProps<string> & { styles: DanceStyleOption[] }) {
  const ids = new Set(styles.map((style) => style.id));
  const parents = styles.filter((style) => !style.parent_id || !ids.has(style.parent_id));
  const childrenOf = (id: string) => styles.filter((style) => style.parent_id === id);
  const box = (style: DanceStyleOption, label = style.name) => (
    <label key={style.id}>
      <input type="checkbox" checked={value.includes(style.id)} onChange={() => onChange(toggleValue(value, style.id))} />
      {label}
    </label>
  );
  return (
    <fieldset className="ws-field ws-field--wide ws-choices" aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend>{legend}</legend>
      {parents.filter((style) => childrenOf(style.id).length === 0).map((style) => box(style))}
      {parents
        .filter((style) => childrenOf(style.id).length > 0)
        .map((style) => (
          <fieldset key={style.id} className="ws-choices ws-choices--group">
            <legend>{style.name}</legend>
            {box(style, `${style.name}, any`)}
            {childrenOf(style.id).map((child) => box(child))}
          </fieldset>
        ))}
      <ChoiceError id={errorId} error={error} />
    </fieldset>
  );
}

export function LevelChoices({ value, onChange, legend = "Student levels", error, errorId }: ChoiceProps<TeachingLevel>) {
  return (
    <fieldset className="ws-field ws-field--wide ws-choices" aria-describedby={error ? errorId : undefined}>
      <legend>{legend}</legend>
      {TEACHING_LEVELS.map((level) => (
        <label key={level}>
          <input type="checkbox" checked={value.includes(level)} onChange={() => onChange(toggleValue(value, level))} />
          {LEVEL_LABELS[level]}
        </label>
      ))}
      <ChoiceError id={errorId} error={error} />
    </fieldset>
  );
}

export function LanguageChoices({ languages, value, onChange, legend = "Languages you teach in", error, errorId }: ChoiceProps<string> & { languages: { code: string; name: string }[] }) {
  return (
    <fieldset className="ws-field ws-field--wide ws-choices" aria-describedby={error ? errorId : undefined}>
      <legend>{legend}</legend>
      {languages.map((language) => (
        <label key={language.code}>
          <input type="checkbox" checked={value.includes(language.code)} onChange={() => onChange(toggleValue(value, language.code))} />
          {language.name}
        </label>
      ))}
      <ChoiceError id={errorId} error={error} />
    </fieldset>
  );
}

export type PlaceValue = { metro_slug: string; neighborhood: string };

/** A metro, then an optional neighborhood from that metro's catalog. */
export function PlaceChoice({
  legend,
  metros,
  neighborhoods,
  value,
  onChange,
  idPrefix,
}: {
  legend: string;
  metros: { slug: string; name: string }[];
  neighborhoods: ProfileNeighborhoodOption[];
  value: PlaceValue;
  onChange: (next: PlaceValue) => void;
  idPrefix: string;
}) {
  const options = neighborhoods.filter((hood) => hood.metro_slug === value.metro_slug);
  const boroughs = [...new Set(options.map((hood) => hood.borough))];
  return (
    <fieldset className="ws-place">
      <legend className="sr-only">{legend}</legend>
      <div className="admin-field ws-field">
        <label htmlFor={`${idPrefix}-metro`}>City</label>
        <select id={`${idPrefix}-metro`} className="admin-select" value={value.metro_slug} onChange={(e) => onChange({ metro_slug: e.target.value, neighborhood: "" })}>
          <option value="">Choose a city</option>
          {metros.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
        </select>
      </div>
      <div className="admin-field ws-field">
        <label htmlFor={`${idPrefix}-hood`}>Neighborhood</label>
        <select id={`${idPrefix}-hood`} className="admin-select" value={value.neighborhood} disabled={options.length === 0} onChange={(e) => onChange({ ...value, neighborhood: e.target.value })}>
          <option value="">{options.length === 0 ? "Whole city" : "Whole city, or choose one"}</option>
          {boroughs.map((borough) =>
            borough ? (
              <optgroup key={borough} label={slugLabel(borough)}>
                {options.filter((hood) => hood.borough === borough).map((hood) => <option key={hood.slug} value={hood.slug}>{slugLabel(hood.slug)}</option>)}
              </optgroup>
            ) : (
              options.filter((hood) => hood.borough === null).map((hood) => <option key={hood.slug} value={hood.slug}>{slugLabel(hood.slug)}</option>)
            )
          )}
        </select>
      </div>
    </fieldset>
  );
}
