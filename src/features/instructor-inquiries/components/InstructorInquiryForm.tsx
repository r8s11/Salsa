import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { useAuth } from "../../../contexts/useAuth";
import FormErrorSummary from "../../../shared/forms/FormErrorSummary";
import FormFieldError from "../../../shared/forms/FormFieldError";
import { fieldErrorProps } from "../../../shared/forms/fieldErrorProps";
import { useDanceStyleOptions } from "../../workspaces/hooks/useDanceStyleOptions";
import { LEVEL_LABELS, SERVICE_LABELS, TEACHING_LEVELS, TEACHING_SERVICES, type TeachingCriteria } from "../../entities/model/teaching";
import { InquiryError } from "../api/inquiryApi";
import { submitInstructorInquiry } from "../api/inquiryRepo";
import { FORMAT_LABELS, type InquiryFormat } from "../model";
import "./inquiries.css";

type Fields = {
  name: string;
  email: string;
  service: string;
  /** null: untouched, so the search's style still applies once the list loads. */
  style_id: string | null;
  level: string;
  participants: string;
  preferred_date: string;
  preferred_time: string;
  time_zone: string;
  format: string;
  location: string;
  budget_note: string;
  details: string;
  website: string;
};

type FieldName = Exclude<keyof Fields, "website">;
type Errors = Partial<Record<FieldName, string>>;

const FORMATS: InquiryFormat[] = ["in_person", "virtual", "either"];
const ORDER: FieldName[] = ["name", "email", "service", "style_id", "level", "participants", "preferred_date", "preferred_time", "time_zone", "format", "location", "budget_note", "details"];

function browserZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

function isZone(zone: string): boolean {
  if (!/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(zone) || zone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function localDate(offsetDays = 0): string {
  const day = new Date();
  day.setDate(day.getDate() + offsetDays);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
}

/** Copies only what the student chose in the directory search; nothing is guessed. */
function initialFields(criteria: TeachingCriteria | undefined): Fields {
  return {
    name: "",
    email: "",
    service: criteria?.service ?? "",
    style_id: null,
    level: criteria?.level ?? "",
    participants: "",
    preferred_date: criteria?.date ?? "",
    preferred_time: criteria?.date ? criteria.time ?? "" : "",
    time_zone: browserZone(),
    format: criteria?.delivery ?? "",
    location: "",
    budget_note: "",
    details: "",
    website: "",
  };
}

function validate(fields: Fields, member: boolean): Errors {
  const errors: Errors = {};
  const name = fields.name.trim();
  if (!name || name.length > 120) errors.name = "Enter your name, up to 120 characters.";
  if (!member && (!fields.email.trim() || fields.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim()))) errors.email = "Enter a valid email address.";
  if (!fields.service) errors.service = "Choose a type of lesson.";
  const participants = Number(fields.participants);
  if (!/^\d+$/.test(fields.participants.trim()) || participants < 1 || participants > 100) errors.participants = "Enter 1 to 100 participants.";
  if (fields.preferred_date && (fields.preferred_date < localDate() || fields.preferred_date > localDate(730))) errors.preferred_date = "Choose a date from today up to two years ahead.";
  if (fields.preferred_time && !fields.time_zone.trim()) errors.time_zone = "Add a time zone with the preferred time.";
  else if (fields.time_zone.trim() && !isZone(fields.time_zone.trim())) errors.time_zone = "Enter a time zone such as America/New_York.";
  if (!fields.format) errors.format = "Choose in person, virtual or either.";
  if (fields.format && fields.format !== "virtual" && !fields.location.trim()) errors.location = "Enter where the lesson takes place.";
  if (fields.location.trim().length > 200) errors.location = "Keep the location to 200 characters.";
  if (fields.budget_note.trim().length > 80) errors.budget_note = "Keep the budget note to 80 characters.";
  if (fields.details.trim().length > 2000) errors.details = "Keep your message to 2,000 characters.";
  return errors;
}

const LABELS: Record<FieldName, string> = {
  name: "Your name",
  email: "Email",
  service: "Type of lesson",
  style_id: "Dance style",
  level: "Your level",
  participants: "Participants",
  preferred_date: "Preferred date",
  preferred_time: "Preferred time",
  time_zone: "Time zone",
  format: "Format",
  location: "Location",
  budget_note: "Budget",
  details: "Anything else",
};

type Props = {
  slug: string;
  instructorName: string;
  /** The directory search the student came from, if any. */
  criteria?: TeachingCriteria;
};

type Receipt = { threadPath: string | null };

export function InstructorInquiryForm({ slug, instructorName, criteria }: Props) {
  const id = useId();
  const { user } = useAuth();
  const member = Boolean(user);
  const styles = useDanceStyleOptions();
  const [fields, setFields] = useState<Fields>(() => initialFields(criteria));
  const [schedule, setSchedule] = useState(Boolean(criteria?.date));
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [sending, setSending] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const inFlight = useRef(false);
  const openedAt = useRef(0);
  const receiptHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    openedAt.current = Date.now();
  }, []);
  useLayoutEffect(() => {
    if (receipt) receiptHeading.current?.focus();
  }, [receipt]);

  const searchedStyle = criteria?.style
    ? styles.data?.find((style) => style.slug === criteria.style)?.id ?? ""
    : "";
  const styleValue = fields.style_id ?? searchedStyle;

  const set = (key: keyof Fields) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setFields((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const control = (key: FieldName, hintId?: string) => ({
    id: `${id}-${key}`,
    name: key,
    ...fieldErrorProps(`${id}-${key}-error`, errors[key], hintId),
  });
  const fieldError = (key: FieldName) => <FormFieldError id={`${id}-${key}-error`} message={errors[key]} />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const found = validate(fields, member);
    setErrors(found);
    setServerError(null);
    setPaused(false);
    if (Object.keys(found).length > 0) {
      setFocusKey((key) => key + 1);
      return;
    }
    inFlight.current = true;
    setSending(true);
    const text = (value: string) => value.trim() || null;
    try {
      const result = await submitInstructorInquiry({
        instructor_slug: slug,
        name: fields.name.trim(),
        email: member ? null : fields.email.trim(),
        service: fields.service,
        style_id: styleValue || null,
        level: fields.level || null,
        participants: Number(fields.participants),
        preferred_date: fields.preferred_date || null,
        preferred_time: fields.preferred_time || null,
        time_zone: fields.preferred_time || fields.preferred_date ? text(fields.time_zone) : null,
        format: fields.format,
        location: fields.format === "virtual" ? text(fields.location) : fields.location.trim(),
        budget_note: text(fields.budget_note),
        details: text(fields.details),
        offer_id: null,
        website: fields.website,
        elapsed_ms: Date.now() - openedAt.current,
      });
      setReceipt(result);
    } catch (failure) {
      if (failure instanceof InquiryError && failure.code === "unavailable") setPaused(true);
      setServerError(failure instanceof Error ? failure.message : "We couldn’t send your inquiry. Please try again.");
      setFocusKey((key) => key + 1);
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  if (receipt) {
    return (
      <div className="inq-receipt" role="status">
        <h2 ref={receiptHeading} tabIndex={-1}>Inquiry received, not reserved</h2>
        <p>{instructorName} reads it and replies on Salsa Segura. Sending it does not reserve a lesson or a time.</p>
        {member ? (
          <Link className="inq-link" to={receipt.threadPath ?? "/account/inquiries"}>Read your conversation</Link>
        ) : (
          <>
            <p>Check your email for a private link to read replies and answer. No account is needed.</p>
            <Link className="inq-link" to="/inquiries/open">No email? Send me a new link</Link>
          </>
        )}
      </div>
    );
  }

  const summaryItems = ORDER.filter((key) => errors[key]).map((key) => ({ fieldId: `${id}-${key}`, message: `${LABELS[key]}: ${errors[key]}` }));

  return (
    <form className="inq-form" onSubmit={(event) => void submit(event)} noValidate aria-describedby={`${id}-intro`}>
      <p id={`${id}-intro`} className="inq-hint">
        This starts a private inquiry with {instructorName}. It does not reserve a time. Fields marked optional can stay empty.
      </p>
      <FormErrorSummary id={`${id}-summary`} items={summaryItems} serverMessage={serverError} focusKey={focusKey} />
      {paused && (
        <p className="inq-hint">
          Your answers are kept here. <Link className="inq-link" to="/instructors">Find another instructor</Link>
        </p>
      )}

      <div className="inq-grid">
        <div className="inq-field">
          <label htmlFor={`${id}-name`}>{LABELS.name}</label>
          <input {...control("name")} autoComplete="name" maxLength={120} value={fields.name} onChange={set("name")} />
          {fieldError("name")}
        </div>
        {member ? (
          <p className="inq-field inq-hint">Replies arrive in your account.</p>
        ) : (
          <div className="inq-field">
            <label htmlFor={`${id}-email`}>{LABELS.email}</label>
            <input {...control("email", `${id}-email-hint`)} type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} value={fields.email} onChange={set("email")} />
            <span id={`${id}-email-hint`} className="inq-hint">We email you a private link. The instructor never sees this address.</span>
            {fieldError("email")}
          </div>
        )}
      </div>

      <div className="inq-grid">
        <div className="inq-field">
          <label htmlFor={`${id}-service`}>{LABELS.service}</label>
          <select {...control("service")} value={fields.service} onChange={set("service")}>
            <option value="">Choose one</option>
            {TEACHING_SERVICES.map((service) => <option key={service} value={service}>{SERVICE_LABELS[service]}</option>)}
          </select>
          {fieldError("service")}
        </div>
        <div className="inq-field">
          <label htmlFor={`${id}-participants`}>{LABELS.participants}</label>
          <input {...control("participants")} type="number" inputMode="numeric" min={1} max={100} step={1} value={fields.participants} onChange={set("participants")} />
          {fieldError("participants")}
        </div>
      </div>

      <div className="inq-grid">
        <div className="inq-field">
          <label htmlFor={`${id}-style_id`}>{LABELS.style_id} <span className="inq-optional">(optional)</span></label>
          <select {...control("style_id")} value={styleValue} onChange={set("style_id")}>
            <option value="">Not sure</option>
            {(styles.data ?? []).map((style) => <option key={style.id} value={style.id}>{style.name}</option>)}
          </select>
          {fieldError("style_id")}
        </div>
        <div className="inq-field">
          <label htmlFor={`${id}-level`}>{LABELS.level} <span className="inq-optional">(optional)</span></label>
          <select {...control("level")} value={fields.level} onChange={set("level")}>
            <option value="">Not sure</option>
            {TEACHING_LEVELS.map((level) => <option key={level} value={level}>{LEVEL_LABELS[level]}</option>)}
          </select>
          {fieldError("level")}
        </div>
      </div>

      {!schedule && <Button type="button" onClick={() => setSchedule(true)}>Add preferred date or time</Button>}
      {schedule && (
      <fieldset className="inq-fieldset">
        <legend>When <span className="inq-optional">(optional)</span></legend>
        <div className="inq-grid">
          <div className="inq-field">
            <label htmlFor={`${id}-preferred_date`}>{LABELS.preferred_date}</label>
            <input {...control("preferred_date")} type="date" min={localDate()} max={localDate(730)} value={fields.preferred_date} onChange={set("preferred_date")} />
            {fieldError("preferred_date")}
          </div>
          <div className="inq-field">
            <label htmlFor={`${id}-preferred_time`}>{LABELS.preferred_time}</label>
            <input {...control("preferred_time")} type="time" value={fields.preferred_time} onChange={set("preferred_time")} />
            {fieldError("preferred_time")}
          </div>
        </div>
        <div className="inq-field">
          <label htmlFor={`${id}-time_zone`}>{LABELS.time_zone}</label>
          <input {...control("time_zone", `${id}-time_zone-hint`)} autoComplete="off" spellCheck={false} maxLength={64} value={fields.time_zone} onChange={set("time_zone")} />
          <span id={`${id}-time_zone-hint`} className="inq-hint">The time above is read in this zone: {fields.time_zone.trim() || "none set"}.</span>
          {fieldError("time_zone")}
        </div>
      </fieldset>
      )}

      <div className="inq-grid">
        <div className="inq-field">
          <label htmlFor={`${id}-format`}>{LABELS.format}</label>
          <select {...control("format")} value={fields.format} onChange={set("format")}>
            <option value="">Choose one</option>
            {FORMATS.map((format) => <option key={format} value={format}>{FORMAT_LABELS[format]}</option>)}
          </select>
          {fieldError("format")}
        </div>
        <div className="inq-field">
          <label htmlFor={`${id}-location`}>
            {LABELS.location}
            {fields.format === "virtual" && <span className="inq-optional"> (optional)</span>}
          </label>
          <input {...control("location", `${id}-location-hint`)} maxLength={200} value={fields.location} onChange={set("location")} />
          <span id={`${id}-location-hint`} className="inq-hint">Studio, neighborhood or city.</span>
          {fieldError("location")}
        </div>
      </div>

      <div className="inq-field">
        <label htmlFor={`${id}-budget_note`}>{LABELS.budget_note} <span className="inq-optional">(optional)</span></label>
        <input {...control("budget_note")} maxLength={80} value={fields.budget_note} onChange={set("budget_note")} />
        {fieldError("budget_note")}
      </div>
      <div className="inq-field">
        <label htmlFor={`${id}-details`}>{LABELS.details} <span className="inq-optional">(optional)</span></label>
        <textarea {...control("details", `${id}-details-hint`)} rows={4} maxLength={2000} value={fields.details} onChange={set("details")} />
        <span id={`${id}-details-hint`} className="inq-hint">Goals, experience or questions. Up to 2,000 characters.</span>
        {fieldError("details")}
      </div>

      {/* Spam trap: hidden from people and assistive technology, filled only by scripts. */}
      <div className="inq-trap" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Website</label>
        <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set("website")} />
      </div>

      <Button type="submit" loading={sending} loadingLabel="Sending…">Send inquiry</Button>
    </form>
  );
}
