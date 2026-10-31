import { AlertTriangle, LayoutGrid } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <Panel className="flex min-h-[70vh] flex-col items-center justify-center gap-3 border-dashed text-center">
      <AlertTriangle size={33} strokeWidth={1.5} className="text-[var(--color-text-muted)]" />
      <div>
        <h2 className="text-[21px] font-medium text-[var(--color-text-primary)]">Page not found</h2>
        <p className="mt-1 max-w-sm text-[19px] text-[var(--color-text-secondary)]">
          Nothing is instrumented at this route.
        </p>
      </div>
      <Button size="sm" variant="secondary" onClick={() => navigate("/overview")}>
        <LayoutGrid size={20} strokeWidth={1.75} />
        Back to Overview
      </Button>
    </Panel>
  );
}
