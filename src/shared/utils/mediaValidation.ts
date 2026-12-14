/**
 * Shared media file validation used by all upload paths.
 *
 * Consolidates the duplicated MIME-type and size checks previously
 * implemented independently in `validateProfileImage` and
 * `validateEventFlyer`. Both callers pass the same allowed types
 * (JPEG/PNG/WebP) and the same 5 MiB limit, so a single validator
 * keeps behavior consistent across upload surfaces without changing
 * any existing caller's contract.
 *
 * No storage, schema, UI, route or provider is introduced here — only
 * a pure validation function and its error messages.
 */

export interface MediaValidationResult {
  valid: boolean;
  error: string | null;
}

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const DEFAULT_ALLOWED_MIME_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const DEFAULT_TYPE_ERROR = "Choose a JPEG, PNG, or WebP image.";
const DEFAULT_SIZE_ERROR = "Image must be 5 MB or smaller.";

/**
 * Validate a file against MIME type and size limits.
 *
 * @param file - the File to validate
 * @param options - allowedMimeTypes, maxBytes, typeError, sizeError
 * @returns { valid, error } — when valid, error is null
 */
export function validateImageFile(
  file: File,
  options: {
    allowedMimeTypes?: ReadonlySet<string>;
    maxBytes?: number;
    typeError?: string;
    sizeError?: string;
  } = {}
): MediaValidationResult {
  const {
    allowedMimeTypes = DEFAULT_ALLOWED_MIME_TYPES,
    maxBytes = DEFAULT_MAX_BYTES,
    typeError = DEFAULT_TYPE_ERROR,
    sizeError = DEFAULT_SIZE_ERROR,
  } = options;

  if (!allowedMimeTypes.has(file.type)) {
    return { valid: false, error: typeError };
  }

  if (file.size > maxBytes) {
    return { valid: false, error: sizeError };
  }

  return { valid: true, error: null };
}

/**
 * Backward-compatible wrapper: returns an error string or null.
 * Matches the signature used by `validateProfileImage` and
 * `validateEventFlyer` callers.
 */
export function validateImageFileError(file: File): string | null {
  return validateImageFile(file).error;
}
