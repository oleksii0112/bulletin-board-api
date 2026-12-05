import { z } from "zod";
import { registry } from "../openapi.ts";
import { Category } from "../../generated/prisma/enums.ts";

export const announcementByIdSchema = registry.register(
  `AnnouncementById`,
  z.object({
    id: z.coerce.number().int().positive(),
  }),
);

export type AnnouncementById = z.infer<typeof announcementByIdSchema>;

export const announcementQuerySchema = registry.register(
  `SearchAnnouncement`,
  z.object({
    search: z.string().trim().optional(),
    sort: z.enum(["newest", "oldest"]).default("newest"),
    page: z.coerce.number().int().positive().default(1),
  }),
);

export type AnnouncementQuery = z.infer<typeof announcementQuerySchema>;

export const createAnnouncementSchema = registry.register(
  `CreateAnnouncement`,
  z.object({
    title: z.string().trim().min(5).max(50),
    description: z.string().trim().min(10),
    price: z.coerce.number().positive(),
    category: z.enum(Category),
  }),
);

export type CreateAnnouncement = z.infer<typeof createAnnouncementSchema>;

export const updateAnnouncementSchema = registry.register(
  `UpdateAnnouncement`,
  createAnnouncementSchema.partial(),
);

export type UpdateAnnouncement = z.infer<typeof updateAnnouncementSchema>;

const photoField = z.string().optional().openapi({
  format: "binary",
  description: "Optional photo: .jpg, .png or .webp, up to 5 MB",
});

const createAnnouncementFormSchema = registry.register(
  "CreateAnnouncementForm",
  createAnnouncementSchema.extend({ photo: photoField }),
);

const updateAnnouncementFormSchema = registry.register(
  "UpdateAnnouncementForm",
  updateAnnouncementSchema.extend({ photo: photoField }),
);

registry.registerPath({
  method: "get",
  path: "/announcements",
  tags: ["Announcements"],
  summary: "List announcements with search, sorting and pagination",
  request: {
    query: announcementQuerySchema,
  },
  responses: {
    200: {
      description:
        "Page of announcements with pagination info; author without email",
    },
    400: { description: "Invalid query parameters" },
  },
});

registry.registerPath({
  method: "get",
  path: "/announcements/{id}",
  tags: ["Announcements"],
  summary: "Get one announcement with its author",
  request: {
    params: announcementByIdSchema,
  },
  responses: {
    200: { description: "Announcement with author data (no email)" },
    400: { description: "Invalid id" },
    404: { description: "Announcement not found" },
  },
});

registry.registerPath({
  method: "post",
  path: "/announcements",
  tags: ["Announcements"],
  summary: "Create an announcement as the logged-in user",
  security: [{ bearerAuth: [] }],
  request: {
    body: {
      content: {
        "multipart/form-data": { schema: createAnnouncementFormSchema },
        "application/json": { schema: createAnnouncementSchema },
      },
    },
  },
  responses: {
    201: { description: "Announcement created, returned with author data" },
    400: {
      description:
        "Validation error, unsupported file type, file larger than 5 MB or unexpected file field",
    },
    401: { description: "Missing, invalid or expired access token" },
  },
});

registry.registerPath({
  method: "patch",
  path: "/announcements/{id}",
  tags: ["Announcements"],
  summary: "Update an announcement as the logged-in user",
  security: [{ bearerAuth: [] }],
  request: {
    params: announcementByIdSchema,
    body: {
      content: {
        "multipart/form-data": { schema: updateAnnouncementFormSchema },
        "application/json": { schema: updateAnnouncementSchema },
      },
    },
  },
  responses: {
    200: { description: "Announcement updated, returned with author data" },
    400: {
      description:
        "Invalid id, validation error, invalid file or neither fields nor photo provided",
    },
    401: { description: "Missing, invalid or expired access token" },
    403: { description: "Access denied: you are not the author" },
    404: { description: "Announcement not found" },
  },
});

registry.registerPath({
  method: "delete",
  path: "/announcements/{id}",
  tags: ["Announcements"],
  summary: "Delete your own announcement",
  security: [{ bearerAuth: [] }],
  request: {
    params: announcementByIdSchema,
  },
  responses: {
    204: { description: "Announcement deleted, no response body" },
    400: { description: "Invalid id" },
    401: { description: "Missing, invalid or expired access token" },
    403: { description: "Access denied: you are not the author" },
    404: { description: "Announcement not found" },
  },
});
