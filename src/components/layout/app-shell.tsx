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
  Sheet, SheetContent, SheetTitle, SheetDescription,
  useSidebar,
} from "ues-ui";
import { useAccount, useSignOut } from "@/lib/account";
import { isDemo } from "@/lib/client";
import { useLocale } from "@/lib/i18n/client";
import { Mark } from "./mark";

const sections = [
  { href: "/learn", label: "Aprender", english: "Learn", icon: GraduationCap },
  { href: "/progress", label: "Progreso", english: "Progress", icon: ChartColumn },
  { href: "/settings", label: "Ajustes", english: "Settings", icon: Settings },
];

type Props = { sessions: { id: string; title: string }[]; children: ReactNode };

export function AppShell({ sessions, children }: Props) {
  const en = useLocale().locale === "en";
  return (
    <SidebarProvider>
      <a
        href="#contenido"
        className="sr-only z-50 rounded-md bg-card px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {en ? "Skip to content" : "Saltar al contenido"}
      </a>
      <AppSidebar sessions={sessions} />
      <SidebarInset className="h-svh min-w-0 overflow-hidden">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
          <SidebarTrigger aria-label={en ? "Toggle menu" : "Mostrar u ocultar el menú"} />
          {isDemo && (
            <Badge variant="outline" className="ml-auto">
              {en ? "Sample data" : "Datos de ejemplo"}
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
  const en = useLocale().locale === "en";
  const { setOpenMobile, openMobile, isMobile } = useSidebar();
  const { account } = useAccount();
  const { status, endSession } = useSignOut();
  const close = () => setOpenMobile(false);

  const contents = (
    <>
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
              {sections.map(({ href, label, english, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton asChild isActive={pathname === href}>
                    <Link href={href} onClick={close} aria-current={pathname === href ? "page" : undefined}>
                      <Icon />
                      <span>{en ? english : label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {sessions.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>{isDemo ? (en ? "Sample sessions" : "Sesiones de ejemplo") : (en ? "Recent sessions" : "Sesiones recientes")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {!isDemo && (
                  <SidebarMenuItem>
                    <SidebarMenuButton asChild isActive={pathname === "/sessions"}>
                      <Link href="/sessions" onClick={close} aria-current={pathname === "/sessions" ? "page" : undefined}>
                        <History />
                        <span>{en ? "View all sessions" : "Ver todas las sesiones"}</span>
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
              <span>{status === "pending" ? (en ? "Signing out…" : "Cerrando sesión…") : (en ? "Sign out" : "Cerrar sesión")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        {status === "error" && <p role="alert" className="px-2 text-sm">{en ? "Could not sign out. Please try again." : "No se pudo cerrar la sesión. Inténtalo de nuevo."}</p>}
      </SidebarFooter>
    </>
  );
  if (isMobile) return <Sheet open={openMobile} onOpenChange={setOpenMobile}>
    <SheetContent side="left" showCloseButton={false} className="w-72 gap-0 bg-sidebar p-0 text-sidebar-foreground">
      <SheetTitle className="sr-only">{en ? "Navigation menu" : "Menú lateral"}</SheetTitle>
      <SheetDescription className="sr-only">{en ? "Main navigation and recent sessions." : "Navegación principal y sesiones recientes."}</SheetDescription>
      {contents}
    </SheetContent>
  </Sheet>;
  return <Sidebar>{contents}</Sidebar>;
}
