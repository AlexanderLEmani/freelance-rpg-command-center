import { db } from "@/lib/db";
import { handle, body, type SlugContext } from "@/lib/http";
import { gearPromptSchema } from "@/lib/validation";
import { gearPromptResult } from "@/lib/gear/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request, ctx: SlugContext) {
  return handle(req, async () => {
    const { slug } = await ctx.params;
    const { mode } = await body(req, gearPromptSchema);
    return gearPromptResult(db, slug, mode);
  });
}
