import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { caseSchema } from "@/lib/validation";
import { saveCase } from "@/lib/projects/service";
export async function GET(req: Request) { return handle(req,async () => db.portfolioCase.findMany({where:{profileId},orderBy:{updatedAt:"desc"}})); }
export async function POST(req: Request) { return handle(req,async () => saveCase(db,await body(req,caseSchema))); }
