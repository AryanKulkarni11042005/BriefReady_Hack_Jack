import type { ComponentProps } from "react";

const looks = {
  field: "rounded-lg border border-field bg-page px-3 py-2",
  plain:
    "rounded-lg bg-transparent px-2 py-2.5 transition-colors duration-150 hover:bg-card focus:bg-card",
  heading:
    "rounded-lg border border-transparent bg-transparent px-2 py-1 font-serif text-3xl leading-tight font-semibold hover:border-line focus:border-field",
};

type Props = Omit<ComponentProps<"textarea">, "value" | "onChange"> & {
  value: string;
  onChange: (text: string) => void;
  singleLine?: boolean;
  look?: keyof typeof looks;
};

// Grows with its text. Browsers without field-sizing use the estimated rows.
export function TextArea({
  value,
  onChange,
  singleLine = false,
  look = "field",
  className = "",
  ...rest
}: Props) {
  const rows = value
    .split("\n")
    .reduce(
      (total, line) => total + Math.max(1, Math.ceil(line.length / 55)),
      0,
    );

  return (
    <textarea
      rows={rows}
      value={value}
      onChange={(event) => {
        const text = event.target.value;
        onChange(singleLine ? text.replace(/\s*\n\s*/g, " ") : text);
      }}
      className={`block field-sizing-content w-full min-w-0 resize-none ${looks[look]} ${className}`}
      {...rest}
    />
  );
}
