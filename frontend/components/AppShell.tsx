"use client";

import { useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div
      className={
        sidebarOpen
          ? "lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]"
          : "lg:grid lg:grid-cols-[minmax(0,1fr)]"
      }
    >
      {/* Collapsing is only for wide screens: small ones keep the menu bar. */}
      <div className={sidebarOpen ? "contents" : "lg:hidden"}>
        <Sidebar onCollapse={() => setSidebarOpen(false)} />
      </div>
      {!sidebarOpen && (
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open sidebar"
          title="Open sidebar"
          className="fixed top-4 left-4 z-30 hidden h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-3 text-xs font-medium text-ink shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-page active:scale-95 lg:inline-flex"
        >
          <span aria-hidden="true">☰</span>
          <span>Menu</span>
        </button>
      )}
      <main id="content" tabIndex={-1} className="@container outline-none">
        {children}
      </main>
    </div>
  );
}
