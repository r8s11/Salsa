import { useState, type HTMLAttributes } from "react";
import { LiquidMetalBorder } from "./liquid-metal-border";

/**
 * Focus wrapper for one search field. It tracks focus inside the wrapper and
 * fades the metal rim in, so every search bar shares the same focus feedback.
 */
export function LiquidMetalField({ className, children, onFocus, onBlur, ...props }: HTMLAttributes<HTMLDivElement>) {
  const [focused, setFocused] = useState(false);
  return (
    <div
      {...props}
      className={className ? `liquid-metal-field ${className}` : "liquid-metal-field"}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        onBlur?.(event);
      }}
    >
      <LiquidMetalBorder active={focused} />
      {children}
    </div>
  );
}
