export interface CommissionRuleFormProps { [key: string]: unknown; }

export function CommissionRuleForm(props: CommissionRuleFormProps = {}) {
  return <div data-component="CommissionRuleForm">{String((props as {label?:unknown}).label ?? "CommissionRuleForm")}</div>;
}

export default CommissionRuleForm;
