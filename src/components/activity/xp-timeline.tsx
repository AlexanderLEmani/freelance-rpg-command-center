import { History } from "lucide-react";
import type { Branch, XpEntry } from "@/lib/client/api";
import { XP_ACTION_LABELS } from "@/lib/client/xp";
import { BranchDot } from "@/components/ui/badge";

interface XpTimelineProps {
  entries: XpEntry[];
  branches: Branch[];
  emptyText: string;
}

function dayLabel(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  return date.toLocaleDateString("ru", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });
}

function groupByDay(entries: XpEntry[]): { day: string; total: number; entries: XpEntry[] }[] {
  const groups: { day: string; total: number; entries: XpEntry[] }[] = [];
  for (const entry of entries) {
    const last = groups.at(-1);
    if (last && last.day === entry.activityDay) {
      last.entries.push(entry);
      last.total += entry.amount;
    } else {
      groups.push({ day: entry.activityDay, total: entry.amount, entries: [entry] });
    }
  }
  return groups;
}

export function XpTimeline({ entries, branches, emptyText }: XpTimelineProps) {
  if (entries.length === 0) {
    return (
      <div className="empty">
        <History size={28} />
        <p>{emptyText}</p>
      </div>
    );
  }
  return (
    <ol className="timeline">
      {groupByDay(entries).map((group) => (
        <li key={group.day} className="timeline-day">
          <div className="timeline-day-header">
            <span>{dayLabel(group.day)}</span>
            <strong>+{group.total} XP</strong>
          </div>
          <ul>
            {group.entries.map((entry) => {
              const branch = branches.find((item) => item.id === entry.skillBranchId);
              const detail = entry.action === "DAILY_QUEST_COMPLETED" || entry.action === "GEAR_EQUIPPED" ? `«${entry.description}»` : entry.project?.title;
              return (
                <li key={entry.id} className="timeline-row">
                  <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleTimeString("ru", { hour: "2-digit", minute: "2-digit" })}</time>
                  <div className="timeline-main">
                    <strong>{XP_ACTION_LABELS[entry.action]}</strong>
                    {detail && <span className="muted">{detail}</span>}
                  </div>
                  <BranchDot color={branch?.color} name={branch?.name} />
                  <span className="xp-amount">+{entry.amount} XP</span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
