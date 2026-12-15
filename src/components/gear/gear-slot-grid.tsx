import type { Gear } from "@/lib/client/api";
import { checklistProgress, GEAR_SLOT_LABELS } from "@/lib/gear/rules";
import { ProgressBar } from "@/components/ui/progress-bar";
import { GearStateBadge, SLOT_ICONS } from "./slot-meta";

export function GearSlotGrid({ items, selectedSlug, onSelect }: { items: Gear[]; selectedSlug: string; onSelect: (slug: string) => void }) {
  return (
    <section className="gear-grid" aria-label="Слоты снаряжения">
      {items.map((item) => {
        const Icon = SLOT_ICONS[item.slot];
        const progress = checklistProgress(item.checklist);
        const selected = item.slug === selectedSlug;
        return (
          <button
            key={item.id}
            type="button"
            className={["gear-slot", item.state.toLowerCase(), selected ? "selected" : ""].filter(Boolean).join(" ")}
            aria-pressed={selected}
            onClick={() => onSelect(item.slug)}
          >
            <div className="gear-slot-top">
              <div className="gear-icon"><Icon size={20} /></div>
              <GearStateBadge state={item.state} />
            </div>
            <span className="gear-slot-label">{GEAR_SLOT_LABELS[item.slot]}</span>
            <h3>{item.title}</h3>
            <span className="gear-platform">{item.platform}</span>
            <div className="quest-meter">
              <ProgressBar value={progress.done} max={progress.total} label={`Чек-лист «${item.title}»`} />
              <span>{progress.done}/{progress.total}</span>
            </div>
            <span className="gear-xp">+{item.xpReward} XP</span>
          </button>
        );
      })}
    </section>
  );
}
