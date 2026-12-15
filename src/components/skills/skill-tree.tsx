"use client";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Flame, GitBranch, MessagesSquare, PanelsTopLeft, Sparkles, Workflow, type LucideIcon } from "lucide-react";
import { api, errorMessage, type Branch, type Progress, type XpEntry } from "@/lib/client/api";
import { levelFloor } from "@/lib/rpg/progression";
import { useRemote } from "@/hooks/use-remote";
import { XpTimeline } from "@/components/activity/xp-timeline";
import { PageHeader } from "@/components/shell/page-header";
import { Spinner } from "@/components/ui/button";
import { ErrorScreen, LoadingScreen } from "@/components/ui/page-state";
import { ProgressBar } from "@/components/ui/progress-bar";

const BRANCH_ICONS: Record<string, LucideIcon> = { Workflow, Bot, PanelsTopLeft, MessagesSquare };
const HISTORY_LIMIT = 40;

function tierLevels(level: number): number[] {
  const last = Math.max(5, level + 2);
  return Array.from({ length: last - 1 }, (_, index) => index + 2);
}

export function SkillTree() {
  const load = useCallback(() => api<Progress>("progress"), []);
  const { data: progress, error, loading, reload } = useRemote(load);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<XpEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true);
    setHistoryError("");
    const query = new URLSearchParams({ limit: String(HISTORY_LIMIT) });
    if (selectedId) query.set("skillBranchId", selectedId);
    api<XpEntry[]>(`xp?${query}`)
      .then((entries) => {
        if (!cancelled) setHistory(entries);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setHistoryError(errorMessage(reason, "Не удалось загрузить историю XP"));
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  if (loading && !progress) return <LoadingScreen text="Собираем дерево навыков…" />;
  if (error || !progress) return <ErrorScreen title="Не удалось открыть дерево навыков" message={error} onRetry={() => void reload()} />;

  const selected = progress.branches.find((branch) => branch.id === selectedId);
  const totalPoints = progress.branches.reduce((sum, branch) => sum + branch.skillPoints, 0);

  return (
    <main className="page">
      <PageHeader
        eyebrow="ДЕРЕВО НАВЫКОВ"
        title="Ваш опыт — это карта, а не ощущение."
        description="Каждая ветка считается из журнала XP: разборы, отклики, диалоги, этапы и закрытые заказы. Очки навыка = уровень ветки − 1."
      />

      <section className="summary-cards" aria-label="Сводка прогресса">
        <div className="summary-card"><span>Уровень персонажа</span><strong>{progress.level}</strong><small>{progress.xp} XP всего</small></div>
        <div className="summary-card"><span>Очки навыков</span><strong>{totalPoints}</strong><small>по четырём веткам</small></div>
        <div className="summary-card"><span><Flame size={13} /> Стрик</span><strong>{progress.streak}</strong><small>дней со всеми дейликами</small></div>
        <div className="summary-card"><span>Ранг ставок</span><strong className="small">{progress.rank}</strong><small>{progress.completedProjects} / 5 реальных заказов</small></div>
      </section>

      <section className="skill-grid" aria-label="Ветки навыков">
        {progress.branches.map((branch) => (
          <SkillBranchCard
            key={branch.id}
            branch={branch}
            selected={branch.id === selectedId}
            onSelect={() => setSelectedId((old) => (old === branch.id ? null : branch.id))}
          />
        ))}
      </section>

      <section className="panel">
        <div className="panel-title">
          <h2>
            <GitBranch size={17} /> История XP {selected ? `· ${selected.name}` : "· все ветки"}
          </h2>
          <Link href="/activity" className="text-link">Весь журнал <ArrowRight size={13} /></Link>
        </div>
        {historyLoading ? (
          <p className="muted panel-status"><Spinner /> Загружаем историю…</p>
        ) : historyError ? (
          <p className="muted panel-status">{historyError}</p>
        ) : (
          <XpTimeline
            entries={history}
            branches={progress.branches}
            emptyText={selected ? "В этой ветке пока нет опыта. Разберите или закройте заказ этой ветки." : "Опыт появится после первого разбора реального заказа."}
          />
        )}
      </section>
    </main>
  );
}

function SkillBranchCard({ branch, selected, onSelect }: { branch: Branch; selected: boolean; onSelect: () => void }) {
  const Icon = BRANCH_ICONS[branch.icon] ?? Sparkles;
  return (
    <button
      type="button"
      className={selected ? "skill-card selected" : "skill-card"}
      style={{ "--branch": branch.color } as CSSProperties}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <div className="skill-card-top">
        <div className="skill-icon"><Icon size={20} /></div>
        <div className="skill-level"><span>LVL</span><strong>{branch.level}</strong></div>
      </div>
      <h3>{branch.name}</h3>
      <p>{branch.description}</p>
      <div className="xp-caption">
        <strong>{branch.xp} XP · {branch.skillPoints} очк. навыка</strong>
        <span>{branch.currentLevelXp} / {branch.nextLevelXp}</span>
      </div>
      <ProgressBar value={branch.currentLevelXp} max={branch.nextLevelXp} label={`Опыт ветки «${branch.name}»`} color={branch.color} />
      <ol className="tier-path" aria-label="Пороги уровней ветки">
        {tierLevels(branch.level).map((level) => (
          <li key={level} className={branch.level >= level ? "tier-node reached" : "tier-node"} title={`Уровень ${level}: ${levelFloor(level)} XP`}>
            <span>{level}</span>
            <small>{levelFloor(level)}</small>
          </li>
        ))}
      </ol>
    </button>
  );
}
