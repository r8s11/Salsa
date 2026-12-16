import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { buttonClassName, type ButtonSize, type ButtonVariant } from "./buttonStyles";
import "./Button.css";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
  block?: boolean;
  children: ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      loadingLabel,
      block = false,
      disabled,
      className,
      children,
      type,
      ...rest
    },
    ref
  ) => {
    const resolvedType = type ?? "button";
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={resolvedType}
        className={buttonClassName({ variant, size, block, loading, className })}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        {...rest}
      >
        {loading && <Loader2 className="ui-button__spinner" aria-hidden="true" />}
        {loading && loadingLabel ? loadingLabel : children}
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;
export type { ButtonProps, ButtonVariant, ButtonSize };
