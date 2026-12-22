import userModel from "../../src/modules/users/user-model";
import { getUser, updateUser } from "../../src/modules/users/user-service";
import { createUser, PASSWORD } from "../helpers/auth";
import request from "supertest";
import app from "../../src/app";
import env from "../../src/config/env";
import { signJwt } from "../../src/common/utils/jwt-utils";
import * as emailVerification from "../../src/common/service/email-verification";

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
    expect(res.body.message).toBe("Profile updated successfully.");
    expect(res.body.user.name).toBe("Updated Name");
    expect(res.body.user.isEmailVerified).toBe(true);
    expect(res.body.user.email).toBe(user.email);
  });

  it("should reset email verification when the user changes their email", async () => {
    const user = await createUser("student");

    const agent = request.agent(app);

    await agent.post("/api/v1/auth/login").send({
      email: user.email,
      password: PASSWORD,
    });

    const newEmail = "updated@example.com";

    const res = await agent.patch("/api/v1/users/me").send({
      email: newEmail,
    });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe(
      "Email updated. Please check your email to verify your account.",
    );
    expect(res.body.user.email).toBe(newEmail);
    expect(res.body.user.isEmailVerified).toBe(false);
    expect(res.body.user.emailVerifiedAt).toBeNull();

    const updatedUser = await userModel.findById(user.id);

    expect(updatedUser?.email).toBe(newEmail);
    expect(updatedUser?.isEmailVerified).toBe(false);
    expect(updatedUser?.emailVerifiedAt).toBeNull();

    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(res.body.user).not.toHaveProperty("emailVerificationTokenHash");
    expect(res.body.user).not.toHaveProperty("emailVerificationTokenExpiresAt");
  });

  it("keeps the new email but leaves the account unverified when verification email fails", async () => {
    const user = await createUser("student");

    jest
      .spyOn(emailVerification, "sendVerificationEmail")
      .mockRejectedValue(new Error("Email provider down"));

    const result = await updateUser(user.id, {
      email: "updated@example.com",
    });

    expect(result.emailChanged).toBe(true);
    expect(result.emailSent).toBe(false);
    expect(result.user.email).toBe("updated@example.com");
    expect(result.user.isEmailVerified).toBe(false);
    expect(result.user.emailVerifiedAt).toBeNull();

    const updatedUser = await userModel.findById(user.id);

    expect(updatedUser?.email).toBe("updated@example.com");
    expect(updatedUser?.isEmailVerified).toBe(false);
    expect(updatedUser?.emailVerifiedAt).toBeNull();
  });

  it("should prevent login after changing email until the new email is verified", async () => {
    const user = await createUser("student");

    const updateAgent = request.agent(app);

    await updateAgent.post("/api/v1/auth/login").send({
      email: user.email,
      password: PASSWORD,
    });

    await updateAgent.patch("/api/v1/users/me").send({
      email: "updated@example.com",
    });

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "updated@example.com",
      password: PASSWORD,
    });

    expect(loginRes.status).toBe(403);
  });

  it("should reject an email already used by another account", async () => {
    const user = await createUser("student");
    const anotherUser = await createUser("student");

    const agent = request.agent(app);

    await agent.post("/api/v1/auth/login").send({
      email: user.email,
      password: PASSWORD,
    });

    const res = await agent.patch("/api/v1/users/me").send({
      email: anotherUser.email,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("EMAIL_ALREADY_EXISTS");
    expect(res.body.error.message).toBe("Email is already in use");

    const unchangedUser = await userModel.findById(user.id);

    expect(unchangedUser?.email).toBe(user.email);
    expect(unchangedUser?.isEmailVerified).toBe(true);
  });

  it("should not reset email verification when only the name changes", async () => {
    const user = await createUser("student");

    const agent = request.agent(app);

    await agent.post("/api/v1/auth/login").send({
      email: user.email,
      password: PASSWORD,
    });

    const res = await agent.patch("/api/v1/users/me").send({
      name: "Another Name",
    });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Profile updated successfully.");
    expect(res.body.user.name).toBe("Another Name");
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.user.isEmailVerified).toBe(true);

    const updatedUser = await userModel.findById(user.id);

    expect(updatedUser?.isEmailVerified).toBe(true);
    expect(updatedUser?.emailVerifiedAt).not.toBeNull();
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
      jest.spyOn(userModel, "findById").mockResolvedValue(null);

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
