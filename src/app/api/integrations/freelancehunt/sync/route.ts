import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { syncSchema,syncFreelancehunt } from "@/lib/freelancehunt/sync";
export async function POST(req: Request) { return handle(req,async () => syncFreelancehunt(db,await body(req,syncSchema))); }
