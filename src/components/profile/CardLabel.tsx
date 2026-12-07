import type { ReactNode } from "react";
import "./CardLabel.css";

type Props = {
  children: ReactNode;
  id?: string;
  as?: "h2" | "span";
  size?: "md" | "sm";
};

/** Small uppercase label used as a card title ("CATCH ME NEXT"). */
export default function CardLabel({ children, id, as: Tag = "h2", size = "md" }: Props) {
  return (
    <Tag id={id} className={`pf-label${size === "sm" ? " pf-label--sm" : ""}`}>
      {children}
    </Tag>
  );
}
