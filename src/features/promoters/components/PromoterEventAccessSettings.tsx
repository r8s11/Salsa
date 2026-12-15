import { useState } from "react";

export interface AccessSetting {
  key: string;
  label: string;
  description?: string;
  value: boolean;
  /** Only settings the parent marks editable get a control. */
  editable?: boolean;
  /** Why a setting is read-only, shown beside it. */
  readOnlyReason?: string;
}

export interface PromoterEventAccessSettingsProps {
  eventName: string;
  promoterName?: string;
  settings: AccessSetting[];
  onSave?: (changes: Record<string, boolean>) => void;
  saving?: boolean;
  confirmationRequired?: boolean;
}

export function PromoterEventAccessSettings({
  eventName,
  promoterName,
  settings,
  onSave,
  saving = false,
  confirmationRequired = true,
}: PromoterEventAccessSettingsProps) {
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const changes = Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => settings.find((s) => s.key === key)?.value !== value),
  );
  const changedKeys = Object.keys(changes);
  const value = (s: AccessSetting) => (s.key in draft ? draft[s.key] : s.value);
  const requestSave = () => {
    if (confirmationRequired) setConfirming(true);
    else onSave?.(changes);
  };
  return (
    <section aria-label={`Access for ${promoterName ?? "promoter"} at ${eventName}`}>
      <h2>Event access</h2>
      <p>
        {promoterName ? `${promoterName} at ` : ""}
        {eventName}
      </p>
      <p>These controls reflect the access settings the event team gave. The server checks every request, so a toggle here is never the security boundary.</p>
      <ul>
        {settings.map((s) => {
          const id = `access-${s.key}`;
          const editable = s.editable === true;
          return (
            <li key={s.key}>
              <label htmlFor={id}>{s.label}</label>
              <input
                id={id}
                type="checkbox"
                checked={value(s)}
                disabled={!editable || saving}
                aria-describedby={s.readOnlyReason ? `${id}-reason` : s.description ? `${id}-desc` : undefined}
                onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.checked }))}
              />
              {editable ? (
                s.description && <p id={`${id}-desc`}>{s.description}</p>
              ) : (
                <p id={`${id}-reason`}>{s.readOnlyReason ?? "Only the event owner can change this setting."}</p>
              )}
            </li>
          );
        })}
      </ul>
      {confirming ? (
        <section aria-label="Confirm access changes">
          <h3>Review changes</h3>
          <ul>
            {changedKeys.map((key) => {
              const s = settings.find((x) => x.key === key)!;
              return (
                <li key={key}>
                  {s.label}: {s.value ? "Allowed" : "Not allowed"} → {changes[key] ? "Allowed" : "Not allowed"}
                </li>
              );
            })}
          </ul>
          <p>This changes what the promoter can do at this event. The server applies the change.</p>
          <button type="button" disabled={saving} onClick={() => { onSave?.(changes); setConfirming(false); }}>
            {saving ? "Saving…" : "Confirm changes"}
          </button>
          <button type="button" disabled={saving} onClick={() => setConfirming(false)}>
            Keep editing
          </button>
        </section>
      ) : (
        onSave && (
          <button type="button" disabled={changedKeys.length === 0 || saving} onClick={requestSave}>
            {saving ? "Saving…" : "Save access settings"}
          </button>
        )
      )}
    </section>
  );
}
export default PromoterEventAccessSettings;
