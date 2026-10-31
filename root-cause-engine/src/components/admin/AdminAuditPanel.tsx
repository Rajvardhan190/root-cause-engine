import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelHeader, PanelTitle } from "../ui/Panel";
import { fetchAudit, type AuditEntry } from "../../services/adminApi";
import { FilterSelect, Notice, Pill, SearchBox, TABLE, TD, TH, downloadCsv, timeAgo } from "./AdminUi";

const ACTION_LABEL: Record<string, string> = {
  USER_ROLE_CHANGED: "Changed a role",
  USER_DELETED: "Deleted a user",
  RESET_CODE_CREATED: "Created a reset code",
  USER_SIGNED_OUT: "Signed a user out",
  TWO_STEP_RESET: "Switched off two-step login",
  PROJECT_DELETED: "Deleted a project",
  HISTORY_PRUNED: "Cleaned up history",
  CHECK_ALL_TRIGGERED: "Ran all checks",
};

/** Destructive or security-sensitive actions stand out in the list. */
const SENSITIVE = new Set(["USER_DELETED", "PROJECT_DELETED", "TWO_STEP_RESET", "USER_ROLE_CHANGED"]);

/** The record of everything admins changed: who, what, to what, and when. Searchable and exportable. */
export function AdminAuditPanel() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("all");

  const load = useCallback(() => {
    fetchAudit(200)
      .then((list) => {
        setEntries(list);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the log."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useMemo(() => [...new Set(entries.map((e) => e.action))].sort(), [entries]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) =>
        (action === "all" || e.action === action) &&
        (!q || `${e.actor} ${e.target ?? ""} ${e.detail ?? ""}`.toLowerCase().includes(q)),
    );
  }, [entries, query, action]);

  function exportCsv() {
    downloadCsv(
      `audit-log-${new Date().toISOString().slice(0, 10)}.csv`,
      ["When", "Admin", "Action", "Target", "Detail"],
      shown.map((e) => [e.at, e.actor, ACTION_LABEL[e.action] ?? e.action, e.target, e.detail]),
    );
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader className="flex-wrap gap-2">
        <PanelTitle>Audit log</PanelTitle>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={load}>
            <RefreshCw size={16} strokeWidth={1.75} />
            Refresh
          </Button>
          <Button size="sm" variant="secondary" onClick={exportCsv} disabled={shown.length === 0}>
            <Download size={16} strokeWidth={1.75} />
            Export CSV
          </Button>
        </div>
      </PanelHeader>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Search admin, target or detail" />
        <FilterSelect<string>
          label="Action"
          value={action}
          onChange={setAction}
          options={[
            { value: "all", label: "All actions" },
            ...actions.map((a) => ({ value: a, label: ACTION_LABEL[a] ?? a })),
          ]}
        />
        <span className="ml-auto font-mono text-[14.5px] text-[var(--color-text-muted)]">
          {shown.length} of {entries.length} · newest 200
        </span>
      </div>

      {error && (
        <div className="px-4 pt-3">
          <Notice kind="error">{error}</Notice>
        </div>
      )}

      {loading ? (
        <p className="px-4 py-6 font-mono text-[17px] text-[var(--color-text-muted)]">Loading&hellip;</p>
      ) : entries.length === 0 ? (
        <p className="px-4 py-6 text-[16.5px] text-[var(--color-text-muted)]">
          Nothing yet. Every change an admin makes shows up here.
        </p>
      ) : shown.length === 0 ? (
        <p className="px-4 py-6 text-[16.5px] text-[var(--color-text-muted)]">No entries match these filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`${TABLE} min-w-[820px]`}>
            <thead>
              <tr>
                <th className={TH}>When</th>
                <th className={TH}>Action</th>
                <th className={TH}>Target</th>
                <th className={TH}>Detail</th>
                <th className={TH}>Admin</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e, i) => (
                <tr key={`${e.at}-${i}`} className="transition-colors hover:bg-[var(--color-bg-raised)]/40">
                  <td className={`${TD} whitespace-nowrap`} title={new Date(e.at).toLocaleString()}>
                    {timeAgo(e.at)}
                  </td>
                  <td className={TD}>
                    <Pill tone={SENSITIVE.has(e.action) ? "warn" : "neutral"}>{ACTION_LABEL[e.action] ?? e.action}</Pill>
                  </td>
                  <td className={`${TD} font-mono text-[14.5px] text-[var(--color-text-primary)]`}>{e.target ?? "—"}</td>
                  <td className={TD}>{e.detail ?? "—"}</td>
                  <td className={`${TD} font-mono text-[14.5px]`}>{e.actor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
