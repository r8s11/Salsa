
export interface FilterBarProps {
  [key: string]: unknown;
}

export function FilterBar(props: FilterBarProps = {}) {
  return <div data-component="FilterBar">{String(props.label ?? "FilterBar")}</div>;
}

export default FilterBar;
