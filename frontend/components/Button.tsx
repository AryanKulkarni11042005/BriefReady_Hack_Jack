import type { ComponentProps } from "react";

const styles = {
  primary: "bg-brand px-6 text-on-fill hover:bg-confirmed",
  secondary: "border border-brand bg-page px-4 text-brand hover:bg-card",
  danger: "bg-missing px-4 text-on-fill hover:opacity-90",
  quiet: "px-3 text-brand underline underline-offset-4 hover:bg-card",
};

type Props = ComponentProps<"button"> & { look?: keyof typeof styles };

export function Button({ look = "secondary", className = "", ...rest }: Props) {
  return (
    <button
      type="button"
      className={`min-h-11 cursor-pointer rounded-lg font-medium disabled:cursor-default disabled:opacity-60 ${styles[look]} ${className}`}
      {...rest}
    />
  );
}
