import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, KeyRound, LogOut, Shield, ShieldOff, Trash2, UserMinus } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelHeader, PanelTitle } from "../ui/Panel";
import {
  adminSignOutUser,
  adminTwoStepOff,
  createResetCode,
  deleteAdminUser,
  fetchAdminUserDetails,
  fetchAdminUsers,
  setUserRole,
  type AdminUserDetail,
  type ResetCode,
} from "../../services/adminApi";
import { FilterSelect, IconAction, Notice, Pill, SearchBox, TABLE, TD, TH, timeAgo } from "./AdminUi";

type Row = AdminUserDetail & { you: boolean; mainAdmin: boolean };
type RoleFilter = "all" | "admin" | "user";
type PlanFilter = "all" | "free" | "trial" | "pro" | "enterprise";

const PLAN_TONE = { free: "neutral", trial: "warn", pro: "accent", enterprise: "good" } as const;

/**
 * Every account with its plan, usage and security status. Admins can change
 * roles, hand out a one-time password reset code (there's no email), end all of
 * someone's sessions, switch off two-step login for a locked-out user, or
 * delete an account. The server enforces the safety rules too: no changes to
 * yourself or the main admin, and at least one admin always remains.
 */
export function AdminUsersPanel() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reset, setReset] = useState<ResetCode | null>(null);
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<RoleFilter>("all");
  const [plan, setPlan] = useState<PlanFilter>("all");

  const load = useCallback(() => {
    Promise.all([fetchAdminUserDetails(), fetchAdminUsers()])
      .then(([details, basic]) => {
        const flags = new Map(basic.map((u) => [u.id, u]));
        setRows(
          details.map((d) => ({
            ...d,
            you: flags.get(d.id)?.you ?? false,
            mainAdmin: flags.get(d.id)?.mainAdmin ?? false,
          })),
        );
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load users."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter(
      (u) =>
        (role === "all" || u.role === role) &&
        (plan === "all" || u.plan === plan) &&
        (!q || `${u.name} ${u.email} ${u.company}`.toLowerCase().includes(q)),
    );
  }, [rows, query, role, plan]);

  async function act(user: Row, action: () => Promise<string | void>) {
    setBusyId(user.id);
    setError(null);
    setNotice(null);
    try {
      const done = await action();
      if (done) setNotice(done);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusyId(null);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the code is selectable on screen.
    }
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader className="flex-wrap gap-2">
        <PanelTitle>Users</PanelTitle>
        <span className="font-mono text-[14px] text-[var(--color-text-muted)]">
          {shown.length === rows.length ? `${rows.length} accounts` : `${shown.length} of ${rows.length} accounts`}
        </span>
      </PanelHeader>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, email or company" />
        <FilterSelect<RoleFilter>
          label="Role"
          value={role}
          onChange={setRole}
          options={[
            { value: "all", label: "All roles" },
            { value: "admin", label: "Admins" },
            { value: "user", label: "Users" },
          ]}
        />
        <FilterSelect<PlanFilter>
          label="Plan"
          value={plan}
          onChange={setPlan}
          options={[
            { value: "all", label: "All plans" },
            { value: "free", label: "Free" },
            { value: "trial", label: "Pro trial" },
            { value: "pro", label: "Pro" },
            { value: "enterprise", label: "Enterprise" },
          ]}
        />
      </div>

      {(error || notice || reset) && (
        <div className="flex flex-col gap-2 px-4 pt-3">
          {error && <Notice kind="error">{error}</Notice>}
          {notice && <Notice kind="info">{notice}</Notice>}
          {reset && (
            <div className="flex flex-col gap-2 rounded-sm border border-[var(--color-accent)] p-3">
              <p className="text-[14.5px] text-[var(--color-text-secondary)]">
                Reset code for <strong className="text-[var(--color-text-primary)]">{reset.email}</strong>. Give it to
                them; it works once and expires in {reset.validMinutes} minutes. They enter it on the &ldquo;Reset your
                password&rdquo; page.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded-xs bg-[var(--color-bg-raised)] px-2 py-1.5 font-mono text-[15px] text-[var(--color-text-primary)]">
                  {reset.code}
                </code>
                <Button size="sm" variant="secondary" onClick={() => void copyCode(reset.code)}>
                  <Copy size={16} strokeWidth={1.75} />
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setReset(null)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <p className="px-4 py-6 font-mono text-[15px] text-[var(--color-text-muted)]">Loading&hellip;</p>
      ) : shown.length === 0 ? (
        <p className="px-4 py-6 text-[14.5px] text-[var(--color-text-muted)]">No accounts match these filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`${TABLE} min-w-[920px]`}>
            <thead>
              <tr>
                <th className={TH}>Account</th>
                <th className={TH}>Plan</th>
                <th className={`${TH} text-right`}>Services</th>
                <th className={TH}>Two-step</th>
                <th className={TH}>Last sign-in</th>
                <th className={TH}>Joined</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((u) => {
                const locked = u.you || u.mainAdmin;
                const busy = busyId === u.id;
                return (
                  <tr key={u.id} className="transition-colors hover:bg-[var(--color-bg-raised)]/40">
                    <td className={TD}>
                      <div className="flex flex-wrap items-center gap-1.5 font-medium text-[var(--color-text-primary)]">
                        {u.name}
                        {u.role === "admin" && <Pill tone="accent">Admin</Pill>}
                        {u.you && <Pill>You</Pill>}
                        {u.mainAdmin && <Pill>Main admin</Pill>}
                      </div>
                      <div className="font-mono text-[13.5px] text-[var(--color-text-muted)]">{u.email}</div>
                      {u.company && <div className="text-[13.5px] text-[var(--color-text-muted)]">{u.company}</div>}
                    </td>
                    <td className={TD}>
                      <Pill tone={PLAN_TONE[u.plan]}>{u.plan}</Pill>
                    </td>
                    <td className={`${TD} text-right font-mono`}>{u.services}</td>
                    <td className={TD}>{u.twoStep ? <Pill tone="good">On</Pill> : <Pill>Off</Pill>}</td>
                    <td className={TD} title={u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : undefined}>
                      {timeAgo(u.lastLoginAt)}
                    </td>
                    <td className={TD} title={new Date(u.createdAt).toLocaleString()}>
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td className={`${TD} text-right`}>
                      <div className="inline-flex items-center gap-0.5">
                        <IconAction
                          icon={u.role === "admin" ? UserMinus : Shield}
                          label={
                            locked
                              ? "You can't change this account's role"
                              : u.role === "admin"
                                ? `Make ${u.name} a normal user`
                                : `Make ${u.name} an admin`
                          }
                          disabled={busy || locked}
                          onClick={() => {
                            const next = u.role === "admin" ? "user" : "admin";
                            if (!window.confirm(`Make ${u.email} ${next === "admin" ? "an admin" : "a normal user"}?`)) return;
                            void act(u, async () => {
                              await setUserRole(u.id, next);
                              return `${u.email} is now ${next === "admin" ? "an admin" : "a normal user"}.`;
                            });
                          }}
                        />
                        <IconAction
                          icon={KeyRound}
                          label={
                            u.mainAdmin && !u.you
                              ? "Only the main admin can reset this password"
                              : `Create a password reset code for ${u.name}`
                          }
                          disabled={busy || (u.mainAdmin && !u.you)}
                          onClick={() =>
                            void act(u, async () => {
                              setReset(await createResetCode(u.id));
                            })
                          }
                        />
                        <IconAction
                          icon={LogOut}
                          label={u.you ? "Use Settings to sign yourself out everywhere" : `Sign ${u.name} out everywhere`}
                          disabled={busy || u.you}
                          onClick={() => {
                            if (!window.confirm(`End every session of ${u.email}? They will have to sign in again.`)) return;
                            void act(u, async () => {
                              await adminSignOutUser(u.id);
                              return `${u.email} has been signed out everywhere.`;
                            });
                          }}
                        />
                        <IconAction
                          icon={ShieldOff}
                          label={u.twoStep ? `Switch off two-step login for ${u.name}` : "Two-step login is already off"}
                          disabled={busy || !u.twoStep || locked}
                          onClick={() => {
                            if (
                              !window.confirm(
                                `Switch off two-step login for ${u.email}? Only do this after checking it's really them. They'll be signed out and can turn it on again in Settings.`,
                              )
                            )
                              return;
                            void act(u, async () => {
                              await adminTwoStepOff(u.id);
                              return `Two-step login is off for ${u.email}.`;
                            });
                          }}
                        />
                        <IconAction
                          icon={Trash2}
                          danger
                          label={locked ? "You can't delete this account" : `Delete ${u.name}`}
                          disabled={busy || locked}
                          onClick={() => {
                            if (
                              !window.confirm(
                                `Delete the account of ${u.name} (${u.email}) with all of its services and history? This can't be undone.`,
                              )
                            )
                              return;
                            void act(u, async () => {
                              await deleteAdminUser(u.id);
                              return `Deleted ${u.email}.`;
                            });
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
