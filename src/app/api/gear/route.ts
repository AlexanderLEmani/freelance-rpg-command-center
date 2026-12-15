import { db } from "@/lib/db";
import { handle } from "@/lib/http";
import { getGear } from "@/lib/gear/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) { return handle(req, async () => getGear(db)); }
