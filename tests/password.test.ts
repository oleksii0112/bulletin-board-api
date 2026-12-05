import { describe, it, expect } from "vitest";
import { hashPassword, comparePassword } from "../src/utils/password.ts";


describe("test password hashing", () => {
    it("should store a hash and verify it", async () => {
        const hashedPass = await hashPassword("password123!")
        expect(hashedPass).not.toBe("password123!")
        expect(await comparePassword("password123!", hashedPass)).toBe(true);
        expect(await comparePassword("wrong_password123!", hashedPass)).toBe(
          false,
        );
    })
})