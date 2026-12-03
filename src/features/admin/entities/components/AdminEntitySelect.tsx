import type { ComponentProps } from "react";
import { ChevronDown } from "lucide-react";

export default function AdminEntitySelect(props: ComponentProps<"select">) {
  return (
    <span className="admin-select-wrap">
      <select {...props} className="admin-select" />
      <ChevronDown size={16} aria-hidden="true" />
    </span>
  );
}
