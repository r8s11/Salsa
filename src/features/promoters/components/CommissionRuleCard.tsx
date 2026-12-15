export type RuleStatus = "draft" | "active" | "paused" | "ended";

const STATUS_TEXT: Record<RuleStatus, string> = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  ended: "Ended",
};

export interface CommissionRuleCardProps {
  name: string;
  scope?: string;
  /** The parent's formatted commission, e.g. "10% of ticket sales". */
  commission?: string;
  activeFrom?: string;
  activeTo?: string;
  status?: RuleStatus | string;
  onEdit?: () => void;
  onView?: () => void;
  canEdit?: boolean;
}

function day(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function CommissionRuleCard({ name, scope, commission, activeFrom, activeTo, status, onEdit, onView, canEdit = false }: CommissionRuleCardProps) {
  const known = status && status in STATUS_TEXT ? (status as RuleStatus) : null;
  const from = activeFrom ? day(activeFrom) : null;
  const to = activeTo ? day(activeTo) : null;
  return (
    <article aria-label={`Commission rule ${name}`} data-status={known ?? "other"}>
      <h3>{name}</h3>
      {scope && <p>{scope}</p>}
      {commission && <p>{commission}</p>}
      <p>
        {known ? STATUS_TEXT[known] : status ? "Status not recognized" : "Status not reported"}
        {(from || to) && (
          <span>
            {" "}
            · {from ?? "start not set"} to {to ?? "no end date"}
          </span>
        )}
      </p>
      <div>
        {onView && (
          <button type="button" onClick={onView}>
            View
          </button>
        )}
        {canEdit && onEdit && (
          <button type="button" onClick={onEdit}>
            Edit
          </button>
        )}
      </div>
    </article>
  );
}
export default CommissionRuleCard;
