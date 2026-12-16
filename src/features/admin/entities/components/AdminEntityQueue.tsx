import { X } from "lucide-react";
import type { StagedEntity } from "../hooks/useEntityDraftQueue";

/**
 * The create queue, above the form: one card per staged entity, each removable
 * before anything is saved. Duplicates inside the queue are flagged on the card
 * that repeats an earlier one, so a double entry is caught before the save.
 */
export function AdminEntityQueue({ items, onRemove, onClear }: {
  items: StagedEntity[];
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  if (!items.length) return null;
  const identity = (item: StagedEntity) => item.name.trim().toLowerCase().split(/\s+/).join(" ");
  return (
    <section className="admin-card admin-entity-queue" aria-labelledby="entity-queue-title">
      <header className="admin-entity-queue__head">
        <h2 id="entity-queue-title">Ready to create <span>({items.length})</span></h2>
        <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={onClear}>Clear queue</button>
      </header>
      <ol className="admin-entity-queue__list">
        {items.map((item, index) => {
          const repeated = items.slice(0, index).some((earlier) => identity(earlier) === identity(item) && item.name);
          return (
            <li key={item.id} className={repeated ? "admin-entity-queue__item admin-entity-queue__item--repeated" : "admin-entity-queue__item"}>
              <span className="admin-entity-queue__name">{item.name || "Untitled"}</span>
              <span className="admin-entity-queue__meta">
                {item.form.city || "No city"}
                {repeated && <span className="admin-entity-queue__repeat">repeats an earlier entry</span>}
              </span>
              <button type="button" className="admin-icon-btn admin-entity-queue__remove" aria-label={`Remove ${item.name || "untitled"} from the queue`} onClick={() => onRemove(item.id)}>
                <X size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
