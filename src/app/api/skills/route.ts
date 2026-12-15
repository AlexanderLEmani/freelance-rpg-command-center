import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { progressSnapshot,transaction } from "@/lib/rpg/engine";
export async function GET(req: Request) { return handle(req,async () => (await transaction(db,tx => progressSnapshot(tx))).branches); }
