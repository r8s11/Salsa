import { useState } from "react";

type Props = {
  photoUrl?: string | null;
  /** The owner's crop, as a CSS object-position; centred when absent. */
  position?: string | null;
  /** Frame element: a span where the frame sits inside a link. */
  as?: "div" | "span";
  /** Frame classes; the surrounding page owns size, shape and border. */
  className: string;
  imgClassName?: string;
  /** Classes for the initials wash that replaces a missing or broken photo. */
  emptyClassName?: string;
  /** Up to two initials, from `initialsOf(name)`. */
  initials: string;
  /** Empty for a portrait that decorates a name beside it; its own words otherwise. */
  alt?: string;
  fetchPriority?: "high";
  /** Above the fold: skip the lazy hint. */
  priority?: boolean;
};

/**
 * One portrait for every profile surface: the photo, or its initials when there
 * is none or it fails to load, so a broken image never leaves an empty frame.
 */
export default function ProfileAvatar({
  photoUrl,
  position,
  as: Frame = "div",
  className,
  imgClassName,
  emptyClassName,
  initials,
  alt = "",
  fetchPriority,
  priority = false,
}: Props) {
  const [failed, setFailed] = useState(false);
  const showPhoto = Boolean(photoUrl) && !failed;
  return (
    <Frame className={className}>
      {showPhoto ? (
        <img
          className={imgClassName}
          src={photoUrl ?? undefined}
          alt={alt}
          style={position ? { objectPosition: position } : undefined}
          fetchPriority={fetchPriority}
          loading={priority ? undefined : "lazy"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={emptyClassName || undefined} aria-hidden="true">
          {initials}
        </span>
      )}
    </Frame>
  );
}
