import type { ComponentProps } from "react";

const paths = {
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  remove: "M6 6l12 12M18 6L6 18",
};

type Props = Omit<ComponentProps<"button">, "aria-label"> & {
  icon: keyof typeof paths;
  label: string;
};

export function IconButton({ icon, label, className = "", ...rest }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition duration-150 hover:bg-card hover:text-ink active:scale-95 aria-disabled:cursor-default aria-disabled:opacity-40 ${className}`}
      {...rest}
    >
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-5 fill-none stroke-current stroke-2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[icon]} />
      </svg>
    </button>
  );
}
