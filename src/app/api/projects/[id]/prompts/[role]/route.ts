import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { roleSchema,resultSchema } from "@/lib/validation";
import { promptFor,saveResult } from "@/lib/ai/generation";
export async function GET(req: Request,ctx: RoleContext) { return handle(req,async () => { const {id,role}=await ctx.params; return promptFor(db,id,roleSchema.parse(role)); }); }
export async function POST(req: Request,ctx: RoleContext) { return handle(req,async () => { const {id,role}=await ctx.params; return promptFor(db,id,roleSchema.parse(role)); }); }
export async function PUT(req: Request,ctx: RoleContext) { return handle(req,async () => { const {id,role}=await ctx.params; return saveResult(db,id,roleSchema.parse(role),(await body(req,resultSchema)).result); }); }
