import type { ReactNode } from "react";

type TeachingPartProps = {
  /** The heading's id; the section is named by it. */
  id: string;
  title: ReactNode;
  /** One line read under the heading, e.g. what the part is for. */
  note?: ReactNode;
  children: ReactNode;
};

/** One titled part of a workspace editor page, separated from the previous by a rule. */
export default function TeachingPart({ id, title, note, children }: TeachingPartProps) {
  return (
    <section className="ws-teaching__part" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {note && <p className="ws-note">{note}</p>}
      {children}
    </section>
  );
}
