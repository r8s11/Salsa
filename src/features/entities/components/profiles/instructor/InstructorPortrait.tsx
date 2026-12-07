import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { initials } from "@/shared/utils/initials";
import "./InstructorPortrait.css";

type Props = { name: string; imageUrl: string | null; alt?: string; className?: string };

export function InstructorPortrait({ name, imageUrl, alt = "", className = "" }: Props) {
  return (
    <ProfileAvatar
      className={`instructor-portrait ${className}`.trim()}
      photoUrl={imageUrl}
      initials={initials(name)}
      emptyClassName="instructor-portrait__initial"
      alt={alt}
    />
  );
}
