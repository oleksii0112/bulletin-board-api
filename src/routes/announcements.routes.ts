import { Router } from "express";
import {
  validateQuery,
  validateParams,
  validateBody,
} from "../middleware/validate.ts";
import {
  announcementByIdSchema,
  announcementQuerySchema,
  createAnnouncementSchema,
  updateAnnouncementSchema,
} from "../validators/announcements.validator.ts";
import {
  getAnnouncements,
  getAnnouncementById,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
} from "../controllers/announcements.controller.ts";

import { uploadPhoto } from "../middleware/upload.ts";
import authenticate from "../middleware/authenticate.ts";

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
announcementsRouter.post(
  "/",
  authenticate,
  uploadPhoto,
  validateBody(createAnnouncementSchema),
  createAnnouncement,
);

announcementsRouter.patch(
  "/:id",
  authenticate,
  validateParams(announcementByIdSchema),

  uploadPhoto,
  validateBody(updateAnnouncementSchema),
  updateAnnouncement,
);

announcementsRouter.delete(
  "/:id",
  authenticate,
  validateParams(announcementByIdSchema),
  deleteAnnouncement,
);

export default announcementsRouter;
