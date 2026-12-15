"use client";
import type { ReactNode } from "react";
import { Check, Clipboard, Save, Sparkles } from "lucide-react";
import { api, type Lead } from "@/lib/client/api";
import { ROLES, type Role } from "@/lib/client/leads";
import { useClipboard } from "@/hooks/use-clipboard";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { RoleTabProps } from "./types";

interface AiActionsProps extends RoleTabProps {
  role: Role;
  hint: string;
  editorLabel?: string;
  placeholder?: string;
  monospace?: boolean;
  children?: ReactNode;
}

export function AiActions({ lead, profile, role, draft, dirty, pending, run, onEdit, onAdopt, onApply, hint, editorLabel = "Ответ нейросети / черновик", placeholder = "Вставьте ответ из веб-чата или начните писать здесь…", monospace = false, children }: AiActionsProps) {
  const clipboard = useClipboard();
  const meta = ROLES.find((item) => item.id === role)!;
  const busy = Boolean(pending);

  const copyPrompt = () => run("copy", async () => {
    const prompt = await api<{ web: string }>(`projects/${lead.id}/prompts/${role}`);
    await clipboard.copy(prompt.web);
  });

  const generate = () => {
    if (dirty && !window.confirm("Генерация заменит несохранённый текст этой вкладки. Продолжить?")) return;
    void run("generate", async () => {
      const updated = await api<Lead>(`projects/${lead.id}/generate/${role}`, "POST");
      onAdopt(updated, role);
      onApply({ project: updated }, "Ответ нейросети сохранён");
    });
  };

  const save = () => run("save", async () => {
    const updated = await api<Lead>(`projects/${lead.id}/prompts/${role}`, "PUT", { result: draft });
    onAdopt(updated, role);
    onApply({ project: updated }, role === "scout" ? "JSON Скаута сохранён — подтвердите оценку кнопкой «Оценить»" : "Черновик сохранён");
  });

  return (
    <>
      <div className="role-title">
        <div>
          <h3>{meta.caption}</h3>
          <p className="muted">{hint}</p>
        </div>
        <span className="mode-badge">{profile.aiMode === "WEB" ? "WEB · 0 ₴ API" : `API · ${profile.aiProvider}`}</span>
      </div>
      <div className="ai-buttons">
        <Button
          variant="primary"
          loading={pending === "copy"}
          disabled={busy}
          icon={clipboard.copied ? <Check size={16} /> : <Clipboard size={16} />}
          onClick={() => void copyPrompt()}
        >
          {clipboard.copied ? "Скопировано!" : "Скопировать промпт для веб-чата"}
        </Button>
        <Button
          loading={pending === "generate"}
          disabled={busy}
          icon={<Sparkles size={15} />}
          onClick={generate}
          title={profile.aiMode === "WEB" ? "Включите режим API в панели «Режим помощника»" : undefined}
        >
          Сгенерировать через API
        </Button>
      </div>
      <label className="editor-label">
        <span>
          {editorLabel}
          <small>{dirty ? "Есть несохранённые изменения" : "Сохранено в базе"}</small>
        </span>
        <textarea
          className={monospace ? "draft-editor code" : "draft-editor"}
          value={draft}
          onChange={(event) => onEdit(role, event.target.value)}
          rows={11}
          maxLength={50000}
          spellCheck={!monospace}
          placeholder={placeholder}
          disabled={busy}
        />
      </label>
      <div className="editor-footer">
        <span className="muted">{draft.length.toLocaleString("ru")} символов · отправка только вручную</span>
        <Button loading={pending === "save"} disabled={busy || !draft.trim() || !dirty} icon={<Save size={15} />} onClick={() => void save()}>
          Сохранить ответ
        </Button>
      </div>
      {children}
      {clipboard.fallback !== null && (
        <Dialog title="Промпт готов к копированию" onClose={clipboard.closeFallback}>
          <p className="muted">Браузер ограничил доступ к буферу обмена. Выделите текст и нажмите Ctrl/Cmd + C.</p>
          <textarea
            aria-label="Готовый промпт"
            className="fallback-prompt"
            readOnly
            autoFocus
            value={clipboard.fallback}
            onFocus={(event) => event.target.select()}
            rows={15}
          />
          <Button onClick={clipboard.closeFallback}>Готово</Button>
        </Dialog>
      )}
    </>
  );
}
