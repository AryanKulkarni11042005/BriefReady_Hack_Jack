"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { about } from "@/lib/about";
import { usesFakeData } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { fillExample } from "@/lib/draft";
import { examples } from "@/lib/examples";
import { canLeave } from "@/lib/leaveWarning";
import { useRecentProjects } from "@/lib/recentProjects";
import { Button } from "./Button";
import { ThemeToggle } from "./ThemeToggle";

export const NEW_BRIEF_EVENT = "briefready:new-brief";
export const FILL_EXAMPLE_EVENT = "briefready:fill-example";

export function Sidebar({ onCollapse }: { onCollapse?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { mode, userEmail, userName, isAnonymous, signOut } = useAuth();
  const { projects, isBlocked, isGuest } = useRecentProjects();
  const drawer = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [confirmJudgeLogout, setConfirmJudgeLogout] = useState(false);

  // The drawer is only for small screens, so a wider window closes it.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => drawer.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  function openDrawer() {
    drawer.current?.showModal();
    setIsOpen(true);
  }

  function closeDrawer() {
    drawer.current?.close();
  }

  function handleTemplateClick(message: string) {
    if (!canLeave()) return;
    fillExample(message);
    setTemplatesOpen(false);
    closeDrawer();
    if (pathname !== "/") router.push("/");
    window.dispatchEvent(
      new CustomEvent(FILL_EXAMPLE_EVENT, { detail: message }),
    );
  }

  function handleNavigate(event: { preventDefault: () => void }) {
    if (!canLeave()) return event.preventDefault();
    closeDrawer();
  }

  function handleNewBrief(event: { preventDefault: () => void }) {
    if (!canLeave()) return event.preventDefault();
    closeDrawer();
    window.dispatchEvent(new Event(NEW_BRIEF_EVENT));
  }

  async function performSignOut() {
    setConfirmJudgeLogout(false);
    closeDrawer();
    await signOut();
    router.push("/");
  }

  function handleLogoutClick() {
    if (!canLeave()) return;
    if (isAnonymous) {
      setConfirmJudgeLogout(true);
      return;
    }
    void performSignOut();
  }

  const accountLabel =
    mode === "judge"
      ? "Judge session"
      : mode === "guest"
        ? "Guest (browser only)"
        : userName || userEmail || "Signed in";

  // Shown in the sidebar on wide screens and in the drawer on small ones.
  const projectLinks = (
    <>
      <Link
        href="/"
        onNavigate={handleNewBrief}
        className="flex min-h-11 items-center justify-center rounded-lg border border-field px-4 font-medium hover:bg-card"
      >
        New brief
      </Link>

      <h2 className="mt-6 font-medium">
        {isGuest ? "Recent projects" : "Your projects"}
      </h2>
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
                  className={`block truncate rounded-lg px-3 py-2.5 hover:bg-card ${isCurrent ? "bg-card font-medium text-ink" : ""}`}
                >
                  {title}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-sm text-muted">
        {isGuest
          ? isBlocked
            ? "Your browser is blocking storage, so this list disappears when you close the page."
            : "Saved in this browser (Guest)"
          : "Synced to your account"}
      </p>
    </>
  );

  const accountLinks = (
    <>
      {mode === "user" && !usesFakeData && (
        <div className="space-y-1.5">
          <button
            type="button"
            aria-expanded={templatesOpen}
            onClick={() => setTemplatesOpen((prev) => !prev)}
            className="flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3 text-sm font-medium text-ink transition-colors duration-200 hover:bg-card"
          >
            <span>Try a template</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4 text-ink"
              aria-hidden="true"
            >
              <line x1="5" y1="12" x2="19" y2="12" />
              {!templatesOpen && <line x1="12" y1="5" x2="12" y2="19" />}
            </svg>
          </button>
          {templatesOpen && (
            <ul className="space-y-1 pl-2">
              {examples.map((example) => (
                <li key={example.name}>
                  <button
                    type="button"
                    onClick={() => handleTemplateClick(example.message)}
                    className="block w-full cursor-pointer truncate rounded-lg px-3 py-2 text-left text-sm text-muted transition-colors duration-200 hover:bg-card hover:text-ink"
                  >
                    {example.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <p className="truncate text-sm text-muted" title={accountLabel}>
        {accountLabel}
      </p>

      {(mode === "guest" || mode === "user" || mode === "judge") &&
        !usesFakeData && (
          <Link
            href="/settings"
            onNavigate={handleNavigate}
            aria-current={pathname === "/settings" ? "page" : undefined}
            className={`flex min-h-10 items-center justify-center rounded-lg border border-field bg-page px-4 text-sm font-medium transition-all duration-200 hover:-translate-y-px hover:bg-card active:scale-[0.97] ${
              pathname === "/settings" ? "bg-card text-ink" : "text-ink"
            }`}
          >
            Settings
          </Link>
        )}

      {confirmJudgeLogout ? (
        <div
          role="alert"
          className="rounded-lg border border-danger bg-card p-3 text-sm"
        >
          <p className="font-medium text-danger">
            An anonymous judge account cannot be opened again after logging out.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => setConfirmJudgeLogout(false)}>Stay</Button>
            <Button look="danger" onClick={performSignOut}>
              Log out anyway
            </Button>
          </div>
        </div>
      ) : (
        <Button onClick={handleLogoutClick} className="w-full text-sm">
          {isGuest ? "Exit" : "Log out"}
        </Button>
      )}

      <Link
        href="/about"
        onNavigate={handleNavigate}
        aria-current={pathname === "/about" ? "page" : undefined}
        className="inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4 hover:text-ink"
      >
        {about.sidebarLink}
      </Link>
    </>
  );

  return (
    <div className="border-b border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0">
      <div className="flex items-center justify-between gap-2 px-4 py-3 lg:pt-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            onClick={openDrawer}
            className="-ml-2 flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-card active:scale-95 lg:hidden"
          >
            <MenuIcon path="M4 6h16M4 12h16M4 18h16" />
          </button>
          <Link
            href="/"
            onNavigate={handleNavigate}
            className="text-lg font-semibold text-ink"
          >
            BriefReady
          </Link>
          {usesFakeData && (
            <span className="rounded border border-field px-2 py-0.5 text-sm text-muted">
              Sample data
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-ink transition-all duration-200 hover:-translate-y-px hover:bg-card active:scale-95 lg:inline-flex"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <polyline points="11 17 6 12 11 7" />
                <polyline points="18 17 13 12 18 7" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <nav
        aria-label="Projects"
        className="hidden px-4 pb-4 lg:flex lg:grow lg:flex-col"
      >
        {projectLinks}
        <div className="mt-auto space-y-3 pt-6">{accountLinks}</div>
      </nav>

      <dialog
        id="menu"
        ref={drawer}
        aria-label="Menu"
        onClose={() => setIsOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDrawer();
        }}
        className="drawer m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-line bg-page text-ink lg:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between py-2 pr-2 pl-4">
            <span className="text-lg font-semibold">BriefReady</span>
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeDrawer}
              className="flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-card active:scale-95"
            >
              <MenuIcon path="M6 6l12 12M18 6L6 18" />
            </button>
          </div>
          <nav
            aria-label="Projects"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-4"
          >
            {projectLinks}
          </nav>
          <div className="max-h-[60%] shrink-0 space-y-3 overflow-y-auto overscroll-contain border-t border-line px-4 pt-4 pb-2">
            {accountLinks}
          </div>
        </div>
      </dialog>
    </div>
  );
}

function MenuIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-6 fill-none stroke-current stroke-2"
      strokeLinecap="round"
    >
      <path d={path} />
    </svg>
  );
}
