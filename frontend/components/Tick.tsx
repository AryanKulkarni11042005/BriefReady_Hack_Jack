export function Tick({ isDrawn = true }: { isDrawn?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="inline-block size-5 shrink-0 fill-none stroke-current stroke-[2.5]"
    >
      <path
        d="M5 13l4.5 4.5L19 7"
        pathLength={1}
        className={isDrawn ? "draw" : ""}
      />
    </svg>
  );
}
