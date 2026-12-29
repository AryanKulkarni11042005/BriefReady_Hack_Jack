import Link from "next/link";
import type { ReactNode } from "react";

export function PageMessage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="font-serif text-3xl font-semibold text-brand">{title}</h1>
      <div className="mt-4 space-y-4">{children}</div>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-lg border border-brand px-4 font-medium text-brand hover:bg-card"
      >
        Start a new brief
      </Link>
    </div>
  );
}
