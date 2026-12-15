import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) { return handle(req,async () => { const url = new URL(req.url); const skip = Math.max(0,Number(url.searchParams.get("offset")) || 0); return db.project.findMany({ where: { profileId }, orderBy: { importedAt: "desc" }, take: 100, skip: Math.floor(skip) }); }); }
