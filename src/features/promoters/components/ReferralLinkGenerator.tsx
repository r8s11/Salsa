import { useState, type FormEvent } from "react";

export interface ReferralLinkOption {
  name: string;
  label: string;
  choices: { value: string; label: string }[];
}

export interface ReferralLinkResult {
  url: string;
  label?: string;
}

export interface ReferralLinkGeneratorProps {
  /** What the link points at, described by the parent. */
  destination: string;
  options?: ReferralLinkOption[];
  onGenerate: (values: Record<string, string>) => Promise<ReferralLinkResult | void> | void;
  error?: string | null;
}

export function ReferralLinkGenerator({ destination, options = [], onGenerate, error = null }: ReferralLinkGeneratorProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<ReferralLinkResult | null>(null);
  const [copied, setCopied] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setResult(null);
    setCopied(false);
    try {
      const returned = await onGenerate(values);
      if (returned?.url) setResult(returned);
    } finally {
      setGenerating(false);
    }
  };
  return (
    <section aria-label={`Referral link for ${destination}`}>
      <h2>Create a referral link</h2>
      <p>For {destination}. The link is made and checked by the server.</p>
      <form onSubmit={submit}>
        {options.map((option) => {
          const id = `referral-${option.name}`;
          return (
            <div key={option.name}>
              <label htmlFor={id}>{option.label}</label>
              <select id={id} value={values[option.name] ?? ""} disabled={generating} onChange={(e) => setValues((v) => ({ ...v, [option.name]: e.target.value }))}>
                <option value="">Choose…</option>
                {option.choices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
        <button type="submit" disabled={generating}>
          {generating ? "Generating…" : "Generate link"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {result && (
        <section aria-label="Generated referral link">
          <p>Your referral link:</p>
          <p>
            <a href={result.url}>{result.label ?? result.url}</a>
          </p>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(result.url);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            Copy link
          </button>
          {copied && <p role="status">Copied</p>}
        </section>
      )}
    </section>
  );
}
export default ReferralLinkGenerator;
