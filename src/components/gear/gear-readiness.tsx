import { Trophy } from "lucide-react";
import type { Gear, GearSummary } from "@/lib/client/api";
import { GEAR_STAGES } from "@/lib/gear/rules";
import { ProgressBar } from "@/components/ui/progress-bar";

export function GearReadiness({ summary, items }: { summary: GearSummary; items: Gear[] }) {
  const totalXp = items.reduce((sum, item) => sum + item.xpReward, 0);
  const earnedXp = items.filter((item) => item.equippedAt).reduce((sum, item) => sum + item.xpReward, 0);
  return (
    <section className="panel gear-readiness" aria-label="Готовность персонажа">
      <div className="gear-readiness-top">
        <div>
          <span className="section-label">ГОТОВНОСТЬ ПЕРСОНАЖА</span>
          <strong>{summary.equipped} / {summary.total} слотов надето</strong>
          <span className="muted">Стадия: {summary.stageLabel} · {earnedXp} / {totalXp} XP за экипировку</span>
        </div>
        <div className="gear-score" title="Надетый слот = 100 %, ненадетый — доля обязательных пунктов чек-листа (до 90 %)">
          <Trophy size={16} />
          <span>GEAR SCORE</span>
          <strong>{summary.gearScore}%</strong>
        </div>
      </div>
      <ProgressBar value={summary.equipped} max={summary.total} label="Надетые слоты снаряжения" />
      <ol className="gear-stages" aria-label="Стадии подготовки">
        {GEAR_STAGES.map((stage, index) => {
          const reached = summary.equipped >= stage.minEquipped;
          const current = summary.stage === stage.id;
          return (
            <li key={stage.id} className={current ? "current reached" : reached ? "reached" : undefined} aria-current={current ? "step" : undefined}>
              <span>{index + 1}</span>
              <div>
                <strong>{stage.label}</strong>
                <small>{stage.minEquipped === 0 ? "старт" : `${stage.minEquipped}+ слотов`}</small>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
