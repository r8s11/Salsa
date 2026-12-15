export interface CommissionRuleCardProps { [key: string]: unknown; }

export function CommissionRuleCard(props: CommissionRuleCardProps = {}) {
  return <div data-component="CommissionRuleCard">{String((props as {label?:unknown}).label ?? "CommissionRuleCard")}</div>;
}

export default CommissionRuleCard;
