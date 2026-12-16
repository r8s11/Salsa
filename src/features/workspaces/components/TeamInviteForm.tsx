import type { UseMutationResult } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";
import WorkspaceField from "./WorkspaceField";
import { type EntityMemberRole, MEMBER_ROLE_LABELS } from "../model";

export interface TeamInviteFormProps {
  emailError: string | null;
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
  setEmailError: Dispatch<SetStateAction<string | null>>;
  setAdded: Dispatch<SetStateAction<string | null>>;
  addMember: UseMutationResult<
    string,
    Error,
    { email: string; role: import("../model").EntityMemberRole },
    unknown
  >;
  newRole: import("../model").EntityMemberRole;
  setNewRole: Dispatch<SetStateAction<import("../model").EntityMemberRole>>;
  roles: import("../model").EntityMemberRole[];
}

export function TeamInviteForm({
  emailError,
  email,
  setEmail,
  setEmailError,
  setAdded,
  addMember,
  newRole,
  setNewRole,
  roles,
}: TeamInviteFormProps) {
  return (
    <div className="ws-form__grid">
      <WorkspaceField
        label="Email"
        hint="They need a Salsa Segura account first."
        error={emailError ?? undefined}
      >
        {(control) => (
          <input
            {...control}
            className="admin-input"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError(null);
              setAdded(null);
              addMember.reset();
            }}
          />
        )}
      </WorkspaceField>
      <WorkspaceField label="Role">
        {(control) => (
          <select
            {...control}
            className="admin-select"
            value={newRole}
            onChange={(event) => setNewRole(event.target.value as EntityMemberRole)}
          >
            {roles.map((value) => (
              <option key={value} value={value}>
                {MEMBER_ROLE_LABELS[value]}
              </option>
            ))}
          </select>
        )}
      </WorkspaceField>
    </div>
  );
}
