
export interface PaginationProps {
  [key: string]: unknown;
}

export function Pagination(props: PaginationProps = {}) {
  return <div data-component="Pagination">{String(props.label ?? "Pagination")}</div>;
}

export default Pagination;
