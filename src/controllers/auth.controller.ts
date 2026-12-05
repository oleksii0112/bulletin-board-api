import type { Request, Response } from "express";
import type {
  RegisterBody,
  LoginBody,
  RefreshBody,
} from "../validators/auth.validator.ts";
import prisma from "../../prisma/client.ts";
import createHttpError from "http-errors";

import jwt from "jsonwebtoken";
import { hashPassword, comparePassword } from "../utils/password.ts";
import {
  createAccessToken,
  createRefreshToken,
  hashToken,
} from "../utils/tokens.ts";

const { JWT_SECRET } = process.env;
if (!JWT_SECRET) {
  throw new Error("Missing JWT_SECRET");
}

export const createTokens = async (userId: number) => {
  const accessToken = createAccessToken(userId);
  const refreshToken = createRefreshToken(userId);

  await prisma.$transaction([
    prisma.refreshToken.deleteMany({ where: { userId } }),
    prisma.refreshToken.create({
      data: { token: hashToken(refreshToken), userId },
    }),
  ]);
  return { accessToken, refreshToken };
};

export const register = async (
  req: Request<{}, {}, RegisterBody>,
  res: Response,
) => {
  const { username, email, password, name } = req.body;

  const duplicateUsername = await prisma.user.findUnique({
    where: { username },
  });
  if (duplicateUsername) {
    throw createHttpError(409, "Username or email already taken");
  }

  const duplicateEmail = await prisma.user.findUnique({
    where: { email },
  });
  if (duplicateEmail) {
    throw createHttpError(409, "Username or email already taken");
  }

  const hashedPassword = await hashPassword(password);
  const user = await prisma.user.create({
    data: { username, email, password: hashedPassword, name },
    select: { id: true, username: true, email: true, name: true },
  });

  const tokens = await createTokens(user.id);

  req.log.info({ userId: user.id }, "User registered");
  res.status(201).json({ user, ...tokens });
};

export const login = async (req: Request<{}, {}, LoginBody>, res: Response) => {
  const { username, password } = req.body;
  const user = await prisma.user.findUnique({
    where: { username },
  });
  if (!user) {
    throw createHttpError(401, "Invalid credentials");
  }
  const isValidPassword = await comparePassword(password, user.password);
  if (!isValidPassword) {
    throw createHttpError(401, "Invalid credentials");
  }

  const tokens = await createTokens(user.id);

  req.log.info({ userId: user.id }, "User logged in");
  res.status(200).json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
    },
    ...tokens,
  });
};

export const refresh = async (
  req: Request<{}, {}, RefreshBody>,
  res: Response,
) => {
  const { refreshToken: oldRefreshToken } = req.body;
  try {
    const payload = jwt.verify(oldRefreshToken, JWT_SECRET);
    if (typeof payload === "string" || payload.type !== "refresh") {
      throw new Error("Not a refresh token");
    }
  } catch {
    throw createHttpError(401, "Invalid or expired refresh token");
  }
  const storedToken = await prisma.refreshToken.findUnique({
    where: {
      token: hashToken(oldRefreshToken),
    },
  });
  if (!storedToken) {
    throw createHttpError(401, "Invalid or expired refresh token");
  }
  const tokens = await createTokens(storedToken.userId);
  res.status(200).json(tokens);
};

export const logout = async (req: Request, res: Response) => {
  const userId = Number(req.user!.sub);

  await prisma.refreshToken.deleteMany({
    where: { userId },
  });

  req.log.info({ userId }, "User logged out");
  res.status(204).end();
};

export const getMe = async (req: Request, res: Response) => {
  const userId = Number(req.user!.sub);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    omit: {
      password: true,
    },
  });
  if (!user) {
    throw createHttpError(404, "User not found");
  }

  res.status(200).json(user);
};
