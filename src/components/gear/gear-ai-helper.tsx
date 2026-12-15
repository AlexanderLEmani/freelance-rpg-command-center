"use client";
import { useState } from "react";
import { Check, Clipboard, Copy, Sparkles } from "lucide-react";
import type { Gear, GearPrompt, Profile } from "@/lib/client/api";
import { useClipboard } from "@/hooks/use-clipboard";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

const COPY_LABELS: Record<Gear["slot"], string> = {
  HELMET: "Скопировать промпт для био",
  WEAPON: "Скопировать промпт для README профиля",
  SHIELD: "Скопировать промпт для Telegram-витрины",
  ARMOR: "Скопировать промпт для профиля Freelancehunt",
  CLOAK: "Скопировать промпт для гига / LinkedIn",
  AMULET: "Скопировать промпт для плана прототипа",
};

const HINTS: Record<Gear["slot"], string> = {
  HELMET: "Три версии био (UK / RU / EN) и чек-лист аватара из вашего позиционирования и стека.",
  WEAPON: "README профиля GitHub с избранными репозиториями из синхронизированного списка.",
  SHIELD: "Bio профиля, описание канала, приветственный закреп и шаблон поста о проекте.",
  ARMOR: "Специализация, «Про себе» и описания портфолио для Freelancehunt — без цен и штампов.",
  CLOAK: "Английский гиг Fiverr (title, описание, пакеты, теги) и тексты для LinkedIn.",
  AMULET: "Выбор микро-задачи, план на вечер, стартовый промпт для AI-редактора и сценарий видео.",
};

interface GearAiHelperProps {
  item: Gear;
  profile: Profile;
  onPrompt: (mode: "web" | "api") => Promise<GearPrompt | null>;
}

/** Ответ API не сохраняется в базе: это черновик для переноса на площадку, XP за него не начисляется. */
export function GearAiHelper({ item, profile, onPrompt }: GearAiHelperProps) {
  const promptClipboard = useClipboard();
  const outputClipboard = useClipboard();
  const [pending, setPending] = useState<"" | "web" | "api">("");
  const [output, setOutput] = useState("");

  async function request(mode: "web" | "api") {
    setPending(mode);
    try {
      const result = await onPrompt(mode);
      if (!result) return;
      if (mode === "web") await promptClipboard.copy(result.web);
      else setOutput(result.output ?? "");
    } finally {
      setPending("");
    }
  }

  const fallback = promptClipboard.fallback ?? outputClipboard.fallback;
  return (
    <div className="gear-ai">
      <div className="role-title">
        <div>
          <h3>Помощник заполнения (ИИ-шаблон)</h3>
          <p className="muted">{HINTS[item.slot]} Контекст: Арсенал, реальные кейсы и репозитории GitHub.</p>
        </div>
        <span className="mode-badge">{profile.aiMode === "WEB" ? "WEB · 0 ₴ API" : `API · ${profile.aiProvider}`}</span>
      </div>
      <div className="ai-buttons">
        <Button
          variant="primary"
          loading={pending === "web"}
          disabled={Boolean(pending)}
          icon={promptClipboard.copied ? <Check size={16} /> : <Clipboard size={16} />}
          onClick={() => void request("web")}
        >
          {promptClipboard.copied ? "Скопировано!" : COPY_LABELS[item.slot]}
        </Button>
        <Button
          loading={pending === "api"}
          disabled={Boolean(pending)}
          icon={<Sparkles size={15} />}
          onClick={() => void request("api")}
          title={profile.aiMode === "WEB" ? "Включите режим API в Арсенале" : undefined}
        >
          Сгенерировать через API
        </Button>
      </div>
      {output && (
        <>
          <label className="editor-label">
            <span>
              Ответ нейросети
              <small>не сохраняется — проверьте и перенесите на площадку</small>
            </span>
            <textarea className="draft-editor" value={output} onChange={(event) => setOutput(event.target.value)} rows={12} maxLength={50000} />
          </label>
          <div className="editor-footer">
            <span className="muted">{output.length.toLocaleString("ru")} символов · публикация только вручную</span>
            <Button icon={outputClipboard.copied ? <Check size={15} /> : <Copy size={15} />} onClick={() => void outputClipboard.copy(output)}>
              {outputClipboard.copied ? "Скопировано!" : "Скопировать текст"}
            </Button>
          </div>
        </>
      )}
      {fallback !== null && (
        <Dialog
          title="Текст готов к копированию"
          onClose={() => {
            promptClipboard.closeFallback();
            outputClipboard.closeFallback();
          }}
        >
          <p className="muted">Браузер ограничил доступ к буферу обмена. Выделите текст и нажмите Ctrl/Cmd + C.</p>
          <textarea aria-label="Готовый текст" className="fallback-prompt" readOnly autoFocus value={fallback} onFocus={(event) => event.target.select()} rows={15} />
          <Button
            onClick={() => {
              promptClipboard.closeFallback();
              outputClipboard.closeFallback();
            }}
          >
            Готово
          </Button>
        </Dialog>
      )}
    </div>
  );
}
