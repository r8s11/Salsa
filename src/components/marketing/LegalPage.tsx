import type { ReactNode } from "react";
import "./LegalPage.css";

interface LegalPageProps {
  title: string;
  /** Shown under the title, e.g. "Last updated: November 20, 2026". */
  updated?: string;
  children: ReactNode;
}

/** Reading shell for the policy and community pages: navy ground, gold rule, 70ch measure. */
export default function LegalPage({ title, updated, children }: LegalPageProps) {
  return (
    <main className="legal-page">
      <article className="legal-page__inner">
        <h1>{title}</h1>
        {updated && <p className="legal-page__updated">{updated}</p>}
        {children}
      </article>
    </main>
  );
}
