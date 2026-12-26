import { z } from "zod";

export type Account = { name: string; email: string; onboarded: boolean };
export type Preferences = { language: "es" | "en"; showReasons: boolean };
export type AccountState = { account: Account; preferences: Preferences };
export const defaultPreferences: Preferences = { language: "es", showReasons: true };

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(8).max(128);
export const tokenInput = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const accountAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("signup"), email, password, name: z.string().trim().min(2).max(80), language: z.enum(["es", "en"]).optional() }),
  z.strictObject({ action: z.literal("login"), email, password: z.string().min(1).max(128) }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({ action: z.literal("recover"), email }),
  z.strictObject({ action: z.literal("reset"), token: tokenInput, password }),
  z.strictObject({ action: z.literal("finishOnboarding"), sessionId: z.uuid() }),
  z.strictObject({ action: z.literal("preferences"), language: z.enum(["es", "en"]).optional(), showReasons: z.boolean().optional() }),
]);
export type AccountAction = z.infer<typeof accountAction>;
