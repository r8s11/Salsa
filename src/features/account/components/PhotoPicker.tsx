import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { computeCoverCrop, normalizeToWebp, validateProfileImage } from "../api/profileMedia";
import { ImagePositionPicker } from "../../workspaces/components/ImagePositionPicker";
import { uploadOwnerMedia } from "./uploadOwnerMedia";
import "./PhotoPicker.css";

/** The aspect the public page shows: a 1:1 circle (avatar), 4:5 (portrait), 8:3 (cover) or a wide band (banner). */
export type PhotoPickerShape = "square" | "portrait" | "cover" | "banner" | "tile";

export interface PhotoPickerProps {
  /** Current photo URL (stored or just selected). */
  value: string;
  /**
   * The uploaded public URL, or "" when the photo is removed. Required
   * unless `save` is given: a surface that saves the prepared file itself
   * has no URL to hand back.
   */
  onChange?: (url: string) => void;
  /** The signed-in person's id: the object is stored under their own folder. */
  ownerId: string;
  /** Object name inside the owner folder: one stable slot per surface, e.g. "logo". */
  slot: string;
  /**
   * Stores the prepared WebP and resolves its public URL. Defaults to the
   * signed-in person's own media folder; a listing surface passes its own
   * uploader so the object lands under the listing it belongs to.
   */
  upload?: (blob: Blob) => Promise<string>;
  /**
   * Replaces the default store-and-return: the surface receives the prepared
   * WebP and saves it its own way (e.g. through a hook that also patches the
   * profile row), then resolves when it is done.
   */
  save?: (blob: Blob) => Promise<void>;
  label: string;
  hint?: string;
  /** The crop the public page uses, so the framing step matches it. */
  shape?: PhotoPickerShape;
  /**
   * CSS object-position ("x% y%") when the surface stores framing next to the
   * URL. With it, the full image is stored and the position decides the view;
   * without it, the chosen framing is baked into the stored square/cover.
   */
  position?: string;
  onPositionChange?: (value: string) => void;
  error?: string;
  disabled?: boolean;
  /** Stable id for the file input, when another control focuses it by id. */
  inputId?: string;
}

const TARGET: Record<PhotoPickerShape, { width: number; height: number }> = {
  square: { width: 512, height: 512 },
  portrait: { width: 800, height: 1000 },
  cover: { width: 1600, height: 600 },
  // A title band above a hero: wide, short, and shown at a capped height.
  banner: { width: 1600, height: 500 },
  // A gallery tile: square like the public tile it becomes.
  tile: { width: 1200, height: 1200 },
};

const SHAPE_WORD: Record<PhotoPickerShape, string> = {
  square: "square",
  portrait: "portrait",
  cover: "wide cover",
  banner: "banner",
  tile: "square tile",
};

/** "x% y%" as numbers; an empty or unknown value is the centre. */
function parsePosition(value: string): [number, number] {
  const match = /^(100|[1-9]?[0-9])% (100|[1-9]?[0-9])%$/.exec(value);
  return match ? [Number(match[1]), Number(match[2])] : [50, 50];
}

/**
 * Source-space crop for the frame's aspect, shifted by an object-position.
 * The same geometry the public page shows, computed once before encoding so
 * what is stored is what the owner framed.
 */
async function cropFor(
  file: File,
  target: { width: number; height: number },
  position: string
) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const base = computeCoverCrop(bitmap.width, bitmap.height, target.width, target.height);
  const [x, y] = parsePosition(position);
  const crop = {
    ...base,
    sx: (bitmap.width - base.sw) * (x / 100),
    sy: (bitmap.height - base.sh) * (y / 100),
  };
  bitmap.close?.();
  return crop;
}

/**
 * One photo control for every surface that used to ask for an image URL:
 * choose or drop a file, see it in the frame the public page crops to, drag
 * to frame it, replace or remove it. The file is validated, decoded, cropped
 * and re-encoded to WebP before it is stored, so a malformed image never
 * reaches storage.
 */
export function PhotoPicker({
  value,
  onChange,
  ownerId,
  slot,
  upload,
  save,
  label,
  hint,
  shape = "square",
  position = "",
  onPositionChange,
  error,
  disabled = false,
  inputId: stableInputId,
}: PhotoPickerProps) {
  const generatedId = useId();
  const inputId = stableInputId ?? generatedId;
  const hintId = useId();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [pending, setPending] = useState<{ file: File; preview: string } | null>(null);
  const [pendingPosition, setPendingPosition] = useState("");
  const target = TARGET[shape];
  const storesFraming = Boolean(onPositionChange);
  // "Profile photo" → "photo", "Cover photo" → "cover photo": the control
  // names what it changes without repeating the field label beside it.
  const subject = label.toLowerCase().endsWith("photo") ? label.toLowerCase().replace(/^profile /, "") : label.toLowerCase();
  const shownError = error ?? localError;
  const shownPosition = pending ? pendingPosition : position;

  const choose = (file: File | undefined) => {
    if (!file || busy) return;
    setLocalError(null);
    const invalid = validateProfileImage(file);
    if (invalid) {
      setLocalError(invalid);
      return;
    }
    if (pending) URL.revokeObjectURL(pending.preview);
    setPending({ file, preview: URL.createObjectURL(file) });
    setPendingPosition("");
  };

  const keep = async () => {
    if (!pending || busy) return;
    setBusy(true);
    setLocalError(null);
    try {
      // A surface that stores framing keeps the full frame and the position;
      // one that does not gets the position baked into the encoded image.
      const crop = storesFraming
        ? computeCoverCrop(1, 1, target.width, target.height)
        : await cropFor(pending.file, target, pendingPosition);
      const blob = await normalizeToWebp(
        pending.file,
        target.width,
        target.height,
        storesFraming ? undefined : crop
      );
      if (save) {
        await save(blob);
      } else {
        const url = upload ? await upload(blob) : await uploadOwnerMedia({ blob, ownerId, slot });
        onChange?.(url);
      }
      if (storesFraming) onPositionChange?.(pendingPosition);
      URL.revokeObjectURL(pending.preview);
      setPending(null);
    } catch (cause) {
      setLocalError(cause instanceof Error ? cause.message : "We couldn't save this photo.");
    } finally {
      setBusy(false);
    }
  };

  const discard = () => {
    if (pending) URL.revokeObjectURL(pending.preview);
    setPending(null);
    setPendingPosition("");
  };

  const source = pending?.preview ?? value;
  const describedBy = [hint ? hintId : null, shownError ? errorId : null].filter(Boolean).join(" ");

  return (
    <div className="photo-picker" data-busy={busy || undefined}>
      <div className="photo-picker__head">
        <span className="photo-picker__label" id={`${inputId}-label`}>
          {label}
        </span>
        {hint && (
          <p className="photo-picker__hint" id={hintId}>
            {hint}
          </p>
        )}
      </div>

      <div className="photo-picker__body">
        <div
          className="photo-picker__frame"
          data-shape={shape}
          data-dragging={dragging || undefined}
          onDragOver={(event) => {
            if (disabled) return;
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            if (disabled) return;
            choose(event.dataTransfer.files?.[0]);
          }}
        >
          {source ? (
            <ImagePositionPicker
              src={source}
              value={shownPosition}
              shape={shape === "cover" ? "cover" : "portrait"}
              label={label}
              alt={`${label} preview`}
              onChange={(next) => {
                if (pending) setPendingPosition(next);
                else onPositionChange?.(next);
              }}
            />
          ) : (
            <button
              type="button"
              className="photo-picker__empty"
              onClick={() => input.current?.click()}
              disabled={disabled}
              aria-label={value ? `Change ${label.toLowerCase()}` : `Add a ${label.toLowerCase()}`}
            >
              <ImagePlus size={22} aria-hidden="true" />
              <span>Add a photo</span>
              <small>Choose a file or drop it here</small>
            </button>
          )}
        </div>

        <div className="photo-picker__actions">
          <input
            ref={input}
            id={inputId}
            className="photo-picker__input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={disabled || busy}
            aria-labelledby={`${inputId}-label`}
            aria-describedby={describedBy || undefined}
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {pending ? (
            <>
              <button
                type="button"
                className="admin-btn admin-btn--primary"
                onClick={() => void keep()}
                disabled={busy}
              >
                <Upload size={15} aria-hidden="true" />
                {busy ? "Saving…" : "Use this photo"}
              </button>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={discard}
                disabled={busy}
              >
                Discard
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="admin-btn admin-btn--secondary"
                onClick={() => input.current?.click()}
                disabled={disabled}
              >
                {value ? `Replace ${subject}` : `Choose ${subject}`}
              </button>
              {value && (
                <button
                  type="button"
                  className="admin-btn admin-btn--secondary photo-picker__remove"
                  onClick={() => onChange?.("")}
                  disabled={disabled}
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Remove
                </button>
              )}
            </>
          )}
          <span className="photo-picker__meta">
            JPEG, PNG or WebP · saved as a {SHAPE_WORD[shape]} WebP
          </span>
        </div>
      </div>

      {pending && (
        <p className="photo-picker__crop-note" role="status">
          Drag the photo inside the frame to choose what stays in view, then use this photo.
        </p>
      )}
      {shownError && (
        <p className="photo-picker__error" id={errorId} role="alert">
          {shownError}
        </p>
      )}
    </div>
  );
}
