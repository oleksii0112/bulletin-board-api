import { describe, it, expect, afterAll, beforeEach } from "vitest";
import request from "supertest";
import app from "../app.ts";
import prisma from "../prisma/client.ts";
import { hashPassword } from "../src/utils/password.ts";

const newUser = {
  username: "test",
  email: "test@example.com",
  password: "testtest",
  name: "test",
};

const credentials = {
  username: newUser.username,
  password: newUser.password,
};

const createTestUser = async () =>
  prisma.user.create({
    data: { ...newUser, password: await hashPassword(newUser.password) },
  });

beforeEach(async () => {
  await prisma.user.deleteMany({
    where: {
      OR: [{ username: newUser.username }, { email: newUser.email }],
    },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("test API /auth/register", () => {
  it("should register new user with valid data", async () => {
    const response = await request(app).post("/auth/register").send(newUser);

    expect(response.status).toBe(201);
    expect(response.body.user).toHaveProperty("id");
    expect(response.body.user).toMatchObject({
      username: newUser.username,
      name: newUser.name,
      email: newUser.email,
    });
    expect(response.body.user).not.toHaveProperty("password");

    const user = await prisma.user.findUniqueOrThrow({
      where: {
        email: newUser.email,
      },
    });

    expect(user.id).toBe(response.body.user.id);
    expect(response.body).toHaveProperty("accessToken");
    expect(response.body).toHaveProperty("refreshToken");
  });
});

describe("POST /auth/login", () => {
  it("returns 401 for a wrong password", async () => {
    await createTestUser();

    const response = await request(app)
      .post("/auth/login")
      .send({ username: newUser.username, password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid credentials" });
  });

  it("returns the same 401 for an unknown username", async () => {
    const response = await request(app)
      .post("/auth/login")
      .send({ username: "no_such_user", password: newUser.password });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: "Invalid credentials" });
  });

  it("returns 400 when the password is missing", async () => {
    const response = await request(app)
      .post("/auth/login")
      .send({ username: newUser.username });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Validation failed");
    expect(response.body.details).toHaveProperty("password");
  });

  it("returns 200 with the user and a working access token", async () => {
    const user = await createTestUser();

    const response = await request(app).post("/auth/login").send(credentials);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: user.id,
      username: newUser.username,
      email: newUser.email,
      name: newUser.name,
    });

    const me = await request(app)
      .get("/auth/me")
      .set("Authorization", `Bearer ${response.body.accessToken}`);

    expect(me.status).toBe(200);
    expect(me.body.id).toBe(user.id);
  });
});
