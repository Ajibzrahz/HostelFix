import { NextFunction, Request, Response } from "express";
import env from "../config/env";
import { verifyJwt } from "../common/utils/jwt-utils";
import {
  isSessionValid,
  reIssueAccessToken,
} from "../modules/sessions/session-service";
import { cookieOptions } from "../common/utils/cookie-option";
import { UserRole, ROLES } from "../modules/users/user-model";

type AuthPayload = {
  sub: string;
  role: UserRole;
  session: string;
};

const isAuthPayload = (decoded: unknown): decoded is AuthPayload => {
  if (typeof decoded !== "object" || decoded === null) {
    return false;
  }

  const payload = decoded as Record<string, unknown>;

  return (
    typeof payload.sub === "string" &&
    payload.sub.length > 0 &&
    typeof payload.session === "string" &&
    payload.session.length > 0 &&
    ROLES.includes(payload.role as UserRole)
  );
};

const deserializeUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const { accessToken, refreshToken } = req.cookies ?? {};

  if (accessToken) {
    const { decoded } = verifyJwt(accessToken, env.accessTokenSecret);
    if (isAuthPayload(decoded) && (await isSessionValid(decoded.session))) {
      res.locals.user = decoded;
      return next();
    }
  }

  if (typeof refreshToken === "string") {
    const newAccessToken = await reIssueAccessToken({ refreshToken });

    if (newAccessToken) {
      const { decoded } = verifyJwt(newAccessToken, env.accessTokenSecret);

      if (isAuthPayload(decoded)) {
        res.cookie("accessToken", newAccessToken, {
          ...cookieOptions,
          maxAge: env.accessTokenTtl * 1000,
        });
        res.locals.user = decoded;
      }
    }
  }

  return next();
};

export default deserializeUser;
