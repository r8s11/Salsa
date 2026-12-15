import { useState } from "react";

export interface ReferralCode {
  code: string;
  eventName?: string;
  promoterName?: string;
  status?: string;
  uses?: { limit?: number; used: number };
  expiresAt?: string;
  /** Set by the parent when it knows the code's problem state. */
  problem?: "duplicate" | "invalid" | "expired" | "unavailable";
}

const PROBLEM_TEXT: Record<NonNullable<ReferralCode["problem"]>, string> = {
  duplicate: "Another code already uses this value.",
  invalid: "This code is not valid.",
  expired: "This code has expired.",
  unavailable: "This code cannot be used right now.",
};

export interface ReferralCodeManagerProps {
  codes: ReferralCode[];
  canCreate?: boolean;
  canEdit?: boolean;
  canDisable?: boolean;
  canDelete?: boolean;
  onCreate?: (code: string) => void;
  onEdit?: (code: string) => void;
  onDisable?: (code: string) => void;
  onDelete?: (code: string) => void;
}

export function ReferralCodeManager({
  codes,
  canCreate = false,
  canEdit = false,
  canDisable = false,
  canDelete = false,
  onCreate,
  onEdit,
  onDisable,
  onDelete,
}: ReferralCodeManagerProps) {
  const [newCode, setNewCode] = useState("");
  const [confirming, setConfirming] = useState<{ action: "disable" | "delete"; code: string } | null>(null);
  const confirm = () => {
    if (!confirming) return;
    if (confirming.action === "disable") onDisable?.(confirming.code);
    else onDelete?.(confirming.code);
    setConfirming(null);
  };
  return (
    <section aria-label="Referral codes">
      <h2>Referral codes</h2>
      {canCreate && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newCode.trim()) {
              onCreate?.(newCode.trim());
              setNewCode("");
            }
          }}
        >
          <label htmlFor="new-referral-code">New code</label>
          <input id="new-referral-code" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
          <button type="submit" disabled={!newCode.trim()}>
            Create code
          </button>
        </form>
      )}
      {codes.length === 0 ? (
        <p>No codes yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Code</th>
              <th scope="col">Event or promoter</th>
              <th scope="col">Usage</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {codes.map((c) => (
              <tr key={c.code}>
                <th scope="row">{c.code}</th>
                <td>{[c.eventName, c.promoterName].filter(Boolean).join(" · ") || "—"}</td>
                <td>
                  {c.uses ? `${c.uses.used}${c.uses.limit != null ? ` of ${c.uses.limit}` : ""} used` : "Usage not reported"}
                </td>
                <td>
                  {c.problem ? PROBLEM_TEXT[c.problem] : (c.status ?? "Status not reported")}
                  {c.expiresAt && ` · Expires ${new Date(c.expiresAt).toISOString().slice(0, 10)}`}
                </td>
                <td>
                  {canEdit && onEdit && (
                    <button type="button" onClick={() => onEdit(c.code)}>
                      Edit
                    </button>
                  )}
                  {canDisable && onDisable && (
                    <button type="button" onClick={() => setConfirming({ action: "disable", code: c.code })}>
                      Disable
                    </button>
                  )}
                  {canDelete && onDelete && (
                    <button type="button" onClick={() => setConfirming({ action: "delete", code: c.code })}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {confirming && (
        <div role="alertdialog" aria-label={`Confirm ${confirming.action}`}>
          <p>
            {confirming.action === "disable" ? "Disable" : "Delete"} code {confirming.code}?
          </p>
          <p>{confirming.action === "disable" ? "It stops working for new uses." : "This cannot be undone."} The server checks the code.</p>
          <button type="button" onClick={confirm}>
            Yes, {confirming.action}
          </button>
          <button type="button" onClick={() => setConfirming(null)}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}
export default ReferralCodeManager;
