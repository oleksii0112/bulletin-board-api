import type { Request, Response } from "express";
import type {
  AnnouncementQuery,
  AnnouncementById,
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
