import { type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";
import { Loader2 } from "lucide-react";
import "./IconButton.css";

type IconButtonVariant = "ghost" | "outline" | "danger";
type IconButtonSize = "md" | "compact";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: IconButtonVariant;
  /** md is the 44px touch target; compact is 36px and grows to 44px on touch. */
  size?: IconButtonSize;
  loading?: boolean;
  /** Accessible name while loading. Keep the resting `aria-label` when the icon stays. */
  loadingLabel?: string;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

function IconButton({
  variant = "ghost",
  size = "md",
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  type,
  ref,
  "aria-label": ariaLabel,
  ...rest
}: IconButtonProps) {
  const resolvedType = type ?? "button";

  const classes = [
    "ui-icon-button",
    `ui-icon-button--${variant}`,
    size !== "md" && `ui-icon-button--${size}`,
    loading && "ui-icon-button--loading",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={resolvedType}
      ref={ref}
      className={classes}
      disabled={disabled || loading}
      {...rest}
      aria-busy={loading || undefined}
      aria-label={loading && loadingLabel ? loadingLabel : ariaLabel}
    >
      {loading ? <Loader2 className="ui-icon-button__spinner" aria-hidden="true" /> : children}
    </button>
  );
}

export default IconButton;
export type { IconButtonProps, IconButtonVariant, IconButtonSize };
