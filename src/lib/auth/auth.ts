import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import type { SecondaryStorage } from "better-auth";

import { getEnv } from "@/config/env";
import { prisma } from "@/lib/db/prisma";
import { enqueueEmail } from "@/lib/jobs";
import { logger } from "@/lib/logger";
import { renderEmail } from "@/lib/mailer";
import { getRedis, readyRedis } from "@/lib/redis";
import { recordAudit } from "@/services/audit";

const env = getEnv();

function secondaryStorage(): SecondaryStorage | undefined {
  if (!getRedis()) return undefined;
  return {
    async get(key) {
      const redis = await readyRedis();
      return redis ? redis.get(key) : null;
    },
    async getAndDelete(key) {
      const redis = await readyRedis();
      return redis ? redis.getdel(key) : null;
    },
    async increment(key, ttl) {
      const redis = await readyRedis();
      if (!redis) return 0;
      const value = await redis.incr(key);
      if (value === 1) await redis.expire(key, ttl);
      return value;
    },
    async set(key, value, ttl) {
      const redis = await readyRedis();
      if (!redis) return;
      if (ttl) await redis.set(key, value, "EX", ttl);
      else await redis.set(key, value);
    },
    async delete(key) {
      const redis = await readyRedis();
      if (!redis) return;
      await redis.del(key);
    },
  };
}

async function deliver(to: string, title: string, body: string, href: string, label: string) {
  const rendered = renderEmail(title, body, { href, label });
  try {
    await enqueueEmail({ to, subject: title, ...rendered });
  } catch (error) {
    logger.error({ err: error }, "auth email failed");
  }
}

const googleConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: "Nexora",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "mysql" }),
  secondaryStorage: secondaryStorage(),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: false,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await deliver(user.email, "بازیابی رمز عبور Nexora", "برای انتخاب رمز تازه از پیوند زیر استفاده کنید. این پیوند موقتی است.", url, "بازیابی رمز عبور");
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      await deliver(user.email, "تأیید ایمیل Nexora", "برای فعال شدن حساب، ایمیل خود را تأیید کنید.", url, "تأیید ایمیل");
    },
  },
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID!,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
        },
      }
    : undefined,
  user: {
    additionalFields: {
      timezone: { type: "string", required: false, defaultValue: "Asia/Tehran", input: true },
      locale: { type: "string", required: false, defaultValue: "fa", input: false },
      theme: { type: "string", required: false, defaultValue: "system", input: true },
      bio: { type: "string", required: false, input: true },
      deletedAt: { type: "date", required: false, input: false, returned: true },
    },
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        await deliver(user.email, "تأیید تغییر ایمیل", `درخواست تغییر ایمیل به ${newEmail} ثبت شد. اگر این درخواست از طرف شما نیست، این پیام را نادیده بگیرید.`, url, "تأیید تغییر ایمیل");
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 14,
    updateAge: 60 * 60 * 24,
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
      "/request-password-reset": { window: 60, max: 3 },
    },
  },
  advanced: {
    useSecureCookies: env.NODE_ENV === "production",
    database: { generateId: "uuid" },
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: env.NODE_ENV === "production",
    },
  },
  trustedOrigins: [env.APP_URL],
  databaseHooks: {
    session: {
      create: {
        after: async (session) => {
          if (!session) return;
          await recordAudit({
            actorId: session.userId,
            action: "auth.session_created",
            entityType: "session",
            entityId: session.id,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
          });
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type SessionUser = typeof auth.$Infer.Session.user;
