"use client";
import { AlertCircle, Radar } from "lucide-react";
import { Button, Spinner } from "./button";

export function LoadingScreen({ text }: { text: string }) {
  return (
    <main className="boot">
      <div className="brand-symbol"><Radar size={28} /></div>
      <p role="status"><Spinner /> {text}</p>
    </main>
  );
}

export function ErrorScreen({ title, message, onRetry }: { title: string; message: string; onRetry: () => void }) {
  return (
    <main className="boot">
      <AlertCircle size={32} />
      <h1>{title}</h1>
      <p>{message}</p>
      <Button variant="primary" onClick={onRetry}>Повторить загрузку</Button>
    </main>
  );
}
