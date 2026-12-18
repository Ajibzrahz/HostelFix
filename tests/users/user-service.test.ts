import userModel from "../../src/modules/users/user-model";
import { getUser, updateUser } from "../../src/modules/users/user-service";
import { createUser, PASSWORD } from "../helpers/auth";
import request from "supertest";
import app from "../../src/app";
import env from "../../src/config/env";
import { signJwt } from "../../src/common/utils/jwt-utils";

describe("GET /api/v1/users/:userId", () => {
  it("should get user information", async () => {
    const user = await createUser("student");
    const admin = await createUser("admin");

    const agent = request.agent(app);
    await agent.post("/api/v1/auth/login").send({
      email: admin.email,
      password: PASSWORD,
    });

    const res = await agent.get(`/api/v1/users/${user.id}`);

    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      name: user.name,
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    });
  });

  it("should reject requests from non admin users", async () => {
    const user = await createUser("student");
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/login").send({
      email: user.email,
      password: PASSWORD,
    });

    const res = await agent.get(`/api/v1/users/${user.id}`);
    expect(res.status).toBe(403);
  });

  it("should reject requests with invalid authentication", async () => {
    const user = await createUser("student");
    const res = await request(app)
      .get(`/api/v1/users/${user.id}`)
      .set("Cookie", "accessToken=invalid; refreshToken=invalid");

    expect(res.status).toBe(401);
  });

  it("should reject requests with expired authentication", async () => {
    const user = await createUser("student");
    const expiredAccessToken = signJwt(
      { sub: user.id, session: "expired-session" },
      env.accessTokenSecret,
      { expiresIn: "-1s" },
    );
    const expiredRefreshToken = signJwt(
      { sub: user.id, session: "expired-session" },
      env.refreshTokenSecret,
      { expiresIn: "-1s" },
    );
    const res = await request(app)
      .get(`/api/v1/users/${user.id}`)
      .set(
        "Cookie",
        `accessToken=${expiredAccessToken}; refreshToken=${expiredRefreshToken}`,
      );

    expect(res.status).toBe(401);
  });

  it("should update user informaion", async () => {
    const user = await createUser("student");
    const agent = request.agent(app);
    await agent.post("/api/v1/auth/login").send({
      email: user.email,
      password: PASSWORD,
    });

    const res = await agent.patch(`/api/v1/users/me`).send({
      name: "Updated Name",
    });

    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe("Updated Name");
  });
});

describe("user-service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe("getUser", () => {
    it("throws USER_NOT_FOUND when the user does not exist", async () => {
      jest.spyOn(userModel, "findById").mockResolvedValue(null);

      await expect(getUser("user-id")).rejects.toMatchObject({
        statusCode: 404,
        code: "USER_NOT_FOUND",
        message: "user not found",
      });
    });
  });

  describe("updateUser", () => {
    it("throws USER_NOT_FOUND when the user does not exist", async () => {
      jest.spyOn(userModel, "findByIdAndUpdate").mockResolvedValue(null);

      await expect(
        updateUser("user-id", { name: "Updated Name" }),
      ).rejects.toMatchObject({
        statusCode: 404,
        code: "USER_NOT_FOUND",
        message: "user not found",
      });
    });
  });
});
