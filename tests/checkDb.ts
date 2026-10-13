import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const sql = postgres(connectionString);

async function main() {
  try {
    const result = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;
    console.log("Database connection successful!");
    console.log("Existing tables:", result.map((r: any) => r.table_name));
  } catch (error: any) {
    console.error("Database connection failed:", error.message);
  } finally {
    await sql.end();
  }
}

main();
