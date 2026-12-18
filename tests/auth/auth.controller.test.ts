import type { Request, Response } from "express";
import * as userService from "../../src/modules/auth/auth-service";
import { getCurrentUserHandler } from "../../src/modules/auth/auth-controller";

describe("getCurrentUserHandler", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("should reject when the authenticated user has an invalid subject", async () => {
    const res = {
      locals: {
        user: { sub: 12345 },
      },
    } as unknown as Response;

    const getCurrentUserSpy = jest.spyOn(userService, "getCurrentUser");

    await expect(
      getCurrentUserHandler({} as Request, res),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: "UNAUTHORIZED",
      message: "Invalid authentication credentials",
    });

    expect(getCurrentUserSpy).not.toHaveBeenCalled();
  });
});
