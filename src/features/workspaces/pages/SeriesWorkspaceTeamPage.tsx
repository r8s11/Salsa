import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import AdminConfirmDialog from "../../admin/components/common/AdminConfirmDialog";
import { DeskEmpty, DeskMeasure, DeskMeasures } from "../../../components/desk/Desk";
import SeriesWorkspaceFrame from "../components/SeriesWorkspaceFrame";
import { seriesPrincipalLabel } from "../seriesModel";
import { useSeriesTeamActions } from "../hooks/useSeriesTeam";
import { MEMBER_ROLE_LABELS, type EntityMemberRole, type SeriesTeamMember, type WorkspaceRole } from "../model";

const ROLES = Object.keys(MEMBER_ROLE_LABELS) as EntityMemberRole[];

export default function SeriesWorkspaceTeamPage() {
  const { id = "" } = useParams<{ id: string }>();
  return (
    <SeriesWorkspaceFrame section="Team">
      {({ members, role }) => <SeriesTeam id={id} members={members} role={role} />}
    </SeriesWorkspaceFrame>
  );
}

function SeriesTeam({ id, members, role }: { id: string; members: SeriesTeamMember[]; role: WorkspaceRole }) {
  const actions = useSeriesTeamActions(id);
  const canEdit = role === "owner" || role === "admin";
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<EntityMemberRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SeriesTeamMember | null>(null);

  const run = (promise: Promise<unknown>) => {
    setError(null);
    promise.catch((failure: Error) => setError(failure.message));
  };

  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter the email address of their Salsa Segura account.");
      return;
    }
    run(actions.addByEmail.mutateAsync({ email: trimmed, role: newRole }).then(() => setEmail("")));
  };

  return (
    <div className="ws-body">
      <DeskMeasures>
        <DeskMeasure title="Team" note="People and listings that manage this series">
          {members.length === 0 ? (
            <DeskEmpty>No one manages this series yet.</DeskEmpty>
          ) : (
            <ul className="desk__list">
              {members.map((member) => (
                <li key={`${member.principal_kind}:${member.principal_id}`} className="desk__entry">
                  <span>
                    {seriesPrincipalLabel(member)}
                    {member.principal_kind === "entity" ? " (listing team)" : member.email && member.display_name ? ` · ${member.email}` : ""}
                  </span>
                  {canEdit ? (
                    <span className="ws-team__controls">
                      <select
                        aria-label={`Role for ${seriesPrincipalLabel(member)}`}
                        value={member.member_role}
                        disabled={actions.save.isPending}
                        onChange={(event) => run(actions.save.mutateAsync({ principalKind: member.principal_kind, principalId: member.principal_id, role: event.target.value as EntityMemberRole }))}
                      >
                        {ROLES.map((value) => <option key={value} value={value}>{MEMBER_ROLE_LABELS[value]}</option>)}
                      </select>
                      <button type="button" className="admin-btn admin-btn--danger-quiet admin-btn--sm" onClick={() => setRemoving(member)}>
                        Remove
                      </button>
                    </span>
                  ) : (
                    <span>{MEMBER_ROLE_LABELS[member.member_role]}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </DeskMeasure>

        {canEdit && (
          <DeskMeasure title="Add someone" note="They need a Salsa Segura account">
            <form onSubmit={add} className="ws-team__form">
              <label>
                Email
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" />
              </label>
              <label>
                Role
                <select value={newRole} onChange={(event) => setNewRole(event.target.value as EntityMemberRole)}>
                  {ROLES.map((value) => <option key={value} value={value}>{MEMBER_ROLE_LABELS[value]}</option>)}
                </select>
              </label>
              <button type="submit" className="admin-btn admin-btn--primary" disabled={actions.addByEmail.isPending}>
                {actions.addByEmail.isPending ? "Adding…" : "Add to team"}
              </button>
            </form>
            {error && <p className="admin-field__error" role="alert">{error}</p>}
          </DeskMeasure>
        )}
      </DeskMeasures>

      {removing && (
        <AdminConfirmDialog
          title="Remove from this series?"
          body={`${seriesPrincipalLabel(removing)} loses access to ${removing.principal_kind === "entity" ? "this series through that listing's team" : "this series"}. You can add them again later.`}
          confirmLabel="Remove"
          busyLabel="Removing…"
          isBusy={actions.save.isPending}
          error={error}
          tone="danger"
          onConfirm={() => {
            run(actions.save.mutateAsync({ principalKind: removing.principal_kind, principalId: removing.principal_id, role: removing.member_role, remove: true }).then(() => setRemoving(null)));
          }}
          onCancel={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
