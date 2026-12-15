import { db } from "@/lib/db";
import { handle, body, type IdContext } from "@/lib/http";
import { repoImportSchema } from "@/lib/validation";
import { importRepo } from "@/lib/github/sync";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request, ctx: IdContext) {
  return handle(req, async () => {
    const { id } = await ctx.params;
    return importRepo(db, id, await body(req, repoImportSchema));
  });
}
