import type { ReactNode } from "react";
import AddressAutocomplete from "../../../../components/forms/AddressAutocomplete";
import { EVENT_TYPES, EVENT_TYPE_LABELS, type EventTaxonomyTerm } from "../../model/types";
import { selectedEventTypes, supportsDanceAttributes, toggleEventType } from "../../model/eventTypeSelection";
import type { EventFormCapabilities, EventFormDraft } from "./types";
import { resolveDraftTimeZone } from "./types";
import { TIME_ZONE_OPTIONS } from "../../../../shared/utils/timezone";
import type { SubmitFieldErrors } from "../../../submit-event/model/validation";
import { useMetros } from "../../../metros/hooks/useMetros";
import { NEIGHBORHOODS, neighborhoodsForLocation, normalizeNeighborhood } from "../../../metros/model/neighborhood";
import { locationFromSuggestion } from "../../../metros/model/addressSuggestions";
import type { CityLookupEntry } from "../../../metros/model/cityLookup";
import FormFieldError from "../../../../shared/forms/FormFieldError";
import { isSubLocation, normalizeSubLocation, subLocationsForCity } from "../../../metros/model/sublocation";
import { fieldErrorProps } from "../../../../shared/forms/fieldErrorProps";
import "./EventForm.css";

type Props = {
  draft: EventFormDraft;
  capabilities: EventFormCapabilities;
  onChange: (draft: EventFormDraft) => void;
  renderVenueField?: () => ReactNode;
  renderFlyerField?: () => ReactNode;
  renderRsvpField?: () => ReactNode;
  /**
   * Renders under a typed field that can name an existing record (venue name,
   * host) so a surface can offer listed matches. Absent means plain text.
   */
  renderFieldAssist?: (field: "location" | "host") => ReactNode;
  /** Enables city suggestions for the address field on public submission. */
  addressCatalog?: ReadonlyArray<CityLookupEntry>;
  taxonomyTerms?: {
    danceStyles: EventTaxonomyTerm[];
    attributes: EventTaxonomyTerm[];
    archived: EventTaxonomyTerm[];
  };
  /**
   * Marks the "Your info" name/email inputs as required. Set for anonymous
   * public submission, where those two fields are the only way to reach the
   * submitter about their own event. Defaults to false so admin and
   * authenticated forms are unaffected.
   */
  requireSubmitterContact?: boolean;
  /** Trusted display name for an authenticated public submission. */
  authenticatedSubmitterName?: string | null;
  /** Renders Artwork as the first section (admin event editor leads with the flyer). */
  flyerFirst?: boolean;
  /**
   * Per-field validation errors, keyed the same way as
   * `validateSubmitFormFields`. Only `/submit` passes this today — admin and
   * organizer-edit surfaces render without it and see no error UI.
   */
  errors?: SubmitFieldErrors;
};

/**
 * Fallback style chips used when a surface has no taxonomy loaded. They are
 * slugs, matching the legacy `dance_styles` column. When the surface passes
 * taxonomy terms, the real active list (including Salsa On1/On2 and Dominican
 * Bachata) replaces this, so a new style never needs a code change.
 */
const FALLBACK_STYLES: ReadonlyArray<[string, string]> = [
  ["salsa", "Salsa"],
  ["bachata", "Bachata"],
  ["kizomba", "Kizomba"],
  ["merengue", "Merengue"],
  ["cha-cha", "Cha-Cha"],
  ["zouk", "Zouk"],
  ["afro-cuban", "Afro-Cuban"],
];

export default function EventForm({
  draft,
  capabilities,
  onChange,
  renderVenueField,
  renderFlyerField,
  renderRsvpField,
  renderFieldAssist,
  addressCatalog,
  taxonomyTerms,
  requireSubmitterContact = false,
  authenticatedSubmitterName = null,
  flyerFirst = false,
  errors = {},
}: Props) {
  const { metros } = useMetros();
  const resolvedTimeZone = resolveDraftTimeZone(draft);
  const timeZoneError = resolvedTimeZone.ok ? undefined : resolvedTimeZone.message;
  const cityOptions = [...metros].sort((a, b) => a.name.localeCompare(b.name));
  const nycBoroughs = subLocationsForCity(draft.city);
  const borough = normalizeSubLocation(draft.city, draft.sublocation);
  const neighborhoods = neighborhoodsForLocation(draft.city, borough);
  const hasNeighborhoods = NEIGHBORHOODS.some((entry) => entry.city === draft.city);
  const selectedTypes = selectedEventTypes(draft);
  const danceAttributesVisible = supportsDanceAttributes(selectedTypes);
  // A surface with taxonomy gets the real style list; slugs stay the fallback.
  const styleOptions: ReadonlyArray<[string, string]> = taxonomyTerms?.danceStyles.length
    ? taxonomyTerms.danceStyles.map((term) => [term.slug, term.name])
    : FALLBACK_STYLES;
  const update = <K extends keyof EventFormDraft>(key: K, value: EventFormDraft[K]) =>
    onChange({ ...draft, [key]: value });
  const changeCity = (city: string) =>
    onChange({ ...draft, city, sublocation: "", neighborhood: null });
  const toggleStyle = (style: string) =>
    update(
      "dance_styles",
      draft.dance_styles.includes(style)
        ? draft.dance_styles.filter((item) => item !== style)
        : [...draft.dance_styles, style]
    );
  const toggleTaxonomyTerm = (termId: string) =>
    update(
      "taxonomy_term_ids",
      draft.taxonomy_term_ids.includes(termId)
        ? draft.taxonomy_term_ids.filter((id) => id !== termId)
        : [...draft.taxonomy_term_ids, termId]
    );

  const showArtwork = Boolean(capabilities.flyer && renderFlyerField);
  const sectionLinks = [
    ...(showArtwork && flyerFirst ? [{ id: "event-form-artwork", label: "Artwork" }] : []),
    { id: "event-form-basics", label: "Basics" },
    ...(capabilities.styles !== "none"
      ? [{ id: "event-form-styles", label: "Styles & tags" }]
      : []),
    { id: "event-form-when", label: "When" },
    { id: "event-form-where", label: "Where" },
    { id: "event-form-pricing", label: "Pricing & RSVP" },
    { id: "event-form-practical", label: "Practical details" },
    ...(showArtwork && !flyerFirst ? [{ id: "event-form-artwork", label: "Artwork" }] : []),
    ...(capabilities.hostAndContact ? [{ id: "event-form-host", label: "Host & contact" }] : []),
    ...(capabilities.submitterInfo ? [{ id: "event-form-submitter", label: "Contact info" }] : []),
  ];

  const artworkSection = showArtwork ? (
    <section id="event-form-artwork" className="event-form__section event-form__section--artwork">
      <h2>Artwork</h2>
      {renderFlyerField ? (
        renderFlyerField()
      ) : (
        <label htmlFor="event-image-url">
          Image URL
          <input
            id="event-image-url"
            name="image_url"
            type="url"
            value={draft.image_url}
            onChange={(event) => {
              // The typed URL replaces the primary flyer; any further flyers are kept.
              const value = event.target.value;
              const rest = draft.image_urls.slice(1);
              onChange({ ...draft, image_url: value, image_urls: value ? [value, ...rest] : rest });
            }}
          />
        </label>
      )}
    </section>
  ) : null;

  return (
    <div className="event-form">
      <nav className="event-form__nav" aria-label="Form sections">
        {sectionLinks.map((section) => (
          <a key={section.id} href={`#${section.id}`}>
            {section.label}
          </a>
        ))}
      </nav>
      {flyerFirst && artworkSection}
      <section id="event-form-basics" className="event-form__section event-form__section--basics">
        <h2>Basics</h2>
        <div className="event-form__field">
          <label htmlFor="event-title">Event Title *</label>
          <input
            id="event-title"
            value={draft.title}
            onChange={(event) => update("title", event.target.value)}
            required
            {...fieldErrorProps("event-title-error", errors.title)}
          />
          <FormFieldError id="event-title-error" message={errors.title} />
        </div>
        <div className="event-form__field">
          <span className="event-form__label" id="event-type-label">
            Event type *
          </span>
          <div
            id="event-type"
            className="event-form__chips"
            role="group"
            aria-labelledby="event-type-label"
            aria-required="true"
            {...fieldErrorProps("event-type-error", errors.event_type, "event-type-hint")}
          >
            {EVENT_TYPES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={selectedTypes.includes(value)}
                onClick={() => onChange({ ...draft, ...toggleEventType(draft, value) })}
              >
                {EVENT_TYPE_LABELS[value]}
              </button>
            ))}
          </div>
          <p id="event-type-hint" className="event-form__hint">
            Pick every type that fits. The first one you pick sets the calendar color
            {selectedTypes.length > 1 && (
              <>
                : <strong>{EVENT_TYPE_LABELS[selectedTypes[0]]}</strong>
              </>
            )}
            .
          </p>
          <FormFieldError id="event-type-error" message={errors.event_type} />
        </div>
        <div className="event-form__field">
          <label htmlFor="event-city">City *</label>
          <select
            id="event-city"
            value={draft.city}
            // Parent changes drop dependent geography.
            onChange={(event) => changeCity(event.target.value)}
            required
            aria-required="true"
            {...fieldErrorProps("event-city-error", errors.city)}
          >
            <option value="" disabled>
              Choose a city
            </option>
            {cityOptions.map((metro) => (
              <option key={metro.slug} value={metro.slug}>
                {metro.name}
              </option>
            ))}
          </select>
          <FormFieldError id="event-city-error" message={errors.city} />
        </div>
        {nycBoroughs.length > 0 && (
          <div className="event-form__field">
            <label htmlFor="event-sublocation">Borough</label>
            <select
              id="event-sublocation"
              value={draft.sublocation}
              onChange={(event) =>
                onChange({
                  ...draft,
                  sublocation: isSubLocation(event.target.value) ? event.target.value : "",
                  neighborhood: null,
                })
              }
              {...fieldErrorProps("event-sublocation-error", errors.sublocation)}
            >
              <option value="">All NYC</option>
              {nycBoroughs.map((borough) => (
                <option key={borough.slug} value={borough.slug}>
                  {borough.name}
                </option>
              ))}
            </select>
            <FormFieldError id="event-sublocation-error" message={errors.sublocation} />
          </div>
        )}
        {hasNeighborhoods && (
          <div className="event-form__field">
            <label htmlFor="event-neighborhood">Neighborhood</label>
            <select
              id="event-neighborhood"
              value={draft.neighborhood ?? ""}
              disabled={nycBoroughs.length > 0 && !borough}
              onChange={(event) =>
                update(
                  "neighborhood",
                  normalizeNeighborhood(draft.city, borough, event.target.value)
                )
              }
              {...fieldErrorProps("event-neighborhood-error", errors.neighborhood)}
            >
              <option value="">
                {nycBoroughs.length > 0 && !borough
                  ? "Choose a borough first"
                  : "No neighborhood"}
              </option>
              {neighborhoods.map((neighborhood) => (
                <option key={neighborhood.slug} value={neighborhood.slug}>
                  {neighborhood.name}
                </option>
              ))}
            </select>
            <FormFieldError id="event-neighborhood-error" message={errors.neighborhood} />
          </div>
        )}
        <div className="event-form__field">
          <label htmlFor="event-description">Description</label>
          <textarea
            id="event-description"
            value={draft.description}
            onChange={(event) => update("description", event.target.value)}
            {...fieldErrorProps(
              "event-description-error",
              errors.description,
              "event-description-hint"
            )}
          />
          <p id="event-description-hint" className="event-form__hint">
            Write plain text. Leave a blank line between paragraphs. Full web links (https://…)
            become clickable. HTML and embedded content are not used.
          </p>
          <FormFieldError id="event-description-error" message={errors.description} />
        </div>
      </section>
      {capabilities.styles !== "none" && (
        <section id="event-form-styles" className="event-form__section event-form__section--styles">
          <h2>Styles & tags</h2>
          {capabilities.styles === "slug-chips" && (
            <div className="event-form__field">
              <span className="event-form__label" id="event-dance-styles-label">
                Dance Styles
              </span>
              <div
                id="event-dance-styles"
                className="event-form__chips"
                role="group"
                aria-labelledby="event-dance-styles-label"
                {...fieldErrorProps("event-dance-styles-error", errors.dance_styles)}
              >
                {styleOptions.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={draft.dance_styles.includes(value)}
                    onClick={() => toggleStyle(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <FormFieldError id="event-dance-styles-error" message={errors.dance_styles} />
            </div>
          )}
          {capabilities.styles === "taxonomy-chips" && taxonomyTerms && (
            <>
              {taxonomyTerms.archived.length > 0 && (
                <p>
                  Archived existing terms:{" "}
                  {taxonomyTerms.archived.map((term) => term.name).join(", ")}
                </p>
              )}
              <div className="event-form__taxonomy">
                <h3>Dance Styles</h3>
                {taxonomyTerms.danceStyles.map((term) => (
                  <label key={term.id}>
                    <input
                      type="checkbox"
                      name="taxonomy_term_ids"
                      checked={draft.taxonomy_term_ids.includes(term.id)}
                      onChange={() => toggleTaxonomyTerm(term.id)}
                    />
                    {term.name}
                  </label>
                ))}
              </div>
              {capabilities.attributes && danceAttributesVisible && (
                <div className="event-form__taxonomy">
                  <h3>Level & attributes</h3>
                  {taxonomyTerms.attributes.map((term) => (
                    <label key={term.id}>
                      <input
                        type="checkbox"
                        name="taxonomy_term_ids"
                        checked={draft.taxonomy_term_ids.includes(term.id)}
                        onChange={() => toggleTaxonomyTerm(term.id)}
                      />
                      {term.name}
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}
      <section id="event-form-when" className="event-form__section event-form__section--when">
        <h2>When</h2>
        <div className="event-form__row">
          <div className="event-form__field">
            <label htmlFor="event-date">Date *</label>
            <input
              id="event-date"
              type="date"
              value={draft.event_date}
              onChange={(event) => update("event_date", event.target.value)}
              required
              {...fieldErrorProps(
                "event-date-error",
                errors.event_date,
                !capabilities.timeZone ? "event-time-zone-hint" : undefined
              )}
            />
            <FormFieldError id="event-date-error" message={errors.event_date} />
          </div>
          <div className="event-form__field">
            <label htmlFor="event-time">Start Time</label>
            <input
              id="event-time"
              type="time"
              value={draft.event_time}
              onChange={(event) => update("event_time", event.target.value)}
              aria-describedby={!capabilities.timeZone ? "event-time-zone-hint" : undefined}
            />
          </div>
        </div>
        {capabilities.recurrence !== false && (
        <label className="event-form__check">
          <input
            type="checkbox"
            name="recurrence"
            checked={draft.recurrence === "weekly"}
            onChange={(event) => update("recurrence", event.target.checked ? "weekly" : "")}
          />
          Repeats weekly
        </label>
        )}
        {capabilities.timeZone && (
          <div className="event-form__field">
            <label htmlFor="event-time-zone">Time zone</label>
            <select
              id="event-time-zone"
              value={draft.time_zone ?? ""}
              onChange={(event) => update("time_zone", event.target.value || undefined)}
              {...fieldErrorProps("event-time-zone-error", timeZoneError)}
            >
              <option value="">
                {resolvedTimeZone.ok
                  ? `Automatic (${resolvedTimeZone.timeZone}, from ${resolvedTimeZone.source})`
                  : "Choose a time zone"}
              </option>
              {TIME_ZONE_OPTIONS.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
            <FormFieldError id="event-time-zone-error" message={timeZoneError} />
          </div>
        )}
        {!capabilities.timeZone && (
          <p id="event-time-zone-hint" className="event-form__hint">
            {resolvedTimeZone.ok
              ? `Event times are in ${resolvedTimeZone.timeZone}.`
              : timeZoneError}
          </p>
        )}
      </section>
      <section id="event-form-where" className="event-form__section event-form__section--where">
        <h2>Where</h2>
        {renderVenueField ? (
          renderVenueField()
        ) : (
          <div className="event-form__row">
            <div className="event-form__field">
              <label htmlFor="event-location">Venue Name</label>
              <input
                id="event-location"
                value={draft.location}
                onChange={(event) => update("location", event.target.value)}
                {...fieldErrorProps("event-location-error", errors.location)}
              />
              <FormFieldError id="event-location-error" message={errors.location} />
            </div>
            <div className="event-form__field">
              {!addressCatalog && <label htmlFor="event-address">Address</label>}
              {addressCatalog ? (
                <AddressAutocomplete
                  label="Address"
                  catalog={addressCatalog}
                  preferredMetro={draft.city}
                  value={draft.address}
                  onChange={(value) => update("address", value)}
                  onSelect={(suggestion) => {
                    const address = locationFromSuggestion(suggestion);
                    onChange({
                      ...draft,
                      address: [address.city, address.region, address.country?.toUpperCase()]
                        .filter(Boolean)
                        .join(", "),
                      ...(address.metroSlug && address.metroSlug !== draft.city
                        ? {
                            city: address.metroSlug,
                            sublocation: "",
                            neighborhood: null,
                          }
                        : {}),
                    });
                  }}
                  hint="Choose a city suggestion or keep entering the address manually."
                  inputProps={{
                    id: "event-address",
                    ...fieldErrorProps("event-address-error", errors.address),
                  }}
                />
              ) : (
                <input
                  id="event-address"
                  value={draft.address}
                  onChange={(event) => update("address", event.target.value)}
                  {...fieldErrorProps("event-address-error", errors.address)}
                />
              )}
              <FormFieldError id="event-address-error" message={errors.address} />
            </div>
          </div>
        )}
        {!renderVenueField && renderFieldAssist?.("location")}
      </section>
      <section id="event-form-pricing" className="event-form__section event-form__section--pricing">
        <h2>Pricing & RSVP</h2>
        <div className="event-form__row">
          <div className="event-form__field">
            <span className="event-form__label">Price</span>
            <div className="event-form__segmented" role="group" aria-label="Price">
              {(
                [
                  ["", "Not specified"],
                  ["free", "Free"],
                  ["paid", "Paid"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={draft.price_type === value}
                  onClick={() => update("price_type", value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {draft.price_type === "paid" && (
            <div className="event-form__field">
              <label htmlFor="event-price-amount">Amount</label>
              <input
                id="event-price-amount"
                type="number"
                min="0"
                value={draft.price_amount}
                onChange={(event) => update("price_amount", event.target.value)}
                {...fieldErrorProps("event-price-amount-error", errors.price_amount)}
              />
              <FormFieldError id="event-price-amount-error" message={errors.price_amount} />
            </div>
          )}
        </div>
        {renderRsvpField ? renderRsvpField() : <div className="event-form__field">
          <label htmlFor="event-rsvp-link">RSVP link</label>
          <input
            id="event-rsvp-link"
            type="url"
            value={draft.rsvp_link}
            onChange={(event) => update("rsvp_link", event.target.value)}
            {...fieldErrorProps("event-rsvp-link-error", errors.rsvp_link)}
          />
          <FormFieldError id="event-rsvp-link-error" message={errors.rsvp_link} />
        </div>}
      </section>
      <section id="event-form-practical" className="event-form__section event-form__section--practical">
        <h2>Practical details <span className="event-form__optional">Optional</span></h2>
        <p className="event-form__hint">
          Only what you know for certain. Leave a field empty rather than guess: an empty
          field shows nothing on the page.
        </p>
        <div className="event-form__row">
          <div className="event-form__field">
            <label htmlFor="event-dress-code">Dress code</label>
            <input
              id="event-dress-code"
              value={draft.dress_code}
              maxLength={120}
              placeholder="Comfortable shoes, no heels needed"
              onChange={(event) => update("dress_code", event.target.value)}
            />
          </div>
          <div className="event-form__field">
            <label htmlFor="event-age-limit">Age or ID</label>
            <input
              id="event-age-limit"
              value={draft.age_limit}
              maxLength={40}
              placeholder="All ages or 21+"
              onChange={(event) => update("age_limit", event.target.value)}
            />
          </div>
        </div>
        <div className="event-form__field">
          <label htmlFor="event-arrival-note">Arriving</label>
          <input
            id="event-arrival-note"
            value={draft.arrival_note}
            maxLength={200}
            placeholder="Doors at 8 PM; the lesson starts on time"
            onChange={(event) => update("arrival_note", event.target.value)}
          />
        </div>
        <div className="event-form__field">
          <label htmlFor="event-accessibility-note">Accessibility</label>
          <input
            id="event-accessibility-note"
            value={draft.accessibility_note}
            maxLength={200}
            placeholder="Step-free entrance, elevator to the floor"
            onChange={(event) => update("accessibility_note", event.target.value)}
          />
        </div>
      </section>
      {!flyerFirst && artworkSection}

      {capabilities.hostAndContact && (
        <section id="event-form-host" className="event-form__section event-form__section--host">
          <h2>Host & contact</h2>
          <div className="event-form__row">
            <label>
              Host
              <input
                id="event-host"
                name="host"
                value={draft.host}
                onChange={(event) => update("host", event.target.value)}
              />
            </label>
            <label>
              Contact email
              <input
                id="event-contact-email"
                name="contact_email"
                type="email"
                value={draft.contact_email}
                onChange={(event) => update("contact_email", event.target.value)}
              />
            </label>
            <label>
              Instagram
              <input
                id="event-contact-instagram"
                name="contact_instagram"
                value={draft.contact_instagram}
                onChange={(event) => update("contact_instagram", event.target.value)}
              />
            </label>
            <label>
              Website
              <input
                id="event-contact-website"
                name="contact_website"
                type="url"
                value={draft.contact_website}
                onChange={(event) => update("contact_website", event.target.value)}
              />
            </label>
          </div>
          {renderFieldAssist?.("host")}
        </section>
      )}
      {capabilities.submitterInfo && (
        <section id="event-form-submitter" className="event-form__section event-form__section--submitter">
          <h2>Your info</h2>
          {requireSubmitterContact ? (
            <>
              <p className="event-form__hint">
                We use these to confirm we got your event and to tell you once it has been reviewed.
                No account needed.
              </p>
              <div className="event-form__row">
                <div className="event-form__field">
                  <label htmlFor="submitter-name">Your name</label>
                  <input
                    id="submitter-name"
                    value={draft.submitter_name}
                    onChange={(event) => update("submitter_name", event.target.value)}
                    required
                    maxLength={300}
                    {...fieldErrorProps("submitter-name-error", errors.submitter_name)}
                  />
                  <FormFieldError id="submitter-name-error" message={errors.submitter_name} />
                </div>
                <div className="event-form__field">
                  <label htmlFor="submitter-email">Email</label>
                  <input
                    id="submitter-email"
                    type="email"
                    value={draft.submitter_email}
                    onChange={(event) => update("submitter_email", event.target.value)}
                    required
                    maxLength={300}
                    autoComplete="email"
                    {...fieldErrorProps("submitter-email-error", errors.submitter_email)}
                  />
                  <FormFieldError id="submitter-email-error" message={errors.submitter_email} />
                </div>
              </div>
            </>
          ) : (
            <p className="event-form__hint">
              Submitting as <strong>{authenticatedSubmitterName}</strong>
            </p>
          )}
        </section>
      )}
    </div>
  );
}
