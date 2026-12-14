import { shareStatusText, type ShareState } from "./useShareLink";

/** The polite live region under a hero: says what the share did, and takes no space until it does. */
export default function ShareStatus({ state }: { state: ShareState }) {
  return (
    <p className="pf-page__status" role="status" aria-live="polite">
      {shareStatusText(state)}
    </p>
  );
}
