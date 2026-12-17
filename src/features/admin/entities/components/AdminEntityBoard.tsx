import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAdminEntityActions } from "../hooks/useAdminEntities";
import { statusText, type AdminEntityRow, type EntityKind, type EntityStatus } from "../model";
import AdminEntitySelect from "./AdminEntitySelect";
import "./AdminEntityBoard.css";

const BOARD_COLUMNS: { id: EntityStatus; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "needs_review", label: "Needs review" },
  { id: "suspended", label: "Suspended" },
  { id: "archived", label: "Archived" },
];

interface AdminEntityBoardProps {
  kind: EntityKind;
  rows: AdminEntityRow[];
  basePath: string;
  labels: { singular: string; plural: string };
}

export default function AdminEntityBoard({ kind, rows, basePath, labels }: AdminEntityBoardProps) {
  const { save, isSaving } = useAdminEntityActions(kind);
  const [changing, setChanging] = useState<{ id: string; status: EntityStatus } | null>(null);
  const supportedStatuses = kind === "organizer"
    ? ["active", "needs_review", "archived", "suspended"]
    : ["active", "needs_review", "archived"];
  const columns = BOARD_COLUMNS.filter((column) => supportedStatuses.includes(column.id));
  const byStatus = columns.reduce<Record<EntityStatus, AdminEntityRow[]>>(
    (acc, column) => {
      acc[column.id] = rows.filter((row) => row.status === column.id);
      return acc;
    },
    {} as Record<EntityStatus, AdminEntityRow[]>
  );
  const total = rows.length;

  async function changeStatus(id: string, nextStatus: EntityStatus) {
    setChanging({ id, status: nextStatus });
    try {
      await save({ id, payload: { status: nextStatus } });
      toast.success(`Moved to ${statusText(nextStatus)}.`);
    } catch {
      toast.error("Couldn't change status.");
    } finally {
      setChanging(null);
    }
  }

  return (
    <section className="admin-entity-board" aria-label={`${labels.plural} board`}>
      <div className="admin-entity-board__tally">
        {total} {total === 1 ? labels.singular : labels.plural}
      </div>
      <div className="admin-entity-board__columns">
        {columns.map((column) => {
          const cards = byStatus[column.id];
          const busy = changing?.status === column.id;
          return (
            <div
              key={column.id}
              className={`admin-entity-board__column admin-entity-board__column--${column.id}`}
            >
              <div className="admin-entity-board__column-head">
                <span className="admin-entity-board__column-label">{column.label}</span>
                <span className="admin-entity-board__column-count">{cards.length}</span>
              </div>
              <div className="admin-entity-board__cards">
                {cards.length === 0 && (
                  <p className="admin-entity-board__empty">No {column.label.toLowerCase()}.</p>
                )}
                {cards.map((row) => (
                  <article
                    key={row.id}
                    className={`admin-entity-board__card admin-entity-board__card--${row.status}
                    ${busy && row.id === changing.id ? " admin-entity-board__card--busy" : ""}`}
                  >
                    <Link to={`${basePath}/${row.id}`} className="admin-entity-board__name">
                      {row.name}
                    </Link>
                    <span className="admin-entity-board__slug">{row.slug ? `/${row.slug}` : "No public URL"}</span>
                    <span className="admin-entity-board__city">{row.city ?? <span className="admin-entity-board__none">No city</span>}</span>
                    {row.linked_events.length > 0 && (
                      <span className="admin-entity-board__events">
                        {row.linked_events.length} {row.linked_events.length === 1 ? "event" : "events"}
                      </span>
                    )}
                    {row.quality_issues.length > 0 && (
                      <span className="admin-entity-board__flags" title="Quality issues">
                        {row.quality_issues.length} flag{row.quality_issues.length === 1 ? "" : "s"}
                      </span>
                    )}
                    <AdminEntitySelect
                      aria-label={`Set status for ${row.name}`}
                      value={row.status}
                      disabled={isSaving || busy}
                      onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
                        changeStatus(row.id, event.target.value as EntityStatus)
                      }
                    >
                      {supportedStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusText(status)}
                        </option>
                      ))}
                    </AdminEntitySelect>
                  </article>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
