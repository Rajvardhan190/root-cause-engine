import { useAuth } from "../../context/AuthContext";
import { TEAM_FIXTURE } from "../../data/team-mock";
import type { Status } from "../../types/status";
import { Panel, PanelHeader, PanelBody, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";

const PRESENCE_LABEL: Record<Status, string> = {
  healthy: "Online",
  warning: "Away",
  critical: "Away",
  info: "Away",
  unknown: "Offline",
};

/**
 * New admin-only feature added alongside the credential-based role pass:
 * now that Admin is a real, derived role (see AuthContext's ADMIN_EMAIL)
 * rather than a "view as" toggle, the dashboard gets a team roster to go
 * with it. The signed-in admin's own account is merged in at the top
 * (marked "You"); everyone else is the mock `TEAM_FIXTURE` roster,
 * consistent with every other `*-mock.ts` fixture in this app — there is
 * no real user-management backend behind this.
 */
export function TeamManagementPanel() {
  const { user } = useAuth();

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Team</PanelTitle>
        <span className="font-mono text-[16px] text-[var(--color-text-muted)]">
          {TEAM_FIXTURE.length + (user ? 1 : 0)} members
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-0 p-0">
        {user && (
          <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-accent-muted)]/40 px-4 py-2.5">
            <Avatar name={user.name || user.email} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="truncate text-[17px] font-medium text-[var(--color-text-primary)]">
                  {user.name || user.email.split("@")[0]}
                </span>
                <span className="rounded-xs border border-[var(--color-accent)]/40 px-1.5 py-0.5 text-[13px] font-medium uppercase tracking-wide text-[var(--color-accent-strong)]">
                  You · Admin
                </span>
              </div>
              <span className="block truncate text-[15px] text-[var(--color-text-muted)]">{user.email}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <StatusDot status="healthy" pulse />
              <span className="text-[15px] text-[var(--color-text-secondary)]">Online</span>
            </div>
          </div>
        )}

        {TEAM_FIXTURE.map((member) => (
          <div
            key={member.id}
            className="flex items-center gap-3 border-b border-[var(--color-border)] px-4 py-2.5 transition-colors last:border-b-0 hover:bg-[var(--color-bg-raised)]"
          >
            <Avatar name={member.name} />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-medium text-[var(--color-text-primary)]">
                {member.name}
              </span>
              <span className="block truncate text-[15px] text-[var(--color-text-muted)]">
                {member.title} · {member.email}
              </span>
            </div>
            <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
              <StatusDot status={member.presence} />
              <span className="text-[15px] text-[var(--color-text-secondary)]">
                {PRESENCE_LABEL[member.presence]}
              </span>
              <span className="text-[15px] text-[var(--color-text-muted)]">· {member.lastActive}</span>
            </div>
          </div>
        ))}
      </PanelBody>
    </Panel>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-bg-raised)] font-mono text-[14px] font-semibold text-[var(--color-text-secondary)]">
      {initials || "?"}
    </span>
  );
}
