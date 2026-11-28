import { AppError } from "../domain/errors";
export function cursor(value: string | undefined): [number, string] | undefined {
  if (!value) return;
  const match = /^(\d{1,16}):([a-f\d-]{36})$/i.exec(value);
  if (!match?.[1] || !match[2] || !Number.isSafeInteger(Number(match[1])))
    throw new AppError("BAD_INPUT");
  return [Number(match[1]), match[2]];
}
export function page<T>(rows: T[], limit: number, key: (row: T) => [number, string]) {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return { items, nextCursor: rows.length > limit && last ? key(last).join(":") : null };
}
export const iso = (value: number) => new Date(value).toISOString();
export const isoOptional = (value: number | null) => (value === null ? null : iso(value));
