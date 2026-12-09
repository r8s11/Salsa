import type { ReactNode } from "react";

export interface PageSkeletonProps {
  /** Status announced to assistive tech while the page loads. */
  statusMessage?: string;
  /** Classes on the outer card. */
  className?: string;
  /** Classes on the visually-hidden status line. */
  visuallyHiddenClassName?: string;
  /** Classes on the avatar-shaped placeholder. */
  avatarClassName?: string;
  /** Classes on the line container. */
  linesClassName?: string;
  /** Classes on a content line. */
  lineClassName?: string;
  /** Classes on a shorter content line. */
  shortLineClassName?: string;
  /** Number of content lines (first is full width, the rest short). */
  lineCount?: number;
}

const DEFAULT_CLASS_NAME = "account-page__card account-page__skeleton";
const DEFAULT_VISUALLY_HIDDEN = "account-page__visually-hidden";
const DEFAULT_AVATAR = "account-page__skel account-page__skel--avatar";
const DEFAULT_LINES = "account-page__skel-lines";
const DEFAULT_LINE = "account-page__skel account-page__skel--line";
const DEFAULT_SHORT_LINE = "account-page__skel account-page__skel--line account-page__skel--short";

/**
 * Shared loading skeleton for account pages. Each page supplies its own class
 * names so the page's stylesheet keeps owning spacing, animation and colour;
 * only the markup structure is shared.
 */
export default function PageSkeleton({
  statusMessage = "Loading your account…",
  className = DEFAULT_CLASS_NAME,
  visuallyHiddenClassName = DEFAULT_VISUALLY_HIDDEN,
  avatarClassName = DEFAULT_AVATAR,
  linesClassName = DEFAULT_LINES,
  lineClassName = DEFAULT_LINE,
  shortLineClassName = DEFAULT_SHORT_LINE,
  lineCount = 3,
}: PageSkeletonProps): ReactNode {
  return (
    <div className={className} aria-busy="true">
      <p role="status" className={visuallyHiddenClassName}>
        {statusMessage}
      </p>
      <span className={avatarClassName} aria-hidden="true" />
      <div className={linesClassName} aria-hidden="true">
        {Array.from({ length: lineCount }).map((_unused, index) => (
          <span
            key={index}
            className={index === 0 ? lineClassName : shortLineClassName}
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}
