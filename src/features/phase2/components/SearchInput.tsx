
export interface SearchInputProps {
  [key: string]: unknown;
}

export function SearchInput(props: SearchInputProps = {}) {
  return <div data-component="SearchInput">{String(props.label ?? "SearchInput")}</div>;
}

export default SearchInput;
