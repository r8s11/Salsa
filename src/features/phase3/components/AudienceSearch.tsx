export interface AudienceSearchProps { [key: string]: unknown; }

export function AudienceSearch(props: AudienceSearchProps = {}) {
  return <div data-component="AudienceSearch">{String((props as {label?:unknown}).label ?? "AudienceSearch")}</div>;
}

export default AudienceSearch;
