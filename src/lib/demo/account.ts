import { z } from "zod";
import { defaultPreferences, type AccountAction, type AccountState } from "@/lib/learning/account-contracts";
import { createLocalStore } from "@/lib/local-store";
import { LearningClientError } from "@/lib/client/types";

const accountSchema = z.object({ name: z.string(), email: z.string(), onboarded: z.boolean() });
const storedSchema = z.object({ account: accountSchema.nullable(), signedIn: z.boolean() });
export const demoRejectedEmail = "error@ejemplo.com";

export const demoAccount = createLocalStore("cogniflow-account", (raw): z.infer<typeof storedSchema> => {
  try {
    return storedSchema.parse(JSON.parse(raw ?? ""));
  } catch {
    return { account: null, signedIn: false };
  }
});

export async function sendDemoAccountAction(input: AccountAction): Promise<{ state: AccountState | null }> {
  const saved = demoAccount.read().account;
  switch (input.action) {
    case "login": {
      if (input.email === demoRejectedEmail) throw new LearningClientError(401, "El correo o la contraseña no coinciden.");
      const account = saved?.email === input.email ? saved : { name: input.email.split("@")[0], email: input.email, onboarded: true };
      demoAccount.write({ account, signedIn: true });
      break;
    }
    case "signup":
      demoAccount.write({ account: { name: input.name, email: input.email, onboarded: false }, signedIn: true });
      break;
    case "logout":
      demoAccount.write({ account: saved, signedIn: false });
      break;
    case "finishOnboarding":
      if (saved) demoAccount.write({ account: { ...saved, onboarded: true }, signedIn: true });
      break;
    case "reset":
      throw new LearningClientError(400, "Este enlace requiere una cuenta de CogniFlow.");
  }
  const { account, signedIn } = demoAccount.read();
  return { state: account && signedIn ? { account, preferences: defaultPreferences } : null };
}
