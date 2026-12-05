import { useProfilePreviewDraft } from "./profilePreviewDraft";
import { useState } from "react";
import { useSaveProfileTraining } from "../../hooks/useInstructorProfessionalProfile";
import type { ManagedInstructorProfile, ProfileEntry, ProfileEntryKind } from "../../model";
import WorkspaceField from "../WorkspaceField";
import ProfileGroupForm from "./ProfileGroupForm";

type Row = { kind: ProfileEntryKind; title: string; source: string; year_from: string; year_to: string };
type RowErrors = Partial<Record<keyof Row, string>>;

const MAX_ENTRIES = 30;
const KIND_LABELS: Record<ProfileEntryKind, string> = { training: "Training", certification: "Certification" };

const rowsFrom = (profile: ManagedInstructorProfile): Row[] =>
  profile.entries.map((entry) => ({
    kind: entry.kind,
    title: entry.title,
    source: entry.source ?? "",
    year_from: entry.year_from === null ? "" : String(entry.year_from),
    year_to: entry.year_to === null ? "" : String(entry.year_to),
  }));

/** Empty → null; a four-digit year 1900–2100 → that year; anything else → undefined. */
function parseYear(value: string): number | null | undefined {
  const text = value.trim();
  if (!text) return null;
  const year = Number(text);
  return /^\d{4}$/.test(text) && year >= 1900 && year <= 2100 ? year : undefined;
}

function trainingInput(rows: Row[]): { entries?: ProfileEntry[]; errors: RowErrors[] } {
  const errors = rows.map((row) => {
    const found: RowErrors = {};
    const from = row.kind === "training" ? parseYear(row.year_from) : null;
    const to = parseYear(row.year_to);
    if (!row.title.trim()) found.title = "Name it, or remove this entry.";
    if (from === undefined) found.year_from = "Use a year like 2015.";
    if (to === undefined) found.year_to = "Use a year like 2018.";
    if (typeof from === "number" && typeof to === "number" && from > to) found.year_to = "End after the start year.";
    return found;
  });
  if (errors.some((found) => Object.keys(found).length > 0)) return { errors };
  return {
    errors,
    entries: rows.map((row) => ({
      kind: row.kind,
      title: row.title.trim(),
      source: row.source.trim() || null,
      year_from: row.kind === "training" ? (parseYear(row.year_from) ?? null) : null,
      year_to: parseYear(row.year_to) ?? null,
    })),
  };
}

type EditorProps = { instructorId: string; profile: ManagedInstructorProfile; onDirtyChange: (id: string, dirty: boolean) => void };

export default function ProfileTrainingEditor({ instructorId, profile, onDirtyChange }: EditorProps) {
  const save = useSaveProfileTraining(instructorId);
  const [rows, setRows] = useState<Row[]>(rowsFrom(profile));
  const [errors, setErrors] = useState<RowErrors[]>([]);
  const [done, setDone] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(rowsFrom(profile));
  useProfilePreviewDraft(() => {
    const entries = trainingInput(rows.filter(({ title }) => title.trim())).entries ?? [];
    return {
      training: entries.filter(({ kind }) => kind === "training"),
      certifications: entries.filter(({ kind }) => kind === "certification").map(({ title, source, year_to }) => ({ title, source, year: year_to })),
    };
  });

  const update = (next: Row[]) => {
    setDone(false);
    setErrors([]);
    setRows(next);
  };
  const change = (index: number, patch: Partial<Row>) => update(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    update(next);
  };
  const add = (kind: ProfileEntryKind) => update([...rows, { kind, title: "", source: "", year_from: "", year_to: "" }]);

  function submit() {
    const { entries, errors: found } = trainingInput(rows);
    setErrors(found);
    if (!entries) return;
    save.mutate(entries, {
      onSuccess: (next) => {
        setRows(rowsFrom(next));
        setDone(true);
      },
    });
  }

  return (
    <ProfileGroupForm
      id="profile-training"
      title="Training"
      description="Your own training and any certifications. Students see them as listed by you; Salsa Segura does not verify them."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      {rows.length === 0 && <p className="ws-note ws-field--wide">Nothing listed yet.</p>}
      <ol className="ws-entries ws-field--wide">
        {rows.map((row, index) => {
          const name = row.title.trim() || `${KIND_LABELS[row.kind]} ${index + 1}`;
          const rowErrors = errors[index] ?? {};
          return (
            <li key={index} className="ws-entry">
              <fieldset className="ws-entry__fields">
                <legend>{`${KIND_LABELS[row.kind]} ${index + 1}`}</legend>
                <WorkspaceField label={row.kind === "training" ? "What you studied" : "Certification"} error={rowErrors.title}>
                  {(control) => <input {...control} className="admin-input" maxLength={160} value={row.title} onChange={(e) => change(index, { title: e.target.value })} />}
                </WorkspaceField>
                <WorkspaceField label={row.kind === "training" ? "Where or with whom" : "Issuer"} hint="Optional.">
                  {(control) => <input {...control} className="admin-input" maxLength={160} value={row.source} onChange={(e) => change(index, { source: e.target.value })} />}
                </WorkspaceField>
                {row.kind === "training" && (
                  <WorkspaceField label="From year" hint="Optional." error={rowErrors.year_from}>
                    {(control) => <input {...control} className="admin-input" inputMode="numeric" maxLength={4} value={row.year_from} onChange={(e) => change(index, { year_from: e.target.value })} />}
                  </WorkspaceField>
                )}
                <WorkspaceField label={row.kind === "training" ? "To year" : "Year"} hint="Optional." error={rowErrors.year_to}>
                  {(control) => <input {...control} className="admin-input" inputMode="numeric" maxLength={4} value={row.year_to} onChange={(e) => change(index, { year_to: e.target.value })} />}
                </WorkspaceField>
              </fieldset>
              <div className="ws-row__actions">
                <button type="button" className="desk__action" disabled={index === 0} onClick={() => move(index, -1)}>
                  Move up<span className="sr-only">{` ${name}`}</span>
                </button>
                <button type="button" className="desk__action" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                  Move down<span className="sr-only">{` ${name}`}</span>
                </button>
                <button type="button" className="desk__action" onClick={() => update(rows.filter((_, i) => i !== index))}>
                  Remove<span className="sr-only">{` ${name}`}</span>
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="ws-row__actions ws-field--wide">
        <button type="button" className="desk__action" disabled={rows.length >= MAX_ENTRIES} onClick={() => add("training")}>Add training</button>
        <button type="button" className="desk__action" disabled={rows.length >= MAX_ENTRIES} onClick={() => add("certification")}>Add certification</button>
      </div>
    </ProfileGroupForm>
  );
}
