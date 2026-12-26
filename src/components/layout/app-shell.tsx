"use client";

import { ChartColumn, GraduationCap, History, LogOut, MessagesSquare, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  Badge,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "ues-ui";
import { useAccount, useSignOut } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { Mark } from "./mark";

const sections = [
  { href: "/learn", label: "Aprender", icon: GraduationCap },
  { href: "/progress", label: "Progreso", icon: ChartColumn },
  { href: "/settings", label: "Ajustes", icon: Settings },
];

type Props = { sessions: { id: string; title: string }[]; children: ReactNode };

export function AppShell({ sessions, children }: Props) {
  return (
    <SidebarProvider>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Saltar al contenido
      </a>
      <AppSidebar sessions={sessions} />
      <SidebarInset className="h-svh min-w-0 overflow-hidden">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <SidebarTrigger aria-label="Mostrar u ocultar el menú" />
          {isDemo && (
            <Badge variant="outline" className="ml-auto">
              Datos de ejemplo
            </Badge>
          )}
        </div>
        <div id="contenido" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function AppSidebar({ sessions }: Pick<Props, "sessions">) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { account } = useAccount();
  const { status, endSession } = useSignOut();
  const close = () => setOpenMobile(false);

  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-3">
        <Link href="/learn" onClick={close} className="flex items-center gap-2.5 font-semibold text-sidebar-accent-foreground">
          <Mark className="size-6 shrink-0" />
          CogniFlow
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {sections.map(({ href, label, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton asChild isActive={pathname === href}>
                    <Link href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>
                      <Icon />
                      <span>{label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {sessions.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{isDemo ? "Sesiones de ejemplo" : "Sesiones recientes"}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {!isDemo && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/sessions"}>
                      <Link href="/sessions" onClick={close} aria-current={pathname === "/sessions" ? "page" : undefined}>
                        <History />
                        <span>Ver todas las sesiones</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                {sessions.map(({ id, title }) => {
                  const href = `/learn/${id}`;
                  const active = pathname === href || pathname.startsWith(`${href}/`);
                  return (
                    <SidebarMenuItem key={id}>
                      <SidebarMenuButton asChild isActive={active}>
                        <Link href={href} onClick={close} title={title} aria-current={active ? "page" : undefined}>
                          <MessagesSquare />
                          <span>{title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
      <SidebarFooter>
        {account && (
          <div className="grid px-2 py-1 text-sm">
            <span className="truncate font-medium text-sidebar-accent-foreground">{account.name}</span>
            <span className="truncate text-xs">{account.email}</span>
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton disabled={status === "pending"} onClick={() => void endSession()}>
              <LogOut />
              <span>{status === "pending" ? "Cerrando sesión…" : "Cerrar sesión"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {status === "error" && <p role="alert" className="px-2 text-sm">No se pudo cerrar la sesión. Inténtalo de nuevo.</p>}
      </SidebarFooter>
    </Sidebar>
  );
}
