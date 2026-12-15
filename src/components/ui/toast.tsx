"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

type Notify = (text: string, error?: boolean) => void;

const ToastContext = createContext<Notify | null>(null);
const MAX_VISIBLE = 4;
const SUCCESS_TIMEOUT_MS = 6500;
const ERROR_TIMEOUT_MS = 15000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setToasts((old) => old.filter((toast) => toast.id !== id)), []);
  const notify = useCallback<Notify>((text, error = false) => {
    const id = ++nextId.current;
    setToasts((old) => [...old.slice(-(MAX_VISIBLE - 1)), { id, text, error }]);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />)}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), toast.error ? ERROR_TIMEOUT_MS : SUCCESS_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div className={toast.error ? "toast error" : "toast"} role={toast.error ? "alert" : "status"}>
      {toast.error ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
      <span>{toast.text}</span>
      <button type="button" aria-label="Закрыть уведомление" onClick={() => onDismiss(toast.id)}>
        <X size={15} />
      </button>
    </div>
  );
}

export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error("useToast используется вне ToastProvider");
  return notify;
}
