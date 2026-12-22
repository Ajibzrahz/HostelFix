import { QueryFilter, UpdateQuery } from "mongoose";
import sessionModel, { sessionDocument } from "./session-model";
import { verifyJwt, signJwt } from "../../common/utils/jwt-utils";
import User from "../users/user-model";
import env from "../../config/env";

type RefreshPayload = {
  sub: string;
  session: string;
};

const isRefreshPayload = (decoded: unknown): decoded is RefreshPayload => {
  if (typeof decoded !== "object" || decoded === null) {
    return false;
  }

  const payload = decoded as Record<string, unknown>;

  return (
    typeof payload.sub === "string" &&
    payload.sub.length > 0 &&
    typeof payload.session === "string" &&
    payload.session.length > 0
  );
};

export async function createUserSession(userId: string, userAgent: string) {
  const session = await sessionModel.create({ user: userId, userAgent });

  return session;
}

export async function findSession(query: QueryFilter<sessionDocument>) {
  return await sessionModel.findOne(query);
}

export async function updateSession(
  query: QueryFilter<sessionDocument>,
  update: UpdateQuery<sessionDocument>,
) {
  return await sessionModel.updateOne(query, update);
}

export async function reIssueAccessToken({
  refreshToken,
}: {
  refreshToken: string;
}) {
  const { decoded } = verifyJwt(refreshToken, env.refreshTokenSecret);

  if (!isRefreshPayload(decoded)) return false;

  const { sub, session: sessionId } = decoded;

  const session = await sessionModel.findById(sessionId);

  if (!session || session.valid === false) return false;

  if (session.user.toString() !== sub) return false;

  const user = await User.findById(session.user);

  if (!user) return false;

  const accessToken = signJwt(
    { sub: user._id.toString(), role: user.role, session: sessionId },
    env.accessTokenSecret,
    { expiresIn: env.accessTokenTtl },
  );

  return accessToken;
}

export async function isSessionValid(sessionId: string) {
  const session = await sessionModel.findById(sessionId);
  return !!session && session.valid;
}
