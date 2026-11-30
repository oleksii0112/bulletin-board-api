import { z } from "zod";
import { registry } from "../openapi.ts";

export const announcementByIdSchema = registry.register(
  `AnnouncementById`,
  z.object({
    id: z.coerce.number().int().positive(),
  }),
);

export type AnnouncementById = z.infer<typeof announcementByIdSchema>;

export const announcementQuerySchema = registry.register(
  `AnnouncementQuery`,
  z.object({
    search: z.string().trim().optional(),
    sort: z.enum(["newest", "oldest"]).default("newest"),
    page: z.coerce.number().int().positive().default(1),
  }),
);

export type AnnouncementQuery = z.infer<typeof announcementQuerySchema>;

registry.registerPath({
  method: "get",
  path: "/announcements",
  tags: ["Announcements"],
  summary: "List announcements with search, sorting and pagination",
  request: {
    query: announcementQuerySchema,
  },
  responses: {
    200: { description: "Page of announcements with pagination info" },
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
    200: { description: "Announcement with author data" },
    400: { description: "Invalid id" },
    404: { description: "Announcement not found" },
  },
});
