import { db } from "@/lib/db";
import { handle, body, type IdContext, type RoleContext } from "@/lib/http";
import { LOCAL_PROFILE_ID as profileId } from "@/lib/game-rules";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { profileSchema } from "@/lib/validation";
import { transaction,progressSnapshot } from "@/lib/rpg/engine";
export async function GET(req: Request) { return handle(req,async () => transaction(db,async tx => ({...await tx.userProfile.findUniqueOrThrow({where:{id:profileId}}),progress:await progressSnapshot(tx)}))); }
export async function PATCH(req: Request) { return handle(req,async () => {const data=await body(req,profileSchema); return transaction(db,async tx => {const profile=await tx.userProfile.update({where:{id:profileId},data});return {...profile,progress:await progressSnapshot(tx)};});}); }
