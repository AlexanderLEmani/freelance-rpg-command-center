import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Navigation } from "@/components/shell/navigation";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "Freelance RPG Command Center",
  description: "Локальный центр управления фрилансом с Human-in-the-Loop и RPG-прогрессией.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <ToastProvider>
          <Navigation />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
