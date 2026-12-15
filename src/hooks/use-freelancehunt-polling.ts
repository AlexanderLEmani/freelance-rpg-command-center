"use client";
import { useEffect, useRef } from "react";

const POLL_INTERVAL_MS = 10 * 60_000;
const LOCK_KEY = "rpg:freelancehunt-poll";

/** Одна вкладка забирает слот опроса; остальные пропускают его, пока слот не устареет. */
function claimPollSlot(now: number): boolean {
  try {
    const last = Number(localStorage.getItem(LOCK_KEY));
    if (Number.isFinite(last) && now - last < POLL_INTERVAL_MS - 30_000) return false;
    localStorage.setItem(LOCK_KEY, String(now));
    return true;
  } catch {
    return true;
  }
}

/** Опрос работает, только пока приложение открыто и вкладка видима. */
export function useFreelancehuntPolling(enabled: boolean, sync: () => Promise<void>) {
  const latest = useRef(sync);
  latest.current = sync;

  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (!claimPollSlot(Date.now())) return;
      void latest.current();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [enabled]);
}
