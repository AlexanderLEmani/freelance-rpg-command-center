import { db } from "@/lib/db";
import { handle, body } from "@/lib/http";
import { githubSyncSchema, syncGithub } from "@/lib/github/sync";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request) { return handle(req, async () => syncGithub(db, await body(req, githubSyncSchema))); }
