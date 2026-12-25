import { accountAction } from "@/lib/learning/account-contracts";
import {
  getIdentity,
  login,
  logout,
  markOnboardingComplete,
  register,
  requestRecovery,
  requireIdentity,
  resetPassword,
  updateAccountPreferences,
} from "@/lib/learning/auth";
import { handle, handleJson } from "@/lib/learning/http";

export function GET() {
  return handle(async () => ({ state: (await getIdentity())?.state ?? null }));
}

export function POST(request: Request) {
  return handleJson(request, accountAction, async (input) => {
    switch (input.action) {
      case "signup":
        return { state: await register(input) };
      case "login":
        return { state: await login(input) };
      case "logout":
        await logout();
        return { state: null };
      case "recover":
        await requestRecovery(input.email);
        return { state: null };
      case "reset":
        await resetPassword(input.token, input.password);
        return { state: null };
      case "finishOnboarding":
        return { state: await markOnboardingComplete((await requireIdentity()).learnerId, input.sessionId) };
      case "preferences":
        return { state: await updateAccountPreferences((await requireIdentity()).learnerId, input) };
    }
  });
}
