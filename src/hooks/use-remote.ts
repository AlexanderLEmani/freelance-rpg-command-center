"use client";
import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/client/api";

/** `load` должен быть стабильным (useCallback), иначе данные будут перезагружаться на каждом рендере. */
export function useRemote<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await load());
    } catch (reason) {
      setError(errorMessage(reason, "Не удалось загрузить данные"));
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}
