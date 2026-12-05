import type { Request, Response } from "express";
import type {
  AnnouncementQuery,
  AnnouncementById,
  CreateAnnouncement,
  UpdateAnnouncement,
} from "../validators/announcements.validator.ts";
import prisma from "../../prisma/client.ts";
import { Prisma } from "../../generated/prisma/client.ts";
import createHttpError from "http-errors";
import cloudinary from "../utils/cloudinary.ts";
import { unlink } from "node:fs/promises";

const PER_PAGE = 10;

const publicAuthorSelect = {
  id: true,
  username: true,
  name: true,
};

const authorSelect = {
  ...publicAuthorSelect,
  email: true,
};

export const getAnnouncements = async (
  req: Request,
  res: Response<unknown, { query: AnnouncementQuery }>,
) => {
  const { search, sort, page } = res.locals.query;
  const skip = (page - 1) * PER_PAGE;
  const take = PER_PAGE;

  const where: Prisma.AnnouncementWhereInput = search
    ? { title: { contains: search, mode: "insensitive" } }
    : {};

  const [announcements, total] = await Promise.all([
    prisma.announcement.findMany({
      where,
      orderBy: { createdAt: sort === "oldest" ? "asc" : "desc" },
      skip,
      take,
      omit: { userId: true, imagePublicId: true },
      include: { user: { select: publicAuthorSelect } },
    }),
    prisma.announcement.count({ where }),
  ]);

  res.status(200).json({
    data: announcements,
    pagination: {
      total,
      page,
      totalPages: Math.ceil(total / PER_PAGE),
      perPage: PER_PAGE,
    },
  });
};

export const getAnnouncementById = async (
  req: Request<AnnouncementById>,
  res: Response,
) => {
  const { id } = req.params;
  const announcement = await prisma.announcement.findUnique({
    where: { id },
    omit: { userId: true, imagePublicId: true },
    include: { user: { select: publicAuthorSelect } },
  });

  if (!announcement) {
    throw createHttpError(404, "Announcement not found");
  }

  res.status(200).json(announcement);
};

const uploadImage = async (req: Request<{}>) => {
  const file = req.file;
  const log = req.log;
  if (!file) return {};
  const { secure_url, public_id } = await cloudinary.uploader.upload(
    file.path,
    {
      folder: "announcement-folder",
    },
  );
  await unlink(file.path);
  log.info({ imageUrl: secure_url }, "Photo uploaded to Cloudinary");
  return { imageUrl: secure_url, imagePublicId: public_id };
};

const removeImage = async (req: Request<{}>, publicId: string | null) => {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId);
    req.log.info({ publicId }, "Photo removed from Cloudinary");
  } catch (err) {
    req.log.warn({ err, publicId }, "Failed to remove photo from Cloudinary");
  }
};

export const createAnnouncement = async (
  req: Request<{}, {}, CreateAnnouncement>,
  res: Response,
) => {
  const image = await uploadImage(req);

  const userId = Number(req.user!.sub);
  const announcement = await prisma.announcement.create({
    data: { ...req.body, ...image, userId },
    omit: { userId: true, imagePublicId: true },
    include: { user: { select: authorSelect } },
  });

  req.log.info(
    { announcementId: announcement.id, userId },
    "Announcement created",
  );
  res.status(201).json(announcement);
};

const checkOwnership = async (id: number, userId: number) => {
  const existing = await prisma.announcement.findUnique({
    where: { id },
    select: { userId: true, imagePublicId: true },
  });
  if (!existing) {
    throw createHttpError(404, "Announcement not found");
  }
  if (existing.userId !== userId) {
    throw createHttpError(403, "Access denied");
  }
  return existing;
};

export const updateAnnouncement = async (
  req: Request<AnnouncementById, {}, UpdateAnnouncement>,
  res: Response,
) => {
  const { id } = req.params;
  if (Object.keys(req.body).length === 0 && !req.file) {
    throw createHttpError(400, "At least one field or photo must be provided");
  }
  const existing = await checkOwnership(id, Number(req.user!.sub));

  const image = await uploadImage(req);
  const announcement = await prisma.announcement.update({
    where: { id },
    data: { ...req.body, ...image },
    omit: { userId: true, imagePublicId: true },
    include: { user: { select: authorSelect } },
  });
  if (image.imagePublicId) {
    await removeImage(req, existing.imagePublicId);
  }

  res.status(200).json(announcement);
};

export const deleteAnnouncement = async (
  req: Request<AnnouncementById>,
  res: Response,
) => {
  const { id } = req.params;
  const existing = await checkOwnership(id, Number(req.user!.sub));

  await prisma.announcement.delete({
    where: { id },
  });
  await removeImage(req, existing.imagePublicId);
  res.status(204).end();
};
