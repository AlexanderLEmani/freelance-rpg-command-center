"use client";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage, type Progress, type XpEntry } from "@/lib/client/api";
import { useRemote } from "@/hooks/use-remote";
import { PageHeader } from "@/components/shell/page-header";
import { Button, Spinner } from "@/components/ui/button";
import { ErrorScreen, LoadingScreen } from "@/components/ui/page-state";
import { XpTimeline } from "./xp-timeline";

const PAGE_SIZE = 100;

export function ActivityFeed() {
  const load = useCallback(() => api<Progress>("progress"), []);
  const { data: progress, error, loading, reload } = useRemote(load);
  const [branchId, setBranchId] = useState("");
  const [entries, setEntries] = useState<XpEntry[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const fetchPage = useCallback(async (offset: number) => {
    const query = new URLSearchParams({ offset: String(offset), limit: String(PAGE_SIZE) });
    if (branchId) query.set("skillBranchId", branchId);
    return api<XpEntry[]>(`xp?${query}`);
  }, [branchId]);

  useEffect(() => {
    let cancelled = false;
    setPageLoading(true);
    setPageError("");
    fetchPage(0)
      .then((page) => {
        if (cancelled) return;
        setEntries(page);
        setHasMore(page.length === PAGE_SIZE);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setPageError(errorMessage(reason, "Не удалось загрузить журнал"));
      })
      .finally(() => {
        if (!cancelled) setPageLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  async function loadMore() {
    setPageLoading(true);
    try {
      const page = await fetchPage(entries.length);
      setEntries((old) => [...old, ...page.filter((entry) => !old.some((item) => item.id === entry.id))]);
      setHasMore(page.length === PAGE_SIZE);
    } catch (reason) {
      setPageError(errorMessage(reason, "Не удалось загрузить журнал"));
    } finally {
      setPageLoading(false);
    }
  }

  if (loading && !progress) return <LoadingScreen text="Открываем журнал опыта…" />;
  if (error || !progress) return <ErrorScreen title="Не удалось открыть журнал" message={error} onRetry={() => void reload()} />;

  const today = progress.quests[0]?.day;
  const todayXp = entries.filter((entry) => entry.activityDay === today).reduce((sum, entry) => sum + entry.amount, 0);
  const completedQuests = progress.quests.filter((quest) => quest.completedAt).length;

  return (
    <main className="page">
      <PageHeader
        eyebrow="ЖУРНАЛ XP"
        title="Каждое очко опыта — за реальное действие."
        description="Неизменяемая история начислений: из неё же считаются уровень, ветки и дейлики. Учебные заказы, копирование промптов и генерация XP не дают."
      />

      <section className="summary-cards" aria-label="Сводка за сегодня">
        <div className="summary-card"><span>Сегодня{branchId ? " · в ветке" : ""}</span><strong>+{todayXp}</strong><small>XP за {today ?? "текущий день"}</small></div>
        <div className="summary-card"><span>Дейлики сегодня</span><strong>{completedQuests} / {progress.quests.length}</strong><small>все три продлевают стрик</small></div>
        <div className="summary-card"><span>Всего</span><strong>{progress.xp}</strong><small>XP · уровень {progress.level}</small></div>
      </section>

      <section className="panel">
        <div className="panel-title">
          <h2>История начислений</h2>
          <select aria-label="Фильтр по ветке" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
            <option value="">Все ветки</option>
            {progress.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </div>
        {pageError && <p className="muted panel-status">{pageError}</p>}
        {pageLoading && entries.length === 0 ? (
          <p className="muted panel-status"><Spinner /> Загружаем события…</p>
        ) : (
          <XpTimeline entries={entries} branches={progress.branches} emptyText="Пока пусто. Разберите первый реальный заказ в Radar — это +10 XP." />
        )}
        {hasMore && (
          <div className="panel-footer">
            <Button loading={pageLoading} onClick={() => void loadMore()}>Показать ещё</Button>
          </div>
        )}
      </section>
    </main>
  );
}
