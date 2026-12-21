import { Request, Response } from "express";
import * as userService from "./user-service";
import { StatusCodes } from "http-status-codes";
import { GetUserInput, UpdateUserInput } from "./user-schema";
import { omit } from "lodash";

export const getUserHandler = async (
  req: Request<GetUserInput>,
  res: Response,
) => {
  const user = await userService.getUser(String(req.params.userId));

  return res.status(StatusCodes.OK).json({ user });
};

export const updateUserHandler = async (
  req: Request<{}, {}, UpdateUserInput>,
  res: Response,
) => {
  const { user, emailSent, emailChanged } = await userService.updateUser(
    String(res.locals.user.sub),
    req.body,
  );

  const message = !emailChanged
    ? "Profile updated successfully."
    : emailSent
    ? "Email updated. Please check your email to verify your account."
    : "Email updated, but we could not send the verification email. Please request a new one.";

  return res
    .status(StatusCodes.OK)
    .json({
      message,
      user: omit(user.toJSON(), [
        "passwordHash",
        "emailVerificationTokenHash",
        "emailVerificationTokenExpiresAt",
      ]),
    });
};
