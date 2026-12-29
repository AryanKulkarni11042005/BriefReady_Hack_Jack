"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { about } from "@/lib/about";
import { usesFakeData } from "@/lib/api";
import { canLeave } from "@/lib/leaveWarning";
import { useRecentProjects } from "@/lib/recentProjects";
import { ThemeToggle } from "./ThemeToggle";

export const NEW_BRIEF_EVENT = "briefready:new-brief";

export function Sidebar() {
  const pathname = usePathname();
  const { projects, isBlocked } = useRecentProjects();
  const [isOpen, setIsOpen] = useState(false);

  function handleNavigate(event: { preventDefault: () => void }) {
    if (!canLeave()) return event.preventDefault();
    setIsOpen(false);
  }

  function handleNewBrief(event: { preventDefault: () => void }) {
    if (!canLeave()) return event.preventDefault();
    setIsOpen(false);
    window.dispatchEvent(new Event(NEW_BRIEF_EVENT));
  }

  return (
    <div className="border-b border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3 lg:pt-6">
        <Link
          href="/"
          onNavigate={handleNavigate}
          className="font-serif text-xl font-semibold text-brand"
        >
          BriefReady
        </Link>
        {usesFakeData && (
          <span className="rounded border border-unclear px-2 py-0.5 text-sm text-unclear">
            Sample data
          </span>
        )}
        <ThemeToggle />
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="menu"
          onClick={() => setIsOpen(!isOpen)}
          className="min-h-11 cursor-pointer rounded-lg border border-brand px-4 font-medium text-brand lg:hidden"
        >
          {isOpen ? "Close menu" : "Menu"}
        </button>
      </div>

      <nav
        id="menu"
        aria-label="Projects"
        onKeyDown={(event) => event.key === "Escape" && setIsOpen(false)}
        className={`px-4 pb-4 lg:flex lg:grow lg:flex-col ${isOpen ? "" : "hidden"}`}
      >
        <Link
          href="/"
          onNavigate={handleNewBrief}
          className="flex min-h-11 items-center justify-center rounded-lg bg-brand px-4 font-medium text-on-fill hover:bg-confirmed"
        >
          New brief
        </Link>

        <h2 className="mt-6 font-medium">Recent projects</h2>
        {projects.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Projects you analyse will appear here.
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {projects.map(({ id, title }) => {
              const href = `/projects/${encodeURIComponent(id)}`;
              const isCurrent = pathname === href;
              return (
                <li key={id}>
                  <Link
                    href={href}
                    prefetch={false}
                    onNavigate={handleNavigate}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`block truncate rounded-lg px-3 py-2.5 hover:bg-card ${isCurrent ? "bg-card font-medium text-brand" : ""}`}
                  >
                    {title}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-3 text-sm text-muted">
          {isBlocked
            ? "Your browser is blocking storage, so this list disappears when you close the page."
            : "Saved in this browser"}
        </p>

        <div className="mt-auto pt-6">
          <Link
            href="/about"
            onNavigate={handleNavigate}
            aria-current={pathname === "/about" ? "page" : undefined}
            className="inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4 hover:text-brand"
          >
            {about.sidebarLink}
          </Link>
        </div>
      </nav>
    </div>
  );
}
