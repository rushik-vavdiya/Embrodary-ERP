import { ApiError } from "../../utils/ApiError.js";
import { uploadImage, deleteImage } from "../../config/cloudinary.js";
import { Session } from "../auth/session.model.js";
import { Otp } from "../auth/otp.model.js";
import { User } from "./user.model.js";
import { ROLES } from "../../config/roles.js";

export const updateProfile = async (user, data) => {
  if (data.phone && data.phone !== user.phone) {
    const taken = await User.exists({ phone: data.phone, _id: { $ne: user._id } });
    if (taken) {
      throw new ApiError(409, "This phone is already registered", {
        errors: [{ field: "phone", message: "This phone is already registered" }],
      });
    }
  }

  if (data.name !== undefined) user.name = data.name;
  if (data.phone !== undefined) user.phone = data.phone;

  if (data.language !== undefined) user.language = data.language;
  if (data.mutedAlerts !== undefined) user.mutedAlerts = data.mutedAlerts;

  await user.save();
  return user;
};

export const updateAvatar = async (user, file) => {
  if (!file) throw new ApiError(400, "Please choose an image");

  const oldPublicId = user.avatar?.publicId;
  user.avatar = await uploadImage(file.buffer);
  await user.save();
  await deleteImage(oldPublicId);
  return user;
};

export const removeAvatar = async (user) => {
  await deleteImage(user.avatar?.publicId);
  user.avatar = { url: "", publicId: "" };
  await user.save();
  return user;
};

export const deleteAccount = async (userId, password) => {
  const user = await User.findById(userId).select("+password");
  if (!(await user.checkPassword(password))) {
    throw new ApiError(400, "Password is wrong", {
      errors: [{ field: "password", message: "Password is wrong" }],
    });
  }
  if ([ROLES.SUPER_ADMIN, ROLES.OWNER].includes(user.role)) {
    throw new ApiError(400, "The owner account cannot be deleted while the business exists");
  }

  await deleteImage(user.avatar?.publicId);
  await Promise.all([Session.deleteMany({ user: user._id }), Otp.deleteMany({ user: user._id })]);
  await user.deleteOne();
};
