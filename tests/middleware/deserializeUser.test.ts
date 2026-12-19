import { NextFunction, Request, Response } from "express";
import deserializeUser from "../../src/middleware/deserializeUser";
import { verifyJwt } from "../../src/common/utils/jwt-utils";
import {
  reIssueAccessToken,
  isSessionValid,
} from "../../src/modules/sessions/session-service";

jest.mock("../../src/common/utils/jwt-utils", () => ({
  verifyJwt: jest.fn(),
}));

jest.mock("../../src/modules/sessions/session-service", () => ({
  isSessionValid: jest.fn(),
  reIssueAccessToken: jest.fn(),
}));

describe("deserializeUser", () => {
  const mockVerifyJwt = verifyJwt as jest.Mock;
  const mockReIssueAccessToken = reIssueAccessToken as jest.Mock;
  const mockIsSessionValid = isSessionValid as jest.Mock;
  const req = {
    cookies: {
      refreshToken: "valid-refresh-token",
    },
  } as unknown as Request;

  const res = {
    locals: {},
    cookie: jest.fn(),
  } as unknown as Response;

  const next = jest.fn() as unknown as NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    res.locals = {};
  });

  it("continues when cookies are undefined", async () => {
    const requestWithoutCookies = {} as Request;

    await deserializeUser(requestWithoutCookies, res, next);

    expect(mockVerifyJwt).not.toHaveBeenCalled();
    expect(mockIsSessionValid).not.toHaveBeenCalled();
    expect(mockReIssueAccessToken).not.toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.locals.user).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("continues without attaching a user when the new access token cannot be decoded", async () => {
    mockReIssueAccessToken.mockResolvedValue("new-access-token");
    mockVerifyJwt.mockReturnValue({ decoded: null });

    await deserializeUser(req, res, next);

    expect(mockReIssueAccessToken).toHaveBeenCalledWith({
      refreshToken: "valid-refresh-token",
    });
    expect(mockVerifyJwt).toHaveBeenCalled();
    expect(res.cookie).not.toHaveBeenCalled();
    expect(res.locals.user).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("continues without attaching a user when the decoded access token has no session ID", async () => {
    const accessTokenReq = {
      cookies: {
        accessToken: "valid-access-token",
      },
    } as unknown as Request;

    mockVerifyJwt.mockReturnValue({
      decoded: {
        userId: "user-123",
      },
    });

    await deserializeUser(accessTokenReq, res, next);
    expect(mockVerifyJwt).toHaveReturnedWith({
      decoded: {
        userId: "user-123",
      },
    });

    expect(mockVerifyJwt).toHaveBeenCalledWith(
      "valid-access-token",
      expect.any(String),
    );
    expect(isSessionValid).not.toHaveBeenCalled();
    expect(mockReIssueAccessToken).not.toHaveBeenCalled();
    expect(res.locals.user).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });
});
