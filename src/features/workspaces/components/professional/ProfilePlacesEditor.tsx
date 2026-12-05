import { useProfilePreviewDraft } from "./profilePreviewDraft";
import { useState } from "react";
import { useMetros } from "../../../metros/hooks/useMetros";
import { useSaveProfileSelections } from "../../hooks/useInstructorProfessionalProfile";
import type { InstructorProfileManage, ManagedInstructorProfile } from "../../model";
import WorkspaceField from "../WorkspaceField";
import ProfileGroupForm from "./ProfileGroupForm";
import { LanguageChoices, PlaceChoice, type PlaceValue } from "./ProfileChoices";
import { slugLabel } from "./profileChoiceUtils";

type EditorProps = {
  instructorId: string;
  profile: ManagedInstructorProfile;
  options: InstructorProfileManage["options"];
  onDirtyChange: (id: string, dirty: boolean) => void;
};

const MAX_PLACES = 12;
const placesFrom = (profile: ManagedInstructorProfile): PlaceValue[] =>
  profile.service_areas.map((area) => ({ metro_slug: area.metro_slug, neighborhood: area.neighborhood ?? "" }));
const placeKey = (place: PlaceValue) => `${place.metro_slug}/${place.neighborhood}`;

export default function ProfilePlacesEditor({ instructorId, profile, options, onDirtyChange }: EditorProps) {
  const { metros, loading, error: metrosError } = useMetros();
  const save = useSaveProfileSelections(instructorId);
  const [languages, setLanguages] = useState<string[]>(profile.language_codes);
  const [primary, setPrimary] = useState(profile.primary_metro_slug ?? "");
  const [places, setPlaces] = useState<PlaceValue[]>(placesFrom(profile));
  const [placeError, setPlaceError] = useState("");
  const [done, setDone] = useState(false);
  const dirty =
    languages.length !== profile.language_codes.length ||
    languages.some((code) => !profile.language_codes.includes(code)) ||
    primary !== (profile.primary_metro_slug ?? "") ||
    JSON.stringify(places) !== JSON.stringify(placesFrom(profile));
  const touch = () => setDone(false);
  useProfilePreviewDraft(() => ({
    languages: options.languages.filter(({ code }) => languages.includes(code)),
    primary_metro: metros.find(({ slug }) => slug === primary),
    service_areas: places.filter(({ metro_slug }) => metro_slug).map(({ metro_slug, neighborhood }) => ({
      metro_slug, neighborhood: neighborhood || null,
      metro_name: metros.find(({ slug }) => slug === metro_slug)?.name ?? slugLabel(metro_slug),
    })),
  }));

  function submit() {
    const keys = places.map(placeKey);
    if (places.some((place) => !place.metro_slug)) return setPlaceError("Choose a city for each place, or remove it.");
    if (new Set(keys).size !== keys.length) return setPlaceError("Each place can be listed once.");
    setPlaceError("");
    save.mutate(
      {
        language_codes: languages,
        primary_metro_slug: primary || null,
        service_areas: places.map((place) => ({ metro_slug: place.metro_slug, neighborhood: place.neighborhood || null })),
      },
      {
        onSuccess: (next) => {
          setLanguages(next.language_codes);
          setPrimary(next.primary_metro_slug ?? "");
          setPlaces(placesFrom(next));
          setDone(true);
        },
      }
    );
  }

  return (
    <ProfileGroupForm
      id="profile-places"
      title="Languages and places"
      description="Where you teach in person. Virtual lessons are set on each offer."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      <LanguageChoices
        languages={options.languages}
        value={languages}
        onChange={(next) => {
          touch();
          setLanguages(next);
        }}
      />
      <WorkspaceField label="Home city" hint={metrosError ? "Cities did not load. Reload the page to try again." : "Optional. Where you are based."}>
        {(control) => (
          <select {...control} className="admin-select" value={primary} disabled={loading} onChange={(e) => { touch(); setPrimary(e.target.value); }}>
            <option value="">Not specified</option>
            {metros.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
          </select>
        )}
      </WorkspaceField>
      <fieldset className="ws-field ws-field--wide ws-places" aria-describedby={placeError ? "profile-places-error" : undefined}>
        <legend>Places you teach</legend>
        {places.length === 0 && <p className="ws-note">No places listed yet.</p>}
        <ol className="ws-places__list">
          {places.map((place, index) => {
            const label = place.metro_slug
              ? [metros.find((metro) => metro.slug === place.metro_slug)?.name ?? slugLabel(place.metro_slug), place.neighborhood && slugLabel(place.neighborhood)].filter(Boolean).join(", ")
              : `Place ${index + 1}`;
            return (
              <li key={index} className="ws-places__row">
                <PlaceChoice
                  legend={label}
                  idPrefix={`profile-place-${index}`}
                  metros={metros}
                  neighborhoods={options.neighborhoods}
                  value={place}
                  onChange={(next) => {
                    touch();
                    setPlaces((current) => current.map((item, i) => (i === index ? next : item)));
                  }}
                />
                <button type="button" className="desk__action" onClick={() => { touch(); setPlaces((current) => current.filter((_, i) => i !== index)); }}>
                  Remove<span className="sr-only">{` ${label}`}</span>
                </button>
              </li>
            );
          })}
        </ol>
        {placeError && <p id="profile-places-error" className="ws-field__error">{placeError}</p>}
        <button
          type="button"
          className="desk__action"
          disabled={places.length >= MAX_PLACES}
          onClick={() => { touch(); setPlaces((current) => [...current, { metro_slug: primary, neighborhood: "" }]); }}
        >
          Add a place
        </button>
        {places.length >= MAX_PLACES && <p className="ws-field__hint">Up to {MAX_PLACES} places.</p>}
      </fieldset>
    </ProfileGroupForm>
  );
}
