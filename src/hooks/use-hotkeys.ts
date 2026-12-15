"use client";
import { useEffect, useRef } from "react";

const TYPING_TARGETS = "input, textarea, select, [contenteditable=true], dialog";

/** Одиночные клавиши без модификаторов; не срабатывают при наборе текста и в открытых диалогах. */
export function useHotkeys(bindings: Record<string, () => void>) {
  const latest = useRef(bindings);
  latest.current = bindings;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest(TYPING_TARGETS)) return;
      const action = latest.current[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
