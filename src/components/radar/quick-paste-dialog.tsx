"use client";
import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { api, errorMessage, type Branch, type Lead } from "@/lib/client/api";
import { PLATFORMS } from "@/lib/client/leads";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

const MAX_MINOR = 2_147_483_647;

interface QuickPasteDialogProps {
  branches: Branch[];
  defaultBranchId: string;
  onClose: () => void;
  onCreated: (lead: Lead, duplicate: boolean) => void;
  onError: (message: string) => void;
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function toMinor(amount: string): number | null {
  if (!amount) return null;
  const minor = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > MAX_MINOR) throw new Error("Проверьте бюджет");
  return minor;
}

export function QuickPasteDialog({ branches, defaultBranchId, onClose, onCreated, onError }: QuickPasteDialogProps) {
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const minor = toMinor(field(form, "budget"));
      const result = await api<{ project: Lead; duplicate: boolean }>("projects/paste", "POST", {
        rawText: field(form, "rawText"),
        title: field(form, "title") || undefined,
        sourceUrl: field(form, "sourceUrl") || null,
        platform: field(form, "platform"),
        skillBranchId: field(form, "skillBranchId"),
        language: field(form, "language"),
        budgetMinMinor: minor,
        budgetMaxMinor: minor,
        currency: minor === null ? null : field(form, "currency"),
        budgetType: minor === null ? "UNKNOWN" : field(form, "budgetType"),
      });
      onCreated(result.project, result.duplicate);
    } catch (error) {
      onError(errorMessage(error, "Не удалось добавить заказ"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title="Новая возможность" onClose={onClose} busy={busy}>
      <p className="muted">Вставьте заказ с любой площадки: Upwork, Fiverr, Reddit, Telegram-чаты.</p>
      <form onSubmit={submit} className="form-stack">
        <label>
          Текст заказа
          <textarea name="rawText" required autoFocus rows={7} maxLength={50000} placeholder="Что нужно сделать, требования, сроки…" />
        </label>
        <div className="form-grid">
          <label>
            Заголовок <span className="muted">по умолчанию первая строка</span>
            <input name="title" maxLength={300} placeholder="Telegram-бот для записи" />
          </label>
          <label>
            Ссылка на оригинал <span className="muted">необязательно</span>
            <input name="sourceUrl" type="url" placeholder="https://…" />
          </label>
        </div>
        <div className="form-grid three-even">
          <label>
            Площадка
            <select name="platform" defaultValue="TELEGRAM">
              {PLATFORMS.map((platform) => <option key={platform}>{platform}</option>)}
            </select>
          </label>
          <label>
            Ветка навыка
            <select name="skillBranchId" required defaultValue={defaultBranchId}>
              {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          </label>
          <label>
            Язык заказа
            <select name="language" defaultValue="UNKNOWN">
              <option value="UNKNOWN">Определит ИИ</option>
              <option value="RU">Русский</option>
              <option value="UK">Українська</option>
              <option value="EN">English</option>
            </select>
          </label>
        </div>
        <div className="form-grid three">
          <label>
            Бюджет
            <input name="budget" type="number" min="0" step="0.01" max="21474836.47" placeholder="Не указан" />
          </label>
          <label>
            Валюта
            <select name="currency"><option>USD</option><option>UAH</option><option>EUR</option></select>
          </label>
          <label>
            Тип
            <select name="budgetType"><option value="FIXED">За проект</option><option value="HOURLY">За час</option></select>
          </label>
        </div>
        <div className="modal-footer">
          <Button disabled={busy} onClick={onClose}>Отмена</Button>
          <Button type="submit" variant="primary" loading={busy} icon={<Plus size={16} />}>Добавить в Radar</Button>
        </div>
      </form>
    </Dialog>
  );
}
