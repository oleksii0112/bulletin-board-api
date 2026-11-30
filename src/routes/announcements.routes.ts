import { Router } from "express";
import { validateQuery, validateParams } from "../middleware/validate.ts";
import {
  announcementByIdSchema,
  announcementQuerySchema,
} from "../validators/announcements.validator.ts";
import {
  getAnnouncements,
  getAnnouncementById,
} from "../controllers/announcements.controller.ts";

const announcementsRouter = Router();

announcementsRouter.get(
  "/",
  validateQuery(announcementQuerySchema),
  getAnnouncements,
);
announcementsRouter.get(
  "/:id",
  validateParams(announcementByIdSchema),
  getAnnouncementById,
);

export default announcementsRouter;
