import { StatusCodes } from "http-status-codes";
import userModel from "./user-model";
import { AppError } from "../../common/utils/app-error";
import { UpdateUserInput } from "./user-schema";
import { sendVerificationEmail } from "../../common/service/email-verification";
import logger from "../../common/utils/logger";

const isDuplicateEmailError = (error: unknown): boolean => {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000 &&
    "keyPattern" in error &&
    typeof error.keyPattern === "object" &&
    error.keyPattern !== null &&
    "email" in error.keyPattern
  );
};

export async function getUser(id: string) {
  const user = await userModel.findById(id);

  if (!user) {
    throw new AppError(
      StatusCodes.NOT_FOUND,
      "USER_NOT_FOUND",
      "user not found",
    );
  }
  return user;
}

export async function updateUser(id: string, update: UpdateUserInput) {
  const user = await userModel.findById(id);

  if (!user) {
    throw new AppError(
      StatusCodes.NOT_FOUND,
      "USER_NOT_FOUND",
      "user not found",
    );
  }

  const emailChanged =
    update.email !== undefined && update.email !== user.email;

  if (update.name !== undefined) {
    user.name = update.name;
  }

  if (emailChanged) {
    user.email = update.email!;
    user.isEmailVerified = false;
    user.emailVerifiedAt = null;
  }

  try {
    await user.save();
  } catch (error) {
    if (isDuplicateEmailError(error)) {
      throw new AppError(
        StatusCodes.CONFLICT,
        "EMAIL_ALREADY_EXISTS",
        "Email is already in use",
      );
    }

    throw error;
  }

  let emailSent = true;

  if (emailChanged) {
    try {
      await sendVerificationEmail(user._id.toString(), user.name, user.email);
    } catch (err) {
      emailSent = false;
      logger.error(
        { err, userId: user._id },
        "Failed to send verification email",
      );
    }
  }

  return { user, emailSent, emailChanged };
}