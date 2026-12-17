import { useState } from "react";
import { MANAGED_KIND_LABELS } from "../../../workspaces/model";
import {
  ACCESS_INVITE_STATE_LABELS,
  type AccessInviteKind,
  inviteWhen,
  useAccessInviteActions,
  useAdminAccessInvite,
} from "../model/accessInvite";

/**
 * Admin panel on one listing's page: issue, copy, reset or revoke the
 * single-use access invite. The token is shown once; only its hash is stored,
 * so an existing link can only be replaced, never re-displayed.
 */
const INVITE_KIND_LABELS: Record<AccessInviteKind, string> = { ...MANAGED_KIND_LABELS, series: "Series", organizer: "Organizer" };

export default function AdminAccessInvitePanel({ kind, id }: { kind: AccessInviteKind; id: string }) {
  const invite = useAdminAccessInvite(kind, id);
  const actions = useAccessInviteActions(kind, id);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const data = invite.data ?? null;
  const link = token ? `${window.location.origin}/access/${token}` : null;
  const run = (promise: Promise<{ id: string; token: string } | void>) => {
    setError(null);
    setCopied(false);
    promise
      .then((result) => {
        if (result && "token" in result) setToken(result.token);
      })
      .catch((failure: Error) => setError(failure.message));
  };

  return (
    <section className="admin-card admin-entity-page__review" aria-labelledby="access-invite-title">
      <h2 id="access-invite-title">Access invite</h2>
      <p className="admin-field__helper">
        One link per listing, for a {INVITE_KIND_LABELS[kind].toLowerCase()}. Paste it in a private DM:
        whoever has it can redeem it once.
      </p>
      {invite.isPending ? (
        <p className="admin-field__helper">Loading…</p>
      ) : data ? (
        <dl className="admin-access-invite__state">
          <dt>State</dt>
          <dd>{ACCESS_INVITE_STATE_LABELS[data.state]}</dd>
          {data.first_opened_at && (
            <>
              <dt>Opened</dt>
              <dd>{inviteWhen(data.first_opened_at)} · {data.opened_count}×</dd>
            </>
          )}
          {data.redeemed_at && (
            <>
              <dt>Redeemed</dt>
              <dd>{inviteWhen(data.redeemed_at)} by {data.redeemed_by_email ?? "a deleted account"}</dd>
            </>
          )}
          {!data.redeemed_at && !data.revoked_at && (
            <>
              <dt>Issued</dt>
              <dd>{inviteWhen(data.created_at)}{data.created_by_email ? ` by ${data.created_by_email}` : ""}</dd>
            </>
          )}
        </dl>
      ) : (
        <p className="admin-field__helper">No invite yet.</p>
      )}
      {link && (
        <div className="admin-access-invite__link">
          <code>{link}</code>
          <button
            type="button"
            className="admin-btn admin-btn--secondary admin-btn--sm"
            onClick={() => {
              void navigator.clipboard.writeText(link).then(() => setCopied(true));
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </button>
          <p className="admin-field__helper">Shown once. Copy it now; reset makes a new one.</p>
        </div>
      )}
      {error && <p className="admin-field__error" role="alert">{error}</p>}
      <footer className="admin-entity-page__record-actions">
        {!data || data.state === "redeemed" || data.state === "revoked" ? (
          <button type="button" className="admin-btn admin-btn--primary" disabled={actions.create.isPending} onClick={() => run(actions.create.mutateAsync())}>
            Create invite
          </button>
        ) : (
          <>
            <button type="button" className="admin-btn admin-btn--secondary" disabled={actions.reset.isPending} onClick={() => run(actions.reset.mutateAsync(data.id))}>
              Reset link
            </button>
            <button type="button" className="admin-btn admin-btn--danger-quiet" disabled={actions.revoke.isPending} onClick={() => run(actions.revoke.mutateAsync(data.id))}>
              Revoke
            </button>
          </>
        )}
      </footer>
    </section>
  );
}
