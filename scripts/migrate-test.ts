import "dotenv/config";
import { execSync } from "node:child_process";

const { TEST_DATABASE_URL } = process.env;
if (!TEST_DATABASE_URL) {
  throw new Error("Missing TEST_DATABASE_URL in .env");
}

execSync("npx prisma migrate deploy", {
  env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  stdio: "inherit",
});
