import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";

const { JWT_SECRET } = process.env;
if (!JWT_SECRET) {
  throw new Error("Missing JWT_SECRET");
}

export const createAccessToken = (userId: number) =>
  jwt.sign({ sub: String(userId), type: "access" }, JWT_SECRET, {
    expiresIn: "15m",
  });

export const createRefreshToken = (userId: number) =>
  jwt.sign({ sub: String(userId), type: "refresh" }, JWT_SECRET, {
    expiresIn: "7d",
    jwtid: randomUUID(),
  });

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
