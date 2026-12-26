export function parsePage(value: string | string[] | null | undefined) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function pageInfo(total: number, pageSize: number, requestedPage: number) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const offset = (page - 1) * pageSize;
  return { page, pageCount, total, offset, end: Math.min(offset + pageSize, total) };
}

export type PageInfo = ReturnType<typeof pageInfo>;
