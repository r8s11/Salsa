import type { PublicTeaching } from "../../../../model/teaching";
import type { PublicInstructorProfile } from "../../../../model/professionalProfile";
import type { EntityDetail } from "../../../../model";

/** Everything the public instructor renderer shows, from the live reads or an unsaved draft. */
export type InstructorViewData = {
  profile: PublicInstructorProfile | null;
  teaching: PublicTeaching | null;
};

/**
 * Renders the public instructor profile from given data. `preview` makes every
 * control inert and suppresses the live-region share result, so the desk can
 * show an unsaved draft with the same components and no network write.
 */
export type InstructorRenderProps = {
  detail: EntityDetail;
  data: InstructorViewData;
  preview?: boolean;
};

/** One image, or nothing if it fails to load: a broken photo degrades to no frame. */
export function SafeImage({ src, alt, className, position }: { src: string | null | undefined; alt: string; className?: string; position?: string | null }) {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      style={position ? { objectPosition: position } : undefined}
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
    />
  );
}
