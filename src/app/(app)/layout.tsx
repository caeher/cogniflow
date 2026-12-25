import { AccountGate } from "@/components/auth/account-gate";
import { AppShell } from "@/components/layout/app-shell";
import { getSessions } from "@/lib/learning/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccountGate allow={["ready"]}>
      <AppShell sessions={await getSessions()}>{children}</AppShell>
    </AccountGate>
  );
}
