import { useId, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchEntityDirectory } from "../../entities/api/entitiesRepo";
import type { PublicEntityRef } from "../../entities/model";
import {
  SCHOOL_RELATIONSHIP_ROLES,
  SCHOOL_RELATIONSHIP_ROLE_LABELS,
  SCHOOL_RELATIONSHIP_ROLE_MEANINGS,
  type ManagedKind,
  type SchoolRelationship,
  type SchoolRelationshipRole,
  type SchoolRelationshipSide,
  type SchoolRelationshipState,
} from "../model";
import {
  approveSchoolRelationship,
  declineSchoolRelationship,
  endSchoolRelationship,
  fetchSchoolRelationships,
  inviteSchoolRelationship,
  requestSchoolRelationship,
  withdrawSchoolRelationship,
} from "../api/workspacesRepo";
import { errorMessage } from "../hooks/useEntityWorkspace";
import "./SchoolRoster.css";

const STATE_WORDS: Record<SchoolRelationshipState, string> = {
  requested_by_instructor: "Waiting for the school",
  invited_by_school: "Invitation from the school",
  confirmed: "Confirmed",
  declined: "Declined",
  ended: "Ended",
};

const ROLE_LIST = SCHOOL_RELATIONSHIP_ROLES;

type Props = {
  side: SchoolRelationshipSide;
  listingId: string;
  /** The other side's kind, for the picker and the one-line promise. */
  counterpart: ManagedKind;
};

type Pending = { key: string; label: string } | null;

/**
 * One roster, read from both desks: a school's instructors and an
 * instructor's schools are the same rows from opposite sides (session 113).
 * The 112 RPCs decide everything; this only says it in words.
 */
export default function SchoolRoster({ side, listingId, counterpart }: Props) {
  const headingId = useId();
  const queryClient = useQueryClient();
  const [roles, setRoles] = useState<SchoolRelationshipRole[]>(["instructor"]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [confirmEnd, setConfirmEnd] = useState<string | null>(null);
  const rowRefs = useRef(new Map<string, HTMLHeadingElement | null>());

  const list = useQuery({
    queryKey: ["school-relationships", side, listingId],
    queryFn: () => fetchSchoolRelationships(side, listingId),
  });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["school-relationships", side, listingId] });
  };

  const act = (key: string, label: string, run: () => Promise<unknown>, done: string) => {
    if (pending) return;
    setPending({ key, label });
    setError(null);
    setStatus(null);
    void run()
      .then(() => {
        setStatus(done);
        setConfirmEnd(null);
        invalidate();
        rowRefs.current.get(key)?.focus();
      })
      .catch((cause: unknown) => setError(errorMessage(cause)))
      .finally(() => setPending(null));
  };

  const rows = list.data ?? [];
  return (
    <section className="ws-roster" aria-labelledby={headingId}>
      <h2 id={headingId}>{side === "school" ? "Your roster" : "Schools you work with"}</h2>
      <p className="ws-roster__note">
        {side === "school"
          ? "Your roster does not change the instructor's profile."
          : "A school link does not change your profile or give anyone access to your messages."}
      </p>

      <p className="ws-roster__status" role="status" aria-live="polite">
        {status ?? ""}
      </p>
      {error ? (
        <p className="ws-roster__error" role="alert">
          {error}{" "}
          <button type="button" className="button button--quiet" onClick={() => list.refetch()}>
            Try again
          </button>
        </p>
      ) : null}

      <AddCounterpart
        side={side}
        counterpart={counterpart}
        roles={roles}
        setRoles={setRoles}
        query={query}
        setQuery={setQuery}
        disabled={pending !== null}
        onAdd={(entity) => {
          const existing = rows.find((row) =>
            side === "school" ? row.instructor_id === entity.id : row.school_id === entity.id,
          );
          act(
            entity.id,
            "Add",
            () =>
              side === "school"
                ? inviteSchoolRelationship(listingId, entity.id, existing?.revision ?? 0, roles)
                : requestSchoolRelationship(entity.id, listingId, existing?.revision ?? 0, roles),
            side === "school" ? "Invitation sent." : "Request sent.",
          );
        }}
      />

      {list.isPending ? (
        <p className="ws-roster__empty">Loading…</p>
      ) : list.isError ? (
        <p className="ws-roster__error" role="alert">
          {errorMessage(list.error)}{" "}
          <button type="button" className="button button--quiet" onClick={() => list.refetch()}>
            Try again
          </button>
        </p>
      ) : rows.length === 0 ? (
        <p className="ws-roster__empty">
          {side === "school" ? "No instructors linked yet." : "No schools linked yet."}
        </p>
      ) : (
        <ul className="ws-roster__list">
          {rows.map((row) => (
            <RelationshipRow
              key={`${row.school_id}:${row.instructor_id}`}
              row={row}
              side={side}
              pending={pending}
              confirmEnd={confirmEnd}
              setConfirmEnd={setConfirmEnd}
              registerRef={(node) => rowRefs.current.set(`${row.school_id}:${row.instructor_id}`, node)}
              act={act}
            />
          ))}
        </ul>
      )}

      <RoleKey />
    </section>
  );
}

function AddCounterpart({
  side,
  counterpart,
  roles,
  setRoles,
  query,
  setQuery,
  disabled,
  onAdd,
}: {
  side: SchoolRelationshipSide;
  counterpart: ManagedKind;
  roles: SchoolRelationshipRole[];
  setRoles: (next: SchoolRelationshipRole[]) => void;
  query: string;
  setQuery: (next: string) => void;
  disabled: boolean;
  onAdd: (entity: PublicEntityRef) => void;
}) {
  const search = useQuery({
    queryKey: ["directory", counterpart, query],
    queryFn: () => fetchEntityDirectory({ kind: counterpart, query, limit: 8 }),
    enabled: query.trim().length >= 2,
  });
  const options = useMemo(() => search.data ?? [], [search.data]);
  const toggle = (role: SchoolRelationshipRole) => {
    setRoles(roles.includes(role) ? roles.filter((item) => item !== role) : [...roles, role]);
  };
  return (
    <div className="ws-roster__add">
      <fieldset className="ws-roster__roles">
        {ROLE_LIST.map((role) => (
          <label key={role} className="ws-roster__role">
            <input type="checkbox" checked={roles.includes(role)} onChange={() => toggle(role)} />
            {SCHOOL_RELATIONSHIP_ROLE_LABELS[role]}
          </label>
        ))}
      </fieldset>
      <label className="admin-field ws-field">
        <span>{side === "school" ? "Find an instructor" : "Find a school"}</span>
        <input
          type="search"
          value={query}
          minLength={2}
          placeholder={side === "school" ? "Name" : "Name"}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {query.trim().length >= 2 && options.length > 0 ? (
        <ul className="ws-roster__options">
          {options.map((option) => (
            <li key={option.id}>
              <button
                type="button"
                className="button button--quiet"
                disabled={disabled || roles.length === 0}
                onClick={() => onAdd(option)}
              >
                {side === "school" ? "Invite" : "Ask"} {option.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function RelationshipRow({
  row,
  side,
  pending,
  confirmEnd,
  setConfirmEnd,
  registerRef,
  act,
}: {
  row: SchoolRelationship;
  side: SchoolRelationshipSide;
  pending: Pending;
  confirmEnd: string | null;
  setConfirmEnd: (next: string | null) => void;
  registerRef: (node: HTMLHeadingElement | null) => void;
  act: (key: string, label: string, run: () => Promise<unknown>, done: string) => void;
}) {
  const key = `${row.school_id}:${row.instructor_id}`;
  const other = side === "school" ? row.instructor_name : row.school_name;
  const otherSlug = side === "school" ? row.instructor_slug : row.school_slug;
  const otherKind = side === "school" ? "instructor" : "school";
  const busy = pending?.key === key;
  const proposedHere = row.proposed_by_side === side;
  const canApprove = row.status === "requested_by_instructor" ? side === "school" : side === "instructor";
  const roles = row.proposed_roles ?? row.roles;
  return (
    <li className="ws-roster__row">
      <h3 ref={registerRef} tabIndex={-1} className="ws-roster__name">
        <Link to={`/${otherKind === "school" ? "s" : "i"}/${otherSlug}`}>{other}</Link>
      </h3>
      <p className="ws-roster__state">{STATE_WORDS[row.status]}</p>
      <p className="ws-roster__roles">
        {roles.map((role) => SCHOOL_RELATIONSHIP_ROLE_LABELS[role]).join(", ")}
        {row.status === "confirmed" && row.current_teaching_appointment ? " · Current teacher" : ""}
      </p>
      {row.status === "requested_by_instructor" || row.status === "invited_by_school" ? (
        <p className="ws-roster__asked">
          {proposedHere ? "You asked" : "They asked"} · revision {row.revision}
        </p>
      ) : null}
      <div className="ws-roster__actions">
        {canApprove ? (
          <>
            <button
              type="button"
              className="button"
              disabled={pending !== null}
              onClick={() =>
                act(key, "Approve", () => approveSchoolRelationship(row.school_id, row.instructor_id, side, row.revision), "Confirmed.")
              }
            >
              {busy && pending?.label === "Approve" ? "Approving…" : "Approve"}
            </button>
            <button
              type="button"
              className="button button--quiet"
              disabled={pending !== null}
              onClick={() =>
                act(key, "Decline", () => declineSchoolRelationship(row.school_id, row.instructor_id, side, row.revision), "Declined.")
              }
            >
              Decline
            </button>
          </>
        ) : null}
        {proposedHere && (row.status === "requested_by_instructor" || row.status === "invited_by_school") ? (
          <button
            type="button"
            className="button button--quiet"
            disabled={pending !== null}
            onClick={() =>
              act(key, "Withdraw", () => withdrawSchoolRelationship(row.school_id, row.instructor_id, side, row.revision), "Withdrawn.")
            }
          >
            Withdraw
          </button>
        ) : null}
        {row.status === "confirmed" ? (
          confirmEnd === key ? (
            <>
              <button
                type="button"
                className="button button--danger"
                disabled={pending !== null}
                onClick={() =>
                  act(key, "End", () => endSchoolRelationship(row.school_id, row.instructor_id, side, row.revision), "Ended.")
                }
              >
                Confirm end
              </button>
              <button type="button" className="button button--quiet" onClick={() => setConfirmEnd(null)}>
                Keep it
              </button>
            </>
          ) : (
            <button type="button" className="button button--quiet" onClick={() => setConfirmEnd(key)}>
              End
            </button>
          )
        ) : null}
      </div>
    </li>
  );
}

function RoleKey() {
  return (
    <div className="ws-roster__key">
      <h3>What the roles mean</h3>
      <ul>
        {ROLE_LIST.map((role) => (
          <li key={role}>
            <strong>{SCHOOL_RELATIONSHIP_ROLE_LABELS[role]}:</strong> {SCHOOL_RELATIONSHIP_ROLE_MEANINGS[role]}
          </li>
        ))}
      </ul>
      <p>
        Only a confirmed Instructor role appears as a current teacher on the public site. A link gives no access to
        messages.
      </p>
    </div>
  );
}
