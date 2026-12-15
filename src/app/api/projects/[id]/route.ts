import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { project } from "@/lib/projects/service";
import { z } from "zod";
import { text } from "@/lib/validation";
export async function GET(req: Request,ctx: IdContext) { return handle(req,async () => project(db,(await ctx.params).id)); }
export async function PATCH(req: Request,ctx: IdContext) { return handle(req,async () => { const {id}=await ctx.params; await project(db,id); const data=await body(req,z.object({title:text.max(300).optional(),finalProposal:text.optional(),proposalDraft:text.optional(),solutionNotes:text.optional()}).strict()); return db.project.update({where:{id},data}); }); }
export async function DELETE(req: Request,ctx: IdContext) { return handle(req,async () => { const {id}=await ctx.params; await project(db,id); await db.project.delete({where:{id}}); return {deleted:true}; }); }
