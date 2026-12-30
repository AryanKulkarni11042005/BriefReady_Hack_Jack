import Link from "next/link";
import type { ReactNode } from "react";
import { pageWidth } from "./messageStyles";

export function PageMessage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={`${pageWidth} py-16`}>
      <h1 className="font-serif text-3xl font-semibold text-ink">{title}</h1>
      <div className="mt-4 space-y-4">{children}</div>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg border border-ink px-4 font-medium text-ink hover:bg-card"
      >
        Start a new brief
      </Link>
    </div>
  );
}
