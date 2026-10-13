import path from "path";
import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(import.meta.dirname, "../.env") });

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const sql = postgres(connectionString);

async function main() {
  try {
    const result = await sql<Array<{ table_name: string }>>`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;
    console.log("Database connection successful!");
    console.log("Existing tables:", result.map((r) => r.table_name));

    const migrations = await sql`
      SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations
    `;
    console.log("Recorded migrations:", migrations);

    const indexes = await sql`
      SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'AttendanceRecord'
    `;
    console.log("AttendanceRecord indexes:", indexes);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Database connection failed:", message);
  } finally {
    await sql.end();
  }
}

main();
