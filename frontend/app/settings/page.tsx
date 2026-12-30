"use client";

import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { pageWidth } from "@/components/messageStyles";
import { PasswordStrength } from "@/components/PasswordStrength";
import {
  deleteAllAccountProjects,
  notifyProjectsChanged,
  saveLocalProjectToCloud,
} from "@/lib/api";
import { getKnownAccounts, useAuth } from "@/lib/auth";
import {
  clearGuestProjects,
  getGuestProjects,
  useGuestProjectSummaries,
} from "@/lib/guestStore";

type ModalKind =
  | null
  | "name"
  | "password"
  | "sync"
  | "clear-local"
  | "delete-account";

function SettingsModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="rise w-full max-w-md rounded-2xl bg-page p-6 text-ink shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-serif text-xl font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cursor-pointer rounded-md px-2 py-1 text-sm text-muted hover:bg-card hover:text-ink"
          >
            ✕
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

function SettingRow({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink">{title}</p>
        <p className="mt-0.5 text-xs text-muted">{description}</p>
      </div>
      <div className="w-full shrink-0 sm:w-44">{action}</div>
    </div>
  );
}

export default function SettingsPage() {
  const {
    mode,
    userEmail,
    userName,
    isConfigured,
    updateUserName,
    verifyCurrentPassword,
    updatePassword,
    signOut,
  } = useAuth();
  const { projects: guestProjects } = useGuestProjectSummaries();

  const [openModal, setOpenModal] = useState<ModalKind>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  // Profile name
  const [nameInput, setNameInput] = useState(userName ?? "");
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  // Change password
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [showNewPass, setShowNewPass] = useState(false);
  const [passErr, setPassErr] = useState<string | null>(null);
  const [savingPass, setSavingPass] = useState(false);

  // Delete account history
  const [delAccountPass, setDelAccountPass] = useState("");
  const [delAccountErr, setDelAccountErr] = useState<string | null>(null);
  const [deletingAccount, setDeletingAccount] = useState(false);

  // Sync guest projects
  const [knownAccounts] = useState(() => getKnownAccounts());
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [selectedAccountEmail, setSelectedAccountEmail] = useState(
    () => userEmail ?? getKnownAccounts()[0]?.email ?? "",
  );
  const [targetPassword, setTargetPassword] = useState("");
  const [syncErr, setSyncErr] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  function closeModal() {
    setOpenModal(null);
    setNameErr(null);
    setPassErr(null);
    setDelAccountErr(null);
    setSyncErr(null);
  }

  function isSelected(id: string): boolean {
    return selectedIds[id] ?? true;
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameErr(null);
    setSavingName(true);
    const res = await updateUserName(nameInput);
    setSavingName(false);
    if (res.error) {
      setNameErr(res.error);
      return;
    }
    setBanner({ ok: true, text: "Display name updated." });
    closeModal();
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassErr(null);
    setSavingPass(true);
    const res = await updatePassword(curPass, newPass);
    setSavingPass(false);
    if (res.error) {
      setPassErr(res.error);
      return;
    }
    setCurPass("");
    setNewPass("");
    setBanner({ ok: true, text: "Password updated." });
    closeModal();
  }

  function handleClearLocal() {
    clearGuestProjects();
    notifyProjectsChanged();
    setBanner({ ok: true, text: "Local browser history deleted." });
    closeModal();
  }

  async function handleDeleteAccountHistory(e: React.FormEvent) {
    e.preventDefault();
    setDelAccountErr(null);
    setDeletingAccount(true);
    const check = await verifyCurrentPassword(delAccountPass);
    if (check.error) {
      setDeletingAccount(false);
      setDelAccountErr(check.error);
      return;
    }
    try {
      await deleteAllAccountProjects();
      setDelAccountPass("");
      setBanner({
        ok: true,
        text: "All projects in your account have been deleted.",
      });
      closeModal();
    } catch {
      setDelAccountErr("Could not delete account history. Please try again.");
    } finally {
      setDeletingAccount(false);
    }
  }

  async function handleSyncProjects(e: React.FormEvent) {
    e.preventDefault();
    setSyncErr(null);
    const allLocal = getGuestProjects();
    const toSync = allLocal.filter((p) => p.id && isSelected(p.id));
    if (toSync.length === 0) {
      setSyncErr("Select at least one project to sync.");
      return;
    }
    if (!selectedAccountEmail) {
      setSyncErr("Select an account to sync to.");
      return;
    }
    if (!targetPassword) {
      setSyncErr("Enter the password to confirm.");
      return;
    }

    setSyncing(true);
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
      if (!url || !key) {
        setSyncErr("Supabase is not configured.");
        setSyncing(false);
        return;
      }
      const verifyClient = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await verifyClient.auth.signInWithPassword({
        email: selectedAccountEmail,
        password: targetPassword,
      });
      if (error || !data.session) {
        setSyncErr("Incorrect password for that account.");
        setSyncing(false);
        return;
      }

      const token = data.session.access_token;
      const syncedIds: string[] = [];
      for (const proj of toSync) {
        await saveLocalProjectToCloud(proj, token);
        if (proj.id) syncedIds.push(proj.id);
      }
      setTargetPassword("");
      setBanner({
        ok: true,
        text: `Synced ${syncedIds.length} ${syncedIds.length === 1 ? "project" : "projects"} to ${selectedAccountEmail}.`,
      });
      closeModal();
    } catch {
      setSyncErr("Failed to sync one or more projects. Please try again.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className={`${pageWidth} max-w-2xl! py-8 lg:py-12`}>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-serif text-2xl font-semibold text-ink">Settings</h1>
        <Link
          href="/"
          className="text-xs text-muted underline underline-offset-4 hover:text-ink"
        >
          Back to BriefReady
        </Link>
      </div>

      {banner && (
        <p
          role="status"
          className={`mt-4 rounded-xl bg-card px-4 py-3 text-sm font-medium ${
            banner.ok ? "text-confirmed" : "text-danger"
          }`}
        >
          {banner.text}
        </p>
      )}

      {mode === "judge" && (
        <section className="mt-6 rounded-2xl bg-card p-5">
          <h2 className="text-base font-semibold text-ink">Judge session</h2>
          <p className="mt-1 text-sm text-muted">
            You are using an anonymous judge account. Sign up with email and
            password to manage profile settings or keep projects permanently.
          </p>
        </section>
      )}

      {mode === "user" && (
        <div className="mt-6 space-y-5">
          <section className="rounded-2xl bg-card p-5">
            <h2 className="mb-3 text-[11px] font-medium tracking-wide text-muted uppercase">
              Profile &amp; Security
            </h2>
            <div className="divide-y divide-line">
              <SettingRow
                title="Display name"
                description={userName || userEmail || "No display name set"}
                action={
                  <Button
                    look="soft"
                    className="min-h-9! w-full text-xs"
                    onClick={() => {
                      setNameInput(userName ?? "");
                      setOpenModal("name");
                    }}
                  >
                    Edit
                  </Button>
                }
              />
              <SettingRow
                title="Password"
                description="Update the password for your account"
                action={
                  <Button
                    look="soft"
                    className="min-h-9! w-full text-xs"
                    onClick={() => setOpenModal("password")}
                  >
                    Change password
                  </Button>
                }
              />
            </div>
          </section>

          <section className="rounded-2xl bg-card p-5">
            <h2 className="mb-3 text-[11px] font-medium tracking-wide text-muted uppercase">
              History &amp; Sync
            </h2>
            <div className="divide-y divide-line">
              {guestProjects.length > 0 && (
                <SettingRow
                  title="Sync guest projects"
                  description={`${guestProjects.length} local ${guestProjects.length === 1 ? "project" : "projects"} ready to upload`}
                  action={
                    <Button
                      look="primary"
                      className="min-h-9! w-full text-xs"
                      onClick={() => setOpenModal("sync")}
                    >
                      Sync to account
                    </Button>
                  }
                />
              )}
              <SettingRow
                title="Local browser history"
                description={`${guestProjects.length} local ${guestProjects.length === 1 ? "project" : "projects"} stored in this browser`}
                action={
                  <Button
                    look="soft"
                    className="min-h-9! w-full text-xs"
                    disabled={guestProjects.length === 0}
                    onClick={() => setOpenModal("clear-local")}
                  >
                    Delete local history
                  </Button>
                }
              />
              <SettingRow
                title="Account history"
                description="Permanently delete all projects saved in Supabase"
                action={
                  <Button
                    look="danger"
                    className="min-h-9! w-full text-xs"
                    onClick={() => setOpenModal("delete-account")}
                  >
                    Delete account history
                  </Button>
                }
              />
            </div>
          </section>
        </div>
      )}

      {mode === "guest" && (
        <div className="mt-6 space-y-5">
          <section className="rounded-2xl bg-card p-5">
            <h2 className="mb-3 text-[11px] font-medium tracking-wide text-muted uppercase">
              Account
            </h2>
            <SettingRow
              title="Sign in or create an account"
              description="Sync projects to the cloud across devices"
              action={
                <Button
                  look="primary"
                  className="min-h-9! w-full text-xs"
                  onClick={() => void signOut()}
                >
                  Sign In / Sign Up
                </Button>
              }
            />
          </section>

          <section className="rounded-2xl bg-card p-5">
            <h2 className="mb-3 text-[11px] font-medium tracking-wide text-muted uppercase">
              Local History &amp; Sync
            </h2>
            <div className="divide-y divide-line">
              {guestProjects.length > 0 && (
                <SettingRow
                  title="Sync guest projects"
                  description="Upload selected local projects to a signed-in account"
                  action={
                    <Button
                      look="primary"
                      className="min-h-9! w-full text-xs"
                      onClick={() => setOpenModal("sync")}
                    >
                      Sync to account
                    </Button>
                  }
                />
              )}
              <SettingRow
                title="Browser history"
                description={`${guestProjects.length} local ${guestProjects.length === 1 ? "project" : "projects"} stored in this browser`}
                action={
                  <Button
                    look="soft"
                    className="min-h-9! w-full text-xs"
                    disabled={guestProjects.length === 0}
                    onClick={() => setOpenModal("clear-local")}
                  >
                    Delete history
                  </Button>
                }
              />
            </div>
          </section>
        </div>
      )}

      {openModal === "name" && (
        <SettingsModal title="Edit display name" onClose={closeModal}>
          <form onSubmit={handleSaveName} className="space-y-3">
            <input
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Your name"
              autoFocus
              className="min-h-10 w-full rounded-lg border border-line bg-page px-3 text-sm text-ink focus:border-ink focus:outline-none"
            />
            {nameErr && (
              <p role="alert" className="text-xs font-medium text-danger">
                {nameErr}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button onClick={closeModal}>Cancel</Button>
              <Button type="submit" look="primary" disabled={savingName}>
                {savingName ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </SettingsModal>
      )}

      {openModal === "password" && (
        <SettingsModal title="Change password" onClose={closeModal}>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label
                htmlFor="modal-cur-pass"
                className="block text-sm font-medium text-ink"
              >
                Current password
              </label>
              <input
                id="modal-cur-pass"
                type="password"
                autoComplete="current-password"
                value={curPass}
                onChange={(e) => setCurPass(e.target.value)}
                autoFocus
                className="mt-1 min-h-10 w-full rounded-lg border border-line bg-page px-3 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="modal-new-pass"
                className="block text-sm font-medium text-ink"
              >
                New password
              </label>
              <div className="relative mt-1">
                <input
                  id="modal-new-pass"
                  type={showNewPass ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="min-h-10 w-full rounded-lg border border-line bg-page pr-16 pl-3 text-sm text-ink focus:border-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((p) => !p)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer px-2 py-1 text-xs font-medium text-muted hover:text-ink"
                >
                  {showNewPass ? "Hide" : "Show"}
                </button>
              </div>
              {newPass.length > 0 && (
                <PasswordStrength password={newPass} email={userEmail ?? ""} />
              )}
            </div>
            {passErr && (
              <p role="alert" className="text-xs font-medium text-danger">
                {passErr}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <Button onClick={closeModal}>Cancel</Button>
              <Button type="submit" look="primary" disabled={savingPass}>
                {savingPass ? "Updating..." : "Update password"}
              </Button>
            </div>
          </form>
        </SettingsModal>
      )}

      {openModal === "clear-local" && (
        <SettingsModal title="Delete local history?" onClose={closeModal}>
          <p className="text-sm text-muted">
            This will remove all {guestProjects.length} local{" "}
            {guestProjects.length === 1 ? "project" : "projects"} stored in this
            browser.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button onClick={closeModal}>Cancel</Button>
            <Button look="danger" onClick={handleClearLocal}>
              Delete local history
            </Button>
          </div>
        </SettingsModal>
      )}

      {openModal === "delete-account" && (
        <SettingsModal title="Delete account history?" onClose={closeModal}>
          <p className="text-sm text-muted">
            This permanently deletes all projects saved in your Supabase
            account. Enter your password to confirm.
          </p>
          <form onSubmit={handleDeleteAccountHistory} className="mt-4 space-y-3">
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Confirm your password"
              value={delAccountPass}
              onChange={(e) => setDelAccountPass(e.target.value)}
              autoFocus
              className="min-h-10 w-full rounded-lg border border-line bg-page px-3 text-sm text-ink focus:border-danger focus:outline-none"
            />
            {delAccountErr && (
              <p role="alert" className="text-xs font-medium text-danger">
                {delAccountErr}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button onClick={closeModal}>Cancel</Button>
              <Button
                type="submit"
                look="danger"
                disabled={deletingAccount || !delAccountPass}
              >
                {deletingAccount ? "Deleting..." : "Delete all projects"}
              </Button>
            </div>
          </form>
        </SettingsModal>
      )}

      {openModal === "sync" && (
        <SettingsModal title="Sync guest projects" onClose={closeModal}>
          <form onSubmit={handleSyncProjects} className="space-y-4">
            <ul className="max-h-44 space-y-2 overflow-y-auto rounded-xl bg-card p-3">
              {guestProjects.map((p) => (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={isSelected(p.id)}
                      onChange={() =>
                        setSelectedIds((prev) => ({
                          ...prev,
                          [p.id]: !isSelected(p.id),
                        }))
                      }
                      className="h-4 w-4 accent-ink"
                    />
                    <span className="truncate font-medium text-ink">
                      {p.title}
                    </span>
                  </label>
                </li>
              ))}
            </ul>

            {knownAccounts.length === 0 ? (
              <div className="space-y-2 rounded-xl bg-card p-3 text-sm text-muted">
                <p>No signed-in accounts found on this browser yet.</p>
                <Button onClick={() => void signOut()}>Sign In / Sign Up</Button>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-ink">
                    Destination account
                  </p>
                  <ul className="space-y-1.5 rounded-xl bg-card p-3">
                    {knownAccounts.map((acc) => (
                      <li key={acc.email}>
                        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                          <input
                            type="radio"
                            name="sync-account"
                            checked={selectedAccountEmail === acc.email}
                            onChange={() => setSelectedAccountEmail(acc.email)}
                            className="h-4 w-4 accent-ink"
                          />
                          <span className="truncate text-ink">
                            {acc.name ? `${acc.name} (${acc.email})` : acc.email}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <label
                    htmlFor="modal-sync-pass"
                    className="block text-sm font-medium text-ink"
                  >
                    Confirm password for {selectedAccountEmail}
                  </label>
                  <input
                    id="modal-sync-pass"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter password to confirm"
                    value={targetPassword}
                    onChange={(e) => setTargetPassword(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-lg border border-line bg-page px-3 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </div>
              </>
            )}

            {syncErr && (
              <p role="alert" className="text-xs font-medium text-danger">
                {syncErr}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button onClick={closeModal}>Cancel</Button>
              {knownAccounts.length > 0 && (
                <Button
                  type="submit"
                  look="primary"
                  disabled={syncing || !isConfigured || !targetPassword}
                >
                  {syncing ? "Syncing..." : "Sync selected"}
                </Button>
              )}
            </div>
          </form>
        </SettingsModal>
      )}
    </div>
  );
}
