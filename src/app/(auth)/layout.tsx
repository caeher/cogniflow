import Link from "next/link";
import { AccountGate } from "@/components/auth/account-gate";
import { Mark } from "@/components/layout/mark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccountGate allow={["guest"]}>
      <div className="grid min-h-svh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
        <div className="flex flex-col justify-between bg-sidebar px-6 py-4 text-sidebar-accent-foreground lg:p-10">
          <Link href="/" className="flex items-center gap-2.5 self-start font-semibold">
            <Mark className="size-6 shrink-0" />
            CogniFlow
          </Link>
          <Mark className="hidden w-full max-w-72 self-center lg:block" />
          <p className="hidden max-w-md text-2xl font-semibold tracking-tight text-balance lg:block">
            Aprende desde lo que ya sabes, un concepto a la vez.
          </p>
        </div>
        <main className="grid place-items-center px-4 py-10 sm:px-6">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </AccountGate>
  );
}
