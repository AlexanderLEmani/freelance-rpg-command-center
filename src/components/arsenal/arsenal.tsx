"use client";
import { useCallback, useRef, useState } from "react";
import { api, errorMessage, type Case, type CaseResult, type Profile, type ProfileWithProgress, type Progress } from "@/lib/client/api";
import { describeGain, gainMessage } from "@/lib/client/xp";
import { useRemote } from "@/hooks/use-remote";
import { PageHeader } from "@/components/shell/page-header";
import { ErrorScreen, LoadingScreen } from "@/components/ui/page-state";
import { useToast } from "@/components/ui/toast";
import type { CaseInput } from "./case-form";
import { PortfolioEditor } from "./portfolio-editor";
import { ProfileEditor, type ProfilePatch } from "./profile-editor";

interface ArsenalData {
  profile: Profile;
  progress: Progress;
  cases: Case[];
}

export function Arsenal() {
  const notify = useToast();
  const progressRef = useRef<Progress | null>(null);
  const [busy, setBusy] = useState("");

  const load = useCallback(async (): Promise<ArsenalData> => {
    const [{ progress, ...profile }, cases] = await Promise.all([api<ProfileWithProgress>("profile"), api<Case[]>("portfolio")]);
    progressRef.current = progress;
    return { profile, progress, cases };
  }, []);
  const { data, setData, error, loading, reload } = useRemote(load);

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

  function acceptCase(result: CaseResult, message: string) {
    const gain = describeGain(progressRef.current, result.progress);
    progressRef.current = result.progress;
    setData((old) => old && {
      ...old,
      progress: result.progress,
      cases: [result.portfolioCase, ...old.cases.filter((item) => item.id !== result.portfolioCase.id)],
    });
    notify(gainMessage(message, gain));
  }

  async function saveProfile(patch: ProfilePatch) {
    const result = await perform("profile", () => api<ProfileWithProgress>("profile", "PATCH", patch), "Не удалось сохранить профиль");
    if (!result) return;
    const { progress, ...profile } = result;
    progressRef.current = progress;
    setData((old) => old && { ...old, profile, progress });
    notify("Профиль сохранён — следующий скопированный промпт уже использует новые данные");
  }

  async function createCase(input: CaseInput): Promise<boolean> {
    const result = await perform("case", () => api<CaseResult>("portfolio", "POST", input), "Не удалось добавить кейс");
    if (result) acceptCase(result, input.isSample ? "Учебный кейс добавлен" : "Кейс добавлен в Арсенал");
    return Boolean(result);
  }

  async function updateCase(id: string, input: CaseInput): Promise<boolean> {
    const result = await perform("case", () => api<CaseResult>(`portfolio/${id}`, "PATCH", input), "Не удалось сохранить кейс");
    if (result) acceptCase(result, "Кейс обновлён");
    return Boolean(result);
  }

  async function deleteCase(item: Case) {
    const warning = item.isSample
      ? `Удалить учебный пример «${item.title}»? Seed его не восстановит.`
      : `Удалить кейс «${item.title}»? Заработанный XP останется в журнале, а заказы потеряют ссылку на этот кейс.`;
    if (!window.confirm(warning)) return;
    const result = await perform("delete", () => api<{ deleted: boolean }>(`portfolio/${item.id}`, "DELETE"), "Не удалось удалить кейс");
    if (!result) return;
    setData((old) => old && { ...old, cases: old.cases.filter((existing) => existing.id !== item.id) });
    notify("Кейс удалён");
  }

  if (loading && !data) return <LoadingScreen text="Открываем Арсенал…" />;
  if (error || !data) return <ErrorScreen title="Не удалось открыть Арсенал" message={error} onRetry={() => void reload()} />;

  return (
    <main className="page">
      <PageHeader
        eyebrow="МОЙ АРСЕНАЛ"
        title="Ваш профиль. Ваши доказательства."
        description="Всё, что здесь сохранено, сразу попадает в промпты Скаута, Стратега, Разработчика и Авто-лута — без перезапуска."
      />
      <div className="arsenal-layout">
        <ProfileEditor
          key={data.profile.updatedAt}
          profile={data.profile}
          busy={busy === "profile"}
          onSave={(patch) => void saveProfile(patch)}
          onError={(message) => notify(message, true)}
        />
        <PortfolioEditor
          cases={data.cases}
          branches={data.progress.branches}
          busy={busy}
          onCreate={createCase}
          onUpdate={updateCase}
          onDelete={deleteCase}
        />
      </div>
    </main>
  );
}
