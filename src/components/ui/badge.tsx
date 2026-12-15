import type { ReactNode } from "react";
import { STATUSES, type Status } from "@/lib/client/leads";

export function Badge({ children, tone, title }: { children: ReactNode; tone?: string; title?: string }) {
  return <span className={tone ? `badge ${tone}` : "badge"} title={title}>{children}</span>;
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge tone={`status-${status.toLowerCase()}`}>{STATUSES[status]}</Badge>;
}

export function SampleBadge({ withoutXp = false }: { withoutXp?: boolean }) {
  return (
    <Badge tone="sample" title="Вымышленная запись из seed: не доказывает опыт и не даёт XP">
      {withoutXp ? "Учебный пример · без XP" : "Учебный пример"}
    </Badge>
  );
}

export function BranchDot({ color, name }: { color?: string; name?: string }) {
  return (
    <span className="branch-dot">
      <span style={{ background: color }} />
      {name}
    </span>
  );
}
