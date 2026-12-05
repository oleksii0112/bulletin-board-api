import createHttpError from "http-errors";
import multer from "multer";
import path from "node:path";
import { unlink } from "node:fs/promises";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { randomUUID } from "node:crypto";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads/",
    filename: (req, file, cb) => {
      cb(null, `${randomUUID()}${path.extname(file.originalname)}`);
    },
  }),
  limits: {
    fileSize: 1024 * 1024 * 5,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        createHttpError(400, "Only .jpg, .png and .webp images are allowed"),
      );
    }
    cb(null, true);
  },
});

const removeTempFile = (
  req: Request<{}>,
  res: Response,
  next: NextFunction,
) => {
  res.on("close", () => {
    if (req.file) {
      unlink(req.file.path).catch(() => {});
    }
  });
  next();
};

export const uploadPhoto: RequestHandler<{}>[] = [
  removeTempFile,
  upload.single("photo"),
];
