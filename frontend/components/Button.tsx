import type { ComponentProps } from "react";

const styles = {
  primary: "bg-ink px-6 text-on-fill hover:opacity-85",
  secondary: "border border-field bg-page px-4 text-ink hover:bg-card",
  soft: "bg-page px-4 text-ink hover:bg-line/40",
  danger: "bg-danger px-4 text-on-fill hover:opacity-85",
  add: "px-3 text-sm text-muted hover:bg-card hover:text-ink",
  quiet: "px-3 text-ink underline underline-offset-4 hover:bg-card",
};

type Props = ComponentProps<"button"> & { look?: keyof typeof styles };

export function Button({ look = "secondary", className = "", ...rest }: Props) {
  return (
    <button
      type="button"
      className={`min-h-10 cursor-pointer rounded-lg font-medium transition-all duration-200 hover:-translate-y-px active:scale-[0.97] disabled:cursor-default disabled:opacity-60 disabled:hover:translate-y-0 disabled:active:scale-100 ${styles[look]} ${className}`}
      {...rest}
    />
  );
}
