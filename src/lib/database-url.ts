import { fileURLToPath } from "node:url";
import path from "node:path";

/** CLI, seed и Next.js всегда используют один файл относительно корня проекта. */
export function getDatabaseUrl(): string {
  const value = process.env.DATABASE_URL?.trim() || "file:./dev.db";

  if (!value.startsWith("file:") || value === "file:") {
    throw new Error("DATABASE_URL должен указывать на локальный SQLite-файл: file:./dev.db");
  }

  const filePath = value.startsWith("file://")
    ? fileURLToPath(value)
    : value.slice("file:".length);

  if (filePath === ":memory:" || filePath.includes("?") || filePath.includes("#")) {
    throw new Error("Используйте путь к SQLite-файлу без query-параметров и fragment.");
  }

  return `file:${path.resolve(process.cwd(), filePath)}`;
}
