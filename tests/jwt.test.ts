import { describe, it, expect } from "vitest";
import { createAccessToken, createRefreshToken, hashToken } from "../src/utils/tokens.ts";
import jwt from "jsonwebtoken";

describe("test hashToken", () => {
  it("should be deterministic, 64 hex chars and differ for another token", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken("abc")).not.toBe(hashToken("abd"));
  });
});

describe("test createAccessToken", () => {
  it("should create access token", () => {
    const userId = 5;
    const accessToken = createAccessToken(userId);

    const payload = jwt.verify(accessToken, process.env.JWT_SECRET!);
    expect(typeof accessToken).toBe("string");
    expect(payload).toHaveProperty("sub", String(userId));
    expect(payload).toHaveProperty("type", "access");
  });
    
  it("should create refresh token", () => {
    const userId = 5;
    const refreshToken = createRefreshToken(userId);

    const payload = jwt.verify(refreshToken, process.env.JWT_SECRET!);
    expect(typeof refreshToken).toBe("string");
    expect(payload).toHaveProperty("sub", String(userId));
    expect(payload).toHaveProperty("type", "refresh");
  });
});
