import { db } from "@/lib/db";
import { handle } from "@/lib/http";
import { xpQuerySchema } from "@/lib/validation";
import { xpJournal } from "@/lib/projects/service";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  return handle(req, async () => {
    const params = Object.fromEntries(new URL(req.url).searchParams);
    return xpJournal(db, xpQuerySchema.parse(params));
  });
}
