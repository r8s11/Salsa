import { useEffect, useId, useRef, useState } from "react";
import type { ClipboardEvent, DragEvent } from "react";
import { AlertTriangle, ImageOff, ImageUp } from "lucide-react";
import { EVENT_FLYER_ACCEPT, EVENT_FLYER_LIMITS, validateEventFlyer } from "../../../events/api/eventFlyers";
import { formatBytes } from "../../../../shared/utils/formatBytes";

type Dimensions = { width: number; height: number };

/** A staged local file plus everything we could learn about it before upload. */
type Staged = { file: File; url: string } & Partial<Dimensions>;

/**
 * Decode the file as a real image and report its pixel size.
 * Returns null when the runtime cannot decode (tests, very old browsers), so the
 * MIME and size checks stay the only gate there.
 */
async function decodeImage(file: File): Promise<Dimensions | null> {
  if (typeof createImageBitmap !== "function") return null;
  const bitmap = await createImageBitmap(file);
  try {
    return { width: bitmap.width, height: bitmap.height };
  } finally {
    bitmap.close();
  }
}

function shapeNote({ width, height }: Dimensions): string | null {
  if (!width || !height) return null;
  const ratio = width / height;
  if (ratio >= 2) return `Wide image (${ratio.toFixed(1)}:1) — profile frames are square or portrait, so the sides will be cropped.`;
  if (ratio <= 0.5) return `Tall image (1:${(1 / ratio).toFixed(1)}) — profile frames will crop the top and bottom.`;
  return null;
}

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
  const choose = useRef<HTMLButtonElement>(null);
  const dragDepth = useRef(0);
  const latestRequest = useRef(0);
  const stagedRef = useRef<Staged | null>(null);
  const [staged, setStaged] = useState<Staged | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Saved-image facts keyed by URL, so a different image never shows stale numbers.
  const [measured, setMeasured] = useState<{ url: string; width: number; height: number } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const labelLower = label.toLowerCase();
  const saved = measured?.url === imageUrl ? measured : null;
  const savedBroken = Boolean(imageUrl) && failedUrl === imageUrl;
  const dims = staged?.width ? (staged as Dimensions) : saved;
  const shape = file ? (dims ? shapeNote(dims) : null) : null;

  // The preview URL is created per selection and revoked when replaced; this
  // cleans up the last one on unmount (the ref is written in the handlers).
  useEffect(() => () => {
    if (stagedRef.current) URL.revokeObjectURL(stagedRef.current.url);
  }, []);

  const stage = (next: Staged | null) => {
    if (stagedRef.current) URL.revokeObjectURL(stagedRef.current.url);
    stagedRef.current = next;
    setStaged(next);
  };

  const handleFiles = async (picked: File | null | undefined) => {
    if (!picked || disabled) return;
    const request = ++latestRequest.current;
    setNotice(null);
    const invalid = validateEventFlyer(picked);
    if (invalid) {
      setError(invalid);
      return;
    }
    let dims: Dimensions | null;
    try {
      dims = await decodeImage(picked);
    } catch {
      if (request === latestRequest.current) {
        setError(`${picked.name} could not be read as an image. Choose a JPEG, PNG, or WebP file that opens in an image viewer.`);
      }
      return;
    }
    if (request !== latestRequest.current) return;
    setError(null);
    stage({ file: picked, url: URL.createObjectURL(picked), ...dims });
    onFile(picked);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    void handleFiles(event.dataTransfer.files[0]);
  };

  const handlePaste = (event: ClipboardEvent<HTMLDivElement>) => {
    const pasted = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/"));
    if (!pasted) return;
    event.preventDefault();
    void handleFiles(pasted);
  };

  const previewUrl = file ? staged?.url : imageUrl;
  const hasImage = Boolean(file || imageUrl);

  return (
    <div className="admin-field admin-entity-image-field">
      <label htmlFor={inputId}>{label}</label>
      <div
        className="admin-entity-image-field__surface"
        data-drag-over={dragOver ? "true" : undefined}
        data-disabled={disabled ? "true" : undefined}
        onDragEnter={(event) => {
          event.preventDefault();
          if (disabled) return;
          dragDepth.current += 1;
          setDragOver(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragOver(false);
        }}
        onDrop={handleDrop}
        onPaste={handlePaste}
      >
        <p className="admin-entity-image-field__prompt">
          <ImageUp size={18} aria-hidden />
          Drop or paste an image, or
        </p>
        <button ref={choose} type="button" className="admin-btn admin-btn--secondary admin-btn--sm" disabled={disabled}
          onClick={() => input.current?.click()}>
          {hasImage ? `Replace ${labelLower}` : `Choose ${labelLower}`}
        </button>
        <input id={inputId} ref={input} className="admin-visually-hidden" type="file" accept={EVENT_FLYER_ACCEPT}
          disabled={disabled} aria-describedby={`${uid}-help${error ? ` ${uid}-error` : ""}`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            const picked = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            void handleFiles(picked);
          }} />
      </div>
      {hasImage && (
        <div className="admin-entity-image-field__current">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={file ? "" : `Current ${labelLower}`}
              className="admin-entity-image-field__thumb"
              onLoad={(event) => {
                const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
                if (!file && imageUrl && width && height) setMeasured({ url: imageUrl, width, height });
              }}
              onError={() => { if (!file && imageUrl) setFailedUrl(imageUrl); }}
            />
          ) : savedBroken ? (
            <span className="admin-entity-image-field__thumb admin-entity-image-field__thumb--empty" aria-hidden>
              <ImageOff size={20} />
            </span>
          ) : null}
          <div className="admin-entity-image-field__meta">
            <p>
              {file ? file.name : savedBroken ? `Current ${labelLower} could not load` : `Current ${labelLower}`}
              {file && ` · ${formatBytes(file.size)}`}
              {dims && ` · ${dims.width} × ${dims.height}`}
            </p>
            {shape && (
              <p className="admin-entity-image-field__warning">
                <AlertTriangle size={14} aria-hidden />
                {shape}
              </p>
            )}
            <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" disabled={disabled} onClick={() => {
              setNotice(file ? "Selection cleared." : "Image removed.");
              stage(null);
              setError(null);
              if (file) { onFile(null); onClear(); }
              else onRemoveImage();
              choose.current?.focus();
            }}>{file ? "Clear selection" : `Remove ${labelLower}`}</button>
          </div>
        </div>
      )}
      {error && <p id={`${uid}-error`} className="admin-field__error" role="alert">{error}</p>}
      <p id={`${uid}-help`} className="admin-form__helper">
        {EVENT_FLYER_LIMITS}. Choose an image you have permission to publish.
      </p>
      {notice && <p role="status" className="admin-form__helper">{notice}</p>}
    </div>
  );
}
