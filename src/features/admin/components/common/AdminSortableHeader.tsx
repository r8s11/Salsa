import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { SortDir } from "../../model/listState";

interface AdminSortableHeaderProps<Key extends string> {
  label: string;
  sortKey: Key;
  sort: { key: string; dir: SortDir };
  onSortChange: (key: Key) => void;
  /** Table-scoped button class; padding and alignment stay in that table's CSS. */
  buttonClassName?: string;
  className?: string;
}

/**
 * One sortable column header: a button inside the `<th>`, with `aria-sort` on
 * the `<th>` of the sorted column only. The icon is decorative — the state is
 * conveyed by `aria-sort`, so the label stays the column name.
 */
export default function AdminSortableHeader<Key extends string>({
  label,
  sortKey,
  sort,
  onSortChange,
  buttonClassName,
  className,
}: AdminSortableHeaderProps<Key>) {
  const isActive = sort.key === sortKey;
  const Icon = isActive ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <th
      scope="col"
      aria-sort={isActive ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
      className={className}
    >
      <button
        type="button"
        className={buttonClassName}
        aria-description="Sortable"
        onClick={() => onSortChange(sortKey)}
      >
        {label}
        <Icon size={12} aria-hidden="true" />
      </button>
    </th>
  );
}
