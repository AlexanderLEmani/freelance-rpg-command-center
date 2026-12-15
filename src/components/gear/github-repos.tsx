"use client";
import type { FormEvent } from "react";
import { BriefcaseBusiness, Code, ExternalLink, FolderGit2, Globe, RefreshCw, Star } from "lucide-react";
import type { Repo } from "@/lib/client/api";
import { shortDate } from "@/lib/client/gear";
import { GITHUB_USERNAME_PATTERN } from "@/lib/gear/rules";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface SyncFormProps {
  username: string | null;
  syncing: boolean;
  onSync: (username: string) => void;
}

export function GithubSyncForm({ username, syncing, onSync }: SyncFormProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("username");
    if (typeof value === "string" && value.trim()) onSync(value.trim());
  }
  return (
    <form className="github-sync" onSubmit={submit}>
      <label>
        GitHub-никнейм
        <input
          key={username ?? ""}
          name="username"
          required
          maxLength={39}
          pattern={GITHUB_USERNAME_PATTERN}
          title="Латиница, цифры и одиночные дефисы, до 39 символов"
          defaultValue={username ?? ""}
          placeholder="octocat"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <Button type="submit" variant="primary" loading={syncing} icon={<RefreshCw size={15} />}>Синхронизировать GitHub</Button>
    </form>
  );
}

interface GithubReposProps extends SyncFormProps {
  repos: Repo[];
  importing: string;
  onImport: (repo: Repo) => void;
}

export function GithubRepos({ repos, username, syncing, importing, onSync, onImport }: GithubReposProps) {
  return (
    <section className="panel github-panel" id="github" aria-label="Мои проекты на GitHub">
      <div className="panel-title">
        <h2><FolderGit2 size={17} /> Мои проекты на GitHub</h2>
        {username && (
          <a href={`https://github.com/${username}`} target="_blank" rel="noreferrer noopener" className="text-link">
            github.com/{username} <ExternalLink size={12} />
          </a>
        )}
      </div>
      <p className="muted panel-intro">
        15 последних обновлённых публичных репозиториев без форков. «Забрать в Арсенал» создаёт реальный кейс со ссылками
        на код и демо (+50 XP один раз) — потом допишите в Арсенале задачу и результат.
      </p>
      <GithubSyncForm username={username} syncing={syncing} onSync={onSync} />
      {repos.length === 0 ? (
        <div className="empty compact">
          <FolderGit2 size={26} />
          <p>{username ? "Публичных репозиториев без форков не найдено. Залейте первый проект и синхронизируйте снова." : "Укажите никнейм и синхронизируйте — репозитории появятся здесь."}</p>
        </div>
      ) : (
        <ul className="repo-list">
          {repos.map((repo) => (
            <li key={repo.id} className={repo.inArsenal ? "repo-card imported" : "repo-card"}>
              <div className="repo-top">
                <a href={repo.htmlUrl} target="_blank" rel="noreferrer noopener" className="repo-name">{repo.name}</a>
                {repo.language && <span className="chip">{repo.language}</span>}
                {repo.stargazersCount > 0 && <span className="repo-stars"><Star size={11} /> {repo.stargazersCount}</span>}
              </div>
              <p className={repo.description ? undefined : "repo-empty"}>{repo.description ?? "Без описания — добавьте его на GitHub, чтобы кейс выглядел убедительно."}</p>
              <div className="repo-footer">
                <span className="muted">Последний коммит: {shortDate(repo.pushedAt)}</span>
                <div className="case-links">
                  <a href={repo.htmlUrl} target="_blank" rel="noreferrer noopener" className="text-link"><Code size={12} /> Код</a>
                  {repo.homepage && <a href={repo.homepage} target="_blank" rel="noreferrer noopener" className="text-link"><Globe size={12} /> Демо</a>}
                </div>
              </div>
              {repo.inArsenal ? (
                <Badge tone="gear-equipped">В Арсенале</Badge>
              ) : (
                <Button
                  variant="reward"
                  loading={importing === repo.id}
                  disabled={Boolean(importing)}
                  icon={<BriefcaseBusiness size={14} />}
                  onClick={() => onImport(repo)}
                >
                  Забрать в Арсенал (+50 XP)
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
