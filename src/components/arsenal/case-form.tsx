"use client";
import type { FormEvent } from "react";
import { Save } from "lucide-react";
import type { Branch, Case } from "@/lib/client/api";
import { stringList } from "@/lib/client/api";
import { Button } from "@/components/ui/button";

export interface CaseInput {
  title: string;
  summary: string;
  problem: string;
  solution: string;
  stack: string[];
  outcome: string;
  skillBranchId: string;
  durationDays: number | null;
  repositoryUrl: string | null;
  demoUrl: string | null;
  isSample?: boolean;
}

export type CaseDraft = Omit<CaseInput, "isSample"> & { isSample: boolean };

export function caseToDraft(item: Case): CaseDraft {
  return {
    title: item.title,
    summary: item.summary,
    problem: item.problem,
    solution: item.solution,
    stack: stringList(item.stack),
    outcome: item.outcome,
    skillBranchId: item.skillBranchId,
    durationDays: item.durationDays,
    repositoryUrl: item.repositoryUrl,
    demoUrl: item.demoUrl,
    isSample: item.isSample,
  };
}

export function emptyCaseDraft(skillBranchId: string): CaseDraft {
  return { title: "", summary: "", problem: "", solution: "", stack: [], outcome: "", skillBranchId, durationDays: null, repositoryUrl: null, demoUrl: null, isSample: false };
}

interface CaseFormProps {
  branches: Branch[];
  initial: CaseDraft;
  /** Кейс из завершённого заказа всегда реальный, переключатель учебного флага скрыт. */
  allowSampleToggle: boolean;
  busy: boolean;
  submitLabel: string;
  onSubmit: (input: CaseInput) => void;
  onCancel: () => void;
}

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export function CaseForm({ branches, initial, allowSampleToggle, busy, submitLabel, onSubmit, onCancel }: CaseFormProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const duration = text(form, "durationDays");
    onSubmit({
      title: text(form, "title"),
      summary: text(form, "summary"),
      problem: text(form, "problem"),
      solution: text(form, "solution"),
      stack: [...new Set(text(form, "stack").split(/[,\n]/).map((item) => item.trim()).filter(Boolean))],
      outcome: text(form, "outcome"),
      skillBranchId: text(form, "skillBranchId"),
      durationDays: duration ? Number(duration) : null,
      repositoryUrl: text(form, "repositoryUrl") || null,
      demoUrl: text(form, "demoUrl") || null,
      ...(allowSampleToggle ? { isSample: form.get("isSample") === "on" } : {}),
    });
  }

  return (
    <form className="form-stack" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Название кейса
          <input name="title" required maxLength={300} defaultValue={initial.title} placeholder="Telegram-бот записи для барбершопа" />
        </label>
        <label>
          Ветка навыка
          <select name="skillBranchId" required defaultValue={initial.skillBranchId}>
            {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
          </select>
        </label>
      </div>
      <label>
        Кратко: какую боль бизнеса решает
        <input name="summary" required maxLength={2000} defaultValue={initial.summary} placeholder="Клиенты записываются сами, администратор получает готовую заявку" />
      </label>
      <div className="form-grid">
        <label>
          Задача
          <textarea name="problem" required rows={4} maxLength={50000} defaultValue={initial.problem} placeholder="Что было не так и какие были ограничения" />
        </label>
        <label>
          Решение
          <textarea name="solution" required rows={4} maxLength={50000} defaultValue={initial.solution} placeholder="Конкретные шаги, которые вы сделали" />
        </label>
      </div>
      <label>
        Результат
        <textarea name="outcome" required rows={3} maxLength={50000} defaultValue={initial.outcome} placeholder="Наблюдаемый итог без выдуманных метрик" />
      </label>
      <div className="form-grid three-even">
        <label>
          Стек <span className="muted">через запятую</span>
          <input name="stack" defaultValue={initial.stack.join(", ")} placeholder="TypeScript, grammY, SQLite" />
        </label>
        <label>
          Срок, дней
          <input name="durationDays" type="number" min={0} step={1} defaultValue={initial.durationDays ?? ""} placeholder="Не указан" />
        </label>
        <span />
      </div>
      <div className="form-grid">
        <label>
          GitHub / репозиторий
          <input name="repositoryUrl" type="url" defaultValue={initial.repositoryUrl ?? ""} placeholder="https://github.com/…" />
        </label>
        <label>
          Видео или демо
          <input name="demoUrl" type="url" defaultValue={initial.demoUrl ?? ""} placeholder="https://…" />
        </label>
      </div>
      {allowSampleToggle && (
        <label className="checkbox">
          <input type="checkbox" name="isSample" defaultChecked={initial.isSample} />
          Учебный пример: не выдавать за реальную работу и не начислять XP
        </label>
      )}
      <div className="modal-footer">
        <Button disabled={busy} onClick={onCancel}>Отмена</Button>
        <Button type="submit" variant="primary" loading={busy} icon={<Save size={15} />}>{submitLabel}</Button>
      </div>
    </form>
  );
}
