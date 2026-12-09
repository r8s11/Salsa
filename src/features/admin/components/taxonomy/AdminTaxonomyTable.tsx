import { Link } from "react-router-dom";
import AdminTaxonomyStatusBadge from "./AdminTaxonomyStatusBadge";
import AdminSortableHeader from "../common/AdminSortableHeader";
import AdminTableLoading from "../common/AdminTableLoading";
import AdminTableEmpty from "../common/AdminTableEmpty";
import type {
  TaxonomyCategory,
  TaxonomySort,
  TaxonomySortKey,
  TaxonomyTerm,
} from "../../model/taxonomy";
import "./AdminTaxonomyTable.css";

import "../common/AdminTables.css";

const categoryLabel: Record<TaxonomyCategory, string> = {
  dance_style: "Dance Style",
  event_attribute: "Attribute",
};

export default function AdminTaxonomyTable({
  terms,
  sort,
  onSortChange,
  onArchive,
  onRestore,
  onDelete,
  isLoading = false,
}: {
  terms: TaxonomyTerm[];
  sort: TaxonomySort;
  onSortChange: (key: TaxonomySortKey) => void;
  onArchive: (term: TaxonomyTerm) => void;
  onRestore: (id: string) => void;
  onDelete: (term: TaxonomyTerm) => void;
  isLoading?: boolean;
}) {
  if (isLoading) {
    return <AdminTableLoading label="Loading taxonomy terms…" colSpan={7} />;
  }
  if (terms.length === 0) {
    return <AdminTableEmpty title="No taxonomy terms found." />;
  }

  const action = (term: TaxonomyTerm) => (
    <div className="admin-taxonomy-table__actions">
      {term.status === "archived" ? (
        <button
          type="button"
          className="admin-btn admin-btn--secondary admin-btn--sm"
          aria-label={`Restore ${term.name}`}
          onClick={() => onRestore(term.id)}
        >
          Restore
        </button>
      ) : (
        <button
          type="button"
          className="admin-btn admin-btn--secondary admin-btn--sm"
          aria-label={`Archive ${term.name}`}
          onClick={() => onArchive(term)}
        >
          Archive
        </button>
      )}
      <button
        type="button"
        className="admin-btn admin-btn--danger-quiet admin-btn--sm"
        aria-label={`Delete ${term.name}`}
        disabled={term.usage_count > 0}
        title={term.usage_count > 0 ? `Used by ${term.usage_count} events` : undefined}
        onClick={() => onDelete(term)}
      >
        Delete
      </button>
    </div>
  );
  return (
    <>
      <div
        className="admin-taxonomy-table__scroll"
        role="region"
        aria-label="Taxonomy table"
        tabIndex={0}
      >
        <table className="admin-taxonomy-table">
          <caption className="admin-visually-hidden">Taxonomy</caption>
          <thead>
            <tr>
              <AdminSortableHeader
                label="Name"
                sortKey="name"
                sort={sort}
                onSortChange={onSortChange}
                buttonClassName="admin-taxonomy-table__sort-btn"
              />
              <th scope="col">Category</th>
              <th scope="col">Slug</th>
              <AdminSortableHeader
                label="Usage"
                sortKey="usage"
                sort={sort}
                onSortChange={onSortChange}
                buttonClassName="admin-taxonomy-table__sort-btn"
              />
              <th scope="col">Status</th>
              <AdminSortableHeader
                label="Updated"
                sortKey="updated"
                sort={sort}
                onSortChange={onSortChange}
                buttonClassName="admin-taxonomy-table__sort-btn"
              />
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {terms.map((term) => (
              <tr key={term.id}>
                <td>
                  <Link to={`/admin/tags/${term.id}`}>{term.name}</Link>
                </td>
                <td>{categoryLabel[term.category]}</td>
                <td>{term.slug}</td>
                <td aria-label={`Used by ${term.usage_count} events`}>{term.usage_count} events</td>
                <td>
                  <AdminTaxonomyStatusBadge status={term.status} />
                </td>
                <td>
                  {new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(
                    new Date(term.updated_at)
                  )}
                </td>
                <td>{action(term)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div
        className="admin-taxonomy-cards admin-taxonomy-table__cards"
        aria-label="Taxonomy terms mobile list"
      >
        {terms.map((term) => (
          <article className="admin-card admin-taxonomy-cards__item" key={term.id}>
            <div className="admin-taxonomy-cards__body">
              <p className="admin-taxonomy-cards__name">
                <Link to={`/admin/tags/${term.id}`}>{term.name}</Link>
              </p>
              <p className="admin-taxonomy-cards__meta">
                {categoryLabel[term.category]} ·{" "}
                <span aria-label={`Used by ${term.usage_count} events`}>
                  {term.usage_count} events
                </span>{" "}
                · <AdminTaxonomyStatusBadge status={term.status} />
              </p>
            </div>
            {action(term)}
          </article>
        ))}
      </div>
    </>
  );
}
