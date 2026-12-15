import { z } from "zod";
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function body<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  if (!request.headers.get("content-type")?.includes("application/json")) throw new HttpError(415, "Ожидается application/json");
  const raw = await request.text();
  if (raw.length > 200000) throw new HttpError(413, "Запрос слишком большой");
  try { return schema.parse(JSON.parse(raw)); } catch (e) { if (e instanceof z.ZodError) throw e; throw new HttpError(400, "Некорректный JSON"); }
}
export function sameOrigin(request: Request): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const supplied = new URL(origin);
    const internal = new URL(request.url);
    const host = request.headers.get("host") || internal.host;
    // Next.js may normalize request.url to localhost; the incoming Host retains
    // the browser address. Only loopback hosts are valid for this local app.
    const expected = new URL(`${internal.protocol}//${host}`);
    return ["localhost", "127.0.0.1", "[::1]"].includes(expected.hostname)
      && supplied.origin === expected.origin;
  } catch { return false; }
}
export async function handle(request: Request, action: () => Promise<unknown>): Promise<Response> {
  try {
    if (!["GET","HEAD"].includes(request.method)) {
      if (!sameOrigin(request)) throw new HttpError(403, "Разрешены только same-origin запросы");
    }
    return Response.json({ data: await action() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof z.ZodError) return Response.json({ error: "Некорректные данные", issues: error.issues }, { status: 400 });
    if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    return Response.json({ error: code === "P2025" ? "Запись не найдена" : code === "P2002" ? "Запись уже существует" : "Не удалось выполнить операцию" }, { status: code === "P2025" ? 404 : code === "P2002" ? 409 : 500 });
  }
}
export type IdContext = { params: Promise<{ id: string }> };
export type RoleContext = { params: Promise<{ id: string; role: string }> };
export type SlugContext = { params: Promise<{ slug: string }> };
