/** The meta line under a row title: parts separated by a middot. */
export default function RowMeta({ parts }: { parts: string[] }) {
  return (
    <p className="ws-row__meta">
      {parts.map((part, index) => (
        <span key={`${index}-${part}`}>
          {index > 0 && (
            <span className="ws-row__sep" aria-hidden>
              ·
            </span>
          )}
          {part}
        </span>
      ))}
    </p>
  );
}
