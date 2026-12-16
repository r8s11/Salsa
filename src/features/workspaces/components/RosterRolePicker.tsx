import { LiquidMetalField } from "@/components/ui/LiquidMetalField";
import { SCHOOL_RELATIONSHIP_ROLES } from "../model";
export const ROLE_LIST = SCHOOL_RELATIONSHIP_ROLES;
import { SCHOOL_RELATIONSHIP_ROLE_LABELS } from "../model";
import type { SchoolRelationshipRole, SchoolRelationshipSide } from "../model";
import type { PublicEntityRef } from "../../entities/model";

export interface RosterRolePickerProps {
  roles: SchoolRelationshipRole[];
  toggle: (role: SchoolRelationshipRole) => void;
  side: SchoolRelationshipSide;
  query: string;
  setQuery: (next: string) => void;
  options: PublicEntityRef[];
  disabled: boolean;
  onAdd: (entity: PublicEntityRef) => void;
}

export function RosterRolePicker({
  roles,
  toggle,
  side,
  query,
  setQuery,
  options,
  disabled,
  onAdd,
}: RosterRolePickerProps) {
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
        <LiquidMetalField>
          <input
            type="search"
            value={query}
            minLength={2}
            placeholder={side === "school" ? "Name" : "Name"}
            onChange={(event) => setQuery(event.target.value)}
          />
        </LiquidMetalField>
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
