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

  it.each([
    {
      description: "missing sub",
      payload: { role: "student", session: "session-123" },
    },
    {
      description: "missing session",
      payload: { sub: "user-123", role: "student" },
    },
    {
      description: "invalid role",
      payload: { sub: "user-123", role: "superadmin", session: "session-123" },
    },
    {
      description: "empty sub",
      payload: { sub: "", role: "student", session: "session-123" },
    },
    {
      description: "empty session",
      payload: { sub: "user-123", role: "student", session: "" },
    },
  ])("rejects an access token with $description", async ({ payload }) => {
    const accessTokenReq = {
      cookies: {
        accessToken: "malformed-access-token",
      },
    } as unknown as Request;

    mockVerifyJwt.mockReturnValue({ decoded: payload });

    await deserializeUser(accessTokenReq, res, next);

    expect(mockIsSessionValid).not.toHaveBeenCalled();
    expect(res.locals.user).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("attaches the user when the access token has valid claims and an active session", async () => {
    const accessTokenReq = {
      cookies: {
        accessToken: "valid-access-token",
      },
    } as unknown as Request;

    const payload = {
      sub: "user-123",
      role: "student",
      session: "session-123",
    };

    mockVerifyJwt.mockReturnValue({ decoded: payload });
    mockIsSessionValid.mockResolvedValue(true);

    await deserializeUser(accessTokenReq, res, next);

    expect(mockIsSessionValid).toHaveBeenCalledWith("session-123");
    expect(res.locals.user).toEqual(payload);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("does not authenticate a user when the access token session is invalid", async () => {
    const accessTokenReq = {
      cookies: {
        accessToken: "valid-access-token",
      },
    } as unknown as Request;

    const payload = {
      sub: "user-123",
      role: "student",
      session: "session-123",
    };

    mockVerifyJwt.mockReturnValue({ decoded: payload });
    mockIsSessionValid.mockResolvedValue(false);

    await deserializeUser(accessTokenReq, res, next);

    expect(mockIsSessionValid).toHaveBeenCalledWith("session-123");
    expect(res.locals.user).toBeUndefined();
    expect(mockReIssueAccessToken).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });
});
