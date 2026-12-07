import type { ReactNode } from "react";
import "./DjDetails.css";

/** Label / value pairs ("Based in  New York City, NY"). */
export default function DjDetails({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="dj-details">
      {items.map((d) => (
        <div key={d.label}>
          <dt>{d.label}</dt>
          <dd>{d.value}</dd>
        </div>
      ))}
    </dl>
  );
}
