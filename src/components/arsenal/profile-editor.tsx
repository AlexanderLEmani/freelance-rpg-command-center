"use client";
import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, Save, UserRound } from "lucide-react";
import { stringList, type Profile } from "@/lib/client/api";
import { Button } from "@/components/ui/button";

export type ProfilePatch = Partial<Pick<Profile, "displayName" | "positioning" | "aiMode" | "aiProvider" | "autoSync" | "timeZone">> & {
  tools?: string[];
  languages?: ("RU" | "UK" | "EN")[];
  skillFilters?: string[];
};

const LANGUAGES = [
  { id: "RU", label: "Русский" },
  { id: "UK", label: "Українська" },
  { id: "EN", label: "English" },
] as const;

const SELF_DOUBT = /новичок|начинающ|без опыта|newbie|beginner|junior|no experience|початківець/i;

function list(value: string): string[] {
  return [...new Set(value.split(/[,\n]/).map((item) => item.trim()).filter(Boolean))];
}

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

interface ProfileEditorProps {
  profile: Profile;
  busy: boolean;
  onSave: (patch: ProfilePatch) => void;
  onError: (message: string) => void;
}

/** Монтируется с key={profile.updatedAt}: после сохранения поля перечитываются из ответа сервера. */
export function ProfileEditor({ profile, busy, onSave, onError }: ProfileEditorProps) {
  const [positioning, setPositioning] = useState(profile.positioning);
  const timeZones = useMemo(() => (typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []), []);
  const languages = stringList(profile.languages);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const selectedLanguages = LANGUAGES.map((item) => item.id).filter((id) => form.get(`lang-${id}`) === "on");
    const skillFilters = list(text(form, "skillFilters"));
    if (!selectedLanguages.length) return onError("Выберите хотя бы один язык откликов");
    if (skillFilters.some((id) => !/^\d+$/.test(id))) return onError("ID навыков Freelancehunt — это числа через запятую");
    onSave({
      displayName: text(form, "displayName"),
      positioning: positioning.trim(),
      tools: list(text(form, "tools")),
      languages: selectedLanguages,
      timeZone: text(form, "timeZone"),
      skillFilters,
      aiMode: text(form, "aiMode") as Profile["aiMode"],
      aiProvider: text(form, "aiProvider") as Profile["aiProvider"],
      autoSync: form.get("autoSync") === "on",
    });
  }

  return (
    <section className="panel">
      <div className="panel-title">
        <h2><UserRound size={17} /> Профиль и позиционирование</h2>
        <span className="muted">Подставляется во все четыре промпта</span>
      </div>
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label>
            Имя или ник в откликах
            <input name="displayName" required maxLength={100} defaultValue={profile.displayName} />
          </label>
          <label>
            Часовой пояс <span className="muted">границы дня для дейликов и стрика</span>
            <input name="timeZone" required list="time-zones" defaultValue={profile.timeZone} />
            <datalist id="time-zones">{timeZones.map((zone) => <option key={zone} value={zone} />)}</datalist>
          </label>
        </div>
        <label>
          Краткое позиционирование
          <textarea
            required
            rows={4}
            maxLength={5000}
            value={positioning}
            onChange={(event) => setPositioning(event.target.value)}
            placeholder="Собираю рабочие MVP, Telegram-ботов и автоматизации за дни, а не недели…"
          />
        </label>
        {SELF_DOUBT.test(positioning) && (
          <p className="hint warning">
            <AlertTriangle size={13} /> Без «я новичок»: опишите, что вы быстро собираете и какой результат получает клиент.
          </p>
        )}
        <label>
          Стек инструментов <span className="muted">через запятую; Стратег упоминает только их</span>
          <textarea name="tools" rows={2} defaultValue={stringList(profile.tools).join(", ")} placeholder="TypeScript, Next.js, grammY, n8n, Cursor" />
        </label>
        <fieldset className="checkbox-row">
          <legend>Языки откликов</legend>
          {LANGUAGES.map((item) => (
            <label key={item.id} className="checkbox">
              <input type="checkbox" name={`lang-${item.id}`} defaultChecked={languages.includes(item.id)} /> {item.label}
            </label>
          ))}
        </fieldset>
        <div className="form-grid three-even">
          <label>
            Режим ИИ
            <select name="aiMode" defaultValue={profile.aiMode}>
              <option value="WEB">Веб-подписки · 0 ₽ на API</option>
              <option value="API">API · по нажатию кнопки</option>
            </select>
          </label>
          <label>
            Провайдер API <span className="muted">ключи в .env</span>
            <select name="aiProvider" defaultValue={profile.aiProvider}>
              <option value="OPENAI_COMPATIBLE">OpenAI-compatible</option>
              <option value="ANTHROPIC">Anthropic</option>
              <option value="OLLAMA">Ollama</option>
            </select>
          </label>
          <label>
            ID навыков Freelancehunt <span className="muted">фильтр синхронизации</span>
            <input name="skillFilters" defaultValue={stringList(profile.skillFilters).join(", ")} placeholder="Например: 28, 180" inputMode="numeric" />
          </label>
        </div>
        <label className="checkbox">
          <input type="checkbox" name="autoSync" defaultChecked={profile.autoSync} /> Синхронизировать Freelancehunt каждые 10 минут, пока открыт Radar
        </label>
        <div className="modal-footer">
          <Button type="submit" variant="primary" loading={busy} icon={<Save size={15} />}>Сохранить профиль</Button>
        </div>
      </form>
    </section>
  );
}
