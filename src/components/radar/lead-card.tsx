import { ChevronRight, Flame } from "lucide-react";
import type { Branch, Lead } from "@/lib/client/api";
import { budget } from "@/lib/client/leads";
import { BranchDot, SampleBadge, StatusBadge } from "@/components/ui/badge";

interface LeadCardProps {
  lead: Lead;
  branch: Branch | undefined;
  hot: boolean;
  selected: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}

export function LeadCard({ lead, branch, hot, selected, disabled, onSelect }: LeadCardProps) {
  const goodScore = lead.scoutScore !== null && lead.scoutScore >= 7;
  return (
    <button
      type="button"
      className={selected ? "lead-card selected" : "lead-card"}
      disabled={disabled}
      onClick={() => onSelect(lead.id)}
      aria-pressed={selected}
    >
      <div className="lead-top">
        <span>{lead.platform}</span>
        {hot && <span className="hot"><Flame size={11} /> HOT · &lt;30 мин</span>}
        <span className={goodScore ? "score good" : "score"} title="Оценка Скаута">
          {lead.scoutScore ?? "—"}<small>/10</small>
        </span>
      </div>
      <h3>{lead.title}</h3>
      <p className="lead-excerpt">{lead.description}</p>
      <div className="lead-bottom">
        <strong>{budget(lead)}</strong>
        <ChevronRight size={14} />
      </div>
      <div className="lead-tags">
        <StatusBadge status={lead.status} />
        {lead.isSample && <SampleBadge />}
      </div>
      <div className="lead-skill"><BranchDot color={branch?.color} name={branch?.name} /></div>
    </button>
  );
}
