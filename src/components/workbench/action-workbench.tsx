"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown, ExternalLink, FileText } from "lucide-react";
import { api, errorMessage, type ActionResult, type Branch, type Case, type Lead, type Profile } from "@/lib/client/api";
import { allowedStatus, budget, ROLES, STATUSES, STATUS_ORDER, type Role, type Status } from "@/lib/client/leads";
import { SampleBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { Assessment } from "./assessment";
import { DeveloperTab } from "./developer-tab";
import { LootTab } from "./loot-tab";
import { NotesPanel } from "./notes-panel";
import { ScoutTab } from "./scout-tab";
import { StrategistTab } from "./strategist-tab";
import type { ApplyResult, RoleTabProps, RunAction } from "./types";
import { useDrafts } from "./use-drafts";

interface ActionWorkbenchProps {
  lead: Lead;
  profile: Profile;
  cases: Case[];
  branches: Branch[];
  onApply: ApplyResult;
  onCaseSaved: (item: Case) => void;
  onBusy: (busy: boolean) => void;
  onDirty: (dirty: boolean) => void;
}

type Confirmation = "send" | "complete";

/** Монтируется с key={lead.id}: состояние верстака принадлежит одному заказу. */
export function ActionWorkbench({ lead, profile, cases, branches, onApply, onCaseSaved, onBusy, onDirty }: ActionWorkbenchProps) {
  const notify = useToast();
  const [role, setRole] = useState<Role>("scout");
  const [pending, setPending] = useState("");
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [assessmentDirty, setAssessmentDirty] = useState(false);
  const [notesDirty, setNotesDirty] = useState(false);
  const locked = useRef(false);
  const drafts = useDrafts(lead);

  const dirty = drafts.anyDirty || assessmentDirty || notesDirty;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

  const run = useCallback<RunAction>(async (name, work) => {
    if (locked.current) return;
    locked.current = true;
    setPending(name);
    onBusy(true);
    try {
      await work();
    } catch (error) {
      notify(errorMessage(error, "Не удалось выполнить действие"), true);
    } finally {
      locked.current = false;
      setPending("");
      onBusy(false);
    }
  }, [notify, onBusy]);

  function changeStatus(status: Status) {
    if (status === lead.status) return;
    if (status === "PROPOSAL_SENT") {
      setRole("strategist");
      setConfirm("send");
      return;
    }
    if (status === "COMPLETED") {
      setConfirm("complete");
      return;
    }
    void run("status", async () => {
      const result = await api<ActionResult>(`projects/${lead.id}/status`, "POST", { status });
      onApply(result, `Статус: ${STATUSES[status]}`, lead.isSample);
    });
  }

  const confirmAction = () => run(confirm ?? "", async () => {
    if (confirm === "send") {
      const text = drafts.drafts.strategist;
      if (drafts.isDirty("strategist")) {
        drafts.adopt(await api<Lead>(`projects/${lead.id}/prompts/strategist`, "PUT", { result: text }), "strategist");
      }
      const result = await api<ActionResult>(`projects/${lead.id}/proposal`, "POST", { confirmed: true, finalProposal: text });
      onApply(result, "Ручная отправка подтверждена", lead.isSample);
    } else if (confirm === "complete") {
      const result = await api<ActionResult>(`projects/${lead.id}/status`, "POST", { status: "COMPLETED" });
      onApply(result, "Квест выполнен", lead.isSample);
      setRole("loot");
    }
    setConfirm(null);
  });

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const last = ROLES.length - 1;
    const next = event.key === "Home" ? 0 : event.key === "End" ? last : (index + (event.key === "ArrowRight" ? 1 : last)) % ROLES.length;
    const target = ROLES[next]!;
    setRole(target.id);
    document.getElementById(`tab-${target.id}`)?.focus();
  }

  const tabProps: RoleTabProps = {
    lead,
    profile,
    cases,
    draft: drafts.drafts[role],
    dirty: drafts.isDirty(role),
    pending,
    run,
    onEdit: drafts.edit,
    onAdopt: drafts.adopt,
    onApply,
  };
  const busy = Boolean(pending);
  const scoutKey = `${lead.scoutScore}|${lead.scoutSummary}|${lead.recommendedCaseId}`;

  return (
    <section className="workbench" aria-label="Верстак заказа">
      <div className="workbench-heading">
        <div className="eyebrow"><span className="live-dot" /> ACTION WORKBENCH <span className="muted">/ {lead.platform}</span></div>
        <div className="title-row">
          <h2>{lead.title}</h2>
          {lead.sourceUrl && /^https?:\/\//.test(lead.sourceUrl) && (
            <a className="icon-button" href={lead.sourceUrl} target="_blank" rel="noreferrer" aria-label="Открыть оригинал заказа" title="Открыть оригинал">
              <ExternalLink size={18} />
            </a>
          )}
        </div>
        <div className="project-meta">
          <strong>{budget(lead)}</strong>
          <StatusBadge status={lead.status} />
          {lead.isSample && <SampleBadge withoutXp />}
        </div>
        <label className="status-control">
          Статус проекта
          <select value={lead.status} disabled={busy} onChange={(event) => changeStatus(event.target.value as Status)}>
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status} disabled={!allowedStatus(lead.status, status)}>{STATUSES[status]}</option>
            ))}
          </select>
        </label>
      </div>

      <details className="brief" open>
        <summary><FileText size={15} /> Описание задачи <ChevronDown size={14} /></summary>
        <p>{lead.description}</p>
      </details>

      <Assessment
        key={scoutKey}
        lead={lead}
        cases={cases}
        pending={pending}
        run={run}
        onApply={onApply}
        onAdopt={(updated) => drafts.adopt(updated, "scout")}
        onDirty={setAssessmentDirty}
      />

      <div className="tabs" role="tablist" aria-label="ИИ-роли">
        {ROLES.map((item, index) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-controls="role-panel"
            aria-selected={role === item.id}
            tabIndex={role === item.id ? 0 : -1}
            onClick={() => setRole(item.id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            <span>0{index + 1}</span>
            {item.title}
            {drafts.isDirty(item.id) && <i className="draft-dot" aria-label="Несохранённый черновик" />}
          </button>
        ))}
      </div>

      <div className="role-panel" id="role-panel" role="tabpanel" aria-labelledby={`tab-${role}`}>
        {role === "scout" && <ScoutTab {...tabProps} />}
        {role === "strategist" && <StrategistTab {...tabProps} onRequestSend={() => setConfirm("send")} />}
        {role === "developer" && <DeveloperTab {...tabProps} />}
        {role === "loot" && <LootTab {...tabProps} branches={branches} onRequestComplete={() => setConfirm("complete")} onCaseSaved={onCaseSaved} />}
      </div>

      <NotesPanel lead={lead} pending={pending} run={run} onApply={onApply} onDirty={setNotesDirty} />

      {confirm && (
        <Dialog title={confirm === "send" ? "Подтвердить ручную отправку" : "Завершить проект"} onClose={() => setConfirm(null)} busy={busy}>
          <p>
            {confirm === "send"
              ? "Подтверждаю, что проверил этот текст и уже отправил его клиенту самостоятельно."
              : "Работа выполнена и результат передан клиенту. Статус заказа изменится на «Выполнен»."}
          </p>
          {confirm === "send" && (
            <pre className="confirmation-text">{drafts.drafts.strategist || "Сначала заполните текст отклика во вкладке «Стратег»."}</pre>
          )}
          {lead.isSample && <p className="hint">Это учебный пример. XP начислен не будет.</p>}
          <div className="modal-footer">
            <Button disabled={busy} onClick={() => setConfirm(null)}>Отмена</Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={confirm === "send" && !drafts.drafts.strategist.trim()}
              icon={<Check size={15} />}
              onClick={() => void confirmAction()}
            >
              Подтверждаю
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
