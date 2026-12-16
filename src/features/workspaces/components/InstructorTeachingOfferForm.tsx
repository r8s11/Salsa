import type { UseQueryResult } from "@tanstack/react-query";
import WorkspaceField from "./WorkspaceField";
import {
  type TeachingService,
  TEACHING_SERVICES,
  SERVICE_LABELS,
  type TeachingAudience,
  AUDIENCE_LABELS,
  type TeachingDelivery,
  DELIVERY_LABELS,
  type TeachingLevel,
  TEACHING_LEVELS,
  LEVEL_LABELS,
  type PriceUnit,
  PRICE_UNITS,
  PRICE_UNIT_LABELS,
} from "../../entities/model/teaching";
import type { Metro } from "../../metros/model/metro";
import type { DanceStyleOption } from "../api/danceStylesRepo";

export type OfferDraft = {
  service: TeachingService;
  title: string;
  description: string;
  audience: TeachingAudience;
  delivery: TeachingDelivery;
  levels: TeachingLevel[];
  style_ids: string[];
  metro_slug: string;
  price: string;
  price_currency: string;
  price_unit: PriceUnit | "";
  private_price: string;
  private_notes: string;
};

export interface InstructorTeachingOfferFormProps {
  draft: OfferDraft;
  set: <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => void;
  metros: Metro[];
  toggle: <T>(list: T[], value: T) => T[];
  styles: UseQueryResult<DanceStyleOption[], Error>;
  errors: Record<string, string>;
}

export function InstructorTeachingOfferForm({
  draft,
  set,
  metros,
  toggle,
  styles,
  errors,
}: InstructorTeachingOfferFormProps) {
  return (
    <div className="ws-form__grid">
      <WorkspaceField label="Service">
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={draft.service}
            onChange={(e) => set("service", e.target.value as TeachingService)}
          >
            {TEACHING_SERVICES.map((service) => (
              <option key={service} value={service}>
                {SERVICE_LABELS[service]}
              </option>
            ))}
          </select>
        )}
      </WorkspaceField>
      <WorkspaceField label="Title" hint="Optional. Leave empty to use the service name.">
        {(control) => (
          <input
            {...control}
            className="admin-input"
            maxLength={120}
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
          />
        )}
      </WorkspaceField>
      <WorkspaceField label="Private or group">
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={draft.audience}
            onChange={(e) => set("audience", e.target.value as TeachingAudience)}
          >
            {(Object.keys(AUDIENCE_LABELS) as TeachingAudience[]).map((key) => (
              <option key={key} value={key}>
                {AUDIENCE_LABELS[key]}
              </option>
            ))}
          </select>
        )}
      </WorkspaceField>
      <WorkspaceField label="Format">
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={draft.delivery}
            onChange={(e) => set("delivery", e.target.value as TeachingDelivery)}
          >
            {(Object.keys(DELIVERY_LABELS) as TeachingDelivery[]).map((key) => (
              <option key={key} value={key}>
                {DELIVERY_LABELS[key]}
              </option>
            ))}
          </select>
        )}
      </WorkspaceField>
      <WorkspaceField label="City" hint="Where in-person lessons happen.">
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={draft.metro_slug}
            onChange={(e) => set("metro_slug", e.target.value)}
          >
            <option value="">Not specified</option>
            {metros.map((metro) => (
              <option key={metro.slug} value={metro.slug}>
                {metro.name}
              </option>
            ))}
          </select>
        )}
      </WorkspaceField>
      <fieldset className="ws-field ws-field--wide ws-choices">
        <legend>Student levels</legend>
        {TEACHING_LEVELS.map((level) => (
          <label key={level}>
            <input
              type="checkbox"
              checked={draft.levels.includes(level)}
              onChange={() => set("levels", toggle(draft.levels, level))}
            />
            {LEVEL_LABELS[level]}
          </label>
        ))}
      </fieldset>
      <fieldset className="ws-field ws-field--wide ws-choices">
        <legend>Styles</legend>
        {styles.isError && <p className="ws-field__error">Styles did not load.</p>}
        {(styles.data ?? []).map((style) => (
          <label key={style.id}>
            <input
              type="checkbox"
              checked={draft.style_ids.includes(style.id)}
              onChange={() => set("style_ids", toggle(draft.style_ids, style.id))}
            />
            {style.name}
          </label>
        ))}
      </fieldset>
      <WorkspaceField label="Description" hint="Optional. Up to 1000 characters." wide>
        {(control) => (
          <textarea
            {...control}
            className="admin-input"
            rows={3}
            maxLength={1000}
            value={draft.description}
            onChange={(e) => set("description", e.target.value)}
          />
        )}
      </WorkspaceField>
      <WorkspaceField
        label="Public price"
        hint="Optional. Leave empty if you do not list a price; students see “Price not listed”."
        error={errors.price}
      >
        {(control) => (
          <input
            {...control}
            className="admin-input"
            inputMode="decimal"
            value={draft.price}
            onChange={(e) => set("price", e.target.value)}
          />
        )}
      </WorkspaceField>
      <WorkspaceField label="Currency" error={errors.price_currency}>
        {(control) => (
          <input
            {...control}
            className="admin-input"
            maxLength={3}
            value={draft.price_currency}
            onChange={(e) => set("price_currency", e.target.value)}
          />
        )}
      </WorkspaceField>
      <WorkspaceField label="Price covers" error={errors.price_unit}>
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={draft.price_unit}
            onChange={(e) => set("price_unit", e.target.value as PriceUnit | "")}
          >
            <option value="">Not listed</option>
            {PRICE_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {PRICE_UNIT_LABELS[unit]}
              </option>
            ))}
          </select>
        )}
      </WorkspaceField>
      <WorkspaceField
        label="Private price"
        hint="Only your listing team sees this."
        error={errors.private_price}
      >
        {(control) => (
          <input
            {...control}
            className="admin-input"
            inputMode="decimal"
            value={draft.private_price}
            onChange={(e) => set("private_price", e.target.value)}
          />
        )}
      </WorkspaceField>
      <WorkspaceField label="Private notes" hint="Only your listing team sees this." wide>
        {(control) => (
          <textarea
            {...control}
            className="admin-input"
            rows={2}
            maxLength={500}
            value={draft.private_notes}
            onChange={(e) => set("private_notes", e.target.value)}
          />
        )}
      </WorkspaceField>
    </div>
  );
}
