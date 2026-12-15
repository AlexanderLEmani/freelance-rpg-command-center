import { CheckCircle2, Crosshair, Hammer, Target, type LucideIcon } from "lucide-react";
import type { Quest } from "@/lib/client/api";
import { ProgressBar } from "@/components/ui/progress-bar";

const QUEST_ORDER: Quest["type"][] = ["SCOUT", "SNIPER", "FORGE"];
const QUEST_ICONS: Record<Quest["type"], LucideIcon> = { SCOUT: Target, SNIPER: Crosshair, FORGE: Hammer };

export function DailyQuests({ quests }: { quests: Quest[] }) {
  return (
    <section className="daily-quests" aria-label="Ежедневные квесты">
      {QUEST_ORDER.map((type) => {
        const quest = quests.find((item) => item.type === type);
        if (!quest) return null;
        const Icon = QUEST_ICONS[type];
        const complete = Boolean(quest.completedAt);
        return (
          <article className={complete ? "daily-card complete" : "daily-card"} key={quest.id}>
            <div className="quest-icon">{complete ? <CheckCircle2 size={19} /> : <Icon size={19} />}</div>
            <div className="daily-content">
              <div className="daily-title">
                <h2>{quest.title}</h2>
                <span>{complete ? "Награда получена" : `+${quest.rewardXp} XP`}</span>
              </div>
              <p title={quest.description}>{quest.description}</p>
              <div className="quest-meter">
                <ProgressBar value={quest.progress} max={quest.target} label={quest.title} />
                <span>{quest.progress}/{quest.target}</span>
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
