import "dotenv/config";
import { ensureDatabaseFile } from "../src/lib/database-file";

await ensureDatabaseFile();
