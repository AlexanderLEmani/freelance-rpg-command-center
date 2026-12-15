"use client";
import { useEffect, useRef, useState } from "react";
import { api, type ActionResult, type Lead } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import type { ApplyResult, RunAction } from "./types";

interface NotesPanelProps {
  lead: Lead;
  pending: string;
  run: RunAction;
  onApply: ApplyResult;
  onDirty: (dirty: boolean) => void;
}

export function NotesPanel({ lead, pending, run, onApply, onDirty }: NotesPanelProps) {
  const [note, setNote] = useState("");
  // Один eventId на текст заметки: повтор после сетевой ошибки не начислит XP дважды.
  const eventId = useRef<string | null>(null);
  const busy = Boolean(pending);
  const dirty = Boolean(note.trim());

  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  const submit = (milestone: boolean) => run(milestone ? "milestone" : "note", async () => {
    eventId.current ??= crypto.randomUUID();
    const result = await api<ActionResult>(`projects/${lead.id}/${milestone ? "milestones" : "notes"}`, "POST", { eventId: eventId.current, text: note });
    onApply(result, milestone ? "Этап закрыт" : "Заметка добавлена");
    setNote("");
    eventId.current = null;
  });

  return (
    <details className="notes" open={lead.status === "IN_PROGRESS" || undefined}>
      <summary>
        Заметки и этапы работы <span className="muted">Кузница</span>
      </summary>
      {lead.solutionNotes && <p className="existing-notes">{lead.solutionNotes}</p>}
      <label>
        Новая заметка
        <textarea
          rows={3}
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            eventId.current = null;
          }}
          placeholder="Решение, результат или завершённый этап…"
          disabled={busy}
          maxLength={50000}
        />
      </label>
      <div className="note-actions">
        <Button loading={pending === "note"} disabled={busy || !dirty || lead.isSample} onClick={() => void submit(false)}>
          Добавить заметку (+10 XP)
        </Button>
        <Button
          loading={pending === "milestone"}
          disabled={busy || !dirty || lead.isSample || lead.status !== "IN_PROGRESS"}
          title={lead.status !== "IN_PROGRESS" ? "Этапы закрываются у проекта в работе" : undefined}
          onClick={() => void submit(true)}
        >
          Закрыть этап (+50 XP)
        </Button>
      </div>
      {lead.isSample && <p className="hint">Учебные заказы не участвуют в квестах. Добавьте свой заказ через Quick-Paste.</p>}
    </details>
  );
}
