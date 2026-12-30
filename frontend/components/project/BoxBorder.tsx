import { useId } from "react";

const whole = { width: "100%", height: "100%", rx: 8, fill: "none" };

// A dashed border that can be drawn, and that turns solid when it is filled in.
export function BoxBorder({ id, isSolid }: { id: string; isSolid: boolean }) {
  const maskId = useId();

  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute inset-[0.5px] h-[calc(100%-1px)] w-[calc(100%-1px)] overflow-visible stroke-field"
    >
      <mask
        id={maskId}
        maskUnits="userSpaceOnUse"
        x="-2"
        y="-2"
        width="200%"
        height="200%"
      >
        <rect
          {...whole}
          data-border={id}
          pathLength={1}
          strokeDasharray="1 2"
          stroke="white"
          strokeWidth={4}
        />
      </mask>
      <rect
        {...whole}
        mask={`url(#${maskId})`}
        strokeDasharray="4 4"
        className={`transition-opacity duration-300 ${isSolid ? "opacity-0" : ""}`}
      />
      <rect
        {...whole}
        pathLength={1}
        strokeDasharray="1 2"
        strokeDashoffset={isSolid ? 0 : 1}
        className={`stroke-ink transition-[stroke-dashoffset,opacity] duration-500 ${isSolid ? "" : "opacity-0"}`}
      />
    </svg>
  );
}
