"use client";
import { useCallback, useEffect, useState } from "react";
import type { Lead } from "@/lib/client/api";
import { initialDrafts, ROLES, type Role } from "@/lib/client/leads";

type Drafts = Record<Role, string>;

const storageKey = (leadId: string) => `rpg-draft:${leadId}`;

/** Несохранённые черновики переживают переключение карточек в пределах вкладки браузера. */
function readUnsaved(leadId: string): Partial<Drafts> {
  if (typeof window === "undefined") return {};
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(storageKey(leadId)) ?? "{}");
    if (!parsed || typeof parsed !== "object") return {};
    const result: Partial<Drafts> = {};
    for (const { id } of ROLES) {
      const value: unknown = Reflect.get(parsed, id);
      if (typeof value === "string") result[id] = value;
    }
    return result;
  } catch {
    return {};
  }
}

function writeUnsaved(leadId: string, drafts: Drafts, saved: Drafts) {
  try {
    const unsaved = Object.fromEntries(ROLES.filter(({ id }) => drafts[id] !== saved[id]).map(({ id }) => [id, drafts[id]]));
    if (Object.keys(unsaved).length) sessionStorage.setItem(storageKey(leadId), JSON.stringify(unsaved));
    else sessionStorage.removeItem(storageKey(leadId));
  } catch {
    // sessionStorage недоступен (приватный режим): черновик живёт только в памяти.
  }
}

export function useDrafts(lead: Lead) {
  const [saved, setSaved] = useState<Drafts>(() => initialDrafts(lead));
  const [drafts, setDrafts] = useState<Drafts>(() => ({ ...initialDrafts(lead), ...readUnsaved(lead.id) }));

  useEffect(() => writeUnsaved(lead.id, drafts, saved), [lead.id, drafts, saved]);

  const edit = useCallback((role: Role, value: string) => {
    setDrafts((old) => ({ ...old, [role]: value }));
  }, []);

  /** Принимает сохранённую на сервере версию роли как новую точку отсчёта. */
  const adopt = useCallback((updated: Lead, role: Role) => {
    const value = initialDrafts(updated)[role];
    setSaved((old) => ({ ...old, [role]: value }));
    setDrafts((old) => ({ ...old, [role]: value }));
  }, []);

  const isDirty = (role: Role) => drafts[role] !== saved[role];
  return { drafts, edit, adopt, isDirty, anyDirty: ROLES.some(({ id }) => isDirty(id)) };
}
