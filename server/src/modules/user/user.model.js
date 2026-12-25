import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { ROLES, ROLE_LIST } from "../../config/roles.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    // Operators may have no email: they log in with their phone number (sparse = many users without one)
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true, set: (v) => v || undefined },
    phone: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLE_LIST, required: true },
    // Which business this person works for. Empty only for the platform super admin.
    businessId: { type: mongoose.Schema.Types.ObjectId, ref: "Business", index: true, required() { return this.role !== ROLES.SUPER_ADMIN; } },
    branchIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Branch" }], // empty = every branch
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee" },
    mustChangePassword: { type: Boolean, default: false }, // set when the owner creates or resets a login
    language: { type: String, enum: ["en", "gu", "hi"], default: "en" },
    mutedAlerts: [String], // alert types this person switched off

    avatar: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },

    isEmailVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true }, // false = blocked by an admin
    lastLoginAt: Date,
    passwordChangedAt: Date,
  },
  { timestamps: true }
);

// Hash the password whenever it is set or changed
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
  if (!this.isNew) this.passwordChangedAt = new Date();
});

userSchema.methods.checkPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

// Never send the password or internal fields to the client
userSchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    delete ret.password;
    if (ret.avatar) delete ret.avatar.publicId;
    return ret;
  },
});

export const User = mongoose.model("User", userSchema);
