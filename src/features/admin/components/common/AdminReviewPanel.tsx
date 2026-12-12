import type { ReactNode, Ref } from "react";
import { Desk, DeskEmpty, DeskError, DeskSkeleton } from "../../../../components/desk/Desk";
import "./AdminReviewPanel.css";

interface ReviewPanelProps<T> {
  view: string;
  ref: Ref<HTMLDivElement>;
  items: readonly T[];
  loading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  emptyMessage: string;
  children: (item: T) => ReactNode;
}

/** Keep the same focus target across loading, retry, empty and populated tabs. */
export default function AdminReviewPanel<T>({
  view, ref, items, loading, errorMessage, onRetry, emptyMessage, children,
}: ReviewPanelProps<T>) {
  return (
    <Desk>
      <div
        role="tabpanel"
        aria-labelledby={`admin-view-tab-${view}`}
        className="admin-review-panel"
        ref={ref}
        tabIndex={-1}
      >
        {loading ? (
          <DeskSkeleton rows={4} />
        ) : errorMessage ? (
          <DeskError message={errorMessage} onRetry={onRetry} />
        ) : items.length === 0 ? (
          <DeskEmpty>{emptyMessage}</DeskEmpty>
        ) : (
          <ul className="desk__list">{items.map(children)}</ul>
        )}
      </div>
    </Desk>
  );
}
