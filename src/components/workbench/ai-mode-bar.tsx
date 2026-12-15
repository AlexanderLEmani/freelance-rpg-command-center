import type { Profile } from "@/lib/client/api";

type AiSettings = Partial<Pick<Profile, "aiMode" | "aiProvider">>;

export function AiModeBar({ profile, disabled, onChange }: { profile: Profile; disabled: boolean; onChange: (patch: AiSettings) => void }) {
  return (
    <div className="ai-settings">
      <span><span className="sparkle-mark">✦</span> Режим помощника</span>
      <select aria-label="Режим ИИ" value={profile.aiMode} disabled={disabled} onChange={(event) => onChange({ aiMode: event.target.value as Profile["aiMode"] })}>
        <option value="WEB">Веб-подписки · 0 ₴ на API</option>
        <option value="API">API · по нажатию кнопки</option>
      </select>
      {profile.aiMode === "API" && (
        <select aria-label="Провайдер API" value={profile.aiProvider} disabled={disabled} onChange={(event) => onChange({ aiProvider: event.target.value as Profile["aiProvider"] })}>
          <option value="OPENAI_COMPATIBLE">OpenAI-compatible</option>
          <option value="ANTHROPIC">Anthropic</option>
          <option value="OLLAMA">Ollama</option>
        </select>
      )}
    </div>
  );
}
