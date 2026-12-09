import type { PublicTeaching } from "@/features/entities/model/teaching";
import type { PublicInstructorProfile } from "@/features/entities/model/professionalProfile";
import type { PublicEducationalEvents } from "@/features/entities/model/educational";
import type { InstructorTrustLabels } from "@/features/entities/model/trustLabels";
import type { InstructorSchoolOffer } from "@/features/entities/model/schoolOffers";
import type { EntityDetail, PublicEntityRef } from "@/features/entities/model";

/** Everything the public instructor renderer shows, from the live reads or an unsaved draft. */
export type InstructorViewData = {
  profile: PublicInstructorProfile | null;
  teaching: PublicTeaching | null;
  /** Approved teaching occurrences; a draft preview shows the saved ones, read-only. */
  educational?: PublicEducationalEvents | null;
  /** Profile control, confirmed appointment and stated training, if any. */
  trust?: InstructorTrustLabels | null;
  /** Schools where the appointment is currently confirmed. */
  schools?: PublicEntityRef[];
  /** School-owned classes and lessons that name this instructor. */
  schoolOffers?: InstructorSchoolOffer[];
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

/**
 * One image, or nothing if it fails to load: a broken photo degrades to no
 * frame. `onFail` lets a container drop the whole frame, not just the image.
 */
export function SafeImage({
  src,
  alt,
  className,
  position,
  decoding,
  onFail,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  position?: string | null;
  decoding?: "async" | "sync";
  onFail?: () => void;
}) {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding={decoding}
      style={position ? { objectPosition: position } : undefined}
      onError={(event) => {
        event.currentTarget.hidden = true;
        onFail?.();
      }}
    />
  );
}
