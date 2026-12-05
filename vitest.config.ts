import { defineConfig } from "vitest/config";
import "dotenv/config";

const { TEST_DATABASE_URL, TEST_JWT_SECRET } = process.env;
if (!TEST_DATABASE_URL || !TEST_JWT_SECRET) {
  throw new Error("Missing TEST_DATABASE_URL or TEST_JWT_SECRET in .env");
}

export default defineConfig({
  test: {
    globals: true,
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      JWT_SECRET: TEST_JWT_SECRET
    },
  },
});
