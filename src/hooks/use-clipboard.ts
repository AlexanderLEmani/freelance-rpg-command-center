"use client";
import { useCallback, useEffect, useState } from "react";

const COPIED_RESET_MS = 2200;

/**
 * Копирует текст в буфер обмена. Если браузер запрещает Clipboard API,
 * текст попадает в `fallback`, чтобы его можно было выделить вручную.
 */
export function useClipboard() {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_RESET_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setFallback(text);
    }
  }, []);

  return {
    copied,
    fallback,
    copy,
    reset: useCallback(() => setCopied(false), []),
    closeFallback: useCallback(() => setFallback(null), []),
  };
}
