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

const PER_PAGE = 10;
const authorSelect = {
  id: true,
  username: true,
  email: true,
  name: true,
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
      omit: { userId: true },
      include: { user: { select: authorSelect } },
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
    omit: { userId: true },
    include: { user: { select: authorSelect } },
  });

  if (!announcement) {
    throw createHttpError(404, "Announcement not found");
  }

  res.status(200).json(announcement);
};

export const createAnnouncement = async (
  req: Request<{}, {}, CreateAnnouncement>,
  res: Response,
) => {
  const userId = Number(req.user!.sub);

  const announcement = await prisma.announcement.create({
    data: { ...req.body, userId },
    omit: { userId: true },
    include: { user: { select: authorSelect } },
  });

  res.status(201).json(announcement);
};

const checkOwnership = async (id: number, userId: number) => {
  const existing = await prisma.announcement.findUnique({
    where: { id },
    select: { userId: true },
  });
  if (!existing) {
    throw createHttpError(404, "Announcement not found");
  }
  if (existing.userId !== userId) {
    throw createHttpError(403, "Access denied");
  }
};

export const updateAnnouncement = async (
  req: Request<AnnouncementById, {}, UpdateAnnouncement>,
  res: Response,
) => {
  const { id } = req.params;
  await checkOwnership(id, Number(req.user!.sub));

  const announcement = await prisma.announcement.update({
    where: { id },
    data: { ...req.body },
    omit: { userId: true },
    include: { user: { select: authorSelect } },
  });

  res.status(200).json(announcement);
};

export const deleteAnnouncement = async (
  req: Request<AnnouncementById>,
  res: Response,
) => {
  const { id } = req.params;
  await checkOwnership(id, Number(req.user!.sub));

  await prisma.announcement.delete({
    where: { id },
  });
  res.status(204).end();
};
