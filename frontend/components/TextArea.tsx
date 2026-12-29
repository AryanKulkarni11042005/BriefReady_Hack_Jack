import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"textarea">, "value" | "onChange"> & {
  value: string;
  onChange: (text: string) => void;
  singleLine?: boolean;
};

// Grows with its text. Browsers without field-sizing use the estimated rows.
export function TextArea({
  value,
  onChange,
  singleLine = false,
  className = "",
  ...rest
}: Props) {
  const rows = value
    .split("\n")
    .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / 55)), 0);

  return (
    <textarea
      rows={rows}
      value={value}
      onChange={(event) => {
        const text = event.target.value;
        onChange(singleLine ? text.replace(/\s*\n\s*/g, " ") : text);
      }}
      className={`block field-sizing-content w-full min-w-0 resize-none rounded-lg border border-field bg-page px-3 py-2 ${className}`}
      {...rest}
    />
  );
}
