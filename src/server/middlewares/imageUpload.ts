import { Request, Response, NextFunction } from "express";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import fsSync from "fs";

const TEMP_DIR = path.join(process.cwd(), "storage", "temp");
if (!fsSync.existsSync(TEMP_DIR)) {
  fsSync.mkdirSync(TEMP_DIR, { recursive: true });
}

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, TEMP_DIR);
  },
  filename: (_req, file, cb) => {
    const cleanName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, `profile-${Date.now()}-${cleanName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB por imagem
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF."));
    }
  },
});

const profileFieldsUpload = upload.fields([
  { name: "avatar", maxCount: 1 },
  { name: "banner", maxCount: 1 },
]);

/**
 * Middleware que aceita tanto multipart/form-data (com avatar/banner) quanto JSON padrão.
 */
export function optionalProfileImageUpload(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.includes("multipart/form-data")) {
    next();
    return;
  }
  profileFieldsUpload(req, res, next);
}

export function getImageExtension(file: Express.Multer.File): string {
  return (
    MIME_TO_EXT[file.mimetype.toLowerCase()] ||
    path.extname(file.originalname) ||
    ".jpg"
  );
}

export async function cleanupTempFiles(files: Array<Express.Multer.File | undefined>): Promise<void> {
  for (const file of files) {
    if (file?.path) {
      await fs.unlink(file.path).catch(() => {});
    }
  }
}
