import type { Lead } from "@/lib/client/api";
import { STATUSES, STATUS_ORDER, type Status } from "@/lib/client/leads";

export type StatusFilter = Status | "ALL";

const SHORT_LABELS: Record<Status, string> = {
  NEW: "Triage",
  PROPOSAL_SENT: "Отклик",
  DISCUSSION: "Диалог",
  IN_PROGRESS: "Boss Fight",
  COMPLETED: "Выполнен",
  ARCHIVED: "Архив",
};

export function Kanban({ leads, value, onChange }: { leads: Lead[]; value: StatusFilter; onChange: (value: StatusFilter) => void }) {
  const counts = new Map<Status, number>();
  for (const lead of leads) counts.set(lead.status, (counts.get(lead.status) ?? 0) + 1);
  const options: { id: StatusFilter; label: string; title: string; count: number }[] = [
    { id: "ALL", label: "Все", title: "Все статусы", count: leads.length },
    ...STATUS_ORDER.map((status) => ({ id: status, label: SHORT_LABELS[status], title: STATUSES[status], count: counts.get(status) ?? 0 })),
  ];
  return (
    <div className="kanban" role="radiogroup" aria-label="Фильтр по статусу канбана">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          title={option.title}
          className={value === option.id ? "kanban-chip active" : "kanban-chip"}
          onClick={() => onChange(option.id)}
        >
          {option.label}
          <span>{option.count}</span>
        </button>
      ))}
    </div>
  );
}
