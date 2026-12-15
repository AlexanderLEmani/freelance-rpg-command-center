"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowDown, Award, Check, ExternalLink, Lightbulb, Link2, Save } from "lucide-react";
import type { Gear, GearPrompt, Profile, Repo } from "@/lib/client/api";
import { shortDate } from "@/lib/client/gear";
import { checklistProgress, GEAR_SLOT_LABELS, MICRO_TASK_IDEAS } from "@/lib/gear/rules";
import { Button } from "@/components/ui/button";
import { GearAiHelper } from "./gear-ai-helper";
import { GithubSyncForm } from "./github-repos";
import { GearStateBadge, SLOT_ICONS } from "./slot-meta";

const IDEA_STORAGE_KEY = "gear:amulet-idea";

interface GearSlotPanelProps {
  item: Gear;
  profile: Profile;
  repos: Repo[];
  githubUsername: string | null;
  busy: string;
  onToggle: (id: string, done: boolean) => void;
  onSaveUrl: (url: string | null) => void;
  onEquip: () => void;
  onPrompt: (mode: "web" | "api") => Promise<GearPrompt | null>;
  onSync: (username: string) => void;
}

export function GearSlotPanel({ item, profile, repos, githubUsername, busy, onToggle, onSaveUrl, onEquip, onPrompt, onSync }: GearSlotPanelProps) {
  const Icon = SLOT_ICONS[item.slot];
  const progress = checklistProgress(item.checklist);
  const equipped = item.state === "EQUIPPED";
  const external = /^https?:\/\//.test(item.platformUrl);

  function saveUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("savedProfileUrl");
    onSaveUrl(typeof value === "string" && value.trim() ? value.trim() : null);
  }

  return (
    <section className="panel gear-panel" aria-label={`Слот «${item.title}»`}>
      <div className="panel-title">
        <h2><Icon size={17} /> {GEAR_SLOT_LABELS[item.slot]} · {item.title}</h2>
        <GearStateBadge state={item.state} />
      </div>

      <div className="gear-why">
        <span className="section-label">ЗАЧЕМ ЭТОТ ШАГ</span>
        <p>{item.description}</p>
        {external ? (
          <a href={item.platformUrl} target="_blank" rel="noreferrer noopener" className="text-link">
            Открыть {item.platform} <ExternalLink size={12} />
          </a>
        ) : (
          <Link href={item.platformUrl} className="text-link">Открыть {item.platform} <ExternalLink size={12} /></Link>
        )}
      </div>

      <fieldset className="gear-checklist">
        <legend>
          Чек-лист · {progress.done}/{progress.total}
          <small>{equipped ? "закрыт после надевания" : "сохраняется автоматически"}</small>
        </legend>
        {item.checklist.map((entry) => (
          <label key={entry.id} className={entry.done ? "checkbox gear-check done" : "checkbox gear-check"}>
            <input type="checkbox" checked={entry.done} disabled={equipped} onChange={(event) => onToggle(entry.id, event.target.checked)} />
            <span>{entry.label}</span>
            {entry.optional && <small>необязательно</small>}
          </label>
        ))}
      </fieldset>

      {item.slot === "WEAPON" && (
        <div className="gear-subblock">
          <GithubSyncForm username={githubUsername} syncing={busy === "sync"} onSync={onSync} />
          <a href="#github" className="text-link">
            {repos.length ? `Синхронизировано репозиториев: ${repos.length} — открыть список` : "Список репозиториев"} <ArrowDown size={12} />
          </a>
        </div>
      )}

      {item.slot === "AMULET" && <MicroTaskIdeas pickDone={item.checklist.some((entry) => entry.id === "pick" && entry.done)} disabled={equipped} onPick={() => onToggle("pick", true)} />}

      <form className="gear-link-form" onSubmit={saveUrl}>
        <label>
          <span className="gear-link-label"><Link2 size={13} /> Ссылка на твой профиль / канал</span>
          <input key={item.savedProfileUrl ?? ""} name="savedProfileUrl" type="url" maxLength={500} defaultValue={item.savedProfileUrl ?? ""} placeholder="https://…" />
        </label>
        <Button type="submit" loading={busy === "url"} icon={<Save size={14} />}>Сохранить</Button>
        {item.savedProfileUrl && (
          <a href={item.savedProfileUrl} target="_blank" rel="noreferrer noopener" className="text-link">Открыть <ExternalLink size={12} /></a>
        )}
      </form>

      <GearAiHelper key={item.slug} item={item} profile={profile} onPrompt={onPrompt} />

      <div className={equipped ? "quest-action gear-equip equipped" : "quest-action gear-equip"}>
        <div>
          <strong>{equipped ? "Снаряжение надето" : "Надеть снаряжение"}</strong>
          <p>
            {equipped && item.equippedAt
              ? `Надето ${shortDate(item.equippedAt)} · +${item.xpReward} XP уже в журнале.`
              : item.canEquip
                ? "Все обязательные пункты отмечены — забирайте награду."
                : `Отметьте обязательные пункты чек-листа: ${progress.requiredDone}/${progress.requiredTotal}.`}
          </p>
        </div>
        <Button variant="reward" disabled={equipped || !item.canEquip} loading={busy === "equip"} icon={equipped ? <Check size={15} /> : <Award size={15} />} onClick={onEquip}>
          {equipped ? "EQUIPPED" : `Надеть снаряжение (+${item.xpReward} XP)`}
        </Button>
      </div>
    </section>
  );
}

function MicroTaskIdeas({ pickDone, disabled, onPick }: { pickDone: boolean; disabled: boolean; onPick: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => setChosen(window.localStorage.getItem(IDEA_STORAGE_KEY)), []);

  function choose(id: string) {
    setChosen(id);
    window.localStorage.setItem(IDEA_STORAGE_KEY, id);
    if (!pickDone && !disabled) onPick();
  }

  return (
    <div className="gear-subblock">
      <span className="section-label"><Lightbulb size={13} /> ИДЕИ МИКРО-ЗАДАЧ НА ОДИН ВЕЧЕР</span>
      <ul className="idea-list">
        {MICRO_TASK_IDEAS.map((idea) => (
          <li key={idea.id} className={chosen === idea.id ? "idea selected" : "idea"}>
            <div>
              <strong>{idea.title}</strong>
              <p>{idea.description}</p>
              <small>{idea.stack}</small>
            </div>
            <Button variant={chosen === idea.id ? "primary" : "ghost"} icon={chosen === idea.id ? <Check size={14} /> : undefined} onClick={() => choose(idea.id)}>
              {chosen === idea.id ? "Выбрано" : "Взять"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
