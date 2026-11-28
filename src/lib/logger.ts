import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug"),
  base: { service: "nexora" },
  redact: {
    paths: [
      "password",
      "token",
      "tokenHash",
      "secret",
      "authorization",
      "cookie",
      "req.headers.authorization",
      "req.headers.cookie",
      "smtpPassword",
      "accessKey",
      "secretKey",
    ],
    remove: true,
  },
});
