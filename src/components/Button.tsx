import type { ButtonHTMLAttributes, PropsWithChildren } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "quiet";
  size?: "normal" | "small";
}

export function Button({
  children,
  variant = "primary",
  size = "normal",
  className = "",
  ...props
}: PropsWithChildren<ButtonProps>) {
  return (
    <button
      className={`button button-${variant} ${size === "small" ? "button-small" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
