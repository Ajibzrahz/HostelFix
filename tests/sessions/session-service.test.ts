import mongoose from "mongoose";
import sessionModel from "../../src/modules/sessions/session-model";
import User from "../../src/modules/users/user-model";
import * as jwtUtils from "../../src/common/utils/jwt-utils";
import {
  findSession,
  isSessionValid,
  reIssueAccessToken,
} from "../../src/modules/sessions/session-service";

describe("session-service", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("finds a session matching the query", async () => {
    const session = {
      _id: new mongoose.Types.ObjectId(),
      user: new mongoose.Types.ObjectId(),
      valid: true,
      userAgent: "HostelFix-Test",
    };
    const findOneSpy = jest
      .spyOn(sessionModel, "findOne")
      .mockResolvedValue(session as never);
    const query = { user: session.user, valid: true };

    await expect(findSession(query)).resolves.toBe(session);
    expect(findOneSpy).toHaveBeenCalledWith(query);
  });

  it("returns null when no session matches", async () => {
    jest.spyOn(sessionModel, "findOne").mockResolvedValue(null);

    await expect(
      findSession({
        user: new mongoose.Types.ObjectId(),
        valid: true,
      }),
    ).resolves.toBeNull();
  });

  it("does not reissue an access token for a missing or revoked session", async () => {
    const sessionId = new mongoose.Types.ObjectId().toString();
    const userId = new mongoose.Types.ObjectId();

    jest.spyOn(jwtUtils, "verifyJwt").mockReturnValue({
      valid: true,
      expired: false,
      decoded: {
        sub: userId.toString(),
        session: sessionId,
      },
    });

    const findByIdSpy = jest
      .spyOn(sessionModel, "findById")
      .mockResolvedValue(null);

    // Missing session
    await expect(
      reIssueAccessToken({ refreshToken: "refresh-token" }),
    ).resolves.toBe(false);

    // Existing but revoked session
    findByIdSpy.mockResolvedValue({
      _id: sessionId,
      user: userId,
      valid: false,
    } as never);

    await expect(
      reIssueAccessToken({ refreshToken: "refresh-token" }),
    ).resolves.toBe(false);

    expect(findByIdSpy).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["missing sub", { session: "session-123" }],
    ["missing session", { sub: "user-123" }],
    ["empty sub", { sub: "", session: "session-123" }],
    ["empty session", { sub: "user-123", session: "" }],
    ["non-string sub", { sub: 123, session: "session-123" }],
    ["non-string session", { sub: "user-123", session: 123 }],
  ])(
    "does not reissue an access token with %s",
    async (_description, payload) => {
      const findByIdSpy = jest.spyOn(sessionModel, "findById");

      jest.spyOn(jwtUtils, "verifyJwt").mockReturnValue({
        valid: true,
        expired: false,
        decoded: payload,
      });

      await expect(
        reIssueAccessToken({ refreshToken: "refresh-token" }),
      ).resolves.toBe(false);

      expect(findByIdSpy).not.toHaveBeenCalled();
    },
  );

  it("does not reissue an access token for a missing or revoked session", async () => {
    const sessionId = new mongoose.Types.ObjectId().toString();
    jest.spyOn(jwtUtils, "verifyJwt").mockReturnValue({
      valid: true,
      expired: false,
      decoded: { session: sessionId },
    });
    const findByIdSpy = jest
      .spyOn(sessionModel, "findById")
      .mockResolvedValue(null);

    await expect(
      reIssueAccessToken({ refreshToken: "refresh-token" }),
    ).resolves.toBe(false);

    findByIdSpy.mockResolvedValue({
      _id: sessionId,
      valid: false,
    } as never);

    await expect(
      reIssueAccessToken({ refreshToken: "refresh-token" }),
    ).resolves.toBe(false);
  });

  it("does not reissue an access token when the session user no longer exists", async () => {
    const sessionId = new mongoose.Types.ObjectId().toString();
    const userId = new mongoose.Types.ObjectId();
    jest.spyOn(jwtUtils, "verifyJwt").mockReturnValue({
      valid: true,
      expired: false,
      decoded: { session: sessionId },
    });
    jest.spyOn(sessionModel, "findById").mockResolvedValue({
      _id: sessionId,
      user: userId,
      valid: true,
    } as never);
    jest.spyOn(User, "findById").mockResolvedValue(null);

    await expect(
      reIssueAccessToken({ refreshToken: "refresh-token" }),
    ).resolves.toBe(false);
  });

  it("reports whether a session is valid", async () => {
    const missingSpy = jest
      .spyOn(sessionModel, "findById")
      .mockResolvedValue(null);

    await expect(
      isSessionValid(new mongoose.Types.ObjectId().toString()),
    ).resolves.toBe(false);

    missingSpy.mockResolvedValue({ valid: false } as never);
    await expect(
      isSessionValid(new mongoose.Types.ObjectId().toString()),
    ).resolves.toBe(false);

    missingSpy.mockResolvedValue({ valid: true } as never);
    await expect(
      isSessionValid(new mongoose.Types.ObjectId().toString()),
    ).resolves.toBe(true);
  });
});
