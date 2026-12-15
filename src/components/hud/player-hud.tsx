import Link from "next/link";
import { Flame, Swords } from "lucide-react";
import type { Progress } from "@/lib/client/api";
import { ProgressBar } from "@/components/ui/progress-bar";

const RATE_BOOST_PROJECTS = 5;

export function PlayerHud({ progress, displayName }: { progress: Progress; displayName: string }) {
  const projectsLeft = Math.max(0, RATE_BOOST_PROJECTS - progress.completedProjects);
  return (
    <section className="hud" aria-label="Прогресс персонажа">
      <div className="player-level">
        <div className="level-emblem">
          <span>LVL</span>
          <strong>{progress.level.toString().padStart(2, "0")}</strong>
        </div>
        <div className="xp-details">
          <div className="section-label">
            {displayName}
            <span>{progress.xp} XP всего</span>
            <Link
              href="/gear"
              className={progress.gear.equipped === progress.gear.total ? "gear-chip full" : "gear-chip"}
              title="Экипировка и роудмап запуска"
            >
              <Swords size={12} /> Снаряжение: {progress.gear.equipped}/{progress.gear.total}
            </Link>
          </div>
          <div className="xp-caption">
            <strong>Путь к уровню {progress.level + 1}</strong>
            <span>{progress.currentLevelXp} / {progress.nextLevelXp} XP</span>
          </div>
          <ProgressBar value={progress.currentLevelXp} max={progress.nextLevelXp} label="Опыт до следующего уровня" />
        </div>
      </div>
      <div className="streak" title="Дни подряд, в которые закрыты все три дейлика">
        <Flame size={23} />
        <strong>{progress.streak}</strong>
        <span>дней подряд</span>
      </div>
      <div className="rank">
        <span className="section-label">РАНГ СТАВОК</span>
        <strong>{progress.rank}</strong>
        <span className="muted">
          {projectsLeft > 0
            ? `${progress.completedProjects} / ${RATE_BOOST_PROJECTS} реальных заказов до буста ставок`
            : "Пора поднимать ставку в 1.5–2 раза"}
        </span>
      </div>
    </section>
  );
}
