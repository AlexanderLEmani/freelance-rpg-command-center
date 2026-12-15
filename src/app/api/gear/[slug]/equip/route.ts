import { db } from "@/lib/db";
import { handle, type SlugContext } from "@/lib/http";
import { equipGear } from "@/lib/gear/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request, ctx: SlugContext) {
  return handle(req, async () => {
    const { slug } = await ctx.params;
    return equipGear(db, slug);
  });
}
