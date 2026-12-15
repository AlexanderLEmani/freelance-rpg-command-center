import { db } from "@/lib/db";
import { handle, body, type SlugContext } from "@/lib/http";
import { gearPatchSchema } from "@/lib/validation";
import { updateGear } from "@/lib/gear/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function PATCH(req: Request, ctx: SlugContext) {
  return handle(req, async () => {
    const { slug } = await ctx.params;
    return updateGear(db, slug, await body(req, gearPatchSchema));
  });
}
