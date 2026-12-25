import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

const memory = (maxMb, allowed, message) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => (allowed(file) ? cb(null, true) : cb(new ApiError(400, message))),
  });
const IMAGES = ["image/jpeg", "image/png", "image/webp"];
const ext = (file) => file.originalname.toLowerCase().split(".").pop();

// The browser's type can be faked, so the first bytes are checked too
export const sniff = (b) => {
  const hex = b.subarray(0, 12).toString("hex");
  if (hex.startsWith("ffd8ff")) return "image/jpeg";
  if (hex.startsWith("89504e470d0a1a0a")) return "image/png";
  if (hex.startsWith("52494646") && hex.slice(16, 24) === "57454250") return "image/webp";
  if (hex.startsWith("25504446")) return "application/pdf";
  return null;
};
export const realType = (req, res, next) => {
  if (!req.file) return next(new ApiError(400, "Please choose a file"));
  const type = sniff(req.file.buffer);
  if (!type) return next(new ApiError(400, "Only JPG, PNG, WEBP and PDF files are allowed"));
  req.file.mimetype = type;
  next();
};

// Optional single image in the "avatar" field (goes to Cloudinary)
export const uploadAvatar = memory(2, (f) => IMAGES.includes(f.mimetype), "Profile image must be JPG, PNG or WEBP").single("avatar");
export const uploadDocument = memory(5, (f) => [...IMAGES, "application/pdf"].includes(f.mimetype), "Only JPG, PNG, WEBP and PDF files are allowed").single("file");
export const uploadStitchFile = memory(8, (f) => ["dst", "exp"].includes(ext(f)), "Only DST and EXP files can be imported").single("file");
export const uploadSheet = memory(5, (f) => ["csv", "xlsx"].includes(ext(f)), "Only CSV and XLSX files can be imported").single("file");
export const uploadBackup = memory(100, (f) => /\.json(\.gz)?$/i.test(f.originalname), "Choose a backup file").single("file");
