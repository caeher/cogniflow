import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button, Pagination, PaginationContent, PaginationItem } from "ues-ui";
import type { PageInfo } from "@/lib/pagination";

type Navigation = { hrefForPage: (page: number) => string } | { onPageChange: (page: number) => void };
type Props = Navigation & { label: string; info: PageInfo; en?: boolean };

export function PaginationControls({ label, info, en = false, ...navigation }: Props) {
  const { page, pageCount, offset, end, total } = info;
  if (pageCount <= 1) return null;

  return (
    <Pagination aria-label={label} className="flex-wrap justify-between gap-x-3 gap-y-1">
      <span role="status" className="text-sm text-muted-foreground">
        {offset + 1}–{end} {en ? "of" : "de"} {total}
      </span>
      <PaginationContent>
        <PaginationItem>
          <PageButton page={page - 1} disabled={page === 1} en={en} direction="previous" navigation={navigation} />
        </PaginationItem>
        <PaginationItem className="px-1 text-sm text-muted-foreground">
          <span aria-current="page">{en ? "Page" : "Página"} {page} {en ? "of" : "de"} {pageCount}</span>
        </PaginationItem>
        <PaginationItem>
          <PageButton page={page + 1} disabled={page === pageCount} en={en} direction="next" navigation={navigation} />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}

function PageButton({ page, disabled, direction, navigation, en }: {
  page: number;
  en: boolean;
  disabled: boolean;
  direction: "previous" | "next";
  navigation: Navigation;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;
  const label = direction === "previous" ? (en ? "Previous page" : "Página anterior") : (en ? "Next page" : "Página siguiente");

  if (!disabled && "hrefForPage" in navigation) {
    return (
      <Button asChild variant="outline" size="icon-sm">
        <Link href={navigation.hrefForPage(page)} scroll={false} aria-label={label}>
          <Icon aria-hidden />
        </Link>
      </Button>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      aria-label={label}
      disabled={disabled}
      onClick={"onPageChange" in navigation ? () => navigation.onPageChange(page) : undefined}
    >
      <Icon aria-hidden />
    </Button>
  );
}
