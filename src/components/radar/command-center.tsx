"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Radar } from "lucide-react";
import { api, errorMessage, loadLeads, stringList, type Case, type Lead, type Profile, type ProfileWithProgress, type Progress, type SyncResult } from "@/lib/client/api";
import { describeGain, gainMessage } from "@/lib/client/xp";
import { useFreelancehuntPolling } from "@/hooks/use-freelancehunt-polling";
import { useHotkeys } from "@/hooks/use-hotkeys";
import { DailyQuests } from "@/components/hud/daily-quests";
import { PlayerHud } from "@/components/hud/player-hud";
import { Button } from "@/components/ui/button";
import { ErrorScreen, LoadingScreen } from "@/components/ui/page-state";
import { useToast } from "@/components/ui/toast";
import { ActionWorkbench } from "@/components/workbench/action-workbench";
import { AiModeBar } from "@/components/workbench/ai-mode-bar";
import type { ApplyResult } from "@/components/workbench/types";
import { EMPTY_FILTERS, type Filters } from "./lead-filters";
import { LeadRadar } from "./lead-radar";
import { QuickPasteDialog } from "./quick-paste-dialog";

const PROGRESS_REFRESH_MS = 60_000;
const UNSAVED_WARNING = "В карточке есть несохранённые изменения. Перейти к другому заказу? Черновики ИИ-ролей останутся в этой вкладке браузера.";

type ProfileSettings = Partial<Pick<Profile, "aiMode" | "aiProvider" | "autoSync">>;

function freelancehuntSkills(profile: Profile): number[] {
  return stringList(profile.skillFilters).map(Number).filter((id) => Number.isInteger(id) && id > 0);
}

export function CommandCenter() {
  const notify = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [cases, setCases] = useState<Case[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [quickPasteOpen, setQuickPasteOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncBranchId, setSyncBranchId] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [now, setNow] = useState(0);

  const progressRef = useRef<Progress | null>(null);
  const progressVersion = useRef(0);
  const busyRef = useRef(false);
  const syncLock = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);
  busyRef.current = busy;

  const acceptProgress = useCallback((next: Progress) => {
    progressRef.current = next;
    setProgress(next);
  }, []);

  const initialize = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [allLeads, user, portfolio] = await Promise.all([loadLeads(), api<ProfileWithProgress>("profile"), api<Case[]>("portfolio")]);
      const { progress: snapshot, ...profileFields } = user;
      setLeads(allLeads);
      acceptProgress(snapshot);
      setProfile(profileFields);
      setCases(portfolio);
      setSyncBranchId((old) => old || snapshot.branches[0]?.id || "");
      setSelectedId((old) => (old && allLeads.some((lead) => lead.id === old) ? old : allLeads[0]?.id ?? null));
    } catch (error) {
      setLoadError(errorMessage(error, "Не удалось загрузить данные"));
    } finally {
      setLoading(false);
    }
  }, [acceptProgress]);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  // HOT-метки стареют, а после полуночи появляются новые дейлики — обновляем без перезагрузки.
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (busyRef.current || document.visibilityState !== "visible") return;
      const version = progressVersion.current;
      api<Progress>("progress")
        .then((next) => {
          if (!busyRef.current && version === progressVersion.current) acceptProgress(next);
        })
        .catch(() => undefined);
    }, PROGRESS_REFRESH_MS);
    return () => clearInterval(timer);
  }, [acceptProgress]);

  const applyResult = useCallback<ApplyResult>((result, message, isSample = false) => {
    if (result.project) {
      const updated = result.project;
      setLeads((old) => old.map((lead) => (lead.id === updated.id ? updated : lead)));
    }
    if (!result.progress) {
      notify(message);
      return;
    }
    progressVersion.current++;
    const gain = describeGain(progressRef.current, result.progress);
    acceptProgress(result.progress);
    notify(gainMessage(message, gain, isSample));
  }, [acceptProgress, notify]);

  const onCaseSaved = useCallback((item: Case) => {
    setCases((old) => [item, ...old.filter((existing) => existing.id !== item.id)]);
  }, []);

  const sync = useCallback(async (automatic: boolean) => {
    if (syncLock.current || !syncBranchId || !profile) return;
    syncLock.current = true;
    setSyncing(true);
    try {
      const result = await api<SyncResult>("integrations/freelancehunt/sync", "POST", {
        skillBranchId: syncBranchId,
        maxPages: 3,
        skills: freelancehuntSkills(profile),
      });
      if (result.status === "not_configured") {
        if (!automatic) notify(result.message || "Добавьте FREELANCEHUNT_API_TOKEN в .env, затем перезапустите npm run dev");
        return;
      }
      setLeads(await loadLeads());
      if (!automatic || result.imported > 0) {
        const more = result.hasMore ? " В выдаче есть ещё заказы — повторите синхронизацию позже." : "";
        notify(`Freelancehunt: новых заказов ${result.imported}, уже были в Radar (обновлены без дублей) ${result.updated}.${more}`);
      }
    } catch (error) {
      notify(errorMessage(error, "Ошибка синхронизации"), true);
    } finally {
      syncLock.current = false;
      setSyncing(false);
    }
  }, [notify, profile, syncBranchId]);

  useFreelancehuntPolling(Boolean(profile?.autoSync), () => sync(true));

  useHotkeys({
    "/": () => searchRef.current?.focus(),
    n: () => setQuickPasteOpen(true),
  });

  async function saveSettings(patch: ProfileSettings) {
    setSettingsBusy(true);
    try {
      const { progress: snapshot, ...updated } = await api<ProfileWithProgress>("profile", "PATCH", patch);
      setProfile(updated);
      acceptProgress(snapshot);
      notify("Настройки сохранены");
    } catch (error) {
      notify(errorMessage(error, "Не удалось сохранить настройки"), true);
    } finally {
      setSettingsBusy(false);
    }
  }

  function select(id: string) {
    if (id === selectedId) return;
    if (dirty && !window.confirm(UNSAVED_WARNING)) return;
    setSelectedId(id);
    setDirty(false);
  }

  function onLeadCreated(lead: Lead, duplicate: boolean) {
    setLeads((old) => (old.some((item) => item.id === lead.id) ? old : [lead, ...old]));
    setQuickPasteOpen(false);
    setFilters(EMPTY_FILTERS);
    notify(duplicate ? "Этот заказ уже есть в Radar — открываю его" : "Заказ добавлен в Radar");
    if (lead.id !== selectedId && (!dirty || window.confirm(UNSAVED_WARNING))) {
      setSelectedId(lead.id);
      setDirty(false);
    }
  }

  if (loading) return <LoadingScreen text="Загружаем ваш командный центр…" />;
  if (loadError || !progress || !profile) {
    return <ErrorScreen title="Не удалось загрузить командный центр" message={loadError} onRetry={() => void initialize()} />;
  }

  const active = leads.find((lead) => lead.id === selectedId);

  return (
    <main className="app-shell">
      <div className="dashboard">
        <div className="dashboard-heading">
          <div>
            <div className="eyebrow">ВАШ СЛЕДУЮЩИЙ УРОВЕНЬ</div>
            <h1>Меньше рутины. Больше побед.</h1>
            <p className="muted">Находите задачи, готовьте точные отклики, набирайте опыт.</p>
          </div>
          <Button variant="primary" icon={<Plus size={17} />} onClick={() => setQuickPasteOpen(true)}>
            Quick-Paste заказа <kbd>N</kbd>
          </Button>
        </div>

        <PlayerHud progress={progress} displayName={profile.displayName} />
        <DailyQuests quests={progress.quests} />

        <section className="workspace">
          <LeadRadar
            leads={leads}
            branches={progress.branches}
            filters={filters}
            onFiltersChange={setFilters}
            selectedId={selectedId}
            onSelect={select}
            selectionLocked={busy}
            now={now}
            searchRef={searchRef}
            onQuickPaste={() => setQuickPasteOpen(true)}
            sync={{
              syncing,
              branchId: syncBranchId,
              onBranchChange: setSyncBranchId,
              onSync: () => void sync(false),
              autoSync: profile.autoSync,
              autoSyncBusy: settingsBusy,
              onAutoSyncChange: (autoSync) => void saveSettings({ autoSync }),
              skillFilterCount: freelancehuntSkills(profile).length,
            }}
          />
          <div className="right-pane">
            <AiModeBar profile={profile} disabled={settingsBusy || busy} onChange={(patch) => void saveSettings(patch)} />
            {active ? (
              <ActionWorkbench
                key={active.id}
                lead={active}
                profile={profile}
                cases={cases}
                branches={progress.branches}
                onApply={applyResult}
                onCaseSaved={onCaseSaved}
                onBusy={setBusy}
                onDirty={setDirty}
              />
            ) : (
              <div className="workbench-empty">
                <Radar size={40} />
                <h2>Выберите следующую возможность</h2>
                <p>Откройте заказ слева, чтобы начать разбор.</p>
              </div>
            )}
          </div>
        </section>

        <footer className="app-footer">
          <span><span className="live-dot" /> Human-in-the-Loop · каждый отклик под вашим контролем</span>
          <span>Freelance RPG / Local workspace</span>
        </footer>
      </div>

      {quickPasteOpen && (
        <QuickPasteDialog
          branches={progress.branches}
          defaultBranchId={filters.branchId || syncBranchId}
          onClose={() => setQuickPasteOpen(false)}
          onError={(message) => notify(message, true)}
          onCreated={onLeadCreated}
        />
      )}
    </main>
  );
}
