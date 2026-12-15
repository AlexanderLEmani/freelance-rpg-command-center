"use client";
import { useCallback, useRef, useState } from "react";
import {
  api,
  errorMessage,
  type EquipResult,
  type Gear,
  type GearData,
  type GearPatchResult,
  type GearPrompt,
  type GithubSyncResult,
  type Profile,
  type ProfileWithProgress,
  type Progress,
  type Repo,
  type RepoImportResult,
} from "@/lib/client/api";
import { toggleChecklist } from "@/lib/client/gear";
import { describeGain, gainMessage } from "@/lib/client/xp";
import { gearSummary } from "@/lib/gear/rules";
import { useRemote } from "@/hooks/use-remote";
import { PlayerHud } from "@/components/hud/player-hud";
import { PageHeader } from "@/components/shell/page-header";
import { ErrorScreen, LoadingScreen } from "@/components/ui/page-state";
import { useToast } from "@/components/ui/toast";
import { GearReadiness } from "./gear-readiness";
import { GearSlotGrid } from "./gear-slot-grid";
import { GearSlotPanel } from "./gear-slot-panel";
import { GithubRepos } from "./github-repos";

interface GearPageData {
  profile: Profile;
  progress: Progress;
  gear: GearData;
}

export function GearCenter() {
  const notify = useToast();
  const progressRef = useRef<Progress | null>(null);
  // Номер последнего PATCH чек-листа по слоту: устаревший ответ не перетирает более свежий клик.
  const checklistRequests = useRef(new Map<string, number>());
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async (): Promise<GearPageData> => {
    const [{ progress, ...profile }, gear] = await Promise.all([api<ProfileWithProgress>("profile"), api<GearData>("gear")]);
    progressRef.current = progress;
    return { profile, progress, gear };
  }, []);
  const { data, setData, error, loading, reload } = useRemote(load);

  const updateItem = useCallback((slug: string, change: (item: Gear) => Gear) => {
    setData((old) => old && { ...old, gear: { ...old.gear, items: old.gear.items.map((item) => (item.slug === slug ? change(item) : item)) } });
  }, [setData]);

  const acceptProgress = useCallback((progress: Progress, message: string) => {
    const gain = describeGain(progressRef.current, progress);
    progressRef.current = progress;
    setData((old) => old && { ...old, progress });
    notify(gainMessage(message, gain));
  }, [notify, setData]);

  async function perform<T>(name: string, work: () => Promise<T>, fallback: string): Promise<T | null> {
    setBusy(name);
    try {
      return await work();
    } catch (reason) {
      notify(errorMessage(reason, fallback), true);
      return null;
    } finally {
      setBusy("");
    }
  }

  async function toggle(slug: string, id: string, done: boolean) {
    const sequence = (checklistRequests.current.get(slug) ?? 0) + 1;
    checklistRequests.current.set(slug, sequence);
    updateItem(slug, (item) => toggleChecklist(item, id, done));
    try {
      const result = await api<GearPatchResult>(`gear/${slug}`, "PATCH", { checklist: [{ id, done }] });
      if (checklistRequests.current.get(slug) === sequence) updateItem(slug, () => result.item);
    } catch (reason) {
      updateItem(slug, (item) => toggleChecklist(item, id, !done));
      notify(errorMessage(reason, "Не удалось сохранить чек-лист"), true);
    }
  }

  async function saveUrl(slug: string, savedProfileUrl: string | null) {
    const result = await perform("url", () => api<GearPatchResult>(`gear/${slug}`, "PATCH", { savedProfileUrl }), "Не удалось сохранить ссылку");
    if (!result) return;
    updateItem(slug, () => result.item);
    notify(savedProfileUrl ? "Ссылка сохранена — она попадёт в промпты остальных слотов" : "Ссылка удалена");
  }

  async function equip(item: Gear) {
    const result = await perform("equip", () => api<EquipResult>(`gear/${item.slug}/equip`, "POST"), "Не удалось надеть снаряжение");
    if (!result) return;
    updateItem(item.slug, () => result.item);
    if (result.awarded) acceptProgress(result.progress, `Снаряжение «${item.title}» надето`);
    else notify("Этот слот уже надет — XP был начислен ранее");
  }

  async function prompt(slug: string, mode: "web" | "api") {
    try {
      return await api<GearPrompt>(`gear/${slug}/prompt`, "POST", { mode });
    } catch (reason) {
      notify(errorMessage(reason, mode === "web" ? "Не удалось собрать промпт" : "Не удалось сгенерировать текст"), true);
      return null;
    }
  }

  async function syncGithub(username: string) {
    const result = await perform("sync", () => api<GithubSyncResult>("github/sync", "POST", { username }), "Не удалось синхронизировать GitHub");
    if (!result) return;
    setData((old) => old && {
      ...old,
      gear: {
        ...old.gear,
        repos: result.repos,
        githubUsername: result.githubUsername,
        items: result.item ? old.gear.items.map((item) => (item.id === result.item!.id ? result.item! : item)) : old.gear.items,
      },
    });
    const forks = result.skippedForks ? `, форков пропущено: ${result.skippedForks}` : "";
    notify(`GitHub @${result.githubUsername}: новых ${result.created}, обновлено ${result.updated}${forks}.`);
  }

  async function importRepo(repo: Repo) {
    const result = await perform(`import:${repo.id}`, () => api<RepoImportResult>(`github/repos/${repo.id}/import`, "POST", {}), "Не удалось забрать репозиторий");
    if (!result) return;
    setData((old) => old && { ...old, gear: { ...old.gear, repos: old.gear.repos.map((entry) => (entry.id === repo.id ? result.repo : entry)) } });
    acceptProgress(result.progress, `«${result.portfolioCase.title}» в Арсенале — допишите задачу и результат`);
  }

  if (loading && !data) return <LoadingScreen text="Раскладываем снаряжение…" />;
  if (error || !data) return <ErrorScreen title="Не удалось открыть экипировку" message={error} onRetry={() => void reload()} />;

  const { items, repos, githubUsername } = data.gear;
  const selected = items.find((item) => item.slug === selectedSlug) ?? items.find((item) => item.state !== "EQUIPPED") ?? items[0];

  return (
    <main className="page gear-page">
      <PageHeader
        eyebrow="ЭКИПИРОВКА И РОУДМАП ЗАПУСКА"
        title="Соберите персонажа перед первым выходом."
        description="Шесть слотов — шесть шагов регистрации и упаковки профиля. Каждый надетый слот один раз даёт XP, а ИИ-помощник пишет тексты по данным вашего Арсенала и GitHub."
      />
      <PlayerHud progress={data.progress} displayName={data.profile.displayName} />
      <section className="gear-layout">
        <div className="gear-main">
          <GearReadiness summary={gearSummary(items)} items={items} />
          {selected && <GearSlotGrid items={items} selectedSlug={selected.slug} onSelect={setSelectedSlug} />}
        </div>
        {selected && (
          <GearSlotPanel
            item={selected}
            profile={data.profile}
            repos={repos}
            githubUsername={githubUsername}
            busy={busy}
            onToggle={(id, done) => void toggle(selected.slug, id, done)}
            onSaveUrl={(url) => void saveUrl(selected.slug, url)}
            onEquip={() => void equip(selected)}
            onPrompt={(mode) => prompt(selected.slug, mode)}
            onSync={(username) => void syncGithub(username)}
          />
        )}
      </section>
      <GithubRepos
        repos={repos}
        username={githubUsername}
        syncing={busy === "sync"}
        importing={busy.startsWith("import:") ? busy.slice("import:".length) : ""}
        onSync={(username) => void syncGithub(username)}
        onImport={(repo) => void importRepo(repo)}
      />
    </main>
  );
}
