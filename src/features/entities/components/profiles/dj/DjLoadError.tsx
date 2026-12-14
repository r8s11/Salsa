import type { ReactNode } from "react";

type Props = {
  /** What failed to load, in the reader's words: "We couldn’t load these performances." */
  message: ReactNode;
  onRetry: () => void;
};

/** A failed panel read inside the DJ sleeve: the sentence, then one retry control. */
export function DjLoadError({ message, onRetry }: Props) {
  return (
    <div className="dj-retro__empty" role="alert">
      <p>{message}</p>
      <button type="button" className="dj-retro__button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
