export const minute = 60_000;
export const runLeaseMs = 30 * minute;
export const attemptLeaseMs = 2 * minute;
export const maxAttempts = 4;
export const schedulerLimit = 20;
export function retryDelay(attempt: number, jitter: number): number {
  return 30_000 * 2 ** Math.max(0, attempt - 1) + Math.floor(jitter * 15_000);
}
export function failureDelay(failures: number, interval: number): number {
  return Math.min(24 * 60, Math.max(interval, 15) * 2 ** Math.min(6, failures)) * minute;
}
