import pino from "pino";
import { pinoHttp } from "pino-http";

const logger = pino({
  level: process.env.NODE_ENV === "test" ? "silent" : "info",
  redact: ["req.headers.authorization"],
  transport: {
    target: "pino-pretty",
  },
});

export const httpLogger = pinoHttp({ logger });
export default logger;
