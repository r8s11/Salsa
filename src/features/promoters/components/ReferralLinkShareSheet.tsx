import { useState } from "react";

export interface ShareTarget {
  id: string;
  label: string;
  /** The parent performs the share; it receives the untouched url and text. */
  onShare: (url: string, text?: string) => Promise<boolean> | boolean;
}

export interface ReferralLinkShareSheetProps {
  title: string;
  url: string;
  shareText?: string;
  targets?: ShareTarget[];
  onCopy?: (url: string) => Promise<boolean> | boolean;
}

export function ReferralLinkShareSheet({ title, url, shareText, targets = [], onCopy }: ReferralLinkShareSheetProps) {
  const [feedback, setFeedback] = useState<{ action: string; ok: boolean } | null>(null);
  return (
    <section aria-label={`Share ${title}`}>
      <h2>Share {title}</h2>
      <p style={{ overflowWrap: "anywhere", wordBreak: "break-word" }}>{url}</p>
      {shareText && <p>{shareText}</p>}
      <div>
        {onCopy && (
          <button
            type="button"
            onClick={async () => {
              setFeedback(null);
              const ok = await onCopy(url);
              setFeedback({ action: "copy", ok });
            }}
          >
            Copy link
          </button>
        )}
        {targets.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={async () => {
              setFeedback(null);
              const ok = await t.onShare(url, shareText);
              setFeedback({ action: t.label, ok });
            }}
          >
            Share on {t.label}
          </button>
        ))}
      </div>
      {feedback && (
        <p role="status">
          {feedback.ok ? `${feedback.action === "copy" ? "Link copied" : `Shared on ${feedback.action}`}` : `Could not ${feedback.action === "copy" ? "copy the link" : `share on ${feedback.action}`}.`}
        </p>
      )}
    </section>
  );
}
export default ReferralLinkShareSheet;
