"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { api, type ActionResult, type Case, type Lead } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import type { ApplyResult, RunAction } from "./types";

interface AssessmentProps {
  lead: Lead;
  cases: Case[];
  pending: string;
  run: RunAction;
  onApply: ApplyResult;
  onAdopt: (updated: Lead) => void;
  onDirty: (dirty: boolean) => void;
}

/** Смонтирован с ключом по полям Скаута: после сохранения JSON на сервере форма перечитывает значения. */
export function Assessment({ lead, cases, pending, run, onApply, onAdopt, onDirty }: AssessmentProps) {
  const [score, setScore] = useState(lead.scoutScore?.toString() ?? "");
  const [summary, setSummary] = useState(lead.scoutSummary ?? "");
  const [caseId, setCaseId] = useState(lead.recommendedCaseId ?? "");
  const busy = Boolean(pending);
  const dirty = score !== (lead.scoutScore?.toString() ?? "") || summary !== (lead.scoutSummary ?? "") || caseId !== (lead.recommendedCaseId ?? "");

  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  const submit = () => run("review", async () => {
    const result = await api<ActionResult>(`projects/${lead.id}/review`, "POST", {
      score: Number(score),
      summary,
      redFlags: lead.scoutRedFlags,
      recommendedCaseId: caseId || null,
    });
    onApply(result, lead.reviewedAt ? "Разбор обновлён" : "Разбор сохранён", lead.isSample);
    onAdopt(result.project);
  });

  const realCases = cases.filter((item) => !item.isSample);
  const sampleCases = cases.filter((item) => item.isSample);

  return (
    <div className="assessment">
      <div className="section-label">
        БЫСТРЫЙ РАЗБОР
        <span>{lead.reviewedAt ? "Разбор засчитан" : "+10 XP"}</span>
      </div>
      <div className="assessment-row">
        <label>
          Оценка
          <select aria-label="Оценка заказа" value={score} onChange={(event) => setScore(event.target.value)} disabled={busy}>
            <option value="">— / 10</option>
            {Array.from({ length: 10 }, (_, index) => <option key={index} value={index + 1}>{index + 1} / 10</option>)}
          </select>
        </label>
        <label className="grow">
          Вывод Скаута
          <input value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="Почему стоит (или не стоит) брать этот заказ?" maxLength={50000} disabled={busy} />
        </label>
        <Button loading={pending === "review"} disabled={busy || !score || !summary.trim()} icon={<Check size={15} />} onClick={() => void submit()}>
          Оценить
        </Button>
      </div>
      <label className="case-select">
        Кейс для отклика
        <select value={caseId} onChange={(event) => setCaseId(event.target.value)} disabled={busy}>
          <option value="">Без кейса — предложить демо</option>
          {realCases.length > 0 && (
            <optgroup label="Мои работы">
              {realCases.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </optgroup>
          )}
          {sampleCases.length > 0 && (
            <optgroup label="Учебные примеры (не считаются опытом)">
              {sampleCases.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </optgroup>
          )}
        </select>
      </label>
      <p className="hint">Кейс сохраняется вместе с разбором и попадает в промпт Стратега. «Снайпер» засчитывает отклики только с реальными кейсами.</p>
    </div>
  );
}
