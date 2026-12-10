import { useEffect } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { AdminEventForm } from "../../model/adminEventForm";
import type { ComposerSaved } from "../../model/eventComposerDraft";

/** Keeps the device recovery snapshot and the unload guard in sync with the draft. */
export function useComposerRecovery({
  recoveryKey,
  form,
  saved,
  edited,
  applied,
  discardRecovery,
  persistedEvent,
  storageError,
  flyerUploading,
  busy,
  setStorageError,
}: {
  recoveryKey: string | null;
  form: AdminEventForm;
  saved: ComposerSaved | null;
  edited: MutableRefObject<Set<keyof AdminEventForm>>;
  applied: MutableRefObject<Partial<Record<keyof AdminEventForm, unknown>>>;
  discardRecovery: MutableRefObject<boolean>;
  persistedEvent: MutableRefObject<ComposerSaved | null>;
  storageError: string | null;
  flyerUploading: boolean;
  busy: boolean;
  setStorageError: Dispatch<SetStateAction<string | null>>;
}) {
  useEffect(() => {
    if (!recoveryKey) return;
    const snapshot = { version: 1, form, edited: [...edited.current], applied: applied.current };
    const writeRecovery = () => {
      if (discardRecovery.current) return null;
      try {
        localStorage.setItem(
          recoveryKey,
          JSON.stringify({ ...snapshot, saved: persistedEvent.current })
        );
        return null;
      } catch {
        return "Device saving is unavailable. Save to your account before leaving.";
      }
    };
    // Coalesce typing; flush the latest snapshot on navigation or page closure.
    const timer = window.setTimeout(() => setStorageError(writeRecovery()), 150);
    window.addEventListener("pagehide", writeRecovery);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", writeRecovery);
      writeRecovery();
    };
  }, [form, saved, recoveryKey, discardRecovery, edited, applied, persistedEvent, setStorageError]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (storageError || flyerUploading || busy) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [storageError, flyerUploading, busy]);
}
