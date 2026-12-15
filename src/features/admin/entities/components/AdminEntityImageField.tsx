import { useId, useRef, useState } from "react";
import { EVENT_FLYER_ACCEPT, EVENT_FLYER_LIMITS, validateEventFlyer } from "../../../events/api/eventFlyers";

export default function AdminEntityImageField({ id, label, imageUrl, file, disabled, onFile, onClear, onRemoveImage }: {
  id?: string;
  label: string;
  imageUrl: string;
  file: File | null;
  disabled: boolean;
  onFile: (file: File | null) => void;
  onClear: () => void;
  onRemoveImage: () => void;
}) {
  const uid = useId();
  const inputId = id ?? uid;
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="admin-field">
      <label htmlFor={inputId}>{label}</label>
      <input id={inputId} ref={input} className="admin-input" type="file" accept={EVENT_FLYER_ACCEPT}
        disabled={disabled} aria-describedby={`${uid}-help${error ? ` ${uid}-error` : ""}`}
        aria-invalid={error ? true : undefined}
        onChange={(event) => {
          const picked = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (!picked) return;
          const invalid = validateEventFlyer(picked);
          setError(invalid);
          setNotice(null);
          if (!invalid) onFile(picked);
        }} />
      <p id={`${uid}-help`} className="admin-form__helper">
        {EVENT_FLYER_LIMITS}. Choose an image you have permission to publish.
      </p>
      {(file || imageUrl) && (
        <div>
          {file ? <p role="status">Selected: {file.name}</p> : <img src={imageUrl} alt={`Current ${label.toLowerCase()}`} width={96} className="max-w-full" />}
          <button type="button" className="admin-btn admin-btn--secondary" disabled={disabled} onClick={() => {
            setNotice(file ? "Selection cleared." : "Image removed.");
            if (file) { onFile(null); onClear(); }
            else onRemoveImage();
            setError(null);
            input.current?.focus();
          }}>{file ? "Clear selection" : `Remove ${label.toLowerCase()}`}</button>
        </div>
      )}
      {error && <p id={`${uid}-error`} className="admin-field__error" role="alert">{error}</p>}
      {notice && <p role="status" className="admin-form__helper">{notice}</p>}
    </div>
  );
}
