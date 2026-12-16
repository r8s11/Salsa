/**
 * One source for the public button shape: `Button` and `ButtonLink` render the
 * same classes, so the variant list and class order live here, not twice.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "md" | "compact";

interface ButtonClassOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  className?: string;
}

/** Builds the class string for `.ui-button`; md size adds no class. */
export function buttonClassName({
  variant = "primary",
  size = "md",
  block = false,
  loading = false,
  className,
}: ButtonClassOptions = {}): string {
  return [
    "ui-button",
    `ui-button--${variant}`,
    size !== "md" && `ui-button--${size}`,
    block && "ui-button--block",
    loading && "ui-button--loading",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}
