import { mkdir, open } from "node:fs/promises";
import path from "node:path";
import { getDatabaseUrl } from "./database-url";

/** Создаёт пустой файл до migrate deploy; существующие байты не меняет. */
export async function ensureDatabaseFile(databaseUrl = getDatabaseUrl()): Promise<void> {
  if (!databaseUrl.startsWith("file:/")) {
    throw new Error("Ожидался нормализованный абсолютный SQLite URL");
  }
  const filePath = databaseUrl.slice("file:".length);
  await mkdir(path.dirname(filePath), { recursive: true });
  const file = await open(filePath, "a", 0o600);
  await file.close();
}
