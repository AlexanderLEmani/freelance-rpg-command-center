"use client";
import { useState } from "react";
import { BriefcaseBusiness, ExternalLink, Github, Pencil, Plus, Trash2 } from "lucide-react";
import { stringList, type Branch, type Case } from "@/lib/client/api";
import { Badge, BranchDot, SampleBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { CaseForm, caseToDraft, emptyCaseDraft, type CaseInput } from "./case-form";

type Editing = { mode: "create" } | { mode: "edit"; item: Case };

interface PortfolioEditorProps {
  cases: Case[];
  branches: Branch[];
  busy: string;
  onCreate: (input: CaseInput) => Promise<boolean>;
  onUpdate: (id: string, input: CaseInput) => Promise<boolean>;
  onDelete: (item: Case) => Promise<void>;
}

export function PortfolioEditor({ cases, branches, busy, onCreate, onUpdate, onDelete }: PortfolioEditorProps) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const realCases = cases.filter((item) => !item.isSample);
  const sampleCases = cases.filter((item) => item.isSample);

  async function submit(input: CaseInput) {
    if (!editing) return;
    const saved = editing.mode === "create" ? await onCreate(input) : await onUpdate(editing.item.id, input);
    if (saved) setEditing(null);
  }

  const renderList = (items: Case[]) => (
    <div className="case-grid">
      {items.map((item) => (
        <CaseCard
          key={item.id}
          item={item}
          branch={branches.find((branch) => branch.id === item.skillBranchId)}
          busy={Boolean(busy)}
          onEdit={() => setEditing({ mode: "edit", item })}
          onDelete={() => void onDelete(item)}
        />
      ))}
    </div>
  );

  return (
    <section className="panel">
      <div className="panel-title">
        <h2><BriefcaseBusiness size={17} /> Демо-кейсы</h2>
        <Button variant="primary" icon={<Plus size={15} />} disabled={Boolean(busy)} onClick={() => setEditing({ mode: "create" })}>
          Новый кейс
        </Button>
      </div>
      <p className="muted panel-intro">
        Скаут выбирает кейс для отклика только среди реальных работ. Реальный кейс даёт +50 XP один раз и продвигает дейлик «Кузница».
      </p>

      <h3 className="group-title">Мои работы <span>{realCases.length}</span></h3>
      {realCases.length ? renderList(realCases) : (
        <div className="empty compact">
          <p>Пока нет реальных кейсов. Добавьте демо-проект с GitHub или видео — даже небольшой рабочий прототип лучше обещаний.</p>
        </div>
      )}

      {sampleCases.length > 0 && (
        <>
          <h3 className="group-title">Учебные примеры <span>{sampleCases.length}</span></h3>
          <p className="hint">Вымышлены и помечены isSample: нейросети не выдадут их за ваш опыт. Замените тексты своей работой и снимите флаг — или удалите.</p>
          {renderList(sampleCases)}
        </>
      )}

      {editing && (
        <Dialog title={editing.mode === "create" ? "Новый кейс" : "Редактировать кейс"} onClose={() => setEditing(null)} busy={busy === "case"} wide>
          <CaseForm
            branches={branches}
            initial={editing.mode === "create" ? emptyCaseDraft(branches[0]?.id ?? "") : caseToDraft(editing.item)}
            allowSampleToggle={editing.mode === "create" || editing.item.sourceProjectId === null}
            busy={busy === "case"}
            submitLabel={editing.mode === "create" ? "Добавить кейс" : "Сохранить изменения"}
            onSubmit={(input) => void submit(input)}
            onCancel={() => setEditing(null)}
          />
        </Dialog>
      )}
    </section>
  );
}

function CaseCard({ item, branch, busy, onEdit, onDelete }: { item: Case; branch: Branch | undefined; busy: boolean; onEdit: () => void; onDelete: () => void }) {
  const stack = stringList(item.stack);
  return (
    <article className={item.isSample ? "case-card sample" : "case-card"}>
      <div className="case-card-top">
        {item.isSample ? <SampleBadge /> : <Badge tone="status-completed">Реальная работа</Badge>}
        {item.sourceProjectId && <Badge>Из заказа</Badge>}
        <BranchDot color={branch?.color} name={branch?.name} />
      </div>
      <h4>{item.title}</h4>
      <p>{item.summary}</p>
      {stack.length > 0 && <div className="chips">{stack.map((tool) => <span key={tool} className="chip">{tool}</span>)}</div>}
      <div className="case-card-footer">
        <div className="case-links">
          {item.repositoryUrl && <a href={item.repositoryUrl} target="_blank" rel="noreferrer" className="text-link"><Github size={13} /> Код</a>}
          {item.demoUrl && <a href={item.demoUrl} target="_blank" rel="noreferrer" className="text-link"><ExternalLink size={13} /> Демо</a>}
          {!item.repositoryUrl && !item.demoUrl && <span className="muted">Нет публичных ссылок</span>}
        </div>
        <div className="case-actions">
          <Button variant="ghost" disabled={busy} icon={<Pencil size={14} />} onClick={onEdit} aria-label={`Редактировать «${item.title}»`}>Изменить</Button>
          <Button variant="danger" disabled={busy} icon={<Trash2 size={14} />} onClick={onDelete} aria-label={`Удалить «${item.title}»`} />
        </div>
      </div>
    </article>
  );
}
