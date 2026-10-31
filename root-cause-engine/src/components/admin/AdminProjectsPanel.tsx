import { useCallback, useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Panel, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { StatusDot } from "../ui/StatusDot";
import { deleteAdminProject, fetchAdminProjects, type AdminProject } from "../../services/adminApi";
import { SERVICE_ROLE_LABEL, type ServiceRole } from "../../types/service";
import { FilterSelect, IconAction, Notice, SearchBox, TABLE, TD, TH } from "./AdminUi";

const STATUS_LABEL: Record<string, string> = {
  healthy: "Healthy",
  warning: "Degraded",
  critical: "Down",
  unknown: "Not connected",
};

type StatusFilter = "all" | "healthy" | "warning" | "critical" | "unknown";

/** Every project (website or app setup) with its parts, and a way to delete a whole project at once. */
export function AdminProjectsPanel() {
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const load = useCallback(() => {
    fetchAdminProjects()
      .then(setProjects)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load projects."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter(
      (p) =>
        (status === "all" || p.status === status) &&
        (!q || `${p.name} ${p.owner ?? ""}`.toLowerCase().includes(q)),
    );
  }, [projects, query, status]);

  const down = projects.filter((p) => p.status === "critical").length;

  async function remove(project: AdminProject) {
    if (
      !window.confirm(
        `Delete the project "${project.name}" of ${project.owner ?? "no owner"} and all ${project.parts.length} of its parts, with their history and connections? This can't be undone.`,
      )
    ) {
      return;
    }
    const key = `${project.owner ?? ""}/${project.name}`;
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await deleteAdminProject(project.name, project.owner);
      setNotice(`Deleted the project "${project.name}".`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader className="flex-wrap gap-2">
        <PanelTitle>Projects</PanelTitle>
        <span className="font-mono text-[15px] text-[var(--color-text-muted)]">
          {projects.length} projects{down > 0 ? ` · ${down} down` : ""}
        </span>
      </PanelHeader>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-4 py-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Search project or owner" />
        <FilterSelect<StatusFilter>
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "Any status" },
            { value: "healthy", label: "Healthy" },
            { value: "warning", label: "Degraded" },
            { value: "critical", label: "Down" },
            { value: "unknown", label: "Not connected" },
          ]}
        />
      </div>

      {(error || notice) && (
        <div className="flex flex-col gap-2 px-4 pt-3">
          {error && <Notice kind="error">{error}</Notice>}
          {notice && <Notice kind="info">{notice}</Notice>}
        </div>
      )}

      {loading ? (
        <p className="px-4 py-6 font-mono text-[17px] text-[var(--color-text-muted)]">Loading&hellip;</p>
      ) : projects.length === 0 ? (
        <p className="px-4 py-6 text-[16.5px] text-[var(--color-text-muted)]">
          No projects yet. They appear here when someone connects &ldquo;I have a website&rdquo; or &ldquo;I have an
          app&rdquo; on the Services page.
        </p>
      ) : shown.length === 0 ? (
        <p className="px-4 py-6 text-[16.5px] text-[var(--color-text-muted)]">No projects match these filters.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className={`${TABLE} min-w-[760px]`}>
            <thead>
              <tr>
                <th className={TH}>Project</th>
                <th className={TH}>Owner</th>
                <th className={TH}>Status</th>
                <th className={TH}>Parts</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const key = `${p.owner ?? ""}/${p.name}`;
                return (
                  <tr key={key} className="transition-colors hover:bg-[var(--color-bg-raised)]/40">
                    <td className={`${TD} font-medium text-[var(--color-text-primary)]`}>{p.name}</td>
                    <td className={`${TD} font-mono text-[14.5px]`}>{p.owner ?? "—"}</td>
                    <td className={TD}>
                      <StatusBadge status={p.status} label={STATUS_LABEL[p.status] ?? p.status} />
                    </td>
                    <td className={TD}>
                      <ul className="flex flex-wrap gap-x-3 gap-y-1">
                        {p.parts.map((part) => (
                          <li key={part.id} className="flex items-center gap-1.5 text-[15px]">
                            <StatusDot status={part.connected ? part.status : "unknown"} />
                            {part.role ? (SERVICE_ROLE_LABEL[part.role as ServiceRole] ?? part.role) : part.name}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className={`${TD} text-right`}>
                      <IconAction
                        icon={Trash2}
                        danger
                        label={`Delete the project ${p.name}`}
                        disabled={busy === key}
                        onClick={() => void remove(p)}
                      />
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
