import "dotenv/config";
import { defineConfig } from "prisma/config";

function getDatasourceUrl(): string {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL || "";
  return url.replace("-pooler.", ".").replace("&channel_binding=require", "");
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: getDatasourceUrl(),
  },
});