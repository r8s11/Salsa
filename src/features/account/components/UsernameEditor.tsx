import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AccountRpcError, checkUsernameAvailable, type UsernameChange } from "../api/accountRepo";
import {
  sanitizeUsername,
  USERNAME_FORMAT_MESSAGE,
  USERNAME_MAX_LENGTH,
  usernameFormatError,
} from "../model/username";
import "./UsernameEditor.css";

const CHECK_DELAY_MS = 400;

type Availability = "idle" | "unchanged" | "checking" | "available" | "unavailable" | "invalid";
type SaveState = "idle" | "saving" | "saved" | "failed";

export interface UsernameEditorProps {
  currentUsername: string | null;
  publicProfile: boolean;
  /** Mirrors public.public_member_profile for this account. */
  profileAddressResolves: boolean;
  /**
   * The authorized username mutation, which must also resolve the previous
   * address. Until the page supplies it, editing stays locked: this component
   * never writes the profile row itself.
   */
  onSave?: (username: string, expectedVersion: number | undefined) => Promise<UsernameChange>;
  usernameVersion?: number;
  checkAvailability?: (username: string) => Promise<boolean>;
  checkDelayMs?: number;
}

function feedbackText(availability: Availability, value: string): string | null {
  switch (availability) {
    case "checking":
      return "Checking…";
    case "available":
      return `${value} is available.`;
    case "unavailable":
      return "That username is already taken.";
    case "invalid":
      return USERNAME_FORMAT_MESSAGE;
    case "unchanged":
      return "That is your current username.";
    default:
      return null;
  }
}

export default function UsernameEditor({
  currentUsername,
  publicProfile,
  profileAddressResolves,
  onSave,
  usernameVersion,
  checkAvailability = checkUsernameAvailable,
  checkDelayMs = CHECK_DELAY_MS,
}: UsernameEditorProps) {
  const inputId = useId();
  const addressId = useId();
  const feedbackId = useId();
  const lockedNoteId = useId();
  const saveErrorId = useId();
  const helperId = useId();

  const locked = !onSave;

  const [username, setUsername] = useState(currentUsername ?? "");
  const [savedUsername, setSavedUsername] = useState<string | null>(currentUsername);
  const [availability, setAvailability] = useState<Availability>(
    currentUsername === null || currentUsername === "" ? "idle" : "unchanged"
  );
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveError, setSaveError] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [draftVersion, setDraftVersion] = useState(usernameVersion);
  const [touched, setTouched] = useState(false);
  const savingRef = useRef(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestRef = useRef(0);
  const lastUsernameProp = useRef(currentUsername);

  // Re-hydrate only when the stored username really changed, so a save notice
  // survives an unrelated profile refetch.
  useEffect(() => {
    if (lastUsernameProp.current === currentUsername) return;
    lastUsernameProp.current = currentUsername;
    if (currentUsername === savedUsername) return;
    // Synchronize an external profile change with the editor draft.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUsername(currentUsername ?? "");
    setSavedUsername(currentUsername);
    setAvailability(currentUsername === null || currentUsername === "" ? "idle" : "unchanged");
    setSaveState("idle");
    setDraftVersion(usernameVersion);
  }, [currentUsername, savedUsername, usernameVersion]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  const startCheck = (value: string) => {
    const request = ++requestRef.current;
    setAvailability("checking");
    timerRef.current = setTimeout(async () => {
      try {
        const available = await checkAvailability(value);
        if (request !== requestRef.current) return;
        setAvailability(available ? "available" : "unavailable");
      } catch {
        if (request !== requestRef.current) return;
        setAvailability("idle");
      }
    }, checkDelayMs);
  };

  const handleChange = (raw: string) => {
    setTouched(true);
    const cleaned = sanitizeUsername(raw);
    setUsername(cleaned);
    setSaveState("idle");
    setCanRetry(false);
    setDraftVersion(usernameVersion);
    if (timerRef.current) clearTimeout(timerRef.current);
    requestRef.current += 1;

    const trimmed = cleaned.trim();
    if (trimmed.length === 0) {
      setAvailability("idle");
      return;
    }
    if (trimmed.toLowerCase() === savedUsername?.toLowerCase()) {
      setAvailability("unchanged");
      return;
    }
    if (usernameFormatError(trimmed)) {
      setAvailability("invalid");
      return;
    }
    startCheck(trimmed);
  };

  const handleSave = async () => {
    if (!onSave || savingRef.current) return;
    const next = username.trim().toLowerCase();
    if (next.length === 0) return;
    if (usernameFormatError(next)) {
      setAvailability("invalid");
      return;
    }
    savingRef.current = true;
    setSaveState("saving");
    try {
      const confirmed = await onSave(next, currentUsername === null || currentUsername === "" ? undefined : draftVersion);
      if (timerRef.current) clearTimeout(timerRef.current);
      requestRef.current += 1;
      setUsername(confirmed.username);
      setSavedUsername(confirmed.username);
      setDraftVersion(confirmed.username_version);
      setAvailability("unchanged");
      setCanRetry(false);
      setSaveState("saved");
    } catch (error) {
      const code = error instanceof AccountRpcError ? error.code : "";
      setCanRetry(!code);
      if (code === "23505") {
        setAvailability("unavailable");
        setSaveError("That username was just taken. Choose another.");
      } else if (code === "PT409") {
        setAvailability("idle");
        setSaveError("Your username changed while you were editing. Reload and review it before trying again.");
      } else if (code === "42501") {
        setAvailability("idle");
        setSaveError("Your account can no longer change usernames. Sign in again or contact support.");
      } else if (code === "22023") {
        setAvailability("invalid");
        setSaveError("That username is invalid or reserved. Choose another.");
      } else {
        setSaveError("We couldn't save your username. Check your connection and try again.");
      }
      setSaveState("failed");
    } finally {
      savingRef.current = false;
    }
  };

  const statusText = locked ? null : feedbackText(availability, username.trim());
  const invalid = touched && (availability === "invalid" || availability === "unavailable");
  const canSave =
    !locked &&
    saveState !== "saving" &&
    touched &&
    username.trim().length > 0 &&
    (availability === "available" || canRetry);

  const describedBy = (
    locked ? [addressId, lockedNoteId] : [addressId, helperId, statusText ? feedbackId : null, saveState === "failed" ? saveErrorId : null]
  )
    .filter(Boolean)
    .join(" ");

  let addressText: ReactNode;
  if (!savedUsername) {
    addressText = "Choose a username to create your public profile address.";
  } else if (!publicProfile) {
    addressText = "Your profile is private, so your profile address is not shown to others.";
  } else if (!profileAddressResolves) {
    addressText = "Your profile page is not available for this account right now.";
  } else {
    addressText = (
      <>
        Your public profile:{" "}
        <Link to={`/u/${savedUsername}`}>salsasegura.com/u/{savedUsername}</Link>.
      </>
    );
  }

  return (
    <div className="username-editor">
      <label htmlFor={inputId} className="username-editor__label">
        Username
      </label>
      <div className="username-editor__row">
        <input
          id={inputId}
          className="username-editor__input"
          type="text"
          value={locked ? (savedUsername ?? "") : username}
          onChange={(event) => handleChange(event.target.value)}
          placeholder={currentUsername === null || currentUsername === "" ? "Choose a username" : "Not set"}
          maxLength={USERNAME_MAX_LENGTH}
          autoComplete="username"
          readOnly={locked}
          disabled={locked || saveState === "saving"}
          aria-readonly={locked ? true : undefined}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="username-editor__save"
          disabled={!canSave}
          aria-describedby={locked ? lockedNoteId : undefined}
          onClick={() => void handleSave()}
        >
          {saveState === "saving"
            ? "Saving…"
            : saveState === "failed" && canRetry
              ? "Try again"
              : currentUsername === null || currentUsername === ""
                ? "Create username"
                : "Save username"}
        </button>
      </div>

      <p id={helperId} className="username-editor__hint">
        3–24 letters, numbers, or underscores.
      </p>

      <p id={addressId} className="username-editor__address">
        {addressText}
      </p>

      {statusText && (
        <p id={feedbackId} className="username-editor__status" role="status" aria-live="polite">
          {statusText}
        </p>
      )}

      {locked && (
        <p id={lockedNoteId} className="username-editor__note">
          This account cannot change its username right now.
        </p>
      )}

      {saveState === "saved" && (
        <p className="username-editor__status username-editor__status--saved" role="status">
          Username saved. Your profile address is updated.
        </p>
      )}

      {saveState === "failed" && (
        <p id={saveErrorId} className="username-editor__status username-editor__status--error" role="alert">
          {saveError}
        </p>
      )}
    </div>
  );
}
