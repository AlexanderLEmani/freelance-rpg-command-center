"use client";
import { useState } from "react";
import { PackagePlus, Trophy } from "lucide-react";
import { api, type Branch, type Case, type CaseResult } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CaseForm, caseToDraft, emptyCaseDraft, type CaseDraft, type CaseInput } from "@/components/arsenal/case-form";
import { AiActions } from "./ai-actions";
import type { RoleTabProps } from "./types";

interface LootTabProps extends RoleTabProps {
  branches: Branch[];
  onRequestComplete: () => void;
  onCaseSaved: (item: Case) => void;
}

export function LootTab({ branches, onRequestComplete, onCaseSaved, ...props }: LootTabProps) {
  const { lead, cases, pending, run, onApply } = props;
  const [caseFormOpen, setCaseFormOpen] = useState(false);
  const existing = cases.find((item) => item.sourceProjectId === lead.id);
  const canPackage = lead.status === "COMPLETED" && !lead.isSample;

  const initial: CaseDraft = existing
    ? caseToDraft(existing)
    : { ...emptyCaseDraft(lead.skillBranchId), title: lead.title, problem: lead.description, solution: lead.solutionNotes };

  const saveCase = (input: CaseInput) => run("case", async () => {
    const result = await api<CaseResult>(`projects/${lead.id}/portfolio`, "POST", input);
    onCaseSaved(result.portfolioCase);
    onApply({ progress: result.progress }, existing ? "Кейс в Арсенале обновлён" : "Кейс добавлен в Арсенал");
    setCaseFormOpen(false);
  });

  let status: string;
  if (lead.status === "IN_PROGRESS") status = "Опишите результат в заметках — он войдёт в промпт Авто-лута. Затем закройте квест.";
  else if (lead.status === "COMPLETED") status = lead.isSample
    ? "Учебный заказ выполнен. Кейсы в Арсенал добавляются только из реальных заказов."
    : existing ? `Кейс «${existing.title}» уже в Арсенале — его можно обновить.` : "Сгенерируйте упаковку, проверьте факты и добавьте кейс в Арсенал (+50 XP).";
  else status = "Квест закрывается, когда заказ в статусе «В работе». Сначала переведите проект в работу.";

  return (
    <AiActions {...props} role="loot" hint="Упаковка кейса: Задача → Решение → Стек → Срок/Результат. Основа — ваши заметки, а не текст заказа.">
      <div className="quest-action">
        <div>
          <strong>{lead.status === "COMPLETED" ? "Лут собран" : "Завершите проект. Заберите опыт."}</strong>
          <p>{status}</p>
        </div>
        <div className="quest-buttons">
          {lead.status !== "COMPLETED" && (
            <Button variant="reward" disabled={Boolean(pending) || lead.status !== "IN_PROGRESS"} icon={<Trophy size={16} />} onClick={onRequestComplete}>
              Квест выполнен (+300 XP)
            </Button>
          )}
          {canPackage && (
            <Button variant="reward" disabled={Boolean(pending)} icon={<PackagePlus size={16} />} onClick={() => setCaseFormOpen(true)}>
              {existing ? "Обновить кейс в Арсенале" : "Добавить кейс в Арсенал (+50 XP)"}
            </Button>
          )}
        </div>
      </div>
      {caseFormOpen && (
        <Dialog title={existing ? "Обновить кейс" : "Кейс из выполненного заказа"} onClose={() => setCaseFormOpen(false)} busy={pending === "case"} wide>
          <p className="muted">Перенесите проверенные факты из черновика Авто-лута. Не указывайте метрики и ссылки, которых нет.</p>
          <CaseForm
            branches={branches}
            initial={initial}
            allowSampleToggle={false}
            busy={pending === "case"}
            submitLabel={existing ? "Сохранить кейс" : "Добавить в Арсенал"}
            onSubmit={(input) => void saveCase(input)}
            onCancel={() => setCaseFormOpen(false)}
          />
        </Dialog>
      )}
    </AiActions>
  );
}
