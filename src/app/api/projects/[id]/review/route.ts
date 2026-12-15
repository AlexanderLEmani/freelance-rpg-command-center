import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { reviewSchema } from "@/lib/validation";
import { review } from "@/lib/projects/service";
export async function POST(req: Request,ctx: IdContext) { return handle(req,async () => review(db,(await ctx.params).id,await body(req,reviewSchema))); }
