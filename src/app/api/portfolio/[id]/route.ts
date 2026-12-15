import { db } from "@/lib/db";
import { handle, body, type IdContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
import { caseSchema } from "@/lib/validation";
import { updateCase } from "@/lib/projects/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function PATCH(req: Request, ctx: IdContext) {
  return handle(req, async () => {
    const { id } = await ctx.params;
    return updateCase(db, id, await body(req, caseSchema.partial()));
  });
}
export async function DELETE(req: Request, ctx: IdContext) {
  return handle(req, async () => {
    const { id } = await ctx.params;
    await db.portfolioCase.findFirstOrThrow({ where: { id, profileId } });
    await db.portfolioCase.delete({ where: { id } });
    return { deleted: true };
  });
}
