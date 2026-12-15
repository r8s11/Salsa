
export interface ActionMenuProps {
  [key: string]: unknown;
}

export function ActionMenu(props: ActionMenuProps = {}) {
  return <div data-component="ActionMenu">{String(props.label ?? "ActionMenu")}</div>;
}

export default ActionMenu;
