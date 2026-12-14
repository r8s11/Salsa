import type { ReactNode } from "react";
import "./ProfileSection.css";

type Props = {
  id: string;
  title: ReactNode;
  /** lg: page section (32px, headline-lg). md: section inside a side column (24px, headline-md). */
  size?: "lg" | "md";
  /** Right side of the heading row: a muted note or a "See all" link. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
};

export default function ProfileSection({ id, title, size = "lg", aside, className = "", children }: Props) {
  return (
    <section className={`pf-section ${className}`.trim()} aria-labelledby={id}>
      <div className="pf-section__head">
        <h2 id={id} className={`pf-section__title pf-section__title--${size}`}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
