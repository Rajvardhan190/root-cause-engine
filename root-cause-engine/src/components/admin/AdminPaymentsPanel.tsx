import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Download, IndianRupee, Receipt } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelHeader, PanelTitle } from "../ui/Panel";
import { fetchAdminPayments, rupees, type AdminPayment } from "../../services/adminApi";
import { FilterSelect, KpiCard, Notice, Pill, SearchBox, TABLE, TD, TH, downloadCsv } from "./AdminUi";

type StatusFilter = "all" | "PAID" | "CREATED";

/** Every payment (Razorpay orders): who, which plan, how much, and whether it was paid. */
export function AdminPaymentsPanel() {
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");

  const load = useCallback(() => {
    fetchAdminPayments()
      .then((list) => {
        setPayments(list);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load payments."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter(
      (p) => (status === "all" || p.status === status) && (!q || `${p.email} ${p.plan}`.toLowerCase().includes(q)),
    );
  }, [payments, query, status]);

  const paid = payments.filter((p) => p.status === "PAID");
  const total = paid.reduce((sum, p) => sum + p.amountPaise, 0);
  const average = paid.length > 0 ? Math.round(total / paid.length) : 0;

  function exportCsv() {
    downloadCsv(
      `payments-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Created", "Paid", "Account", "Plan", "Amount", "Currency", "Status"],
      shown.map((p) => [p.createdAt, p.paidAt, p.email, p.plan, (p.amountPaise / 100).toFixed(2), p.currency, p.status]),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-3 ${loading ? "invisible" : ""}`}>
        <KpiCard icon={IndianRupee} label="Total collected" value={rupees(total)} sub="All paid payments" />
        <KpiCard
          icon={CheckCircle2}
          label="Paid payments"
          value={paid.length}
          sub={`${payments.length - paid.length} started but not paid`}
          tone={paid.length > 0 ? "good" : "default"}
        />
        <KpiCard icon={Receipt} label="Average payment" value={rupees(average)} sub="Per paid payment" />
      </div>

      <Panel className="flex flex-col">
        <PanelHeader className="flex-wrap gap-2">
          <PanelTitle>Payments</PanelTitle>
          <Button size="sm" variant="secondary" onClick={exportCsv} disabled={shown.length === 0}>
            <Download size={16} strokeWidth={1.75} />
            Export CSV
          </Button>
        </PanelHeader>

        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-4 py-3">
          <SearchBox value={query} onChange={setQuery} placeholder="Search account or plan" />
          <FilterSelect<StatusFilter>
            label="Status"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "Any status" },
              { value: "PAID", label: "Paid" },
              { value: "CREATED", label: "Not paid" },
            ]}
          />
        </div>

        {error && (
          <div className="px-4 pt-3">
            <Notice kind="error">{error}</Notice>
          </div>
        )}

        {loading ? (
          <p className="px-4 py-6 font-mono text-[15px] text-[var(--color-text-muted)]">Loading&hellip;</p>
        ) : payments.length === 0 ? (
          <p className="px-4 py-6 text-[14.5px] text-[var(--color-text-muted)]">
            No payments yet. They appear here once someone upgrades to Pro from Settings.
          </p>
        ) : shown.length === 0 ? (
          <p className="px-4 py-6 text-[14.5px] text-[var(--color-text-muted)]">No payments match these filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th className={TH}>Date</th>
                  <th className={TH}>Account</th>
                  <th className={TH}>Plan</th>
                  <th className={`${TH} text-right`}>Amount</th>
                  <th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-[var(--color-bg-raised)]/40">
                    <td className={TD} title={new Date(p.createdAt).toLocaleString()}>
                      {new Date(p.paidAt ?? p.createdAt).toLocaleDateString()}
                    </td>
                    <td className={`${TD} font-mono text-[13.5px]`}>{p.email}</td>
                    <td className={TD}>
                      <Pill tone="accent">{p.plan}</Pill>
                    </td>
                    <td className={`${TD} text-right font-mono text-[var(--color-text-primary)]`}>
                      {p.currency === "INR" ? rupees(p.amountPaise) : `${(p.amountPaise / 100).toFixed(2)} ${p.currency}`}
                    </td>
                    <td className={TD}>
                      {p.status === "PAID" ? <Pill tone="good">Paid</Pill> : <Pill>Not paid</Pill>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
