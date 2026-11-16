import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileDown, Hand, MessageSquarePlus } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import {
  acknowledgeIncident,
  addIncidentNote,
  fetchIncidentNotes,
  fetchPostmortem,
  type IncidentNote,
} from "../../services/incidentsApi";
import type { Incident } from "../../types/overview";

interface IncidentWorkPanelProps {
  incident: Incident;
}

function since(fromIso: string, toIso: string): string {
  const s = Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/**
 * The human side of an incident: "I'm on it" (so the team knows someone has
 * it, and how long that took), a running log of notes, and a one-click draft
 * of the incident report built from the analysis and those notes.
 */
export function IncidentWorkPanel({ incident }: IncidentWorkPanelProps) {
  const [ack, setAck] = useState<{ at: string; by: string } | null>(
    incident.acknowledgedAt ? { at: incident.acknowledgedAt, by: incident.acknowledgedBy ?? "" } : null,
  );
  const [notes, setNotes] = useState<IncidentNote[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resolved = Boolean(incident.resolvedAt) || incident.workflowStatus === "Resolved";
  const sample = incident.source === "sample";

  const loadNotes = useCallback(() => {
    fetchIncidentNotes(incident.id)
      .then(setNotes)
      .catch(() => {
        // Notes are secondary; the rest of the page still works.
      });
  }, [incident.id]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function handleAck() {
    void run(async () => {
      const updated = await acknowledgeIncident(incident.id);
      if (updated.acknowledgedAt) setAck({ at: updated.acknowledgedAt, by: updated.acknowledgedBy ?? "" });
    });
  }

  function handleNote(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    void run(async () => {
      await addIncidentNote(incident.id, text.trim());
      setText("");
      loadNotes();
    });
  }

  function handleReport() {
    void run(async () => {
      const { markdown, fileName } = await fetchPostmortem(incident.id);
      const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  if (sample) return null;

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Response</PanelTitle>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {ack ? (
            <span className="flex items-center gap-1.5 text-[15px] text-[var(--color-healthy-strong)]">
              <CheckCircle2 size={19} strokeWidth={1.75} />
              Acknowledged by {ack.by || "someone"} {since(incident.startedAtIso, ack.at)} after it started
            </span>
          ) : (
            !resolved && (
              <Button size="sm" variant="primary" disabled={busy} onClick={handleAck}>
                <Hand size={19} strokeWidth={1.75} />
                I&rsquo;m on it
              </Button>
            )
          )}
          <Button size="sm" variant="secondary" disabled={busy} onClick={handleReport}>
            <FileDown size={19} strokeWidth={1.75} />
            Download incident report
          </Button>
        </div>
        <p className="text-[14px] text-[var(--color-text-muted)]">
          The report is a first draft in Markdown: summary, likely cause, timeline with your notes, and spaces for
          what you will change. Check it before you share it.
        </p>

        <div className="flex flex-col gap-2">
          <h3 className="text-[15.5px] font-medium text-[var(--color-text-primary)]">Notes</h3>
          {notes.length === 0 ? (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">
              No notes yet. Write down what you checked or tried; it goes into the report&rsquo;s timeline.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {notes.map((n) => (
                <li key={n.id} className="rounded-sm border border-[var(--color-border)] px-3 py-2">
                  <p className="whitespace-pre-wrap text-[15px] text-[var(--color-text-primary)]">{n.text}</p>
                  <p className="mt-0.5 font-mono text-[13.5px] text-[var(--color-text-muted)]">
                    {n.author} · {new Date(n.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={handleNote} className="flex flex-col gap-2 sm:flex-row">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={2000}
              rows={2}
              placeholder="e.g. Restarted the database at 14:05, error rate dropping"
              aria-label="New note"
              className="min-h-[44px] flex-1 rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[15px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none"
            />
            <Button type="submit" size="sm" variant="secondary" disabled={busy || !text.trim()} className="self-start">
              <MessageSquarePlus size={19} strokeWidth={1.75} />
              Add note
            </Button>
          </form>
        </div>
        {error && <p className="text-[14.5px] text-[var(--color-critical-strong)]">{error}</p>}
      </PanelBody>
    </Panel>
  );
}
